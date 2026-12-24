'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Look, Product } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { formatTND, getPrimaryImage } from '@/lib/data/store-utils';
import { LookRenderer } from './LookRenderer';
import { ProductQuickView } from '@/components/catalog/ProductQuickView';

const EASE = [0.22, 1, 0.36, 1] as const;

function getLookPhoto(look: Look): string {
  return (
    look.media?.find((m) => m.mode === 'photo' && m.is_primary)?.media_url ??
    look.media?.find((m) => m.mode === 'photo')?.media_url ??
    look.media?.[0]?.media_url ??
    '/images/looks/black.webp'
  );
}

/**
 * Shortest circular offset from `activeIndex` to `targetIndex`.
 * e.g. for 4 looks and active=0: 0→0, 1→+1, 2→±2, 3→-1.
 */
function getCircularOffset(targetIndex: number, activeIndex: number, total: number): number {
  let diff = targetIndex - activeIndex;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

export function LookHero({ looks }: { looks: Look[] }) {
  const { locale, isRtl, t } = useLanguage();
  const { addItemsBulk, showToast } = useCart();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  if (!looks.length) return null;
  const total = looks.length;
  const activeLook = looks[index];
  const items = activeLook.items ?? [];
  const totalCount = String(total).padStart(2, '0');
  const currentNum = String(index + 1).padStart(2, '0');
  const progressPct = ((index + 1) / total) * 100;

  const lookName = pickLocalized(
    locale,
    activeLook.name_fr,
    activeLook.name_en,
    activeLook.name_ar
  );

  const lookTotal = items.reduce((sum, item) => sum + (item.product?.price ?? 0), 0);

  const go = (delta: number) => {
    setDirection(delta >= 0 ? 1 : -1);
    setIndex((prev) => (prev + delta + total) % total);
  };

  const goTo = (targetIdx: number) => {
    if (targetIdx === index) return;
    const offset = getCircularOffset(targetIdx, index, total);
    setDirection(offset >= 0 ? 1 : -1);
    setIndex(targetIdx);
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
      <section className="relative bg-[#efebe3] border-b border-[#dedbd3] overflow-hidden">
        {/* Soft editorial ambient lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 start-[18%] w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(89,119,89,0.11)_0%,transparent_70%)] blur-2xl"
        />

        <div className="max-w-[1800px] mx-auto grid grid-cols-1 md:grid-cols-[29%_44%_27%] md:min-h-[580px] md:h-[clamp(560px,46vw,700px)] relative">
          {/* Left Editorial Intro */}
          <div className="px-5 py-8 sm:py-11 md:py-0 md:ps-[11%] md:pe-5 flex flex-col items-start justify-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="inline-flex items-center gap-2.5 text-[10px] font-bold tracking-[1.6px] uppercase text-[#405747]"
            >
              <span className="eyebrow-dot" />
              <span>{t.hero.edition}</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.08, ease: EASE }}
              className="font-editorial font-normal text-[44px] sm:text-[54px] lg:text-[clamp(50px,4.8vw,82px)] leading-[0.96] tracking-[-0.04em] text-[#242822] mt-5 mb-4"
            >
              {t.hero.titleStart}
              <br />
              {t.hero.titleAccent ? `${t.hero.titleAccent} ` : ''}
              <motion.em
                initial={{ opacity: 0, x: isRtl ? 14 : -14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.75, delay: 0.2, ease: EASE }}
                className="font-normal italic text-[#405747] inline-block"
              >
                {t.hero.titleItalic}
              </motion.em>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.22, ease: EASE }}
              className="text-[#50574d] text-[14px] sm:text-[15px] leading-[1.6] max-w-[310px] mb-7"
            >
              {t.hero.subtitle}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.32, ease: EASE }}
              className="flex flex-row md:flex-col items-center md:items-start gap-4 md:gap-3.5"
            >
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/boutique"
                  className="btn-sheen group inline-flex items-center justify-center gap-3 bg-[#263a30] hover:bg-[#3b5544] text-white rounded-full px-6 py-3.5 text-[13px] sm:text-[14px] font-semibold shadow-[0_14px_30px_-14px_rgba(38,58,48,0.55)] transition-colors"
                >
                  <span>{t.hero.discover}</span>
                  <ArrowIcon
                    className={`w-4 h-4 transition-transform duration-300 ${
                      isRtl ? 'group-hover:-translate-x-1' : 'group-hover:translate-x-1'
                    }`}
                    strokeWidth={2}
                  />
                </Link>
              </motion.div>
              <Link
                href="/look"
                className="text-[13px] font-semibold text-[#405747] underline underline-offset-4 hover:text-[#263a30] transition-colors"
              >
                {t.hero.explore}
              </Link>
            </motion.div>
          </div>

          {/* Center 3D Side-by-Side Coverflow Runway Stage */}
          <div
            className="relative flex items-center justify-center h-[500px] sm:h-[560px] md:h-full bg-[linear-gradient(180deg,#e4e0da_0%,#eeebe5_55%,#f6f4ef_100%)] overflow-hidden"
            dir="ltr"
          >
            {/* Runway radial spotlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-[6%] mx-auto w-[78%] h-[82%] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.72)_0%,transparent_70%)]"
            />

            {/* 3D Perspective Stage */}
            <div
              className="relative w-full h-full flex items-center justify-center"
              style={{ perspective: '1250px', transformStyle: 'preserve-3d' }}
            >
              {looks.map((look, lookIdx) => {
                const offset = getCircularOffset(lookIdx, index, total);
                const absOffset = Math.abs(offset);
                const isCenter = offset === 0;

                // Keep only center, immediate neighbors (±1), and far hidden exit (±2)
                const clamped = offset < -2 ? -2 : offset > 2 ? 2 : offset;
                const isVisible = total === 1 ? isCenter : absOffset <= 1;

                // When only 2 looks exist, push the inactive look neatly to the right/left
                const visualOffset =
                  total === 2 && !isCenter ? (offset === 1 ? 1 : -1) : clamped;

                const targetX =
                  visualOffset === 0 ? '0%' : visualOffset === -1 ? '-64%' : visualOffset === 1 ? '64%' : visualOffset < 0 ? '-115%' : '115%';
                const targetScale = isCenter ? 1 : absOffset === 1 ? 0.78 : 0.62;
                const targetRotateY = isCenter ? 0 : visualOffset < 0 ? 22 : -22;
                const targetOpacity = isCenter ? 1 : absOffset === 1 ? 0.74 : 0;
                const targetZ = isCenter ? 30 : absOffset === 1 ? 15 : 5;

                const cardLabel = pickLocalized(locale, look.name_fr, look.name_en, look.name_ar);

                return (
                  <motion.div
                    key={look.id}
                    initial={false}
                    animate={{
                      x: targetX,
                      scale: targetScale,
                      rotateY: targetRotateY,
                      opacity: targetOpacity,
                      zIndex: targetZ,
                      filter: isCenter ? 'blur(0px)' : 'blur(1.2px)',
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 240,
                      damping: 26,
                      mass: 0.9,
                    }}
                    style={{
                      transformStyle: 'preserve-3d',
                      pointerEvents: isVisible ? 'auto' : 'none',
                    }}
                    drag={isCenter && total > 1 ? 'x' : false}
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.18}
                    onDragEnd={(_, info) => {
                      if (info.offset.x < -55 || info.velocity.x < -350) go(1);
                      else if (info.offset.x > 55 || info.velocity.x > 350) go(-1);
                    }}
                    onClick={() => {
                      if (!isCenter) goTo(lookIdx);
                    }}
                    className={`absolute rounded-[24px] overflow-hidden border transition-shadow duration-500 ${
                      isCenter
                        ? 'w-[70%] sm:w-[62%] h-[82%] bg-[linear-gradient(180deg,#f5f3ee,#ece9e1)] border-white/80 shadow-[0_32px_70px_-24px_rgba(38,58,48,0.42)] cursor-grab active:cursor-grabbing'
                        : 'w-[60%] sm:w-[52%] h-[72%] bg-[#e9e6df] border-[#d7d3c8]/70 shadow-[0_18px_40px_-22px_rgba(36,40,34,0.32)] cursor-pointer hover:opacity-95'
                    }`}
                  >
                    {isCenter ? (
                      <LookRenderer
                        look={look}
                        mode="photo"
                        locale={locale}
                        onSelectItem={(item) => item.product && setSelectedProduct(item.product)}
                      />
                    ) : (
                      <>
                        <img
                          src={getLookPhoto(look)}
                          alt={cardLabel}
                          draggable={false}
                          className="w-full h-full object-cover object-top select-none"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1f2c24]/60 via-transparent to-transparent" />
                        <span className="absolute bottom-3 start-3 end-3 text-[11px] font-semibold tracking-[0.6px] text-[#faf9f6] truncate">
                          {look.code} · {cardLabel}
                        </span>
                      </>
                    )}

                    {/* Floating look code pill on active center card */}
                    {isCenter && (
                      <motion.span
                        key={look.code}
                        initial={{ opacity: 0, scale: 0.9, y: -6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ duration: 0.35, ease: EASE }}
                        className="absolute top-3.5 start-3.5 border border-[#bcb9b0]/70 bg-[#faf9f6]/90 backdrop-blur-md rounded-full px-3 py-1 text-[10px] tracking-[1.4px] font-bold text-[#242822] shadow-sm z-20"
                      >
                        {look.code}
                      </motion.span>
                    )}
                  </motion.div>
                );
              })}
            </div>

            {/* Bottom Controls: Prev / Dots / Next + Progress Bar */}
            {total > 1 && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2">
                <div className="flex items-center gap-2 bg-[#faf9f6]/92 backdrop-blur-md border border-[#ddd9d1] rounded-full px-2 py-1.5 shadow-[0_12px_30px_-12px_rgba(36,40,34,0.34)]">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.86 }}
                    onClick={() => go(-1)}
                    aria-label={t.hero.prevLook}
                    className="w-7 h-7 rounded-full grid place-items-center bg-[#e9e7df] hover:bg-[#263a30] hover:text-white text-[#242822] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </motion.button>

                  <div className="flex items-center gap-1.5 px-1">
                    {looks.map((l, i) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => goTo(i)}
                        aria-label={l.code}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          i === index
                            ? 'w-5 bg-[#263a30]'
                            : 'w-1.5 bg-[#c2beb2] hover:bg-[#7f8a7c]'
                        }`}
                      />
                    ))}
                  </div>

                  <span className="text-[11px] font-bold tracking-[1px] px-1 text-[#242822] tabular-nums">
                    {currentNum}/{totalCount}
                  </span>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.86 }}
                    onClick={() => go(1)}
                    aria-label={t.hero.nextLook}
                    className="w-7 h-7 rounded-full grid place-items-center bg-[#e9e7df] hover:bg-[#263a30] hover:text-white text-[#242822] transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </motion.button>
                </div>

                <div className="w-36 h-[2.5px] rounded-full bg-[#d7d3c8]/80 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-[#263a30]"
                    initial={false}
                    animate={{ width: `${progressPct}%` }}
                    transition={{ duration: 0.45, ease: EASE }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right Look Panel */}
          <aside className="bg-[#f4f1ea] px-5 py-6 md:px-6 lg:px-8 flex flex-col justify-center relative z-10 border-s border-[#dedbd3]/60">
            <div className="flex items-center justify-between mb-1.5">
              <span className="inline-flex items-center gap-2 text-[9px] font-bold tracking-[1.5px] uppercase text-[#405747]">
                <span className="eyebrow-dot" />
                <span>{t.hero.lookLabel}</span>
              </span>
              <span className="text-[11px] text-[#777b70] tabular-nums" dir="ltr">
                {currentNum} / {totalCount}
              </span>
            </div>

            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={activeLook.id}
                custom={direction}
                initial={{ opacity: 0, x: direction * 22 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -18 }}
                transition={{ duration: 0.34, ease: EASE }}
              >
                <h2 className="font-editorial font-normal text-[28px] lg:text-[34px] leading-tight tracking-[-0.5px] text-[#242822]">
                  {lookName}
                </h2>
                <p className="text-[13px] text-[#64695e] leading-snug mt-1 mb-4">
                  {t.hero.lookDesc}
                </p>

                <div className="grid grid-cols-3 md:grid-cols-1 gap-2.5">
                  {items.map((item, idx) => {
                    const p = item.product;
                    if (!p) return null;
                    const pName = pickLocalized(locale, p.name_fr, p.name_en, p.name_ar);
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.34, delay: idx * 0.06, ease: EASE }}
                        whileHover={{ y: -2, scale: 1.01 }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => setSelectedProduct(p)}
                        className="group bg-[#faf9f6] border border-[#dedbd2] hover:border-[#263a30]/60 rounded-[14px] flex flex-col md:flex-row items-start md:items-center gap-2 md:gap-3 p-2.5 text-start w-full shadow-[0_1px_2px_rgba(36,40,34,0.03)] hover:shadow-[0_12px_26px_-14px_rgba(38,58,48,0.28)] transition-all"
                      >
                        <img
                          src={getPrimaryImage(p)}
                          alt={pName}
                          className="w-full h-[68px] md:w-[48px] md:h-[54px] rounded-[9px] object-cover bg-[#e5e1d9] shrink-0 transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="flex-1 min-w-0 w-full">
                          <span className="block text-[11px] md:text-[13px] font-bold text-[#242822] leading-tight truncate">
                            {pName}
                          </span>
                          <span className="block text-[10px] md:text-[11px] text-[#656b60] mt-1 tabular-nums">
                            {formatTND(p.price)}
                          </span>
                        </span>
                        <span className="hidden md:grid w-7 h-7 rounded-full border border-[#d6d8ce] group-hover:bg-[#263a30] group-hover:text-white group-hover:border-[#263a30] group-hover:rotate-90 place-items-center shrink-0 transition-all duration-300">
                          <Plus className="w-3.5 h-3.5" strokeWidth={1.9} />
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-between text-[13px] mt-4 mb-2.5 text-[#50574d]">
              <span>{t.hero.lookTotal}</span>
              <strong className="text-[#242822] text-[15px] tabular-nums">
                {formatTND(lookTotal)}
              </strong>
            </div>

            <motion.button
              type="button"
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.975 }}
              onClick={handleAddFullLook}
              className="btn-sheen w-full rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white py-3.5 text-[13px] font-semibold shadow-[0_12px_26px_-14px_rgba(38,58,48,0.6)] transition-colors"
            >
              {t.hero.addLook}
            </motion.button>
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
