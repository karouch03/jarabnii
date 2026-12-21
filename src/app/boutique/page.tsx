import React, { Suspense } from 'react';
import { getCategories, getProducts } from '@/lib/data/catalog-service';
import { CatalogClient } from '@/components/catalog/CatalogClient';

export const dynamic = 'force-dynamic';

export default async function BoutiquePage() {
  const [products, categories] = await Promise.all([
    getProducts(false),
    getCategories(false),
  ]);

  return (
    <Suspense
      fallback={
        <div className="max-w-[1600px] mx-auto px-5 py-16 text-center text-[#62685e]">
          Chargement du catalogue…
        </div>
      }
    >
      <CatalogClient products={products} categories={categories} />
    </Suspense>
  );
}
