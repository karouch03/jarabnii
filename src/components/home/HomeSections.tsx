'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Banknote, RefreshCw, Truck } from 'lucide-react';
import type { Category, Product } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { ProductCard } from '@/components/catalog/ProductCard';
import { ProductQuickView } from '@/components/catalog/ProductQuickView';

const EASE = [0.22, 1, 0.36, 1] as const;

export function HomeSections({
  products,
  categories,
}: {
  products: Product[];
  categories: Category[];
}) {
  const { locale, isRtl, t } = useLanguage();
  const [filterSlug, setFilterSlug] = useState<string>('all');
  const [quickProduct, setQuickProduct] = useState<Product | null>(null);

  const filteredEssentials = useMemo(() => {
    const base =
      filterSlug === 'all'
        ? products
        : products.filter((p) => p.category?.slug === filterSlug);
    return base.slice(0, 8);
  }, [products, filterSlug]);

  const newArrivals = useMemo(
    () => products.filter((p) => p.is_new).slice(0, 4),
    [products]
  );

  const popularProducts = useMemo(
    () => products.filter((p) => p.is_popular).slice(0, 4),
    [products]
  );

  const marqueeItems =
    locale === 'ar'
      ? [
          'JR · كولكسيون 2027',
          'الدفع عند الاستلام',
          'توصيل لـ 24 ولاية',
          'تبديل واسترجاع خلال 7 أيام',
          'جودة عالية وتصميم عصري',
        ]
      : locale === 'en'
        ? [
            'JR · COLLECTION 2027',
            'CASH ON DELIVERY',
            'DELIVERY TO 24 GOVERNORATES',
            '7-DAY EASY EXCHANGE',
            'MINIMALIST TUNISIAN STYLE',
          ]
        : [
            'JR · COLLECTION 2027',
            'PAIEMENT À LA LIVRAISON',
            'LIVRAISON 24 GOUVERNORATS',
            'ÉCHANGE SOUS 7 JOURS',
            'SILHOUETTES MINIMALISTES',
          ];

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <>
      {/* Infinite Luxury Ticker / Marquee Band */}
      <div
        className="jr-marquee bg-[#263a30] text-[#f6f4e9] border-b border-[#1f3028] overflow-hidden select-none"
        dir="ltr"
        aria-hidden="true"
      >
        <div className="jr-marquee-track py-3 text-[11px] font-semibold tracking-[2px] uppercase">
          {[...marqueeItems, ...marqueeItems].map((label, i) => (
            <span key={`${label}-${i}`} className="inline-flex items-center gap-6 mx-6 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-[#9bb19b]" />
              <span>{label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Les Essentiels */}
      <section className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-12 sm:py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, ease: EASE }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
              <span className="eyebrow-dot" />
              <span>{t.home.essentialsEyebrow}</span>
            </div>
            <h2 className="font-editorial font-normal text-[36px] sm:text-[48px] lg:text-[54px] tracking-[-0.04em] leading-[1.05] mt-2 mb-1">
              {t.home.essentialsTitle}
            </h2>
            <p className="text-[#62685e] text-[15px]">{t.home.essentialsDesc}</p>
          </div>

          {/* Animated gliding pill filter */}
          <div className="flex flex-wrap gap-1.5 p-1 rounded-full bg-[#efebe3]/75 border border-[#dedbd3] w-fit">
            {[
              { slug: 'all', label: t.categories.all },
              ...categories.map((cat) => ({
                slug: cat.slug,
                label: pickLocalized(locale, cat.name_fr, cat.name_en, cat.name_ar),
              })),
            ].map((item) => {
              const active = filterSlug === item.slug;
              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => setFilterSlug(item.slug)}
                  className={`relative rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors z-0 ${
                    active ? 'text-white' : 'text-[#242822] hover:text-[#263a30]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="essentials-filter-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#263a30] -z-10 shadow-sm"
                    />
                  )}
                  {item.label}
                </button>
              );
            })}
          </div>
        </motion.div>

        <AnimatePresence mode="popLayout">
          <motion.div
            key={filterSlug}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-5 mt-8"
          >
            {filteredEssentials.map((product, idx) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.45, delay: Math.min(idx * 0.06, 0.3), ease: EASE }}
              >
                <ProductCard product={product} onQuickView={setQuickProduct} />
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.45, ease: EASE }}
          className="mt-10 text-center"
        >
          <Link
            href="/boutique"
            className="group inline-flex items-center gap-2.5 rounded-full border border-[#263a30] text-[#263a30] hover:bg-[#263a30] hover:text-white px-7 py-3 text-[13px] font-semibold transition-all duration-300"
          >
            <span>
              {t.home.viewAll} ({products.length})
            </span>
            <ArrowIcon
              className={`w-4 h-4 transition-transform duration-300 ${
                isRtl ? 'group-hover:-translate-x-1' : 'group-hover:translate-x-1'
              }`}
            />
          </Link>
        </motion.div>
      </section>

      {/* Catégories */}
      <section className="bg-[#f4f1ea] border-y border-[#dedbd3]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-14 sm:py-18">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.55, ease: EASE }}
          >
            <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
              <span className="eyebrow-dot" />
              <span>{t.home.categoriesEyebrow}</span>
            </div>
            <h2 className="font-editorial font-normal text-[34px] sm:text-[46px] tracking-[-0.04em] leading-tight mt-2 mb-8">
              {t.home.categoriesTitle}
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {categories.map((cat, idx) => (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: idx * 0.1, ease: EASE }}
                whileHover={{ y: -5 }}
              >
                <Link
                  href={`/boutique?cat=${cat.slug}`}
                  className="group relative block rounded-[20px] overflow-hidden bg-[#e9e6df] aspect-[4/3] border border-[#dedbd3] shadow-[0_2px_8px_rgba(36,40,34,0.04)] hover:shadow-[0_24px_48px_-22px_rgba(38,58,48,0.4)] transition-shadow duration-500"
                >
                  <img
                    src={cat.image_url ?? '/images/products/tee.webp'}
                    alt={pickLocalized(locale, cat.name_fr, cat.name_en, cat.name_ar)}
                    className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-108"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#19261e]/82 via-[#19261e]/18 to-transparent transition-opacity duration-500 group-hover:opacity-95" />
                  <div className="absolute bottom-5 start-5 end-5 flex items-end justify-between text-[#f6f4e9]">
                    <div>
                      <h3 className="font-editorial text-[30px] leading-none transition-transform duration-500 group-hover:-translate-y-0.5">
                        {pickLocalized(locale, cat.name_fr, cat.name_en, cat.name_ar)}
                      </h3>
                      <p className="text-[12px] text-[#e2e5dd] mt-2 line-clamp-1">
                        {pickLocalized(
                          locale,
                          cat.description_fr,
                          cat.description_en,
                          cat.description_ar
                        )}
                      </p>
                    </div>
                    <span className="w-10 h-10 rounded-full bg-[#faf9f6] text-[#263a30] grid place-items-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:translate-x-1">
                      <ArrowIcon className="w-4 h-4" />
                    </span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Nouveautés */}
      {newArrivals.length > 0 && (
        <section className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-14 sm:py-16">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.55, ease: EASE }}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8"
          >
            <div>
              <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
                <span className="eyebrow-dot" />
                <span>{t.home.newEyebrow}</span>
              </div>
              <h2 className="font-editorial font-normal text-[34px] sm:text-[46px] tracking-[-0.04em] leading-tight mt-2">
                {t.home.newTitle}
              </h2>
              <p className="text-[#62685e] text-[14px] sm:text-[15px] mt-1">{t.home.newDesc}</p>
            </div>
            <Link
              href="/boutique?sort=newest"
              className="text-[13px] font-semibold text-[#405747] underline underline-offset-4 hover:text-[#263a30] self-start sm:self-auto"
            >
              {t.home.viewAll}
            </Link>
          </motion.div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-5">
            {newArrivals.map((product, idx) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: idx * 0.07, ease: EASE }}
              >
                <ProductCard product={product} onQuickView={setQuickProduct} />
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* Produits populaires */}
      {popularProducts.length > 0 && (
        <section className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] pb-16">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.55, ease: EASE }}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8"
          >
            <div>
              <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
                <span className="eyebrow-dot" />
                <span>{t.home.popularEyebrow}</span>
              </div>
              <h2 className="font-editorial font-normal text-[34px] sm:text-[46px] tracking-[-0.04em] leading-tight mt-2">
                {t.home.popularTitle}
              </h2>
              <p className="text-[#62685e] text-[14px] sm:text-[15px] mt-1">{t.home.popularDesc}</p>
            </div>
            <Link
              href="/boutique?sort=popular"
              className="text-[13px] font-semibold text-[#405747] underline underline-offset-4 hover:text-[#263a30] self-start sm:self-auto"
            >
              {t.home.viewAll}
            </Link>
          </motion.div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-5">
            {popularProducts.map((product, idx) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: idx * 0.07, ease: EASE }}
              >
                <ProductCard product={product} onQuickView={setQuickProduct} />
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* Trust Strip — interactive cards */}
      <section className="border-t border-[#dedbd3] bg-[#faf9f6]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-12 grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { icon: Banknote, title: t.home.trust.codTitle, desc: t.home.trust.codDesc },
            { icon: Truck, title: t.home.trust.shipTitle, desc: t.home.trust.shipDesc },
            { icon: RefreshCw, title: t.home.trust.exchangeTitle, desc: t.home.trust.exchangeDesc },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: EASE }}
                whileHover={{ y: -3 }}
                className="flex items-start gap-4 rounded-2xl border border-[#e6e3da] bg-[#f4f1ea]/55 hover:bg-[#f4f1ea] p-5 transition-colors"
              >
                <div className="w-11 h-11 rounded-full bg-[#263a30] text-[#f6f4e9] grid place-items-center shrink-0 shadow-sm">
                  <Icon className="w-5 h-5" strokeWidth={1.6} />
                </div>
                <div>
                  <h3 className="text-[14px] font-bold text-[#242822]">{item.title}</h3>
                  <p className="text-[13px] text-[#62685e] mt-1 leading-relaxed">{item.desc}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Deep Forest Editorial About Band */}
      <section className="relative overflow-hidden bg-[#263a30] text-[#f6f4e9]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -end-24 w-[420px] h-[420px] rounded-full bg-[radial-gradient(circle,rgba(155,177,155,0.2)_0%,transparent_70%)] blur-2xl"
        />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="relative max-w-[1600px] mx-auto px-5 sm:px-[5.1%] py-14 sm:py-16 flex flex-col md:flex-row justify-between md:items-center gap-8"
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.8px] uppercase text-[#c7d4c7]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#9bb19b]" />
              <span>{t.home.aboutEyebrow}</span>
            </div>
            <h2 className="font-editorial font-normal text-[38px] sm:text-[52px] tracking-[-0.04em] leading-none mt-3">
              {t.home.aboutTitle}
            </h2>
          </div>
          <div className="max-w-[560px] space-y-5">
            <p className="text-[#e1e4dc] text-[15px] leading-relaxed">{t.home.aboutDesc}</p>
            <Link
              href="/a-propos"
              className="group inline-flex items-center gap-2.5 rounded-full bg-[#f6f4e9] hover:bg-white text-[#263a30] px-6 py-3 text-[13px] font-semibold transition-all duration-300"
            >
              <span>{t.home.aboutCta}</span>
              <ArrowIcon
                className={`w-4 h-4 transition-transform duration-300 ${
                  isRtl ? 'group-hover:-translate-x-1' : 'group-hover:translate-x-1'
                }`}
              />
            </Link>
          </div>
        </motion.div>
      </section>

      <ProductQuickView product={quickProduct} onClose={() => setQuickProduct(null)} />
    </>
  );
}
