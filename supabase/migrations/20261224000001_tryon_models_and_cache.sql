-- =============================================================================
-- JARBNII — VIRTUAL TRY-ON : 6 MODÈLES & CACHE DES RÉSULTATS
-- 2 Hommes · 2 Femmes · 1 Garçon (10-15 ans) · 1 Fille (10-15 ans)
-- =============================================================================

create table if not exists public.tryon_models (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  code text not null,
  segment text not null check (segment in ('men', 'women', 'boy_10_15', 'girl_10_15')),
  name_fr text not null,
  name_en text not null,
  name_ar text not null,
  image_url text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_tryon_models_segment on public.tryon_models(segment, sort_order);

create table if not exists public.tryon_cache (
  id uuid primary key default gen_random_uuid(),
  model_slug text not null,
  product_id text not null,
  garment_category text not null default 'auto',
  result_url text not null,
  provider text not null default 'fashn',
  created_at timestamptz not null default timezone('utc', now()),
  unique (model_slug, product_id)
);

create index if not exists idx_tryon_cache_lookup on public.tryon_cache(model_slug, product_id);

drop trigger if exists trg_tryon_models_updated on public.tryon_models;
create trigger trg_tryon_models_updated before update on public.tryon_models
  for each row execute function public.handle_updated_at();

alter table public.tryon_models enable row level security;
alter table public.tryon_cache enable row level security;

drop policy if exists "Public read active tryon models" on public.tryon_models;
create policy "Public read active tryon models" on public.tryon_models
  for select using (is_active = true or public.is_admin());

drop policy if exists "Admin manage tryon models" on public.tryon_models;
create policy "Admin manage tryon models" on public.tryon_models
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read tryon cache" on public.tryon_cache;
create policy "Public read tryon cache" on public.tryon_cache
  for select using (true);

-- Seed des 6 modèles par défaut (remplacez image_url par vos 6 photos studio uploadées)
insert into public.tryon_models (slug, code, segment, name_fr, name_en, name_ar, image_url, sort_order)
values
  ('homme-1', 'M1', 'men', 'Modèle Homme 1', 'Men Model 1', 'موديل رجل 1', '/images/looks/black.webp', 1),
  ('homme-2', 'M2', 'men', 'Modèle Homme 2', 'Men Model 2', 'موديل رجل 2', '/images/looks/sand.webp', 2),
  ('femme-1', 'W1', 'women', 'Modèle Femme 1', 'Women Model 1', 'موديل امرأة 1', '/images/looks/cream.webp', 3),
  ('femme-2', 'W2', 'women', 'Modèle Femme 2', 'Women Model 2', 'موديل امرأة 2', '/images/looks/terracotta.jpg', 4),
  ('garcon-1', 'B1', 'boy_10_15', 'Garçon (10–15 ans)', 'Boy (10–15 yrs)', 'ولد (10–15 سنة)', '/images/looks/sand.webp', 5),
  ('fille-1', 'G1', 'girl_10_15', 'Fille (10–15 ans)', 'Girl (10–15 yrs)', 'بنت (10–15 سنة)', '/images/looks/cream.webp', 6)
on conflict (slug) do nothing;
