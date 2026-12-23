import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import {
  isValidTunisianPhone,
  normalizeTunisianPhone,
} from '@/lib/data/store-utils';

const trackSchema = z.object({
  order_number: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^JRB-\d{4}-[A-Z0-9]{6,8}$/),
  customer_phone: z.string().trim().refine(isValidTunisianPhone),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = trackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'invalid_input' },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'demo_mode' },
        { status: 503 }
      );
    }

    const adminSupabase = createAdminSupabaseClient();
    if (!adminSupabase) {
      return NextResponse.json(
        { error: 'server_config' },
        { status: 503 }
      );
    }

    const phone = normalizeTunisianPhone(parsed.data.customer_phone);

    const { data, error } = await adminSupabase
      .from('orders')
      .select(
        `
        order_number,
        status,
        governorate_name,
        city,
        subtotal,
        shipping_fee,
        total,
        created_at,
        updated_at,
        items:order_items(
          product_name_fr,
          product_name_en,
          product_name_ar,
          size,
          color,
          quantity,
          unit_price,
          line_total,
          image_url
        )
      `
      )
      .eq('order_number', parsed.data.order_number)
      .eq('customer_phone', phone)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: 'server_error' }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    return NextResponse.json({ order: data });
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
