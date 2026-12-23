export type TryOnSegment = 'men' | 'women' | 'boy_10_15' | 'girl_10_15';

export interface TryOnModel {
  slug: string;
  code: string;
  segment: TryOnSegment;
  name_fr: string;
  name_en: string;
  name_ar: string;
  image_url: string;
  sort_order: number;
  is_active: boolean;
}

/**
 * 6 modèles de base Jarbnii Look :
 * 2 hommes · 2 femmes · 1 garçon (10-15 ans) · 1 fille (10-15 ans)
 * Remplacez image_url par vos 6 photos studio (corps entier, fond neutre).
 */
export const DEFAULT_TRYON_MODELS: TryOnModel[] = [
  {
    slug: 'homme-1',
    code: 'M1',
    segment: 'men',
    name_fr: 'Homme 1',
    name_en: 'Men 1',
    name_ar: 'رجل 1',
    image_url: '/images/looks/black.webp',
    sort_order: 1,
    is_active: true,
  },
  {
    slug: 'homme-2',
    code: 'M2',
    segment: 'men',
    name_fr: 'Homme 2',
    name_en: 'Men 2',
    name_ar: 'رجل 2',
    image_url: '/images/looks/sand.webp',
    sort_order: 2,
    is_active: true,
  },
  {
    slug: 'femme-1',
    code: 'W1',
    segment: 'women',
    name_fr: 'Femme 1',
    name_en: 'Women 1',
    name_ar: 'امرأة 1',
    image_url: '/images/looks/cream.webp',
    sort_order: 3,
    is_active: true,
  },
  {
    slug: 'femme-2',
    code: 'W2',
    segment: 'women',
    name_fr: 'Femme 2',
    name_en: 'Women 2',
    name_ar: 'امرأة 2',
    image_url: '/images/looks/terracotta.jpg',
    sort_order: 4,
    is_active: true,
  },
  {
    slug: 'garcon-1',
    code: 'B1',
    segment: 'boy_10_15',
    name_fr: 'Garçon 10–15',
    name_en: 'Boy 10–15',
    name_ar: 'ولد 10–15',
    image_url: '/images/looks/sand.webp',
    sort_order: 5,
    is_active: true,
  },
  {
    slug: 'fille-1',
    code: 'G1',
    segment: 'girl_10_15',
    name_fr: 'Fille 10–15',
    name_en: 'Girl 10–15',
    name_ar: 'بنت 10–15',
    image_url: '/images/looks/cream.webp',
    sort_order: 6,
    is_active: true,
  },
];

export type TryOnGarmentCategory = 'tops' | 'bottoms' | 'one-pieces' | 'auto';

export function inferGarmentCategory(
  categorySlug?: string | null,
  productName?: string | null
): TryOnGarmentCategory {
  const haystack = `${categorySlug ?? ''} ${productName ?? ''}`.toLowerCase();
  if (/(pantalon|pant|jean|short|jogger|jupe|skirt|trouser|بنطال|شورت|تنورة)/.test(haystack)) {
    return 'bottoms';
  }
  if (/(robe|dress|combinaison|jumpsuit|ensemble|فستان|جمبسوت)/.test(haystack)) {
    return 'one-pieces';
  }
  if (/(t-shirt|tee|shirt|chemise|pull|sweater|hoodie|veste|jacket|coat|top|قميص|تيشيرت|هودي|سترة|كنزة)/.test(haystack)) {
    return 'tops';
  }
  return 'auto';
}
