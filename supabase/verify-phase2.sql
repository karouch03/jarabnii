-- =============================================================================
-- JARBNII — VÉRIFICATION PHASE 2 (Base de Données & Supabase)
-- À exécuter dans le SQL Editor de Supabase APRÈS les 3 migrations,
-- seed-production.sql et la création du compte owner dans admin_profiles.
-- =============================================================================

-- 1. Vérifier les 11 tables et l'activation de RLS
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in (
    'admin_profiles',
    'categories',
    'products',
    'product_variants',
    'product_images',
    'looks',
    'look_items',
    'look_media',
    'shipping_rates',
    'orders',
    'order_items'
  )
order by c.relname;

-- 2. Vérifier le seed de production (attendu : 24 gouvernorats, 3 catégories)
select 'shipping_rates' as table_name, count(*) as row_count from public.shipping_rates
union all
select 'categories', count(*) from public.categories
union all
select 'admin_profiles (active owner)', count(*) from public.admin_profiles where role = 'owner' and is_active = true;

-- 3. Vérifier le bucket Storage jarbnii-media
select id, name, public
from storage.buckets
where id = 'jarbnii-media';

-- 4. Vérifier les policies du bucket jarbnii-media (attendu : 4 policies)
select policyname, cmd
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname like '%jarbnii media%'
order by policyname;

-- 5. Vérifier les droits d'exécution sur les RPC sensibles
select
  p.proname as function_name,
  has_function_privilege('anon', p.oid, 'execute') as anon_can_exec,
  has_function_privilege('authenticated', p.oid, 'execute') as auth_can_exec,
  has_function_privilege('service_role', p.oid, 'execute') as service_can_exec
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('create_order_cod', 'update_order_status_with_stock')
order by p.proname;

-- Attendu :
-- create_order_cod                | false | false | true
-- update_order_status_with_stock  | false | true  | true
