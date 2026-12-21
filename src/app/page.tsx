import React from 'react';
import { getCategories, getLooks, getProducts } from '@/lib/data/catalog-service';
import { LookHero } from '@/components/look/LookHero';
import { HomeSections } from '@/components/home/HomeSections';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [looks, products, categories] = await Promise.all([
    getLooks(false),
    getProducts(false),
    getCategories(false),
  ]);

  return (
    <>
      <LookHero looks={looks} />
      <HomeSections products={products} categories={categories} />
    </>
  );
}
