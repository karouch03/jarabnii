-- =============================================================================
-- JARBNII — DONNÉES DE DÉMONSTRATION (SEED)
-- 24 gouvernorats tunisiens, 3 catégories, 20+ produits, variantes, 4 looks
-- =============================================================================

-- 1. Gouvernorats tunisiens (tarifs livraison par défaut)
insert into public.shipping_rates
  (governorate_code, governorate_fr, governorate_en, governorate_ar, fee, free_shipping_threshold, estimated_days_min, estimated_days_max)
values
  ('TUN', 'Tunis', 'Tunis', 'تونس', 7.00, 250.00, 1, 2),
  ('ARI', 'Ariana', 'Ariana', 'أريانة', 7.00, 250.00, 1, 2),
  ('BEN', 'Ben Arous', 'Ben Arous', 'بن عروس', 7.00, 250.00, 1, 2),
  ('MAN', 'Manouba', 'Manouba', 'منوبة', 7.00, 250.00, 1, 2),
  ('NAB', 'Nabeul', 'Nabeul', 'نابل', 8.00, 250.00, 1, 3),
  ('ZAG', 'Zaghouan', 'Zaghouan', 'زغوان', 8.00, 250.00, 2, 3),
  ('BIZ', 'Bizerte', 'Bizerte', 'بنزرت', 8.00, 250.00, 1, 3),
  ('BEJ', 'Béja', 'Beja', 'باجة', 8.00, 250.00, 2, 3),
  ('JEN', 'Jendouba', 'Jendouba', 'جندوبة', 8.00, 250.00, 2, 3),
  ('KEF', 'Le Kef', 'El Kef', 'الكاف', 8.00, 250.00, 2, 3),
  ('SIL', 'Siliana', 'Siliana', 'سليانة', 8.00, 250.00, 2, 3),
  ('SOU', 'Sousse', 'Sousse', 'سوسة', 8.00, 250.00, 1, 2),
  ('MON', 'Monastir', 'Monastir', 'المنستير', 8.00, 250.00, 1, 3),
  ('MAH', 'Mahdia', 'Mahdia', 'المهدية', 8.00, 250.00, 2, 3),
  ('SFA', 'Sfax', 'Sfax', 'صفاقس', 8.00, 250.00, 1, 3),
  ('KAI', 'Kairouan', 'Kairouan', 'القيروان', 8.00, 250.00, 2, 3),
  ('KAS', 'Kasserine', 'Kasserine', 'القصرين', 9.00, 280.00, 2, 4),
  ('SID', 'Sidi Bouzid', 'Sidi Bouzid', 'سيدي بوزيد', 9.00, 280.00, 2, 4),
  ('GAB', 'Gabès', 'Gabes', 'قابس', 9.00, 280.00, 2, 3),
  ('MED', 'Médenine', 'Medenine', 'مدنين', 9.00, 280.00, 2, 4),
  ('TAT', 'Tataouine', 'Tataouine', 'تطاوين', 9.00, 300.00, 3, 4),
  ('GAF', 'Gafsa', 'Gafsa', 'قفصة', 9.00, 280.00, 2, 4),
  ('TOZ', 'Tozeur', 'Tozeur', 'توزر', 9.00, 300.00, 3, 4),
  ('KEB', 'Kébili', 'Kebili', 'قبلي', 9.00, 300.00, 3, 4)
on conflict (governorate_code) do nothing;

-- 2. Catégories
insert into public.categories (slug, name_fr, name_en, name_ar, description_fr, description_en, description_ar, image_url, sort_order)
values
  ('clothes', 'Vêtements', 'Clothing', 'ملابس', 'Hauts, pantalons, hoodies et vestes minimalistes.', 'Minimalist tops, trousers, hoodies, and jackets.', 'قطع علوية وبناطيل وهوديز وسترات بتصميم بسيط.', '/images/products/tee.webp', 1),
  ('shoes', 'Chaussures', 'Shoes', 'أحذية', 'Sneakers urbaines et souliers de saison.', 'Urban sneakers and seasonal footwear.', 'أحذية رياضية عصرية وأحذية موسمية.', '/images/products/shoes.webp', 2),
  ('accessories', 'Accessoires', 'Accessories', 'إكسسوارات', 'Sacs, casquettes et essentiels du quotidien.', 'Bags, caps, and everyday essentials.', 'حقائب وقبعات وإكسسوارات يومية.', '/images/products/bag.webp', 3)
