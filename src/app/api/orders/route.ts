import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getStockDeductionMode, isSupabaseConfigured } from '@/lib/supabase/config';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { adminErrorResponse, requireAdmin } from '@/lib/supabase/auth-admin';
import { SEED_PRODUCTS, SEED_SHIPPING_RATES } from '@/lib/data/seed-catalog';
import {
  generateOrderNumber,
  isValidTunisianPhone,
  normalizeTunisianPhone,
} from '@/lib/data/store-utils';

const orderSchema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  customer_phone: z.string().trim().refine(isValidTunisianPhone, 'Téléphone tunisien invalide'),
  governorate_code: z.string().trim().min(2).max(10),
  city: z.string().trim().min(2).max(120),
  address: z.string().trim().min(4).max(300),
  note: z.string().trim().max(500).optional(),
  locale: z.enum(['fr', 'en', 'ar']).default('fr'),
  items: z
    .array(
      z.object({
        product_id: z.string().min(1),
        variant_id: z.string().nullable(),
        size: z.string().min(1),
        color: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1),
});

function mapOrderRpcError(message: string): { status: number; error: string } {
  if (message.includes('Trop de commandes')) {
    return { status: 429, error: 'Trop de commandes pour ce numéro. Réessayez plus tard.' };
  }
  if (
    message.includes('Informations de commande invalides') ||
    message.includes('Panier vide ou trop grand') ||
    message.includes('Quantité invalide') ||
    message.includes('Gouvernorat invalide')
  ) {
    return { status: 400, error: message };
  }
  if (
    message.includes('Stock insuffisant') ||
    message.includes('Produit introuvable') ||
    message.includes('Variante introuvable')
  ) {
    return { status: 409, error: message };
  }
  return { status: 500, error: 'Erreur serveur lors de la commande' };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Informations de commande invalides', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const phone = normalizeTunisianPhone(payload.customer_phone);
    const deductOnCreate = getStockDeductionMode() === 'on_create';

    // Mode Supabase connecté : appel RPC réservé à service_role
    if (isSupabaseConfigured()) {
      const adminSupabase = createAdminSupabaseClient();
      if (!adminSupabase) {
        return NextResponse.json(
          { error: 'Configuration serveur incomplète (service_role manquant)' },
          { status: 503 }
        );
      }

      const { data, error } = await adminSupabase.rpc('create_order_cod', {
        p_customer_name: payload.customer_name,
        p_customer_phone: phone,
        p_governorate_code: payload.governorate_code,
        p_city: payload.city,
        p_address: payload.address,
        p_note: payload.note ?? null,
        p_locale: payload.locale,
        p_items: payload.items,
        p_deduct_stock: deductOnCreate,
      });

      if (error) {
        const mapped = mapOrderRpcError(error.message ?? '');
        return NextResponse.json({ error: mapped.error }, { status: mapped.status });
      }

      return NextResponse.json({ ...data, demoMode: false }, { status: 201 });
    }

    // Mode démonstration local
    const rate = SEED_SHIPPING_RATES.find(
      (r) => r.governorate_code === payload.governorate_code && r.is_active
    );
    if (!rate) {
      return NextResponse.json({ error: 'Gouvernorat non desservi' }, { status: 400 });
    }

    let subtotal = 0;
    for (const item of payload.items) {
      const product = SEED_PRODUCTS.find((p) => p.id === item.product_id && p.is_active);
      if (!product) {
        return NextResponse.json({ error: 'Produit indisponible' }, { status: 409 });
      }
      const variant = product.variants?.find(
        (v) =>
          (item.variant_id && v.id === item.variant_id) ||
          (v.size === item.size && v.color === item.color)
      );
      if (!variant || variant.stock < item.quantity) {
        return NextResponse.json(
          { error: `Stock insuffisant pour ${product.name_fr} (${item.size}/${item.color})` },
          { status: 409 }
        );
      }
      const unitPrice = variant.price_override ?? product.price;
      subtotal += unitPrice * item.quantity;
    }

    const shippingFee =
      rate.free_shipping_threshold !== null && subtotal >= rate.free_shipping_threshold
        ? 0
        : rate.fee;
    const total = subtotal + shippingFee;

    return NextResponse.json(
      {
        id: `ord-${Date.now()}`,
        order_number: generateOrderNumber(),
        subtotal,
        shipping_fee: shippingFee,
        total,
        governorate_name: rate.governorate_fr,
        status: 'new',
        demoMode: true,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Erreur serveur lors de la commande' }, { status: 500 });
  }
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ demoMode: true, orders: [] });
  }

  const auth = await requireAdmin();
  if (!auth.ok) {
    return adminErrorResponse(auth);
  }

  const { data, error } = await auth.supabase
    .from('orders')
    .select('*, items:order_items(*)')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ demoMode: false, orders: data });
}
