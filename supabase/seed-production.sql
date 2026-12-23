-- =============================================================================
-- JARBNII — DONNÉES DE PRODUCTION (sans produits de démonstration)
-- 24 gouvernorats et 3 catégories. Vérifiez les tarifs avec le client.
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

