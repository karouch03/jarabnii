-- =============================================================================
-- JR — RÉINITIALISATION AVANT LIVRAISON CLIENT
-- Supprime tous les produits, variantes, images, looks et commandes de démo.
-- CONSERVE :
--   - admin_profiles (comptes admin/owner)
--   - shipping_rates (24 gouvernorats tunisiens)
--   - categories (clothes, shoes, accessories)
-- À exécuter dans le SQL Editor de Supabase.
-- =============================================================================

begin;

-- 1. Supprimer les commandes de test (order_items suit via ON DELETE CASCADE)
delete from public.orders;

-- 2. Supprimer les looks de démo (look_items et look_media suivent via ON DELETE CASCADE)
delete from public.looks;

-- 3. Supprimer les produits de démo (product_variants et product_images suivent via ON DELETE CASCADE)
delete from public.products;

-- 4. Nettoyer le cache IA si la table existe
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'tryon_cache'
  ) then
    execute 'delete from public.tryon_cache';
  end if;
end $$;

commit;

-- Vérification rapide (attendu : 0 partout sauf categories = 3, shipping_rates = 24)
select 'orders' as table_name, count(*) as row_count from public.orders
union all
select 'looks', count(*) from public.looks
union all
select 'products', count(*) from public.products
union all
select 'product_variants', count(*) from public.product_variants
union all
select 'product_images', count(*) from public.product_images
union all
select 'categories', count(*) from public.categories
union all
select 'shipping_rates', count(*) from public.shipping_rates;
