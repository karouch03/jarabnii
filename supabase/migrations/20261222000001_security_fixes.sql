-- =============================================================================
-- JARBNII — CORRECTIFS DE SÉCURITÉ ET DE STOCK
-- À exécuter APRÈS 20261221000001_initial_schema.sql (peut être relancé).
-- =============================================================================

-- 1. La règle « Owner manage profiles » se relisait elle-même (récursion infinie).
create or replace function public.is_owner()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.admin_profiles
    where user_id = auth.uid() and role = 'owner' and is_active = true
  );
$$;

drop policy if exists "Owner manage profiles" on public.admin_profiles;
create policy "Owner manage profiles" on public.admin_profiles
  for all using (public.is_owner()) with check (public.is_owner());

-- 2. Création de commande : contrôles côté base, doublons additionnés,
--    limite anti-spam, et appel réservé au serveur (clé service_role).
create or replace function public.create_order_cod(
  p_customer_name text,
  p_customer_phone text,
  p_governorate_code text,
  p_city text,
  p_address text,
  p_note text,
  p_locale text,
  p_items jsonb,
  p_deduct_stock boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rate public.shipping_rates%rowtype;
  v_order_number text;
  v_order_id uuid;
  v_subtotal numeric(10, 2) := 0;
  v_shipping_fee numeric(10, 2);
  v_total numeric(10, 2);
  v_line record;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_unit_price numeric(10, 2);
  v_img text;
begin
  if char_length(trim(coalesce(p_customer_name, ''))) not between 2 and 120
     or char_length(trim(coalesce(p_city, ''))) not between 2 and 120
     or char_length(trim(coalesce(p_address, ''))) not between 4 and 300
     or char_length(coalesce(p_note, '')) > 500
     or coalesce(p_customer_phone, '') !~ '^[234579][0-9]{7}$' then
    raise exception 'Informations de commande invalides';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Panier vide ou trop grand';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where coalesce((e->>'quantity')::integer, 0) not between 1 and 50
  ) then
    raise exception 'Quantité invalide';
  end if;

  -- Anti-spam : 5 commandes maximum par numéro et par heure
  perform pg_advisory_xact_lock(hashtext(p_customer_phone));
  if (
    select count(*) from public.orders
    where customer_phone = p_customer_phone
      and created_at > timezone('utc', now()) - interval '1 hour'
  ) >= 5 then
    raise exception 'Trop de commandes pour ce numéro. Réessayez plus tard.';
  end if;

  select * into v_rate
  from public.shipping_rates
  where governorate_code = p_governorate_code and is_active = true;
  if not found then
    raise exception 'Gouvernorat invalide ou non desservi';
  end if;

  v_order_number := 'JRB-' || to_char(now(), 'YYYY') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  -- La commande est créée avec des montants à zéro puis mise à jour
  -- (toute erreur ci-dessous annule l'ensemble).
  insert into public.orders (
    order_number, status, payment_method,
    customer_name, customer_phone, governorate_code, governorate_name,
    city, address, note,
    subtotal, shipping_fee, total,
    stock_deducted, stock_deducted_at, locale
  ) values (
    v_order_number, 'new', 'cod',
    trim(p_customer_name), p_customer_phone, v_rate.governorate_code, v_rate.governorate_fr,
    trim(p_city), trim(p_address), nullif(trim(coalesce(p_note, '')), ''),
    0, 0, 0,
    p_deduct_stock, case when p_deduct_stock then timezone('utc', now()) else null end,
    case when p_locale in ('fr','en','ar') then p_locale else 'fr' end
  ) returning id into v_order_id;

  -- Une ligne par variante (quantités additionnées), verrouillée dans un ordre fixe
  for v_line in
    select (e->>'product_id')::uuid as product_id,
           (e->>'variant_id')::uuid as variant_id,
           sum((e->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by 1, 2
    order by 2
  loop
    select * into v_product from public.products
    where id = v_line.product_id and is_active = true;
    if not found then
      raise exception 'Produit introuvable ou indisponible';
    end if;

    select * into v_variant from public.product_variants
    where id = v_line.variant_id and product_id = v_product.id and is_active = true
    for update;
    if not found then
      raise exception 'Variante introuvable pour %', v_product.name_fr;
    end if;

    if v_variant.stock < v_line.quantity then
      raise exception 'Stock insuffisant pour % (% / %)', v_product.name_fr, v_variant.size, v_variant.color;
    end if;

    v_img := null;
    select url into v_img from public.product_images
    where product_id = v_product.id
    order by is_primary desc, sort_order asc
    limit 1;

    v_unit_price := coalesce(v_variant.price_override, v_product.price);
    v_subtotal := v_subtotal + v_unit_price * v_line.quantity;

    insert into public.order_items (
      order_id, product_id, variant_id, product_sku,
      product_name_fr, product_name_en, product_name_ar,
      size, color, image_url, unit_price, quantity, line_total
    ) values (
      v_order_id, v_product.id, v_variant.id, v_variant.sku,
      v_product.name_fr, v_product.name_en, v_product.name_ar,
      v_variant.size, v_variant.color, v_img, v_unit_price, v_line.quantity, v_unit_price * v_line.quantity
    );

    if p_deduct_stock then
      update public.product_variants set stock = stock - v_line.quantity
      where id = v_variant.id;
    end if;
  end loop;

  if v_rate.free_shipping_threshold is not null and v_subtotal >= v_rate.free_shipping_threshold then
    v_shipping_fee := 0;
  else
    v_shipping_fee := v_rate.fee;
  end if;
  v_total := v_subtotal + v_shipping_fee;

  update public.orders
  set subtotal = v_subtotal, shipping_fee = v_shipping_fee, total = v_total
  where id = v_order_id;

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'subtotal', v_subtotal,
    'shipping_fee', v_shipping_fee,
    'total', v_total,
    'governorate_name', v_rate.governorate_fr,
    'status', 'new'
  );
end;
$$;

revoke execute on function public.create_order_cod(text, text, text, text, text, text, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.create_order_cod(text, text, text, text, text, text, text, jsonb, boolean) to service_role;

-- 3. Changement de statut : refuser au lieu de ramener le stock à 0 en silence.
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

  if p_new_status in ('cancelled', 'returned') and v_order.stock_deducted then
    for v_item in
      select variant_id, sum(quantity)::integer as quantity from public.order_items
      where order_id = v_order.id and variant_id is not null group by variant_id
    loop
      update public.product_variants set stock = stock + v_item.quantity
      where id = v_item.variant_id;
    end loop;

    update public.orders
    set status = p_new_status, stock_deducted = false, stock_restored_at = timezone('utc', now())
    where id = p_order_id;

  elsif p_new_status in ('confirmed', 'preparing', 'shipped', 'delivered') and not v_order.stock_deducted then
    for v_item in
      select variant_id, sum(quantity)::integer as quantity from public.order_items
      where order_id = v_order.id and variant_id is not null group by variant_id
    loop
      update public.product_variants set stock = stock - v_item.quantity
      where id = v_item.variant_id and stock >= v_item.quantity;
      if not found then
        raise exception 'Stock insuffisant pour valider cette commande';
      end if;
    end loop;

    update public.orders
    set status = p_new_status, stock_deducted = true, stock_deducted_at = timezone('utc', now())
    where id = p_order_id;
  else
    update public.orders set status = p_new_status where id = p_order_id;
  end if;

  return (select to_jsonb(o) from public.orders o where o.id = p_order_id);
end;
$$;

revoke execute on function public.update_order_status_with_stock(uuid, order_status) from public, anon;
grant execute on function public.update_order_status_with_stock(uuid, order_status) to authenticated;
