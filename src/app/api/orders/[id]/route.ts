import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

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

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase indisponible' }, { status: 500 });
  }
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return NextResponse.json({ error: 'Authentification requise' }, { status: 401 });
  }

  const { data, error } = await supabase.rpc('update_order_status_with_stock', {
    p_order_id: id,
    p_new_status: parsed.data.status,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json(data);
}
