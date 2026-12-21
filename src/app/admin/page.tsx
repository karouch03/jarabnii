import React from 'react';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  getCategories,
  getDemoOrDbOrders,
  getLooks,
  getProducts,
  getShippingRates,
} from '@/lib/data/catalog-service';
import { AdminDashboardClient } from '@/components/admin/AdminDashboardClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const supabaseConnected = isSupabaseConfigured();
  let userEmail: string | null = null;

  if (supabaseConnected) {
    const supabase = await createServerSupabaseClient();
    const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
    if (!data.user) {
      redirect('/admin/login');
    }
    userEmail = data.user.email ?? null;
  }

  const [products, categories, looks, orders, shippingRates] = await Promise.all([
    getProducts(true),
    getCategories(true),
    getLooks(true),
    getDemoOrDbOrders(),
    getShippingRates(true),
  ]);

  return (
    <AdminDashboardClient
      initialProducts={products}
      initialCategories={categories}
      initialLooks={looks}
      initialOrders={orders}
      initialShippingRates={shippingRates}
      supabaseConnected={supabaseConnected}
      userEmail={userEmail}
    />
  );
}
