'use client';

import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { Category, Product } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { ProductCard } from './ProductCard';
import { ProductQuickView } from './ProductQuickView';

const PAGE_SIZE = 12;

export function CatalogClient({
  products,
  categories,
}: {
  products: Product[];
  categories: Category[];
}) {
  const { locale, t } = useLanguage();
  const params = useSearchParams();

  const [query, setQuery] = useState('');
  const [catSlug, setCatSlug] = useState<string>(params.get('cat') ?? 'all');
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sort, setSort] = useState<string>(params.get('sort') ?? 'newest');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickProduct, setQuickProduct] = useState<Product | null>(null);

  const allSizes = useMemo(() => {
    const s = new Set<string>();
    products.forEach((p) => (p.variants ?? []).forEach((v) => v.is_active && s.add(v.size)));
    const order = ['S', 'M', 'L', 'XL', '39', '40', '41', '42', '43', '44', 'Unique'];
    return Array.from(s).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      return a.localeCompare(b);
    });
  }, [products]);

  const allColors = useMemo(() => {
    const map = new Map<string, string | null>();
    products.forEach((p) =>
      (p.variants ?? []).forEach((v) => v.is_active && map.set(v.color, v.color_hex))
    );
    return Array.from(map.entries());
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const max = maxPrice ? Number(maxPrice) : null;

    const list = products.filter((p) => {
      if (catSlug !== 'all' && p.category?.slug !== catSlug) return false;
      if (q) {
        const hay = `${p.name_fr} ${p.name_en} ${p.name_ar} ${p.sku} ${p.description_fr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (selectedSize !== 'all') {
        if (!(p.variants ?? []).some((v) => v.is_active && v.size === selectedSize && v.stock > 0)) {
          return false;
        }
      }
      if (selectedColor !== 'all') {
        if (!(p.variants ?? []).some((v) => v.is_active && v.color === selectedColor)) {
          return false;
        }
      }
      if (max !== null && !Number.isNaN(max) && max > 0 && p.price > max) return false;
      return true;
    });

    if (sort === 'price_asc') return list.sort((a, b) => a.price - b.price);
    if (sort === 'price_desc') return list.sort((a, b) => b.price - a.price);
    if (sort === 'popular') {
      return list.sort((a, b) => Number(b.is_popular) - Number(a.is_popular) || a.sort_order - b.sort_order);
    }
    return list.sort((a, b) => Number(b.is_new) - Number(a.is_new) || a.sort_order - b.sort_order);
  }, [products, catSlug, query, selectedSize, selectedColor, maxPrice, sort]);

  const visibleProducts = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  const hasActiveFilters =
    catSlug !== 'all' || selectedSize !== 'all' || selectedColor !== 'all' || Boolean(maxPrice) || Boolean(query);

  const resetFilters = () => {
    setQuery('');
    setCatSlug('all');
    setSelectedSize('all');
    setSelectedColor('all');
    setMaxPrice('');
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <div className="bg-[#faf9f6] min-h-screen">
      {/* Header Banner */}
      <div className="bg-[#efebe3] border-b border-[#dedbd3]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-9 sm:py-12">
          <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
            <span className="eyebrow-dot" />
            <span>{t.catalog.eyebrow}</span>
          </div>
          <h1 className="font-editorial font-normal text-[40px] sm:text-[54px] tracking-[-0.04em] leading-none mt-3 mb-2">
            {t.catalog.title}
          </h1>
          <p className="text-[#50574d] text-[14px] sm:text-[15px]">{t.catalog.subtitle}</p>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-8">
        {/* Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between pb-6 border-b border-[#dedbd3]">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#71766d] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder={t.catalog.searchPlaceholder}
              className="w-full rounded-full border border-[#d7d5cc] bg-white ps-11 pe-4 py-2.5 text-[14px] text-[#242822] placeholder:text-[#8c9087] focus:border-[#263a30]"
            />
          </div>

          <div className="flex items-center justify-between md:justify-end gap-3">
            <span className="text-[13px] text-[#62685e] whitespace-nowrap">
              <strong className="text-[#242822]">{filtered.length}</strong>{' '}
              {filtered.length <= 1 ? t.catalog.resultSingular : t.catalog.results}
            </span>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden inline-flex items-center gap-2 rounded-full border border-[#d7d5cc] bg-white px-4 py-2 text-[13px] font-semibold"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{t.catalog.filters}</span>
            </button>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label={t.catalog.sort}
              className="rounded-full border border-[#d7d5cc] bg-white px-4 py-2 text-[13px] font-medium text-[#242822]"
            >
              <option value="newest">{t.catalog.sortNewest}</option>
              <option value="popular">{t.catalog.sortPopular}</option>
              <option value="price_asc">{t.catalog.sortPriceAsc}</option>
              <option value="price_desc">{t.catalog.sortPriceDesc}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-8 mt-7">
          {/* Sidebar Filters */}
          <aside
            className={`${
              mobileFiltersOpen ? 'block' : 'hidden'
            } lg:block space-y-6 rounded-2xl lg:rounded-none bg-[#f4f1ea] lg:bg-transparent p-5 lg:p-0 border lg:border-0 border-[#dedbd3] h-fit lg:sticky lg:top-[100px]`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[12px] font-bold uppercase tracking-[1.4px] text-[#405747]">
                {t.catalog.filters}
              </h2>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[12px] font-semibold text-[#7c2924] hover:underline inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" /> {t.catalog.clearFilters}
                </button>
              )}
            </div>

            {/* Category */}
            <div>
              <h3 className="text-[13px] font-bold text-[#242822] mb-2.5">{t.catalog.category}</h3>
              <div className="flex flex-wrap lg:flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCatSlug('all');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`text-start px-3 py-1.5 rounded-full lg:rounded-lg text-[13px] transition-colors ${
                    catSlug === 'all'
                      ? 'bg-[#263a30] text-white font-semibold'
                      : 'text-[#50574d] hover:bg-[#efebe3]'
                  }`}
                >
                  {t.categories.all}
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCatSlug(cat.slug);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`text-start px-3 py-1.5 rounded-full lg:rounded-lg text-[13px] transition-colors ${
                      catSlug === cat.slug
                        ? 'bg-[#263a30] text-white font-semibold'
                        : 'text-[#50574d] hover:bg-[#efebe3]'
                    }`}
                  >
                    {pickLocalized(locale, cat.name_fr, cat.name_en, cat.name_ar)}
                  </button>
                ))}
              </div>
            </div>

            {/* Size */}
            <div>
              <h3 className="text-[13px] font-bold text-[#242822] mb-2.5">{t.catalog.size}</h3>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedSize('all')}
                  className={`px-2.5 py-1 rounded-lg text-[12px] font-medium border ${
                    selectedSize === 'all'
                      ? 'bg-[#263a30] text-white border-[#263a30]'
                      : 'bg-white border-[#d7d5cc] text-[#50574d]'
                  }`}
                >
                  {t.categories.all}
                </button>
                {allSizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(selectedSize === sz ? 'all' : sz)}
                    className={`min-w-[36px] px-2.5 py-1 rounded-lg text-[12px] font-semibold border transition-colors ${
                      selectedSize === sz
                        ? 'bg-[#263a30] text-white border-[#263a30]'
                        : 'bg-white border-[#d7d5cc] text-[#242822] hover:border-[#263a30]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Color */}
            <div>
              <h3 className="text-[13px] font-bold text-[#242822] mb-2.5">{t.catalog.color}</h3>
              <div className="flex flex-wrap gap-1.5">
                {allColors.map(([col, hex]) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setSelectedColor(selectedColor === col ? 'all' : col)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] border transition-colors ${
                      selectedColor === col
                        ? 'bg-[#e6ece4] border-[#263a30] text-[#263a30] font-semibold'
                        : 'bg-white border-[#d7d5cc] text-[#50574d]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: hex ?? '#ccc' }}
                    />
                    {col}
                  </button>
                ))}
              </div>
            </div>

            {/* Price */}
            <div>
              <h3 className="text-[13px] font-bold text-[#242822] mb-2.5">
                {t.catalog.priceRange}
              </h3>
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder={`${t.catalog.maxPrice} (ex. 120)`}
                className="w-full rounded-xl border border-[#d7d5cc] bg-white px-3.5 py-2 text-[13px]"
              />
            </div>
          </aside>

          {/* Grid */}
          <div>
            {visibleProducts.length === 0 ? (
              <div className="rounded-3xl bg-[#f4f1ea] border border-[#dedbd3] py-16 px-6 text-center">
                <h3 className="font-editorial text-[30px] text-[#242822]">{t.catalog.emptyTitle}</h3>
                <p className="text-[14px] text-[#62685e] mt-2 mb-6">{t.catalog.emptyDesc}</p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-full bg-[#263a30] text-white px-6 py-2.5 text-[13px] font-semibold"
                >
                  {t.catalog.clearFilters}
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-x-3 gap-y-6 sm:gap-5">
                  {visibleProducts.map((p) => (
                    <ProductCard key={p.id} product={p} onQuickView={setQuickProduct} />
                  ))}
                </div>

                {hasMore && (
                  <div className="mt-12 text-center">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                      className="rounded-full border border-[#263a30] text-[#263a30] hover:bg-[#263a30] hover:text-white px-8 py-3 text-[13px] font-semibold transition-colors"
                    >
                      {t.catalog.loadMore} ({filtered.length - visibleCount})
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <ProductQuickView product={quickProduct} onClose={() => setQuickProduct(null)} />
    </div>
  );
}
