export type Locale = 'fr' | 'ar' | 'en';

export type OrderStatus =
  | 'new'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export type LookMediaMode = 'photo' | 'composite_2d' | 'model_3d';

export type StockDeductionMode = 'on_create' | 'on_confirm';

export interface LocalizedText {
  fr: string;
  en: string;
  ar: string;
}

export interface Category {
  id: string;
  slug: string;
  name_fr: string;
  name_en: string;
  name_ar: string;
  description_fr: string | null;
  description_en: string | null;
  description_ar: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  url: string;
  alt_fr: string | null;
  alt_en: string | null;
  alt_ar: string | null;
  color: string | null;
  sort_order: number;
  is_primary: boolean;
  created_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string;
  size: string;
  color: string;
  color_hex: string | null;
  stock: number;
  low_stock_threshold: number;
  price_override: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  category_id: string;
  name_fr: string;
  name_en: string;
  name_ar: string;
  description_fr: string;
  description_en: string;
  description_ar: string;
  material_fr: string | null;
  material_en: string | null;
  material_ar: string | null;
  price: number;
  compare_at_price: number | null;
  is_featured: boolean;
  is_new: boolean;
  is_popular: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  // Hydrated relations
  category?: Category;
  images?: ProductImage[];
  variants?: ProductVariant[];
}

export interface LookMedia {
  id: string;
  look_id: string;
  mode: LookMediaMode;
  media_url: string;
  thumbnail_url: string | null;
  /** Optional key matching selected item/color combination, e.g. "default" or "tee:noir|pants:olive" */
  combination_key: string;
  /** Optional JSON layer metadata for future 2D composite stacking */
  layer_metadata: {
    zIndex?: number;
    anchor?: string;
    blendMode?: string;
    [key: string]: unknown;
  } | null;
  /** Optional 3D model metadata (GLB/GLTF only — no fake CSS 3D) */
  model_metadata: {
    format?: 'glb' | 'gltf' | 'usdz';
    cameraPosition?: [number, number, number];
    [key: string]: unknown;
  } | null;
  sort_order: number;
  is_primary: boolean;
  created_at: string;
}

export interface LookItem {
  id: string;
  look_id: string;
  product_id: string;
  hotspot_x: number;
  hotspot_y: number;
  slot_label_fr: string | null;
  slot_label_en: string | null;
  slot_label_ar: string | null;
  default_color: string | null;
  default_size: string | null;
  sort_order: number;
  // Hydrated
  product?: Product;
}

export interface Look {
  id: string;
  slug: string;
  code: string;
  name_fr: string;
  name_en: string;
  name_ar: string;
  description_fr: string;
  description_en: string;
  description_ar: string;
  season_tag: string | null;
  render_mode: LookMediaMode;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  // Hydrated
  items?: LookItem[];
  media?: LookMedia[];
}

export interface ShippingRate {
  id: string;
  governorate_code: string;
  governorate_fr: string;
  governorate_en: string;
  governorate_ar: string;
  fee: number;
  free_shipping_threshold: number | null;
  estimated_days_min: number;
  estimated_days_max: number;
  is_active: boolean;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_sku: string;
  product_name_fr: string;
  product_name_en: string;
  product_name_ar: string;
  size: string;
  color: string;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  status: OrderStatus;
  payment_method: 'cod';
  customer_name: string;
  customer_phone: string;
  governorate_code: string;
  governorate_name: string;
  city: string;
  address: string;
  note: string | null;
  subtotal: number;
  shipping_fee: number;
  total: number;
  stock_deducted: boolean;
  stock_deducted_at: string | null;
  stock_restored_at: string | null;
  locale: Locale;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
}

export interface AdminProfile {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: 'owner' | 'admin' | 'manager';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  key: string; // `${productId}__${variantId || size+'_'+color}`
  productId: string;
  slug: string;
  sku: string;
  variantId: string | null;
  name_fr: string;
  name_en: string;
  name_ar: string;
  image_url: string;
  size: string;
  color: string;
  color_hex: string | null;
  unit_price: number;
  max_stock: number;
  quantity: number;
}

export interface CheckoutPayload {
  customer_name: string;
  customer_phone: string;
  governorate_code: string;
  city: string;
  address: string;
  note?: string;
  locale: Locale;
  items: {
    product_id: string;
    variant_id: string | null;
    size: string;
    color: string;
    quantity: number;
  }[];
}

export function pickLocalized<T extends string | null | undefined>(
  locale: Locale,
  fr: T,
  en: T,
  ar: T
): string {
  if (locale === 'ar') return ar || fr || en || '';
  if (locale === 'en') return en || fr || ar || '';
  return fr || en || ar || '';
}
