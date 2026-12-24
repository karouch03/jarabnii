'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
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
  const primaryImage = getPrimaryImage(product);

  const sortedImages = (product.images ?? [])
    .slice()
    .sort((a, b) =>
      a.is_primary === b.is_primary ? a.sort_order - b.sort_order : a.is_primary ? -1 : 1
    );
  const secondaryImage = sortedImages.find((im) => im.url !== primaryImage)?.url;

  const colorSwatches = Array.from(
    new Map(
      (product.variants ?? [])
        .filter((v) => v.is_active)
        .map((v) => [v.color, v.color_hex || '#263a30'])
    ).entries()
  ).slice(0, 5);

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className="min-w-0 group flex flex-col"
    >
      <div className="relative h-[230px] sm:h-[290px] lg:h-[340px] rounded-[16px] overflow-hidden bg-[#e9e6df] shadow-[0_1px_2px_rgba(36,40,34,0.04)] group-hover:shadow-[0_18px_40px_-18px_rgba(38,58,48,0.28)] transition-shadow duration-500">
        <Link href={`/boutique/${product.slug}`} className="block relative w-full h-full">
          <img
            src={primaryImage}
            alt={title}
            loading="lazy"
            className={`w-full h-full object-cover transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              secondaryImage
                ? 'group-hover:opacity-0 group-hover:scale-[1.06]'
                : 'group-hover:scale-[1.06]'
            }`}
          />
          {secondaryImage && (
            <img
              src={secondaryImage}
              alt={title}
              loading="lazy"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-0 scale-[1.04] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100 group-hover:scale-100"
            />
          )}
        </Link>

        {/* Top badges */}
        <div className="absolute top-3 start-3 flex items-center gap-1.5 pointer-events-none">
          <span className="bg-[#faf9f6]/92 backdrop-blur-sm text-[#242822] rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.8px] shadow-sm">
            JR
          </span>
          {hasPromo && (
            <span className="bg-[#263a30] text-[#f6f4e9] rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.8px] shadow-sm">
              {t.catalog.sale}
            </span>
          )}
          {!hasPromo && product.is_new && (
            <span className="bg-[#e6ece4]/95 backdrop-blur-sm text-[#263a30] rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.8px]">
              {t.catalog.newBadge}
            </span>
          )}
        </div>

        {/* Bottom quick action */}
        {totalStock <= 0 ? (
          <span className="absolute bottom-3 start-3 rounded-full bg-[#242822]/85 backdrop-blur-sm text-white px-2.5 py-1 text-[10px] font-semibold">
            {t.catalog.outOfStock}
          </span>
        ) : (
          onQuickView && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => onQuickView(product)}
              aria-label={`${t.catalog.quickAdd} — ${title}`}
              className="absolute bottom-3 end-3 h-9 px-2.5 sm:w-9 sm:px-0 sm:group-hover:w-auto sm:group-hover:px-3.5 rounded-full bg-[#faf9f6]/95 hover:bg-[#263a30] backdrop-blur-md text-[#242822] hover:text-white inline-flex items-center justify-center gap-1.5 shadow-[0_8px_20px_-6px_rgba(38,58,48,0.28)] transition-all duration-300"
            >
              <Plus className="w-4 h-4 shrink-0" strokeWidth={2} />
              <span className="hidden sm:group-hover:inline text-[11px] font-semibold whitespace-nowrap">
                {t.catalog.quickAdd}
              </span>
            </motion.button>
          )
        )}
      </div>

      <Link href={`/boutique/${product.slug}`} className="mt-3 block">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2">
          <h3 className="text-[14px] sm:text-[15px] font-bold text-[#242822] group-hover:text-[#263a30] transition-colors truncate">
            {title}
          </h3>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-[14px] font-semibold text-[#242822] tabular-nums">
              {formatTND(product.price)}
            </span>
            {hasPromo && product.compare_at_price && (
              <span className="text-[12px] text-[#7c7f77] line-through tabular-nums">
                {formatTND(product.compare_at_price)}
              </span>
            )}
          </div>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <p className="text-[12px] text-[#71766d] truncate">{catName}</p>
          {colorSwatches.length > 1 && (
            <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
              {colorSwatches.map(([colName, hex]) => (
                <span
                  key={colName}
                  title={colName}
                  className="w-2.5 h-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          )}
        </div>
      </Link>
    </motion.article>
  );
}
