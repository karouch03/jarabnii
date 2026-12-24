'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import type { Look, LookItem, LookMediaMode, ProductVariant } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { formatTND, getPrimaryImage } from '@/lib/data/store-utils';
import { LookRenderer } from './LookRenderer';

interface PieceSelection {
  color: string;
  size: string;
}

export function LookStudio({ looks }: { looks: Look[] }) {
  const { locale, t } = useLanguage();
  const { addItem, addItemsBulk, showToast } = useCart();

  const [lookIndex, setLookIndex] = useState(0);
  const [mode, setMode] = useState<LookMediaMode>('photo');
  const [activeItemId, setActiveItemId] = useState<string | null>(looks[0]?.items?.[0]?.id ?? null);
  const [selections, setSelections] = useState<Record<string, PieceSelection>>({});

  const activeLook = looks[lookIndex];
  const items = activeLook?.items ?? [];

  const getSelectionForItem = (item: LookItem): PieceSelection => {
    if (selections[item.id]) return selections[item.id];
    const variants = (item.product?.variants ?? []).filter((v) => v.is_active);
    const defaultVar =
      variants.find(
        (v) =>
          v.stock > 0 &&
          (!item.default_color || v.color === item.default_color) &&
          (!item.default_size || v.size === item.default_size)
      ) ??
      variants.find((v) => v.stock > 0) ??
      variants[0];

    return {
      color: defaultVar?.color ?? item.default_color ?? '',
      size: defaultVar?.size ?? item.default_size ?? '',
    };
  };

  const getVariantForItem = (item: LookItem): ProductVariant | undefined => {
    const sel = getSelectionForItem(item);
    return (item.product?.variants ?? []).find(
      (v) => v.is_active && v.color === sel.color && v.size === sel.size
    );
  };

  const updateSelection = (itemId: string, patch: Partial<PieceSelection>, item: LookItem) => {
    const current = getSelectionForItem(item);
    const next = { ...current, ...patch };
    // Si on change la couleur et que la taille n'existe pas pour cette couleur, sélectionner la 1ère taille dispo
    if (patch.color) {
      const variantsForColor = (item.product?.variants ?? []).filter(
        (v) => v.is_active && v.color === patch.color
      );
      if (!variantsForColor.some((v) => v.size === next.size)) {
        const firstAvailable = variantsForColor.find((v) => v.stock > 0) ?? variantsForColor[0];
        if (firstAvailable) next.size = firstAvailable.size;
      }
    }
    setSelections((prev) => ({ ...prev, [itemId]: next }));
  };

  const totalLookPrice = useMemo(
    () =>
      items.reduce((sum, item) => {
        const v = getVariantForItem(item);
        return sum + (v?.price_override ?? item.product?.price ?? 0);
      }, 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, selections]
  );

  if (!activeLook) return null;

  const selectLook = (idx: number) => {
    const wrapped = (idx + looks.length) % looks.length;
    setLookIndex(wrapped);
    setActiveItemId(looks[wrapped]?.items?.[0]?.id ?? null);
  };

  const getImageForColor = (p: NonNullable<LookItem['product']>, targetColor: string) => {
    const normalized = targetColor.trim().toLowerCase();
    if (normalized) {
      const matched = (p.images ?? []).find(
        (im) => (im.color ?? '').trim().toLowerCase() === normalized
      );
      if (matched) return matched.url;
    }
    return getPrimaryImage(p);
  };

  const handleAddSingle = (item: LookItem) => {
    const p = item.product;
    const v = getVariantForItem(item);
    if (!p || !v || v.stock <= 0) return;
    const added = addItem(
      {
        productId: p.id,
        slug: p.slug,
        sku: v.sku,
        variantId: v.id,
        name_fr: p.name_fr,
        name_en: p.name_en,
        name_ar: p.name_ar,
        image_url: getImageForColor(p, v.color),
        size: v.size,
        color: v.color,
        color_hex: v.color_hex,
        unit_price: v.price_override ?? p.price,
        max_stock: v.stock,
        quantity: 1,
      },
      false
    );
    showToast(added ? t.cart.addedToast : t.product.outOfStock);
  };

  const handleAddFullLook = () => {
    const list = items
      .map((item) => {
        const p = item.product;
        const v = getVariantForItem(item);
        if (!p || !v || v.stock <= 0) return null;
        return {
          productId: p.id,
          slug: p.slug,
          sku: v.sku,
          variantId: v.id,
          name_fr: p.name_fr,
          name_en: p.name_en,
          name_ar: p.name_ar,
          image_url: getImageForColor(p, v.color),
          size: v.size,
          color: v.color,
          color_hex: v.color_hex,
          unit_price: v.price_override ?? p.price,
          max_stock: v.stock,
          quantity: 1,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (list.length > 0) {
      const added = addItemsBulk(list, true);
      showToast(added > 0 ? t.lookStudio.addedFullLook : t.product.outOfStock);
    }
  };

  const activeLookName = pickLocalized(
    locale,
    activeLook.name_fr,
    activeLook.name_en,
    activeLook.name_ar
  );
  const activeLookDesc = pickLocalized(
    locale,
    activeLook.description_fr,
    activeLook.description_en,
    activeLook.description_ar
  );

  const modes: { id: LookMediaMode; label: string }[] = [
    { id: 'photo', label: t.lookStudio.modePhoto },
    { id: 'composite_2d', label: t.lookStudio.modeComposite },
    { id: 'model_3d', label: t.lookStudio.mode3D },
  ];

  const availableCount = items.filter((item) => (getVariantForItem(item)?.stock ?? 0) > 0).length;

  return (
    <div className="bg-[#faf9f6] min-h-screen">
      {/* Studio Top Bar */}
      <div className="border-b border-[#dedbd3] bg-[#efebe3]">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-[5.1%] py-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
              <span className="eyebrow-dot" />
              <span>{t.lookStudio.eyebrow}</span>
            </div>
            <h1 className="font-editorial font-normal text-[40px] sm:text-[54px] leading-none tracking-[-0.04em] mt-3 mb-2">
              {t.lookStudio.title}
            </h1>
            <p className="text-[#50574d] text-[14px] sm:text-[15px] max-w-2xl">
              {t.lookStudio.subtitle}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full bg-[#faf9f6] border border-[#d7d5cc] p-1 self-start lg:self-auto">
            {modes.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-3.5 py-2 rounded-full text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  mode === m.id
                    ? 'bg-[#263a30] text-white'
                    : 'text-[#50574d] hover:text-[#242822]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-8 items-start">
          {/* Center / Left Mannequin Stage */}
          <div className="lg:sticky lg:top-[100px] space-y-4">
            <div className="relative rounded-3xl overflow-hidden bg-[linear-gradient(180deg,#e5e1dc,#f1efeb)] border border-[#dedbd3] h-[520px] sm:h-[640px] flex items-center justify-center">
              <LookRenderer
                look={activeLook}
                mode={mode}
                locale={locale}
                activeItemId={activeItemId}
                showHotspots={mode === 'photo'}
                onSelectItem={(item) => setActiveItemId(item.id)}
              />

              <span className="absolute top-4 start-4 border border-[#bcb9b0] bg-[#faf9f6]/90 rounded-full px-3.5 py-1.5 text-[10px] tracking-[1.3px] font-bold">
                {activeLook.code}
              </span>

              <span className="hidden sm:inline-flex absolute top-4 end-4 bg-[#faf9f6]/85 border border-[#dedbd3] rounded-full px-3 py-1.5 text-[11px] text-[#50574d]">
                {t.lookStudio.hotspotHint}
              </span>

              <div className="absolute bottom-4 start-4 flex items-center gap-2 bg-[#faf9f6]/95 border border-[#ddd9d1] rounded-full p-1.5 shadow-sm" dir="ltr">
                <button
                  type="button"
                  onClick={() => selectLook(lookIndex - 1)}
                  className="w-8 h-8 rounded-full bg-[#e9e7df] hover:bg-[#dcd8ce] grid place-items-center"
                  aria-label={t.hero.prevLook}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-[11px] font-bold tracking-[1px] px-2 tabular-nums">
                  {String(lookIndex + 1).padStart(2, '0')} / {String(looks.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => selectLook(lookIndex + 1)}
                  className="w-8 h-8 rounded-full bg-[#e9e7df] hover:bg-[#dcd8ce] grid place-items-center"
                  aria-label={t.hero.nextLook}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Look Thumbnail Strip */}
            <div className="grid grid-cols-4 gap-3">
              {looks.map((l, idx) => {
                const thumb = l.media?.find((m) => m.is_primary)?.media_url ?? '/images/looks/black.webp';
                const active = idx === lookIndex;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => selectLook(idx)}
                    className={`rounded-2xl overflow-hidden border-2 transition-all bg-[#efebe3] text-start ${
                      active ? 'border-[#263a30] shadow-md' : 'border-transparent hover:border-[#b7b4aa]'
                    }`}
                  >
                    <div className="aspect-[3/4] overflow-hidden">
                      <img src={thumb} alt={l.name_fr} className="w-full h-full object-cover object-top" />
                    </div>
                    <div className="px-2.5 py-2 bg-[#faf9f6]">
                      <span className="block text-[9px] font-bold tracking-[1px] text-[#71766d]">{l.code}</span>
                      <span className="block text-[12px] font-semibold text-[#242822] truncate">
                        {pickLocalized(locale, l.name_fr, l.name_en, l.name_ar)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Outfit Builder Panel */}
          <div className="rounded-3xl bg-[#f4f1ea] border border-[#dedbd3] p-5 sm:p-7 space-y-6">
            <div>
              <div className="flex items-center justify-between text-[11px] uppercase tracking-[1.4px] font-bold text-[#405747]">
                <span>{t.lookStudio.activeLook} · {activeLook.code}</span>
                <span>{items.length} {t.lookStudio.piecesCount}</span>
              </div>
              <h2 className="font-editorial font-normal text-[34px] sm:text-[42px] leading-tight tracking-[-0.5px] mt-1">
                {activeLookName}
              </h2>
              <p className="text-[#50574d] text-[14px] leading-relaxed mt-1">
                {activeLookDesc}
              </p>
            </div>

            <div className="space-y-4">
              {items.map((item) => {
                const p = item.product;
                if (!p) return null;
                const isSelected = activeItemId === item.id;
                const sel = getSelectionForItem(item);
                const variant = getVariantForItem(item);
                const variants = (p.variants ?? []).filter((v) => v.is_active);
                const uniqueColors = Array.from(
                  new Map(variants.map((v) => [v.color, v.color_hex])).entries()
                );
                const sizesForColor = variants.filter((v) => v.color === sel.color);
                const pName = pickLocalized(locale, p.name_fr, p.name_en, p.name_ar);
                const slotLabel = pickLocalized(
                  locale,
                  item.slot_label_fr,
                  item.slot_label_en,
                  item.slot_label_ar
                );
                const price = variant?.price_override ?? p.price;
                const stock = variant?.stock ?? 0;

                return (
                  <div
                    key={item.id}
                    onClick={() => setActiveItemId(item.id)}
                    className={`rounded-2xl bg-[#faf9f6] border p-4 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#263a30] shadow-[0_6px_24px_rgba(38,58,48,0.08)]'
                        : 'border-[#dedbd2] hover:border-[#8e988c]'
                    }`}
                  >
                    <div className="flex gap-3.5 items-start">
                      <img
                        src={getImageForColor(p, sel.color)}
                        alt={pName}
                        className="w-[74px] h-[90px] rounded-xl object-cover bg-[#e9e6df] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            {slotLabel && (
                              <span className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#597759]">
                                {slotLabel}
                              </span>
                            )}
                            <h3 className="text-[15px] font-bold text-[#242822] leading-snug">
                              {pName}
                            </h3>
                          </div>
                          <span className="text-[15px] font-bold text-[#242822] whitespace-nowrap">
                            {formatTND(price)}
                          </span>
                        </div>

                        {/* Stock indicator */}
                        <div className="mt-1.5 flex items-center gap-2 text-[11px] font-semibold">
                          {stock > 3 ? (
                            <span className="inline-flex items-center gap-1 text-[#263a30]">
                              <Check className="w-3.5 h-3.5" /> {t.lookStudio.available}
                            </span>
                          ) : stock > 0 ? (
                            <span className="text-[#8a5b14]">
                              {t.lookStudio.lowStock} ({stock})
                            </span>
                          ) : (
                            <span className="text-[#7c2924]">{t.lookStudio.outOfStock}</span>
                          )}
                          <Link
                            href={`/boutique/${p.slug}`}
                            onClick={(e) => e.stopPropagation()}
                            className="ms-auto inline-flex items-center gap-1 text-[#405747] hover:underline underline-offset-2"
                          >
                            {t.lookStudio.viewProduct}
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        </div>

                        {/* Colors */}
                        {uniqueColors.length > 0 && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] text-[#62685e] font-medium">
                              {t.lookStudio.selectColor}:
                            </span>
                            {uniqueColors.map(([col, hex]) => {
                              const activeCol = sel.color === col;
                              return (
                                <button
                                  key={col}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateSelection(item.id, { color: col }, item);
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                                    activeCol
                                      ? 'border-[#263a30] bg-[#e6ece4] text-[#263a30]'
                                      : 'border-[#d7d5cc] bg-white text-[#50574d]'
                                  }`}
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-black/15"
                                    style={{ backgroundColor: hex ?? '#ccc' }}
                                  />
                                  {col}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Sizes */}
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-[#62685e] font-medium me-1">
                            {t.lookStudio.selectSize}:
                          </span>
                          {sizesForColor.map((v) => {
                            const activeSz = sel.size === v.size;
                            const oos = v.stock <= 0;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                disabled={oos}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateSelection(item.id, { size: v.size }, item);
                                }}
                                className={`min-w-[34px] h-7 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                                  oos
                                    ? 'bg-[#efede8] text-[#a5a39b] border-[#e2dfd7] line-through cursor-not-allowed'
                                    : activeSz
                                      ? 'bg-[#263a30] text-white border-[#263a30]'
                                      : 'bg-white text-[#242822] border-[#d7d5cc] hover:border-[#263a30]'
                                }`}
                              >
                                {v.size}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          disabled={!variant || stock <= 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddSingle(item);
                          }}
                          className="mt-3 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-[#263a30] text-[#263a30] hover:bg-[#263a30] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed px-4 py-1.5 text-[12px] font-semibold transition-colors"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{stock > 0 ? t.lookStudio.addPiece : t.lookStudio.outOfStock}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Full Look Summary */}
            <div className="pt-4 border-t border-[#dedbd3] space-y-3">
              <div className="flex items-center justify-between text-[15px]">
                <span className="text-[#50574d] font-medium">{t.hero.lookTotal}</span>
                <span className="font-editorial text-[28px] text-[#242822]">
                  {formatTND(totalLookPrice)}
                </span>
              </div>
              <button
                type="button"
                disabled={availableCount === 0}
                onClick={handleAddFullLook}
                className="w-full rounded-full bg-[#263a30] hover:bg-[#3b5544] disabled:opacity-45 text-white py-4 text-[14px] font-semibold transition-colors"
              >
                {t.lookStudio.addFullLook} ({availableCount}/{items.length})
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
