-- Vérifier la quantité disponible avec agrégation des doublons et contrôle des droits.
create or replace function public.update_order_status_with_stock(
  p_order_id uuid,
  p_new_status order_status
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
begin
  if not public.is_admin() then
    raise exception 'Accès administrateur requis';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Commande introuvable';
  end if;

  -- Si passage à annulée ou retournée et stock déduit : rétablir le stock agrégé
  if p_new_status in ('cancelled', 'returned') and v_order.stock_deducted = true then
    for v_item in
      select variant_id, sum(quantity)::integer as quantity
      from public.order_items
      where order_id = v_order.id and variant_id is not null
      group by variant_id
    loop
      update public.product_variants
      set stock = stock + v_item.quantity
      where id = v_item.variant_id;
    end loop;

    update public.orders
    set status = p_new_status,
        stock_deducted = false,
        stock_restored_at = timezone('utc', now())
    where id = p_order_id;

  -- Si passage à confirmée/en préparation/expédiée/livrée et stock non déduit : vérifier et déduire
  elsif p_new_status in ('confirmed', 'preparing', 'shipped', 'delivered') and v_order.stock_deducted = false then
    for v_item in
      select variant_id, sum(quantity)::integer as quantity
      from public.order_items
      where order_id = v_order.id and variant_id is not null
      group by variant_id
    loop
      update public.product_variants
      set stock = stock - v_item.quantity
      where id = v_item.variant_id and stock >= v_item.quantity;
      if not found then
        raise exception 'Stock insuffisant pour valider cette commande';
      end if;
    end loop;

    update public.orders
    set status = p_new_status,
        stock_deducted = true,
        stock_deducted_at = timezone('utc', now())
    where id = p_order_id;
  else
    update public.orders
    set status = p_new_status
    where id = p_order_id;
  end if;

  return (select to_jsonb(o) from public.orders o where o.id = p_order_id);
end;
$$;

revoke execute on function public.update_order_status_with_stock(uuid, order_status) from public, anon;
grant execute on function public.update_order_status_with_stock(uuid, order_status) to authenticated;
