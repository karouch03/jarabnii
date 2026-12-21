'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Banknote, Check, Minus, Plus, ShoppingBag, Truck } from 'lucide-react';
import type { Product } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { formatTND, getPrimaryImage } from '@/lib/data/store-utils';
import { ProductCard } from './ProductCard';
import { ProductQuickView } from './ProductQuickView';

export function ProductDetailClient({
  product,
  similarProducts,
}: {
  product: Product;
  similarProducts: Product[];
}) {
  const { locale, isRtl, t } = useLanguage();
  const { addItem, showToast } = useCart();
  const router = useRouter();

  const images = product.images && product.images.length > 0
    ? product.images
    : [{ id: 'fallback', product_id: product.id, url: '/images/products/tee.webp', alt_fr: product.name_fr, alt_en: product.name_en, alt_ar: product.name_ar, color: null, sort_order: 1, is_primary: true, created_at: '' }];

  const variants = useMemo(
    () => (product.variants ?? []).filter((v) => v.is_active),
    [product]
  );

  const uniqueColors = useMemo(
    () => Array.from(new Map(variants.map((v) => [v.color, v.color_hex])).entries()),
    [variants]
  );

  const firstAvail = variants.find((v) => v.stock > 0) ?? variants[0];
  const [activeImgUrl, setActiveImgUrl] = useState(images[0].url);
  const [selectedColor, setSelectedColor] = useState(firstAvail?.color ?? '');
  const [selectedSize, setSelectedSize] = useState(firstAvail?.size ?? '');
  const [quantity, setQuantity] = useState(1);
  const [quickProduct, setQuickProduct] = useState<Product | null>(null);

  const sizesForColor = useMemo(
    () => variants.filter((v) => v.color === selectedColor),
    [variants, selectedColor]
  );

  const activeVariant = useMemo(
    () => variants.find((v) => v.color === selectedColor && v.size === selectedSize),
    [variants, selectedColor, selectedSize]
  );

  const handleColorChange = (color: string) => {
    setSelectedColor(color);
    const matchImg = images.find((im) => im.color === color);
    if (matchImg) setActiveImgUrl(matchImg.url);
    const list = variants.filter((v) => v.color === color);
    if (!list.some((v) => v.size === selectedSize)) {
      const next = list.find((v) => v.stock > 0) ?? list[0];
      setSelectedSize(next?.size ?? '');
    }
    setQuantity(1);
  };

  const title = pickLocalized(locale, product.name_fr, product.name_en, product.name_ar);
  const desc = pickLocalized(
    locale,
    product.description_fr,
    product.description_en,
    product.description_ar
  );
  const material = pickLocalized(
    locale,
    product.material_fr,
    product.material_en,
    product.material_ar
  );
  const catName = product.category
    ? pickLocalized(locale, product.category.name_fr, product.category.name_en, product.category.name_ar)
    : '';

  const unitPrice = activeVariant?.price_override ?? product.price;
  const hasPromo = Boolean(product.compare_at_price && product.compare_at_price > unitPrice);
  const stock = activeVariant?.stock ?? 0;

  const pushToCart = (openDrawer: boolean) => {
    if (!activeVariant || stock <= 0) return false;
    return addItem(
      {
        productId: product.id,
        slug: product.slug,
        sku: activeVariant.sku,
        variantId: activeVariant.id,
        name_fr: product.name_fr,
        name_en: product.name_en,
        name_ar: product.name_ar,
        image_url: getPrimaryImage(product),
        size: activeVariant.size,
        color: activeVariant.color,
        color_hex: activeVariant.color_hex,
        unit_price: unitPrice,
        max_stock: stock,
        quantity,
      },
      openDrawer
    );
  };

  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div className="bg-[#faf9f6] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-[5.1%] py-6 sm:py-10">
        <Link
          href="/boutique"
          className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#405747] hover:text-[#263a30] mb-6"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t.product.backToShop}</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-14 items-start">
          {/* Gallery */}
          <div className="space-y-3">
            <div className="rounded-3xl overflow-hidden bg-[#e9e6df] border border-[#dedbd3] aspect-[4/5] sm:aspect-square max-h-[680px] flex items-center justify-center">
              <img
                src={activeImgUrl}
                alt={title}
                className="w-full h-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((im) => (
                  <button
                    key={im.id}
                    type="button"
                    onClick={() => setActiveImgUrl(im.url)}
                    className={`w-20 h-24 rounded-xl overflow-hidden border-2 shrink-0 bg-[#e9e6df] transition-colors ${
                      activeImgUrl === im.url ? 'border-[#263a30]' : 'border-transparent hover:border-[#b7b4aa]'
                    }`}
                  >
                    <img src={im.url} alt={title} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[1.4px] text-[#405747]">
                <span>{catName}</span>
                <span>·</span>
                <span className="text-[#777b70]">{t.product.sku}: {activeVariant?.sku ?? product.sku}</span>
              </div>

              <h1 className="font-editorial font-normal text-[36px] sm:text-[48px] leading-[1.05] tracking-[-0.03em] text-[#242822] mt-2">
                {title}
              </h1>

              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-[26px] font-bold text-[#263a30]">
                  {formatTND(unitPrice)}
                </span>
                {hasPromo && product.compare_at_price && (
                  <span className="text-[17px] text-[#7c7f77] line-through">
                    {formatTND(product.compare_at_price)}
                  </span>
                )}
              </div>
            </div>

            <p className="text-[15px] text-[#50574d] leading-relaxed">{desc}</p>

            {/* Color selector */}
            {uniqueColors.length > 0 && (
              <div>
                <p className="text-[13px] font-bold text-[#242822] mb-2.5">
                  {t.product.color}: <span className="font-normal text-[#50574d]">{selectedColor}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {uniqueColors.map(([col, hex]) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => handleColorChange(col)}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium border transition-colors ${
                        selectedColor === col
                          ? 'border-[#263a30] bg-[#e6ece4] text-[#263a30]'
                          : 'border-[#d7d5cc] bg-white text-[#242822] hover:border-[#263a30]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: hex ?? '#ccc' }}
                      />
                      {col}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size selector */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[13px] font-bold text-[#242822]">
                  {t.product.size}: <span className="font-normal text-[#50574d]">{selectedSize}</span>
                </p>
                <span className="text-[12px] text-[#71766d]">{t.product.sizeGuide}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {sizesForColor.map((v) => {
                  const oos = v.stock <= 0;
                  const active = v.size === selectedSize;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={oos}
                      onClick={() => {
                        setSelectedSize(v.size);
                        setQuantity(1);
                      }}
                      className={`min-w-[52px] h-11 px-4 rounded-xl text-[14px] font-semibold border transition-colors ${
                        oos
                          ? 'bg-[#efede8] text-[#a5a39b] border-[#e2dfd7] line-through cursor-not-allowed'
                          : active
                            ? 'bg-[#263a30] text-white border-[#263a30]'
                            : 'bg-white text-[#242822] border-[#d7d5cc] hover:border-[#263a30]'
                      }`}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Availability + Quantity */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="text-[13px] font-semibold">
                {stock > 3 ? (
                  <span className="inline-flex items-center gap-1.5 text-[#263a30]">
                    <Check className="w-4 h-4" /> {t.product.inStock}
                  </span>
                ) : stock > 0 ? (
                  <span className="text-[#8a5b14]">
                    {t.product.lowStock.replace('{n}', String(stock))}
                  </span>
                ) : (
                  <span className="text-[#7c2924]">{t.product.outOfStock}</span>
                )}
              </div>

              {stock > 0 && (
                <div className="inline-flex items-center border border-[#d6d5cc] rounded-full bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 grid place-items-center hover:bg-[#efebe3]"
                    aria-label="−"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-[14px] font-bold">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(stock, q + 1))}
                    className="w-10 h-10 grid place-items-center hover:bg-[#efebe3]"
                    aria-label="+"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                disabled={!activeVariant || stock <= 0}
                onClick={() => {
                  if (pushToCart(false)) showToast(t.product.addedToCart);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#263a30] hover:bg-[#3b5544] disabled:opacity-45 text-white py-4 px-6 text-[14px] font-semibold transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{stock > 0 ? t.product.addToCart : t.lookStudio.outOfStock}</span>
              </button>
              <button
                type="button"
                disabled={!activeVariant || stock <= 0}
                onClick={() => {
                  if (pushToCart(false)) router.push('/commande');
                }}
                className="flex-1 rounded-full border border-[#263a30] text-[#263a30] hover:bg-[#efebe3] disabled:opacity-45 py-4 px-6 text-[14px] font-semibold transition-colors"
              >
                {t.product.orderNow}
              </button>
            </div>

            {/* Delivery & COD info box */}
            <div className="rounded-2xl bg-[#f4f1ea] border border-[#dedbd3] p-5 space-y-3 text-[13px] text-[#50574d]">
              <div className="flex items-center gap-3">
                <Banknote className="w-5 h-5 text-[#263a30] shrink-0" />
                <span>{t.product.codNotice}</span>
              </div>
              <div className="flex items-center gap-3">
                <Truck className="w-5 h-5 text-[#263a30] shrink-0" />
                <span>{t.product.deliveryNotice}</span>
              </div>
              {material && (
                <div className="pt-3 border-t border-[#dedbd3]">
                  <span className="block text-[11px] font-bold uppercase tracking-[1.2px] text-[#405747] mb-1">
                    {t.product.material}
                  </span>
                  <span>{material}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Similar products */}
        {similarProducts.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#dedbd3]">
            <h2 className="font-editorial font-normal text-[32px] sm:text-[42px] tracking-[-0.03em]">
              {t.product.similarTitle}
            </h2>
            <p className="text-[14px] text-[#62685e] mt-1 mb-7">{t.product.similarDesc}</p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-5">
              {similarProducts.map((p) => (
                <ProductCard key={p.id} product={p} onQuickView={setQuickProduct} />
              ))}
            </div>
          </section>
        )}
      </div>

      <ProductQuickView product={quickProduct} onClose={() => setQuickProduct(null)} />
    </div>
  );
}
