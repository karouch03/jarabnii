'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Banknote, RefreshCw, Truck } from 'lucide-react';
import type { Category, Product } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { ProductCard } from '@/components/catalog/ProductCard';
import { ProductQuickView } from '@/components/catalog/ProductQuickView';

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

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <>
      {/* Les Essentiels (Matching Jarbnii_Prototype.html) */}
      <section className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-11 sm:py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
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

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFilterSlug('all')}
              className={`rounded-full px-4 py-2 text-[13px] font-medium border transition-colors ${
                filterSlug === 'all'
                  ? 'bg-[#263a30] border-[#263a30] text-white'
                  : 'border-[#d9d7cd] text-[#242822] hover:border-[#263a30]'
              }`}
            >
              {t.categories.all}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilterSlug(cat.slug)}
                className={`rounded-full px-4 py-2 text-[13px] font-medium border transition-colors ${
                  filterSlug === cat.slug
                    ? 'bg-[#263a30] border-[#263a30] text-white'
                    : 'border-[#d9d7cd] text-[#242822] hover:border-[#263a30]'
                }`}
              >
                {pickLocalized(locale, cat.name_fr, cat.name_en, cat.name_ar)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-5 mt-7">
          {filteredEssentials.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onQuickView={setQuickProduct}
            />
          ))}
        </div>

        <div className="mt-9 text-center">
          <Link
            href="/boutique"
            className="inline-flex items-center gap-2.5 rounded-full border border-[#263a30] text-[#263a30] hover:bg-[#263a30] hover:text-white px-7 py-3 text-[13px] font-semibold transition-colors"
          >
            <span>{t.home.viewAll} ({products.length})</span>
            <ArrowIcon className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Catégories */}
      <section className="bg-[#f4f1ea] border-y border-[#dedbd3]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-12 sm:py-16">
          <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
            <span className="eyebrow-dot" />
            <span>{t.home.categoriesEyebrow}</span>
          </div>
          <h2 className="font-editorial font-normal text-[34px] sm:text-[46px] tracking-[-0.04em] leading-tight mt-2 mb-7">
            {t.home.categoriesTitle}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {categories.map((cat, idx) => (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
              >
                <Link
                  href={`/boutique?cat=${cat.slug}`}
                  className="group relative block rounded-2xl overflow-hidden bg-[#e9e6df] aspect-[4/3] border border-[#dedbd3]"
                >
                  <img
                    src={cat.image_url ?? '/images/products/tee.webp'}
                    alt={pickLocalized(locale, cat.name_fr, cat.name_en, cat.name_ar)}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1f2c24]/75 via-[#1f2c24]/15 to-transparent" />
                  <div className="absolute bottom-5 start-5 end-5 flex items-end justify-between text-[#f6f4e9]">
                    <div>
                      <h3 className="font-editorial text-[28px] leading-none">
                        {pickLocalized(locale, cat.name_fr, cat.name_en, cat.name_ar)}
                      </h3>
                      <p className="text-[12px] text-[#e2e5dd] mt-1.5 line-clamp-1">
                        {pickLocalized(
                          locale,
                          cat.description_fr,
                          cat.description_en,
                          cat.description_ar
                        )}
                      </p>
                    </div>
                    <span className="w-9 h-9 rounded-full bg-[#faf9f6] text-[#263a30] grid place-items-center shrink-0 transition-transform group-hover:translate-x-1">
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
      <section className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-12 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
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
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-5">
          {newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} onQuickView={setQuickProduct} />
          ))}
        </div>
      </section>

      {/* Produits populaires */}
      <section className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] pb-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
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
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-5">
          {popularProducts.map((product) => (
            <ProductCard key={product.id} product={product} onQuickView={setQuickProduct} />
          ))}
        </div>
      </section>

      {/* Trust Strip */}
      <section className="border-t border-[#dedbd3] bg-[#faf9f6]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#e6ece4] text-[#263a30] grid place-items-center shrink-0">
              <Banknote className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-[#242822]">{t.home.trust.codTitle}</h3>
              <p className="text-[13px] text-[#62685e] mt-1 leading-relaxed">{t.home.trust.codDesc}</p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#e6ece4] text-[#263a30] grid place-items-center shrink-0">
              <Truck className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-[#242822]">{t.home.trust.shipTitle}</h3>
              <p className="text-[13px] text-[#62685e] mt-1 leading-relaxed">{t.home.trust.shipDesc}</p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#e6ece4] text-[#263a30] grid place-items-center shrink-0">
              <RefreshCw className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-[#242822]">{t.home.trust.exchangeTitle}</h3>
              <p className="text-[13px] text-[#62685e] mt-1 leading-relaxed">{t.home.trust.exchangeDesc}</p>
            </div>
          </div>
        </div>
      </section>

      {/* About Band (matching prototype) */}
      <section className="border-t border-[#dedbd3] bg-[#eeebe3]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-[5.1%] py-10 sm:py-12 flex flex-col md:flex-row justify-between md:items-center gap-6">
          <div>
            <div className="text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
              {t.home.aboutEyebrow}
            </div>
            <h2 className="font-editorial font-normal text-[36px] sm:text-[48px] tracking-[-0.04em] leading-none mt-2">
              {t.home.aboutTitle}
            </h2>
          </div>
          <div className="max-w-[560px] space-y-4">
            <p className="text-[#50574d] text-[15px] leading-relaxed">{t.home.aboutDesc}</p>
            <Link
              href="/a-propos"
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#263a30] underline underline-offset-4 hover:text-[#405747]"
            >
              <span>{t.home.aboutCta}</span>
              <ArrowIcon className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <ProductQuickView product={quickProduct} onClose={() => setQuickProduct(null)} />
    </>
  );
}
