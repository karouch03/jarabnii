import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from './server';
import type { AdminProfile } from '@/types/database';

export type AdminAuthResult =
  | {
      ok: true;
      supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>;
      user: { id: string; email?: string | null };
      profile: Pick<AdminProfile, 'id' | 'user_id' | 'email' | 'full_name' | 'role' | 'is_active'>;
    }
  | {
      ok: false;
      status: 401 | 403 | 500;
      error: string;
    };

export async function requireAdmin(): Promise<AdminAuthResult> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, status: 500, error: 'Supabase non disponible' };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, status: 401, error: 'Authentification requise' };
  }

  const { data: profile, error: profileError } = await supabase
    .from('admin_profiles')
    .select('id, user_id, email, full_name, role, is_active')
    .eq('user_id', userData.user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (profileError || !profile) {
    return { ok: false, status: 403, error: 'Accès administrateur requis' };
  }

  return {
    ok: true,
    supabase,
    user: { id: userData.user.id, email: userData.user.email },
    profile,
  };
}

export function adminErrorResponse(result: Extract<AdminAuthResult, { ok: false }>) {
  return NextResponse.json({ error: result.error }, { status: result.status });
}
