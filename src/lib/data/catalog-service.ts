import {
  SEED_CATEGORIES,
  SEED_DEMO_ORDERS,
  SEED_LOOKS,
  SEED_PRODUCTS,
  SEED_SHIPPING_RATES,
} from './seed-catalog';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Category, Look, Order, Product, ShippingRate } from '@/types/database';

function hydrateLook(look: Look, products: Product[]): Look {
  return {
    ...look,
    items: (look.items ?? [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((item) => ({
        ...item,
        product: item.product ?? products.find((p) => p.id === item.product_id),
      }))
      .filter((item) => Boolean(item.product)),
    media: (look.media ?? []).slice().sort((a, b) => a.sort_order - b.sort_order),
  };
}

export async function getCategories(includeInactive = false): Promise<Category[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        let query = supabase
          .from('categories')
          .select('*')
          .order('sort_order', { ascending: true });
        if (!includeInactive) query = query.eq('is_active', true);
        const { data, error } = await query;
        if (!error && data && data.length > 0) return data as Category[];
      }
    } catch {
      // Fallback to seed data cleanly
    }
  }
  return includeInactive
    ? SEED_CATEGORIES
    : SEED_CATEGORIES.filter((c) => c.is_active);
}

export async function getProducts(includeInactive = false): Promise<Product[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        let query = supabase
          .from('products')
          .select('*, category:categories(*), images:product_images(*), variants:product_variants(*)')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: false });
        if (!includeInactive) query = query.eq('is_active', true);
        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          return (data as Product[]).map((p) => ({
            ...p,
            images: (p.images ?? []).slice().sort((a, b) => a.sort_order - b.sort_order),
            variants: (p.variants ?? []).filter((v) => includeInactive || v.is_active),
          }));
        }
      }
    } catch {
      // Fallback to seed data cleanly
    }
  }
  return includeInactive
    ? SEED_PRODUCTS
    : SEED_PRODUCTS.filter((p) => p.is_active);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const products = await getProducts(false);
  return products.find((p) => p.slug === slug) ?? null;
}

export async function getLooks(includeInactive = false): Promise<Look[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        let query = supabase
          .from('looks')
          .select('*, items:look_items(*, product:products(*, category:categories(*), images:product_images(*), variants:product_variants(*))), media:look_media(*)')
          .order('sort_order', { ascending: true });
        if (!includeInactive) query = query.eq('is_active', true);
        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          const allProducts = await getProducts(includeInactive);
          return (data as Look[]).map((l) => hydrateLook(l, allProducts));
        }
      }
    } catch {
      // Fallback to seed data
    }
  }
  return (includeInactive ? SEED_LOOKS : SEED_LOOKS.filter((l) => l.is_active)).map((l) =>
    hydrateLook(l, SEED_PRODUCTS)
  );
}

export async function getShippingRates(includeInactive = false): Promise<ShippingRate[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        let query = supabase
          .from('shipping_rates')
          .select('*')
          .order('governorate_fr', { ascending: true });
        if (!includeInactive) query = query.eq('is_active', true);
        const { data, error } = await query;
        if (!error && data && data.length > 0) return data as ShippingRate[];
      }
    } catch {
      // Fallback to seed
    }
  }
  return includeInactive
    ? SEED_SHIPPING_RATES
    : SEED_SHIPPING_RATES.filter((s) => s.is_active);
}

export async function getDemoOrDbOrders(): Promise<Order[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase
          .from('orders')
          .select('*, items:order_items(*)')
          .order('created_at', { ascending: false });
        if (!error && data) return data as Order[];
      }
    } catch {
      // Fallback to demo orders
    }
  }
  return SEED_DEMO_ORDERS;
}

export function getPrimaryImage(product: Product | undefined): string {
  if (!product?.images || product.images.length === 0) {
    return '/images/products/tee.webp';
  }
  const primary = product.images.find((i) => i.is_primary) ?? product.images[0];
  return primary.url;
}

export function getTotalStock(product: Product): number {
  return (product.variants ?? [])
    .filter((v) => v.is_active)
    .reduce((sum, v) => sum + v.stock, 0);
}
