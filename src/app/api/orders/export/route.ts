import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { SEED_DEMO_ORDERS } from '@/lib/data/seed-catalog';
import { ordersToCsv } from '@/lib/data/store-utils';
import type { Order } from '@/types/database';

export async function GET() {
  let orders: Order[] = SEED_DEMO_ORDERS;

  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Supabase indisponible' }, { status: 500 });
    }
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      return NextResponse.json({ error: 'Authentification requise' }, { status: 401 });
    }
    const { data, error } = await supabase
      .from('orders')
      .select('*, items:order_items(*)')
      .order('created_at', { ascending: false });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    orders = (data ?? []) as Order[];
  }

  const csv = ordersToCsv(orders);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="jarbnii-commandes-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
