import React from 'react';
import { getShippingRates } from '@/lib/data/catalog-service';
import { CheckoutClient } from '@/components/cart/CheckoutClient';

export const dynamic = 'force-dynamic';

export default async function CommandePage() {
  const shippingRates = await getShippingRates(false);
  return <CheckoutClient shippingRates={shippingRates} />;
}
