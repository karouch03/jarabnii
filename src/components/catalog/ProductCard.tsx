'use client';

import React from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import type { Product } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatTND, getPrimaryImage, getTotalStock } from '@/lib/data/store-utils';

export function ProductCard({
  product,
  onQuickView,
}: {
  product: Product;
  onQuickView?: (product: Product) => void;
}) {
  const { locale, t } = useLanguage();
  const title = pickLocalized(locale, product.name_fr, product.name_en, product.name_ar);
  const catName = product.category
    ? pickLocalized(
        locale,
        product.category.name_fr,
        product.category.name_en,
        product.category.name_ar
      )
    : '';
  const totalStock = getTotalStock(product);
  const hasPromo = Boolean(product.compare_at_price && product.compare_at_price > product.price);
  const image = getPrimaryImage(product);

  return (
    <article className="min-w-0 group flex flex-col">
      <div className="relative h-[230px] sm:h-[290px] lg:h-[340px] rounded-[13px] overflow-hidden bg-[#e9e6df]">
        <Link href={`/boutique/${product.slug}`} className="block w-full h-full">
          <img
            src={image}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.045]"
          />
        </Link>

        <div className="absolute top-3 start-3 flex items-center gap-1.5 pointer-events-none">
          <span className="bg-[#faf9f6] text-[#242822] rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.8px] shadow-sm">
            JARBNII
          </span>
          {hasPromo && (
            <span className="bg-[#263a30] text-[#f6f4e9] rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.8px]">
              {t.catalog.sale}
            </span>
          )}
          {!hasPromo && product.is_new && (
            <span className="bg-[#e6ece4] text-[#263a30] rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.8px]">
              {t.catalog.newBadge}
            </span>
          )}
        </div>

        {totalStock <= 0 ? (
          <span className="absolute bottom-3 start-3 rounded-full bg-[#242822]/85 text-white px-2.5 py-1 text-[10px] font-semibold">
            {t.catalog.outOfStock}
          </span>
        ) : (
          onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              aria-label={`${t.catalog.quickAdd} — ${title}`}
              className="absolute bottom-3 end-3 w-8 h-8 rounded-full bg-[#faf9f6] hover:bg-[#263a30] text-[#242822] hover:text-white grid place-items-center shadow-md transition-colors"
            >
              <Plus className="w-4 h-4" strokeWidth={2} />
            </button>
          )
        )}
      </div>

      <Link href={`/boutique/${product.slug}`} className="mt-3 block">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2">
          <h3 className="text-[14px] sm:text-[15px] font-bold text-[#242822] group-hover:text-[#263a30] transition-colors truncate">
            {title}
          </h3>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-[14px] font-semibold text-[#242822]">
              {formatTND(product.price)}
            </span>
            {hasPromo && product.compare_at_price && (
              <span className="text-[12px] text-[#7c7f77] line-through">
                {formatTND(product.compare_at_price)}
              </span>
            )}
          </div>
        </div>
        <p className="text-[12px] text-[#71766d] mt-1">{catName}</p>
      </Link>
    </article>
  );
}
