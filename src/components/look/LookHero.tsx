'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Look, Product } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { formatTND, getPrimaryImage } from '@/lib/data/store-utils';
import { LookRenderer } from './LookRenderer';
import { ProductQuickView } from '@/components/catalog/ProductQuickView';

export function LookHero({ looks }: { looks: Look[] }) {
  const { locale, isRtl, t } = useLanguage();
  const { addItemsBulk, showToast } = useCart();
  const [index, setIndex] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  if (!looks.length) return null;
  const activeLook = looks[index];
  const items = activeLook.items ?? [];
  const totalCount = String(looks.length).padStart(2, '0');
  const currentNum = String(index + 1).padStart(2, '0');

  const lookName = pickLocalized(
    locale,
    activeLook.name_fr,
    activeLook.name_en,
    activeLook.name_ar
  );

  const lookTotal = items.reduce((sum, item) => sum + (item.product?.price ?? 0), 0);

  const go = (delta: number) => {
    setIndex((prev) => (prev + delta + looks.length) % looks.length);
  };

  const handleAddFullLook = () => {
    const bulk = items
      .map((item) => {
        const p = item.product;
        if (!p) return null;
        const variants = (p.variants ?? []).filter((v) => v.is_active && v.stock > 0);
        if (!variants.length) return null;
        const preferred =
          variants.find(
            (v) =>
              (!item.default_size || v.size === item.default_size) &&
              (!item.default_color || v.color === item.default_color)
          ) ??
          variants.find((v) => v.size === item.default_size) ??
          variants[0];
        return {
          productId: p.id,
          slug: p.slug,
          sku: preferred.sku,
          variantId: preferred.id,
          name_fr: p.name_fr,
          name_en: p.name_en,
          name_ar: p.name_ar,
          image_url: getPrimaryImage(p),
          size: preferred.size,
          color: preferred.color,
          color_hex: preferred.color_hex,
          unit_price: preferred.price_override ?? p.price,
          max_stock: preferred.stock,
          quantity: 1,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (bulk.length > 0) {
      const added = addItemsBulk(bulk, true);
      showToast(added > 0 ? t.lookStudio.addedFullLook : t.product.outOfStock);
    }
  };

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <>
      <section className="bg-[#efebe3] border-b border-[#dedbd3]">
        <div className="max-w-[1800px] mx-auto grid grid-cols-1 md:grid-cols-[32%_40%_28%] md:min-h-[540px] md:h-[clamp(520px,43vw,660px)] overflow-hidden">
          {/* Left Editorial Intro */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="px-5 py-7 sm:py-10 md:py-0 md:ps-[12%] md:pe-6 flex flex-col items-start justify-center relative z-10"
          >
            <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
              <span className="eyebrow-dot" />
              <span>{t.hero.edition}</span>
            </div>

            <h1 className="font-editorial font-normal text-[44px] sm:text-[56px] lg:text-[clamp(52px,5vw,82px)] leading-[0.98] tracking-[-0.04em] text-[#242822] mt-5 mb-4">
              {t.hero.titleStart}
              <br />
              {t.hero.titleAccent ? `${t.hero.titleAccent} ` : ''}
              <em className="font-normal italic text-[#405747]">{t.hero.titleItalic}</em>
            </h1>

            <p className="text-[#50574d] text-[14px] sm:text-[15px] lg:text-[clamp(14px,1.15vw,17px)] leading-[1.55] max-w-[330px] mb-6">
              {t.hero.subtitle}
            </p>

            <div className="flex flex-row md:flex-col items-center md:items-start gap-4 md:gap-3.5">
              <Link
                href="/boutique"
                className="inline-flex items-center justify-center gap-3 bg-[#263a30] hover:bg-[#3b5544] text-white rounded-full px-5 py-3 sm:px-6 sm:py-3.5 text-[13px] sm:text-[14px] font-semibold transition-all hover:-translate-y-[1px]"
              >
                <span>{t.hero.discover}</span>
                <ArrowIcon className="w-4 h-4" strokeWidth={2} />
              </Link>
              <Link
                href="/look"
                className="text-[13px] font-semibold text-[#405747] underline underline-offset-4 hover:text-[#263a30] transition-colors"
              >
                {t.hero.explore}
              </Link>
            </div>
          </motion.div>

          {/* Center Look Stage */}
          <div className="relative flex items-center justify-center h-[460px] sm:h-[520px] md:h-full bg-[linear-gradient(180deg,#e5e1dc,#f1efeb)] overflow-hidden">
            <LookRenderer
              look={activeLook}
              mode="photo"
              locale={locale}
              onSelectItem={(item) => item.product && setSelectedProduct(item.product)}
            />

            <span className="absolute top-4 start-4 border border-[#bcb9b0] bg-[#faf9f6]/85 backdrop-blur-sm rounded-full px-3 py-1.5 text-[10px] tracking-[1.3px] font-bold text-[#242822]">
              {activeLook.code}
            </span>

            <div className="absolute bottom-4 start-4 flex items-center gap-2 bg-[#faf9f6]/92 backdrop-blur-sm border border-[#ddd9d1] rounded-full p-1.5 shadow-sm" dir="ltr">
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label={t.hero.prevLook}
                className="w-7 h-7 rounded-full grid place-items-center bg-[#e9e7df] hover:bg-[#dcd8ce] text-[#242822] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-bold tracking-[1px] px-1 text-[#242822] tabular-nums">
                {currentNum} / {totalCount}
              </span>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label={t.hero.nextLook}
                className="w-7 h-7 rounded-full grid place-items-center bg-[#e9e7df] hover:bg-[#dcd8ce] text-[#242822] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Look Panel */}
          <aside className="bg-[#f4f1ea] px-5 py-6 md:px-6 lg:px-9 flex flex-col justify-center">
            <div className="flex items-center justify-between mb-1.5">
              <span className="inline-flex items-center gap-2 text-[9px] font-bold tracking-[1.5px] uppercase text-[#405747]">
                <span className="eyebrow-dot" />
                <span>{t.hero.lookLabel}</span>
              </span>
              <span className="text-[11px] text-[#777b70] tabular-nums" dir="ltr">
                {currentNum} / {totalCount}
              </span>
            </div>

            <h2 className="font-editorial font-normal text-[28px] lg:text-[34px] leading-tight tracking-[-0.5px] text-[#242822]">
              {lookName}
            </h2>
            <p className="text-[13px] text-[#64695e] leading-snug mt-1 mb-4">
              {t.hero.lookDesc}
            </p>

            <div className="grid grid-cols-3 md:grid-cols-1 gap-2">
              {items.map((item) => {
                const p = item.product;
                if (!p) return null;
                const pName = pickLocalized(locale, p.name_fr, p.name_en, p.name_ar);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedProduct(p)}
                    className="group bg-[#faf9f6] border border-[#dedbd2] hover:border-[#536e57] rounded-[12px] flex flex-col md:flex-row items-start md:items-center gap-2 md:gap-2.5 p-2 text-start w-full transition-colors"
                  >
                    <img
                      src={getPrimaryImage(p)}
                      alt={pName}
                      className="w-full h-[68px] md:w-[46px] md:h-[52px] rounded-[7px] object-cover bg-[#e5e1d9] shrink-0"
                    />
                    <span className="flex-1 min-w-0 w-full">
                      <span className="block text-[11px] md:text-[13px] font-bold text-[#242822] leading-tight truncate">
                        {pName}
                      </span>
                      <span className="block text-[10px] md:text-[11px] text-[#656b60] mt-1">
                        {formatTND(p.price)}
                      </span>
                    </span>
                    <span className="hidden md:grid w-6 h-6 rounded-full border border-[#d6d8ce] group-hover:bg-[#263a30] group-hover:text-white group-hover:border-[#263a30] place-items-center shrink-0 transition-colors">
                      <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[13px] mt-4 mb-2.5 text-[#50574d]">
              <span>{t.hero.lookTotal}</span>
              <strong className="text-[#242822] text-[14px]">{formatTND(lookTotal)}</strong>
            </div>

            <button
              type="button"
              onClick={handleAddFullLook}
              className="w-full rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white py-3 text-[13px] font-semibold transition-colors"
            >
              {t.hero.addLook}
            </button>
          </aside>
        </div>
      </section>

      <ProductQuickView
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </>
  );
}
