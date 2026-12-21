export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      anonKey &&
      !url.includes('votre-projet') &&
      !anonKey.includes('votre-cle') &&
      url.startsWith('http')
  );
}

export function isSupabaseAdminConfigured(): boolean {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(
    isSupabaseConfigured() &&
      serviceKey &&
      !serviceKey.includes('votre-cle')
  );
}

export function getStockDeductionMode(): 'on_create' | 'on_confirm' {
  return process.env.STOCK_DEDUCTION_MODE === 'on_confirm'
    ? 'on_confirm'
    : 'on_create';
}
