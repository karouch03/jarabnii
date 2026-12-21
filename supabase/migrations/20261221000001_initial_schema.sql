-- =============================================================================
-- JARBNII E-COMMERCE — MIGRATION INITIALE SUPABASE POSTGRESQL
-- Marché tunisien · COD uniquement · TND · FR / EN / AR (RTL)
-- Conçue pour supporter 100 à 10 000+ produits avec recherche & indexation
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. ENUM TYPES
-- -----------------------------------------------------------------------------
do $$ begin
  create type order_status as enum (
    'new',
    'confirmed',
    'preparing',
    'shipped',
    'delivered',
    'cancelled',
    'returned'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type look_media_mode as enum (
    'photo',
    'composite_2d',
    'model_3d'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type admin_role as enum (
    'owner',
    'admin',
    'manager'
  );
exception
  when duplicate_object then null;
end $$;

-- -----------------------------------------------------------------------------
-- 2. HELPER: updated_at trigger
-- -----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. TABLES PRINCIPALES
-- -----------------------------------------------------------------------------

-- 3.1 Profils administrateurs (liés à Supabase Auth)
create table if not exists public.admin_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role admin_role not null default 'admin',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3.2 Catégories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_fr text not null,
  name_en text not null,
  name_ar text not null,
  description_fr text,
  description_en text,
  description_ar text,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3.3 Produits
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  slug text not null unique,
  category_id uuid not null references public.categories(id) on delete restrict,
  name_fr text not null,
  name_en text not null,
  name_ar text not null,
  description_fr text not null default '',
  description_en text not null default '',
  description_ar text not null default '',
  material_fr text,
  material_en text,
  material_ar text,
  price numeric(10, 2) not null check (price >= 0),
  compare_at_price numeric(10, 2) check (compare_at_price is null or compare_at_price >= 0),
  is_featured boolean not null default false,
  is_new boolean not null default false,
  is_popular boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Index pour performances catalogue 100+ produits
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_active_sort on public.products(is_active, sort_order, created_at desc);
create index if not exists idx_products_price on public.products(price);
create index if not exists idx_products_featured on public.products(is_featured) where is_featured = true;
create index if not exists idx_products_new on public.products(is_new) where is_new = true;
create index if not exists idx_products_popular on public.products(is_popular) where is_popular = true;
create index if not exists idx_products_search on public.products using gin (
  to_tsvector('simple', coalesce(name_fr,'') || ' ' || coalesce(name_en,'') || ' ' || coalesce(name_ar,'') || ' ' || coalesce(sku,''))
);

-- 3.4 Variantes produit (taille, couleur, stock)
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique,
  size text not null,
  color text not null,
  color_hex text,
  stock integer not null default 0 check (stock >= 0),
  low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  price_override numeric(10, 2) check (price_override is null or price_override >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (product_id, size, color)
);

create index if not exists idx_variants_product on public.product_variants(product_id);
create index if not exists idx_variants_low_stock on public.product_variants(stock) where is_active = true;

-- 3.5 Images produit
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  alt_fr text,
  alt_en text,
  alt_ar text,
  color text,
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_product_images_product on public.product_images(product_id, sort_order);

-- 3.6 Looks (Jarbnii Look)
create table if not exists public.looks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  code text not null,
  name_fr text not null,
  name_en text not null,
  name_ar text not null,
  description_fr text not null default '',
  description_en text not null default '',
  description_ar text not null default '',
  season_tag text,
  render_mode look_media_mode not null default 'photo',
  is_featured boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3.7 Articles associés à un look (avec coordonnées des hotspots)
create table if not exists public.look_items (
  id uuid primary key default gen_random_uuid(),
  look_id uuid not null references public.looks(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  hotspot_x numeric(5, 2) not null default 50 check (hotspot_x >= 0 and hotspot_x <= 100),
  hotspot_y numeric(5, 2) not null default 50 check (hotspot_y >= 0 and hotspot_y <= 100),
  slot_label_fr text,
  slot_label_en text,
  slot_label_ar text,
  default_color text,
  default_size text,
  sort_order integer not null default 0,
  unique (look_id, product_id)
);

create index if not exists idx_look_items_look on public.look_items(look_id, sort_order);

-- 3.8 Médias d'un look (prêt pour photos, calques 2D et fichiers 3D .glb/.gltf)
create table if not exists public.look_media (
  id uuid primary key default gen_random_uuid(),
  look_id uuid not null references public.looks(id) on delete cascade,
  mode look_media_mode not null default 'photo',
  media_url text not null,
  thumbnail_url text,
  combination_key text not null default 'default',
  layer_metadata jsonb,
  model_metadata jsonb,
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_look_media_look on public.look_media(look_id, mode, sort_order);

-- 3.9 Tarifs de livraison par gouvernorat tunisien
create table if not exists public.shipping_rates (
  id uuid primary key default gen_random_uuid(),
  governorate_code text not null unique,
  governorate_fr text not null,
  governorate_en text not null,
  governorate_ar text not null,
  fee numeric(10, 2) not null default 8.00 check (fee >= 0),
  free_shipping_threshold numeric(10, 2) default 250.00,
  estimated_days_min integer not null default 1,
  estimated_days_max integer not null default 3,
  is_active boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3.10 Commandes (COD uniquement, sans compte client)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  status order_status not null default 'new',
  payment_method text not null default 'cod' check (payment_method = 'cod'),
  customer_name text not null,
  customer_phone text not null,
  governorate_code text not null references public.shipping_rates(governorate_code),
  governorate_name text not null,
  city text not null,
  address text not null,
  note text,
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  shipping_fee numeric(10, 2) not null check (shipping_fee >= 0),
  total numeric(10, 2) not null check (total >= 0),
  stock_deducted boolean not null default false,
  stock_deducted_at timestamptz,
  stock_restored_at timestamptz,
  locale text not null default 'fr' check (locale in ('fr', 'en', 'ar')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_orders_number on public.orders(order_number);
create index if not exists idx_orders_phone on public.orders(customer_phone);

-- 3.11 Lignes de commande (conservent les prix figés au moment de l'achat)
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_sku text not null,
  product_name_fr text not null,
  product_name_en text not null,
  product_name_ar text not null,
  size text not null,
  color text not null,
  image_url text,
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(10, 2) not null check (line_total >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_order_items_order on public.order_items(order_id);
create index if not exists idx_order_items_product on public.order_items(product_id);

-- -----------------------------------------------------------------------------
-- 4. TRIGGERS updated_at
-- -----------------------------------------------------------------------------
drop trigger if exists trg_admin_profiles_updated on public.admin_profiles;
create trigger trg_admin_profiles_updated before update on public.admin_profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_categories_updated on public.categories;
create trigger trg_categories_updated before update on public.categories
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_products_updated on public.products;
create trigger trg_products_updated before update on public.products
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_product_variants_updated on public.product_variants;
create trigger trg_product_variants_updated before update on public.product_variants
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_looks_updated on public.looks;
create trigger trg_looks_updated before update on public.looks
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_shipping_rates_updated on public.shipping_rates;
create trigger trg_shipping_rates_updated before update on public.shipping_rates
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_orders_updated on public.orders;
create trigger trg_orders_updated before update on public.orders
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 5. HELPER ADMINISTRATEUR POUR RLS
-- -----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_profiles
    where user_id = auth.uid()
      and is_active = true
  );
$$;

-- -----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
alter table public.admin_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.looks enable row level security;
alter table public.look_items enable row level security;
alter table public.look_media enable row level security;
alter table public.shipping_rates enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Lecture publique du catalogue actif
create policy "Public read active categories" on public.categories
  for select using (is_active = true or public.is_admin());
create policy "Admin manage categories" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read active products" on public.products
  for select using (is_active = true or public.is_admin());
create policy "Admin manage products" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read active variants" on public.product_variants
  for select using (is_active = true or public.is_admin());
create policy "Admin manage variants" on public.product_variants
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read product images" on public.product_images
  for select using (true);
create policy "Admin manage product images" on public.product_images
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read active looks" on public.looks
  for select using (is_active = true or public.is_admin());
create policy "Admin manage looks" on public.looks
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read look items" on public.look_items
  for select using (true);
create policy "Admin manage look items" on public.look_items
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read look media" on public.look_media
  for select using (true);
create policy "Admin manage look media" on public.look_media
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read shipping rates" on public.shipping_rates
  for select using (is_active = true or public.is_admin());
create policy "Admin manage shipping rates" on public.shipping_rates
  for all using (public.is_admin()) with check (public.is_admin());

-- Commandes : lecture/modification réservées aux administrateurs
-- (La création passe par la RPC sécurisée create_order_cod)
create policy "Admin read orders" on public.orders
  for select using (public.is_admin());
create policy "Admin update orders" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());
create policy "Admin delete orders" on public.orders
  for delete using (public.is_admin());

create policy "Admin read order items" on public.order_items
  for select using (public.is_admin());
create policy "Admin manage order items" on public.order_items
  for all using (public.is_admin()) with check (public.is_admin());

-- Profils admin : chacun lit son profil ou un owner/admin lit tout
create policy "Admin read profiles" on public.admin_profiles
  for select using (user_id = auth.uid() or public.is_admin());
create policy "Owner manage profiles" on public.admin_profiles
  for all using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = auth.uid() and ap.role = 'owner' and ap.is_active = true
    )
  );

-- -----------------------------------------------------------------------------
-- 7. FONCTION RPC TRANSACTIONNELLE : CRÉATION DE COMMANDE COD
-- Vérifie les stocks, recalcule les prix depuis la DB, crée la commande + items
-- -----------------------------------------------------------------------------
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
  v_shipping_fee numeric(10, 2) := 0;
  v_total numeric(10, 2) := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_qty integer;
  v_unit_price numeric(10, 2);
  v_line_total numeric(10, 2);
  v_img text;
begin
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Panier vide';
  end if;

  select * into v_rate
  from public.shipping_rates
  where governorate_code = p_governorate_code and is_active = true;

  if not found then
    raise exception 'Gouvernorat invalide ou non desservi';
  end if;

  -- Générer un numéro de commande unique : JRB-2027-XXXXXX
  v_order_number := 'JRB-' || to_char(now(), 'YYYY') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  -- Première passe : vérifier les produits/variantes/stocks et calculer le sous-total
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := greatest(1, coalesce((v_item->>'quantity')::integer, 1));

    select * into v_product
    from public.products
    where id = (v_item->>'product_id')::uuid and is_active = true;

    if not found then
      raise exception 'Produit introuvable ou indisponible';
    end if;

    select * into v_variant
    from public.product_variants
    where id = (v_item->>'variant_id')::uuid
      and product_id = v_product.id
      and is_active = true
    for update;

    if not found then
      raise exception 'Variante introuvable pour %', v_product.name_fr;
    end if;

    if v_variant.stock < v_qty then
      raise exception 'Stock insuffisant pour % (% / %)', v_product.name_fr, v_variant.size, v_variant.color;
    end if;

    v_unit_price := coalesce(v_variant.price_override, v_product.price);
    v_subtotal := v_subtotal + (v_unit_price * v_qty);
  end loop;

  if v_rate.free_shipping_threshold is not null and v_subtotal >= v_rate.free_shipping_threshold then
    v_shipping_fee := 0;
  else
    v_shipping_fee := v_rate.fee;
  end if;

  v_total := v_subtotal + v_shipping_fee;

  insert into public.orders (
    order_number, status, payment_method,
    customer_name, customer_phone, governorate_code, governorate_name,
    city, address, note,
    subtotal, shipping_fee, total,
    stock_deducted, stock_deducted_at, locale
  ) values (
    v_order_number, 'new', 'cod',
    trim(p_customer_name), trim(p_customer_phone), v_rate.governorate_code, v_rate.governorate_fr,
    trim(p_city), trim(p_address), nullif(trim(coalesce(p_note, '')), ''),
    v_subtotal, v_shipping_fee, v_total,
    p_deduct_stock, case when p_deduct_stock then timezone('utc', now()) else null end,
    case when p_locale in ('fr','en','ar') then p_locale else 'fr' end
  ) returning id into v_order_id;

  -- Deuxième passe : insérer order_items (prix figés) & déduire le stock
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := greatest(1, coalesce((v_item->>'quantity')::integer, 1));

    select * into v_product from public.products where id = (v_item->>'product_id')::uuid;
    select * into v_variant from public.product_variants where id = (v_item->>'variant_id')::uuid;
    select url into v_img from public.product_images
      where product_id = v_product.id
      order by is_primary desc, sort_order asc
      limit 1;

    v_unit_price := coalesce(v_variant.price_override, v_product.price);
    v_line_total := v_unit_price * v_qty;

    insert into public.order_items (
      order_id, product_id, variant_id, product_sku,
      product_name_fr, product_name_en, product_name_ar,
      size, color, image_url, unit_price, quantity, line_total
    ) values (
      v_order_id, v_product.id, v_variant.id, v_variant.sku,
      v_product.name_fr, v_product.name_en, v_product.name_ar,
      v_variant.size, v_variant.color, v_img, v_unit_price, v_qty, v_line_total
    );

    if p_deduct_stock then
      update public.product_variants
      set stock = stock - v_qty
      where id = v_variant.id;
    end if;
  end loop;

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

grant execute on function public.create_order_cod(text, text, text, text, text, text, text, jsonb, boolean) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 8. FONCTION RPC : CHANGEMENT DE STATUT & GESTION DES RETOURS/ANNULATIONS STOCK
-- -----------------------------------------------------------------------------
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

  -- Si passage à annulée ou retournée et stock déduit : rétablir le stock
  if p_new_status in ('cancelled', 'returned') and v_order.stock_deducted = true then
    for v_item in select * from public.order_items where order_id = v_order.id and variant_id is not null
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

  -- Si passage à confirmée/en préparation/expédiée/livrée et stock non déduit : déduire
  elsif p_new_status in ('confirmed', 'preparing', 'shipped', 'delivered') and v_order.stock_deducted = false then
    for v_item in select * from public.order_items where order_id = v_order.id and variant_id is not null
    loop
      update public.product_variants
      set stock = greatest(0, stock - v_item.quantity)
      where id = v_item.variant_id;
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

grant execute on function public.update_order_status_with_stock(uuid, order_status) to authenticated;

-- -----------------------------------------------------------------------------
-- 9. SUPABASE STORAGE BUCKET POUR LES MÉDIAS DU CATALOGUE & LOOKS
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('jarbnii-media', 'jarbnii-media', true)
on conflict (id) do nothing;

create policy "Public read jarbnii media" on storage.objects
  for select using (bucket_id = 'jarbnii-media');

create policy "Admin upload jarbnii media" on storage.objects
  for insert with check (bucket_id = 'jarbnii-media' and public.is_admin());

create policy "Admin update jarbnii media" on storage.objects
  for update using (bucket_id = 'jarbnii-media' and public.is_admin());

create policy "Admin delete jarbnii media" on storage.objects
  for delete using (bucket_id = 'jarbnii-media' and public.is_admin());
