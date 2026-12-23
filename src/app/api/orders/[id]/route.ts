import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { adminErrorResponse, requireAdmin } from '@/lib/supabase/auth-admin';

const statusSchema = z.object({
  status: z.enum([
    'new',
    'confirmed',
    'preparing',
    'shipped',
    'delivered',
    'cancelled',
    'returned',
  ]),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Statut invalide' }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ id, status: parsed.data.status, demoMode: true });
  }

  const auth = await requireAdmin();
  if (!auth.ok) {
    return adminErrorResponse(auth);
  }

  const { data, error } = await auth.supabase.rpc('update_order_status_with_stock', {
    p_order_id: id,
    p_new_status: parsed.data.status,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json(data);
}
