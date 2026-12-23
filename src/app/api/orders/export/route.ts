import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { adminErrorResponse, requireAdmin } from '@/lib/supabase/auth-admin';
import { SEED_DEMO_ORDERS } from '@/lib/data/seed-catalog';
import { ordersToCsv } from '@/lib/data/store-utils';
import type { Order } from '@/types/database';

export async function GET() {
  let orders: Order[] = SEED_DEMO_ORDERS;

  if (isSupabaseConfigured()) {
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