on conflict (slug) do nothing;

-- Note : Pour importer rapidement les 20+ produits, variantes, images et looks complets
-- avec leurs UUIDs liés, utilisez un bloc DO $$ ci-dessous.
do $$
declare
  v_cat_clothes uuid;
  v_cat_shoes uuid;
  v_cat_acc uuid;
  v_p_tee uuid;
  v_p_pants uuid;
  v_p_shoes uuid;
  v_p_bag uuid;
  v_p_sandtee uuid;
  v_p_shorts uuid;
  v_p_hoodie uuid;
  v_p_jogger uuid;
  v_p_lightshoe uuid;
  v_p_jacket uuid;
  v_p_knit uuid;
  v_p_cap uuid;
  v_l_black uuid;
  v_l_sand uuid;
  v_l_cream uuid;
  v_l_terra uuid;
  v_sz text;
begin
  select id into v_cat_clothes from public.categories where slug = 'clothes';
  select id into v_cat_shoes from public.categories where slug = 'shoes';
  select id into v_cat_acc from public.categories where slug = 'accessories';

  -- Produits principaux
  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-TEE-001', 't-shirt-oversize-noir', v_cat_clothes, 'T-shirt Oversize Noir', 'Black Oversize Tee', 'تيشيرت أسود واسع', 'Coupe ample structurée en coton épais peigné 240g/m².', 'Structured relaxed cut crafted from heavyweight 240gsm combed cotton.', 'قصّة واسعة متناسقة من قطن ثقيل 240 غ.', 49, null, true, true, true, 1)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_tee;

  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-PNT-002', 'pantalon-wide-noir', v_cat_clothes, 'Pantalon Wide Noir', 'Black Wide Trousers', 'بنطال أسود واسع', 'Pantalon fluide coupe large, taille élastiquée et tombé net.', 'Fluid wide-leg trousers with an elasticated waist and crisp drape.', 'بنطال واسع مريح بخصر مرن وانسيابية أنيقة.', 89, 105, true, false, true, 2)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_pants;

  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-SHU-003', 'sneakers-street', v_cat_shoes, 'Sneakers Street', 'Street Sneakers', 'حذاء ستريت', 'Sneakers minimalistes à semelle contrastante et confort quotidien.', 'Minimalist sneakers with sculpted sole and all-day cushioning.', 'حذاء ستريت عصري بنعل مريح للاستخدام اليومي.', 139, null, true, true, true, 3)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_shoes;

  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-ACC-004', 'sac-everyday', v_cat_acc, 'Sac Everyday', 'Everyday Backpack', 'حقيبة يومية', 'Sac à dos épuré toile déperlante avec compartiment ordinateur 15".', 'Clean water-repellent backpack with padded 15-inch laptop sleeve.', 'حقيبة ظهر عملية مقاومة للماء مع جيب للحاسوب.', 79, 95, true, false, true, 4)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_bag;

  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-TEE-005', 't-shirt-sable', v_cat_clothes, 'T-shirt Sable', 'Sand Tee', 'تيشيرت رملي', 'T-shirt coupe boxy teinte sable minéral, coton respirant.', 'Boxy fit tee in mineral sand tone, breathable combed cotton.', 'تيشيرت بقصّة بوكسي بلون رملي دافئ من قطن مريح.', 55, null, false, true, true, 5)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_sandtee;

  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-SHT-006', 'short-sable', v_cat_clothes, 'Short Sable', 'Sand Shorts', 'شورت رملي', 'Short décontracté en sergé léger assorti au T-shirt Sable.', 'Relaxed twill shorts crafted to pair seamlessly with the Sand Tee.', 'شورت مريح من قماش خفيف متناسق مع التيشيرت الرملي.', 69, null, false, true, false, 6)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_shorts;

  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-HDD-007', 'hoodie-creme', v_cat_clothes, 'Hoodie Crème', 'Cream Hoodie', 'هودي كريمي', 'Molleton épais brossé 380g/m², capuche doublée sans cordon.', 'Heavyweight 380gsm brushed fleece hoodie with clean double-lined hood.', 'هودي ثقيل مبطّن بقطن ناعم 380 غ بلون كريمي.', 99, 119, true, true, true, 7)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_hoodie;

  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-JGR-008', 'jogger-creme', v_cat_clothes, 'Jogger Crème', 'Cream Joggers', 'بنطال رياضي كريمي', 'Jogger ample assorti au Hoodie Crème, finitions soignées.', 'Relaxed matching fleece joggers designed for the Cream Relaxed look.', 'بنطال رياضي واسع متناسق مع الهودي الكريمي.', 85, null, false, false, true, 8)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_jogger;

  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-SHU-009', 'sneakers-light', v_cat_shoes, 'Sneakers Light', 'Light Sneakers', 'حذاء فاتح', 'Tige respirante ton blanc cassé, poids plume pour l’été tunisien.', 'Breathable off-white upper engineered for lightweight warm-weather wear.', 'حذاء خفيف بلون أبيض مائل للبيج مثالي للأجواء الدافئة.', 129, 149, true, true, false, 9)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_lightshoe;

  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-JKT-010', 'veste-terracotta', v_cat_clothes, 'Veste Terracotta', 'Terracotta Jacket', 'سترة بلون طيني', 'Surchemise en toile structurée teinte terre cuite, boutons mats.', 'Structured cotton-twill overshirt in warm terracotta with matte buttons.', 'سترة خفيفة بلون طيني دافئ وأزرار مطفية.', 119, 139, true, true, true, 10)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_jacket;

  -- Produits supplémentaires pour atteindre 20+ références (voir seed-catalog.ts pour la liste complète)
  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-KNT-011', 'pull-maille-avoine', v_cat_clothes, 'Pull Maille Avoine', 'Oatmeal Knit Sweater', 'كنزة صوف بلون الشوفان', 'Maille côtelée douce col rond, silhouette équilibrée.', 'Soft ribbed crewneck sweater in warm oatmeal knit.', 'كنزة محبوكة ناعمة بياقة دائرية ولون شوفاني دافئ.', 109, null, true, true, true, 11)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_knit;

  insert into public.products (sku, slug, category_id, name_fr, name_en, name_ar, description_fr, description_en, description_ar, price, compare_at_price, is_featured, is_new, is_popular, sort_order)
  values ('JRB-ACC-012', 'casquette-foret', v_cat_acc, 'Casquette Vert Forêt', 'Forest Green Cap', 'قبعة أخضر غامق', 'Casquette non structurée en coton brossé vert foncé signature Jarbnii.', 'Unstructured brushed cotton cap in signature Jarbnii forest green.', 'قبعة قطنية ناعمة باللون الأخضر الداكن المميز لجربني.', 39, null, false, true, true, 12)
  on conflict (slug) do update set name_fr = excluded.name_fr returning id into v_p_cap;

  -- Images (anti-doublon si le seed est relancé)
  insert into public.product_images (product_id, url, is_primary, sort_order)
  select v.product_id, v.url, v.is_primary, v.sort_order
  from (values
    (v_p_tee, '/images/products/tee.webp', true, 1),
    (v_p_pants, '/images/products/pants.webp', true, 1),
    (v_p_shoes, '/images/products/shoes.webp', true, 1),
    (v_p_bag, '/images/products/bag.webp', true, 1),
    (v_p_sandtee, '/images/products/sandtee.webp', true, 1),
    (v_p_shorts, '/images/products/shorts.webp', true, 1),
    (v_p_hoodie, '/images/products/hoodie.webp', true, 1),
    (v_p_jogger, '/images/products/jogger.webp', true, 1),
    (v_p_lightshoe, '/images/products/lightshoe.webp', true, 1),
    (v_p_jacket, '/images/products/jacket.webp', true, 1),
    (v_p_knit, '/images/products/knit-sweater.jpg', true, 1),
    (v_p_cap, '/images/products/cap.jpg', true, 1)
  ) as v(product_id, url, is_primary, sort_order)
  where not exists (
    select 1 from public.product_images pi
    where pi.product_id = v.product_id and pi.url = v.url
  );

  -- Variantes vêtements S/M/L/XL
  foreach v_sz in array array['S','M','L','XL'] loop
    insert into public.product_variants (product_id, sku, size, color, color_hex, stock) values
      (v_p_tee, 'JRB-TEE-001-BLK-' || v_sz, v_sz, 'Noir', '#1c1d1b', 12),
      (v_p_pants, 'JRB-PNT-002-BLK-' || v_sz, v_sz, 'Noir', '#1c1d1b', 9),
      (v_p_sandtee, 'JRB-TEE-005-SND-' || v_sz, v_sz, 'Sable', '#d7cbb8', 10),
      (v_p_shorts, 'JRB-SHT-006-SND-' || v_sz, v_sz, 'Sable', '#d7cbb8', 8),
      (v_p_hoodie, 'JRB-HDD-007-CRM-' || v_sz, v_sz, 'Crème', '#ece6da', 7),
      (v_p_jogger, 'JRB-JGR-008-CRM-' || v_sz, v_sz, 'Crème', '#ece6da', 6),
      (v_p_jacket, 'JRB-JKT-010-TER-' || v_sz, v_sz, 'Terracotta', '#9f523b', 5),
      (v_p_knit, 'JRB-KNT-011-OAT-' || v_sz, v_sz, 'Avoine', '#cfc2ae', 6)
    on conflict (product_id, size, color) do nothing;
  end loop;

  -- Variantes chaussures 39–44
  foreach v_sz in array array['39','40','41','42','43','44'] loop
    insert into public.product_variants (product_id, sku, size, color, color_hex, stock) values
      (v_p_shoes, 'JRB-SHU-003-WHT-' || v_sz, v_sz, 'Blanc cassé', '#f1efe9', 6),
      (v_p_lightshoe, 'JRB-SHU-009-LGT-' || v_sz, v_sz, 'Crème', '#ebe6dc', 5)
    on conflict (product_id, size, color) do nothing;
  end loop;

  -- Variantes accessoires taille unique
  insert into public.product_variants (product_id, sku, size, color, color_hex, stock) values
    (v_p_bag, 'JRB-ACC-004-BLK-U', 'Unique', 'Noir', '#1f2326', 14),
    (v_p_cap, 'JRB-ACC-012-FRT-U', 'Unique', 'Vert forêt', '#263a30', 18)
  on conflict (product_id, size, color) do nothing;

  -- Looks Jarbnii
  insert into public.looks (slug, code, name_fr, name_en, name_ar, description_fr, description_en, description_ar, season_tag, render_mode, is_featured, sort_order)
  values ('noir-essentiel', 'LOOK 01', 'Noir Essentiel', 'Essential Black', 'الأسود الأساسي', 'Silhouette monochrome minimaliste contrastée par des sneakers claires.', 'Minimalist monochrome silhouette balanced with clean light sneakers.', 'إطلالة سوداء متكاملة متوازنة مع حذاء فاتح.', '01 / 2027', 'photo', true, 1)
  on conflict (slug) do update set code = excluded.code returning id into v_l_black;

  insert into public.looks (slug, code, name_fr, name_en, name_ar, description_fr, description_en, description_ar, season_tag, render_mode, is_featured, sort_order)
  values ('sable-urbain', 'LOOK 02', 'Sable Urbain', 'Urban Sand', 'الرملي الحضري', 'Ensemble minéral léger pensé pour les journées ensoleillées.', 'Lightweight mineral-toned outfit designed for bright city days.', 'إطلالة خفيفة بلون رملي دافئ مثالية للأيام المشمسة.', '01 / 2027', 'photo', true, 2)
  on conflict (slug) do update set code = excluded.code returning id into v_l_sand;

  insert into public.looks (slug, code, name_fr, name_en, name_ar, description_fr, description_en, description_ar, season_tag, render_mode, is_featured, sort_order)
  values ('creme-relax', 'LOOK 03', 'Crème Relax', 'Relaxed Cream', 'الكريمي المريح', 'Confort structuré en molleton crème et sneakers urbaines.', 'Structured comfort pairing brushed cream fleece with street sneakers.', 'راحة أنيقة مع طقم كريمي ناعم وحذاء ستريت.', '01 / 2027', 'photo', true, 3)
  on conflict (slug) do update set code = excluded.code returning id into v_l_cream;

  insert into public.looks (slug, code, name_fr, name_en, name_ar, description_fr, description_en, description_ar, season_tag, render_mode, is_featured, sort_order)
  values ('terracotta-studio', 'LOOK 04', 'Terracotta Studio', 'Terracotta Studio', 'تيراكوتا ستوديو', 'Surchemise terre cuite sur base sombre épurée et sneakers claires.', 'Warm terracotta overshirt layered over clean dark essentials.', 'سترة بلون طيني دافئ فوق قطع داكنة متناسقة.', '01 / 2027', 'photo', true, 4)
  on conflict (slug) do update set code = excluded.code returning id into v_l_terra;

  -- Médias des looks (anti-doublon si le seed est relancé)
  insert into public.look_media (look_id, mode, media_url, thumbnail_url, combination_key, is_primary, sort_order)
  select v.look_id, v.mode::look_media_mode, v.media_url, v.thumbnail_url, v.combination_key, v.is_primary, v.sort_order
  from (values
    (v_l_black, 'photo', '/images/looks/black.webp', '/images/looks/black.webp', 'default', true, 1),
    (v_l_sand, 'photo', '/images/looks/sand.webp', '/images/looks/sand.webp', 'default', true, 1),
    (v_l_cream, 'photo', '/images/looks/cream.webp', '/images/looks/cream.webp', 'default', true, 1),
    (v_l_terra, 'photo', '/images/looks/terracotta.jpg', '/images/looks/terracotta.jpg', 'default', true, 1)
  ) as v(look_id, mode, media_url, thumbnail_url, combination_key, is_primary, sort_order)
  where not exists (
    select 1 from public.look_media lm
    where lm.look_id = v.look_id
      and lm.mode = v.mode::look_media_mode
      and lm.media_url = v.media_url
      and lm.combination_key = v.combination_key
  );

  insert into public.look_items (look_id, product_id, hotspot_x, hotspot_y, slot_label_fr, slot_label_en, slot_label_ar, default_size, sort_order) values
    (v_l_black, v_p_tee, 47, 34, 'Haut', 'Top', 'قطعة علوية', 'M', 1),
    (v_l_black, v_p_pants, 51, 62, 'Bas', 'Bottom', 'قطعة سفلية', 'M', 2),
    (v_l_black, v_p_shoes, 54, 90, 'Chaussures', 'Shoes', 'حذاء', '41', 3),
    (v_l_sand, v_p_sandtee, 48, 36, 'Haut', 'Top', 'قطعة علوية', 'M', 1),
    (v_l_sand, v_p_shorts, 50, 62, 'Bas', 'Bottom', 'قطعة سفلية', 'M', 2),
    (v_l_sand, v_p_lightshoe, 53, 89, 'Chaussures', 'Shoes', 'حذاء', '41', 3),
    (v_l_cream, v_p_hoodie, 48, 34, 'Haut', 'Top', 'قطعة علوية', 'M', 1),
    (v_l_cream, v_p_jogger, 51, 63, 'Bas', 'Bottom', 'قطعة سفلية', 'M', 2),
    (v_l_cream, v_p_shoes, 53, 89, 'Chaussures', 'Shoes', 'حذاء', '41', 3),
    (v_l_terra, v_p_jacket, 49, 34, 'Veste', 'Jacket', 'سترة', 'M', 1),
    (v_l_terra, v_p_pants, 50, 62, 'Bas', 'Bottom', 'قطعة سفلية', 'M', 2),
    (v_l_terra, v_p_lightshoe, 52, 90, 'Chaussures', 'Shoes', 'حذاء', '41', 3)
  on conflict (look_id, product_id) do nothing;
end $$;
