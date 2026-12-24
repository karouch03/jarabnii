'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Check, X } from 'lucide-react';
import type { Product } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { formatTND, getPrimaryImage } from '@/lib/data/store-utils';

export function ProductQuickView({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) {
  const { locale, t } = useLanguage();
  const { addItem, showToast } = useCart();

  const variants = useMemo(
    () => (product?.variants ?? []).filter((v) => v.is_active),
    [product]
  );

  const uniqueColors = useMemo(
    () => Array.from(new Map(variants.map((v) => [v.color, v.color_hex])).entries()),
    [variants]
  );

  const sortedImages = useMemo(
    () =>
      (product?.images ?? [])
        .slice()
        .sort((a, b) =>
          a.is_primary === b.is_primary ? a.sort_order - b.sort_order : a.is_primary ? -1 : 1
        ),
    [product]
  );

  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [selectedImageUrl, setSelectedImageUrl] = useState('');

  const findImageForColor = (targetColor: string) => {
    const normalized = targetColor.trim().toLowerCase();
    if (normalized) {
      const matched = sortedImages.find(
        (im) => (im.color ?? '').trim().toLowerCase() === normalized
      );
      if (matched) return matched.url;
    }
    return product ? getPrimaryImage(product) : '';
  };

  useEffect(() => {
    if (!product) return;
    const firstAvail = variants.find((v) => v.stock > 0) ?? variants[0];
    const initialColor = firstAvail?.color ?? '';
    setColor(initialColor);
    setSize(firstAvail?.size ?? '');
    const normalized = initialColor.trim().toLowerCase();
    const matched = normalized
      ? (product.images ?? []).find((im) => (im.color ?? '').trim().toLowerCase() === normalized)
      : undefined;
    setSelectedImageUrl(matched?.url ?? getPrimaryImage(product));
  }, [product, variants]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [product, onClose]);

  const sizesForColor = useMemo(
    () => variants.filter((v) => v.color === color),
    [variants, color]
  );

  const activeVariant = useMemo(
    () => variants.find((v) => v.color === color && v.size === size),
    [variants, color, size]
  );

  const handleColorChange = (nextColor: string) => {
    setColor(nextColor);
    setSelectedImageUrl(findImageForColor(nextColor));
    const list = variants.filter((v) => v.color === nextColor);
    if (!list.some((v) => v.size === size)) {
      const pick = list.find((v) => v.stock > 0) ?? list[0];
      setSize(pick?.size ?? '');
    }
  };

  const displayImageUrl = selectedImageUrl || (product ? getPrimaryImage(product) : '');

  const handleAdd = () => {
    if (!product || !activeVariant || activeVariant.stock <= 0) return;
    const added = addItem(
      {
        productId: product.id,
        slug: product.slug,
        sku: activeVariant.sku,
        variantId: activeVariant.id,
        name_fr: product.name_fr,
        name_en: product.name_en,
        name_ar: product.name_ar,
        image_url: displayImageUrl,
        size: activeVariant.size,
        color: activeVariant.color,
        color_hex: activeVariant.color_hex,
        unit_price: activeVariant.price_override ?? product.price,
        max_stock: activeVariant.stock,
        quantity: 1,
      },
      false
    );
    if (added) {
      showToast(t.cart.addedToast);
      onClose();
    } else {
      showToast(t.product.outOfStock);
    }
  };

  return (
    <AnimatePresence>
      {product && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#17241b]/45 backdrop-blur-[2px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.22 }}
            className="relative z-10 w-full max-w-[460px] max-h-[90vh] overflow-y-auto rounded-2xl bg-[#faf9f6] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="font-editorial text-[28px] leading-tight tracking-[-0.5px]">
                  {pickLocalized(locale, product.name_fr, product.name_en, product.name_ar)}
                </h2>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-[16px] font-bold text-[#263a30]">
                    {formatTND(activeVariant?.price_override ?? product.price)}
                  </span>
                  {product.compare_at_price && product.compare_at_price > product.price && (
                    <span className="text-[13px] text-[#7c7f77] line-through">
                      {formatTND(product.compare_at_price)}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.nav.close}
                className="w-8 h-8 rounded-full bg-[#e8e6df] hover:bg-[#dad6cc] grid place-items-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="w-full h-[230px] rounded-xl bg-[#e9e6df] overflow-hidden mb-3">
              <img
                src={displayImageUrl}
                alt={product.name_fr}
                className="w-full h-full object-contain transition-opacity duration-200"
              />
            </div>

            {sortedImages.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 mb-4">
                {sortedImages.map((im) => {
                  const isActive = displayImageUrl === im.url;
                  return (
                    <button
                      key={im.id}
                      type="button"
                      onClick={() => {
                        setSelectedImageUrl(im.url);
                        if (im.color) {
                          const matchingVariant = variants.find(
                            (v) => v.color.trim().toLowerCase() === im.color!.trim().toLowerCase()
                          );
                          if (matchingVariant && matchingVariant.color !== color) {
                            setColor(matchingVariant.color);
                            if (
                              !variants.some(
                                (v) => v.color === matchingVariant.color && v.size === size
                              )
                            ) {
                              setSize(matchingVariant.size);
                            }
                          }
                        }
                      }}
                      className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 bg-[#e9e6df] transition-colors ${
                        isActive ? 'border-[#263a30]' : 'border-transparent hover:border-[#b7b4aa]'
                      }`}
                    >
                      <img
                        src={im.url}
                        alt={im.color ?? product.name_fr}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {uniqueColors.length > 0 && (
              <div className="mb-4">
                <p className="text-[12px] font-semibold text-[#50574d] mb-2">{t.product.color}</p>
                <div className="flex flex-wrap gap-2">
                  {uniqueColors.map(([col, hex]) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => handleColorChange(col)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors ${
                        color === col
                          ? 'border-[#263a30] bg-[#e6ece4] text-[#263a30]'
                          : 'border-[#d7d5cc] bg-white text-[#50574d]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{ backgroundColor: hex ?? '#ccc' }}
                      />
                      {col}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mb-4">
              <p className="text-[12px] font-semibold text-[#50574d] mb-2">{t.product.size}</p>
              <div className="flex flex-wrap gap-2">
                {sizesForColor.map((v) => {
                  const oos = v.stock <= 0;
                  const active = v.size === size;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={oos}
                      onClick={() => setSize(v.size)}
                      className={`min-w-[44px] h-9 px-3 rounded-lg text-[13px] font-semibold border transition-colors ${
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

            {activeVariant && (
              <p className="text-[12px] font-medium mb-4">
                {activeVariant.stock > 3 ? (
                  <span className="inline-flex items-center gap-1 text-[#263a30]">
                    <Check className="w-3.5 h-3.5" /> {t.product.inStock}
                  </span>
                ) : activeVariant.stock > 0 ? (
                  <span className="text-[#8a5b14]">
                    {t.product.lowStock.replace('{n}', String(activeVariant.stock))}
                  </span>
                ) : (
                  <span className="text-[#7c2924]">{t.product.outOfStock}</span>
                )}
              </p>
            )}

            <button
              type="button"
              disabled={!activeVariant || activeVariant.stock <= 0}
              onClick={handleAdd}
              className="w-full rounded-full bg-[#263a30] hover:bg-[#3b5544] disabled:opacity-45 text-white py-3.5 text-[14px] font-semibold transition-colors"
            >
              {activeVariant && activeVariant.stock > 0
                ? t.product.addToCart
                : t.lookStudio.outOfStock}
            </button>

            <Link
              href={`/boutique/${product.slug}`}
              onClick={onClose}
              className="mt-3 inline-flex items-center justify-center gap-1.5 w-full text-[13px] font-semibold text-[#405747] hover:text-[#263a30] py-1"
            >
              <span>{t.lookStudio.viewProduct}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
