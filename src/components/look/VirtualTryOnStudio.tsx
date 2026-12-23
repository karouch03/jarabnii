'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Loader2, ShoppingBag, Sparkles, X } from 'lucide-react';
import type { Category, Product, ProductVariant } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { formatTND, getPrimaryImage } from '@/lib/data/store-utils';
import type { TryOnModel, TryOnSegment } from '@/lib/data/tryon-models';

interface VirtualTryOnStudioProps {
  models: TryOnModel[];
  products: Product[];
  categories: Category[];
}

type OutfitSlot = 'top' | 'bottom' | 'shoes';

function classifyProductSlot(product: Product): OutfitSlot | 'other' {
  const text = `${product.category?.slug ?? ''} ${product.name_fr} ${product.name_en} ${product.name_ar}`.toLowerCase();
  if (
    /(chaussure|sneaker|shoe|basket|sandale|botte|mocassin|soulier|sbadri|حذاء|سنيكرز|صندل)/.test(
      text
    )
  ) {
    return 'shoes';
  }
  if (
    /(pantalon|pant|jean|short|jogger|jupe|skirt|trouser|serwal|بنطال|شورت|تنورة|سروال)/.test(
      text
    )
  ) {
    return 'bottom';
  }
  if (
    /(t-shirt|tee|shirt|chemise|pull|sweater|hoodie|veste|jacket|coat|top|maryoul|قميص|تيشيرت|هودي|سترة|كنزة|مريول)/.test(
      text
    )
  ) {
    return 'top';
  }
  return 'other';
}

function getDefaultVariant(product: Product): ProductVariant | undefined {
  const active = (product.variants ?? []).filter((v) => v.is_active);
  return active.find((v) => v.stock > 0) ?? active[0];
}

const copy = {
  fr: {
    eyebrow: 'Studio IA · Tenue complète',
    title: 'Essayage virtuel Jarbnii',
    subtitle:
      'Choisissez l’un de nos 6 modèles (2 hommes, 2 femmes, 1 garçon 10–15 ans, 1 fille 10–15 ans), puis composez votre tenue : Haut + Bas + Chaussures.',
    segments: {
      all: 'Tous (6)',
      men: 'Homme (2)',
      women: 'Femme (2)',
      boy_10_15: 'Garçon 10–15',
      girl_10_15: 'Fille 10–15',
    },
    slots: {
      top: 'Haut / T-shirt',
      bottom: 'Bas / Pantalon',
      shoes: 'Chaussures',
    },
    stepModel: '1. Choisir un modèle',
    stepOutfit: '2. Composer la tenue (3 pièces)',
    emptySlot: 'Aucun article sélectionné',
    clearSlot: 'Retirer',
    pickHint: 'Cliquez sur un produit ci-dessous pour l’ajouter à cet emplacement :',
    allCategories: 'Toutes catégories',
    searchPlaceholder: 'Rechercher un produit...',
    tryOnBtn: 'Essayer la tenue sur le modèle',
    generating: 'Génération séquentielle (~20–40s)...',
    cachedBadge: 'Résultat instantané (cache)',
    generatedBadge: 'Tenue IA générée',
    resetBtn: 'Voir le modèle original',
    addOutfitBtn: 'Ajouter la tenue au panier',
    shoesNote:
      'Note : l’IA gratuite (IDM-VTON) applique automatiquement le Haut + le Bas sur le modèle. Les chaussures sélectionnées sont affichées à côté et ajoutées au panier avec la tenue.',
    totalLabel: 'Total de la tenue',
    piecesLabel: 'pièce(s)',
    errors: {
      tryon_failed: 'La génération gratuite est temporairement indisponible. Réessayez dans quelques instants.',
      hf_quota_exceeded: 'Quota gratuit Hugging Face atteint pour le moment. Réessayez plus tard (ou ajoutez HF_TOKEN gratuit / FASHN_API_KEY dans .env.local).',
      model_not_found: 'Modèle introuvable.',
      product_not_found: 'Produit introuvable.',
      invalid_input: 'Sélectionnez au moins un article.',
    } as Record<string, string>,
  },
  en: {
    eyebrow: 'AI Studio · Full outfit',
    title: 'Jarbnii Virtual Try-On',
    subtitle:
      'Pick one of our 6 models (2 men, 2 women, 1 boy 10–15 yrs, 1 girl 10–15 yrs), then build a complete outfit: Top + Bottom + Shoes.',
    segments: {
      all: 'All (6)',
      men: 'Men (2)',
      women: 'Women (2)',
      boy_10_15: 'Boy 10–15',
      girl_10_15: 'Girl 10–15',
    },
    slots: {
      top: 'Top / Shirt',
      bottom: 'Bottom / Pants',
      shoes: 'Shoes',
    },
    stepModel: '1. Choose a model',
    stepOutfit: '2. Build your outfit (3 slots)',
    emptySlot: 'No item selected',
    clearSlot: 'Remove',
    pickHint: 'Click a product below to place it in the selected slot:',
    allCategories: 'All categories',
    searchPlaceholder: 'Search products...',
    tryOnBtn: 'Try outfit on model',
    generating: 'Chaining AI try-on (~20–40s)...',
    cachedBadge: 'Instant result (cached)',
    generatedBadge: 'AI outfit ready',
    resetBtn: 'Reset to original model',
    addOutfitBtn: 'Add full outfit to cart',
    shoesNote:
      'Note: the free AI engine (IDM-VTON) applies Top + Bottom sequentially on the model. Selected shoes are previewed alongside and included in your cart.',
    totalLabel: 'Outfit total',
    piecesLabel: 'item(s)',
    errors: {
      tryon_failed: 'Free generation is temporarily unavailable. Please try again in a moment.',
      hf_quota_exceeded: 'Free Hugging Face quota reached for now. Try again later (or add a free HF_TOKEN / FASHN_API_KEY in .env.local).',
      model_not_found: 'Model not found.',
      product_not_found: 'Product not found.',
      invalid_input: 'Please select at least one item.',
    } as Record<string, string>,
  },
  ar: {
    eyebrow: 'استوديو ذكاء اصطناعي · طقم كامل',
    title: 'جرّب اللبسة الكاملة على الموديل',
    subtitle:
      'اختر واحداً من الموديلات الـ 6 (رجلان، امرأتان، ولد 10–15 سنة، بنت 10–15 سنة)، وركّب الطقم كامل: مريول + سروال + سبادري مع بعض.',
    segments: {
      all: 'الكل (6)',
      men: 'رجال (2)',
      women: 'نساء (2)',
      boy_10_15: 'ولد 10–15',
      girl_10_15: 'بنت 10–15',
    },
    slots: {
      top: 'مريول / هودي / فوقاني',
      bottom: 'سروال / شورت / لوطاني',
      shoes: 'سبادري / حذاء',
    },
    stepModel: '1. اختر الموديل',
    stepOutfit: '2. ركّب الطقم (3 قطع)',
    emptySlot: 'غير مختار بعد',
    clearSlot: 'إزالة',
    pickHint: 'اضغط على منتج بالأسفل لتركيبه في الخانة المختارة:',
    allCategories: 'كل التصنيفات',
    searchPlaceholder: 'ابحث عن منتج...',
    tryOnBtn: 'جرّب الطقم على الموديل',
    generating: 'جارٍ تلبيس الموديل (~20–40 ثانية)...',
    cachedBadge: 'نتيجة فورية (محفوظة)',
    generatedBadge: 'تم توليد الطقم',
    resetBtn: 'عرض الموديل الأصلي',
    addOutfitBtn: 'إضافة الطقم كامل للسلة',
    shoesNote:
      'ملاحظة: الذكاء الاصطناعي المجاني (IDM-VTON) يلبّس المريول والسروال بالتتابع على الموديل. السبادري يظهر بجانب الموديل ويتزاد أوتوماتيكياً مع الطقم في السلة.',
    totalLabel: 'إجمالي الطقم',
    piecesLabel: 'قطعة',
    errors: {
      tryon_failed: 'التوليد المجاني غير متاح حالياً. حاول مجدداً بعد لحظات.',
      hf_quota_exceeded: 'تم بلوغ الحد المجاني المؤقت في Hugging Face. حاول لاحقاً (أو أضف HF_TOKEN مجاني في .env.local).',
      model_not_found: 'الموديل غير موجود.',
      product_not_found: 'المنتج غير موجود.',
      invalid_input: 'اختر قطعة واحدة على الأقل.',
    } as Record<string, string>,
  },
};

export function VirtualTryOnStudio({
  models,
  products,
  categories,
}: VirtualTryOnStudioProps) {
  const { locale, t } = useLanguage();
  const { addItemsBulk, showToast } = useCart();
  const c = copy[locale];

  const [segmentFilter, setSegmentFilter] = useState<'all' | TryOnSegment>('all');
  const [selectedModelSlug, setSelectedModelSlug] = useState<string>(models[0]?.slug ?? '');
  const [activeSlot, setActiveSlot] = useState<OutfitSlot>('top');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [outfit, setOutfit] = useState<Record<OutfitSlot, Product | null>>(() => {
    const firstTop = products.find((p) => classifyProductSlot(p) === 'top') ?? null;
    const firstBottom = products.find((p) => classifyProductSlot(p) === 'bottom') ?? null;
    const firstShoes = products.find((p) => classifyProductSlot(p) === 'shoes') ?? null;
    return {
      top: firstTop,
      bottom: firstBottom,
      shoes: firstShoes,
    };
  });

  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [tryOnResult, setTryOnResult] = useState<{
    key: string;
    url: string;
    cached: boolean;
  } | null>(null);

  const visibleModels = useMemo(
    () =>
      segmentFilter === 'all'
        ? models
        : models.filter((m) => m.segment === segmentFilter),
    [models, segmentFilter]
  );

  const activeModel =
    models.find((m) => m.slug === selectedModelSlug) ?? visibleModels[0] ?? models[0];

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category_id !== categoryFilter) return false;
      if (q && !`${p.name_fr} ${p.name_en} ${p.name_ar} ${p.sku}`.toLowerCase().includes(q)) {
        return false;
      }
      const slot = classifyProductSlot(p);
      return slot === activeSlot || slot === 'other';
    });
  }, [products, categoryFilter, search, activeSlot]);

  const selectedItems = (['top', 'bottom', 'shoes'] as OutfitSlot[])
    .map((slot) => outfit[slot])
    .filter((p): p is Product => Boolean(p));

  const outfitTotal = selectedItems.reduce((sum, p) => {
    const v = getDefaultVariant(p);
    return sum + (v?.price_override ?? p.price);
  }, 0);

  const currentPairKey = `${activeModel?.slug ?? ''}:top:${outfit.top?.id ?? 'none'}:bottom:${outfit.bottom?.id ?? 'none'}`;
  const displayedResult =
    tryOnResult && tryOnResult.key === currentPairKey ? tryOnResult : null;

  const handleAssignProduct = (product: Product) => {
    setOutfit((prev) => ({ ...prev, [activeSlot]: product }));
    setErrorKey(null);
  };

  const handleClearSlot = (slot: OutfitSlot) => {
    setOutfit((prev) => ({ ...prev, [slot]: null }));
    setErrorKey(null);
  };

  const handleTryOn = async () => {
    if (!activeModel || selectedItems.length === 0) {
      setErrorKey('invalid_input');
      return;
    }
    setLoading(true);
    setErrorKey(null);
    try {
      const res = await fetch('/api/try-on', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model_slug: activeModel.slug,
          top_product_id: outfit.top?.id ?? null,
          bottom_product_id: outfit.bottom?.id ?? null,
          shoes_product_id: outfit.shoes?.id ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorKey(data.error ?? 'tryon_failed');
        return;
      }
      setTryOnResult({
        key: currentPairKey,
        url: data.result_url,
        cached: Boolean(data.cached),
      });
    } catch {
      setErrorKey('tryon_failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAddOutfitToCart = () => {
    const payload = selectedItems
      .map((p) => {
        const v = getDefaultVariant(p);
        if (!v || v.stock <= 0) return null;
        return {
          productId: p.id,
          slug: p.slug,
          sku: v.sku,
          variantId: v.id,
          name_fr: p.name_fr,
          name_en: p.name_en,
          name_ar: p.name_ar,
          image_url: getPrimaryImage(p),
          size: v.size,
          color: v.color,
          color_hex: v.color_hex,
          unit_price: v.price_override ?? p.price,
          max_stock: v.stock,
          quantity: 1,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (payload.length === 0) {
      showToast(t.product.outOfStock);
      return;
    }
    const added = addItemsBulk(payload, true);
    showToast(added > 0 ? t.lookStudio.addedFullLook : t.product.outOfStock);
  };

  if (!activeModel) return null;

  const modelName = pickLocalized(
    locale,
    activeModel.name_fr,
    activeModel.name_en,
    activeModel.name_ar
  );

  const segmentTabs: { id: 'all' | TryOnSegment; label: string }[] = [
    { id: 'all', label: c.segments.all },
    { id: 'men', label: c.segments.men },
    { id: 'women', label: c.segments.women },
    { id: 'boy_10_15', label: c.segments.boy_10_15 },
    { id: 'girl_10_15', label: c.segments.girl_10_15 },
  ];

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] py-8 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{c.eyebrow}</span>
        </div>
        <h1 className="font-editorial font-normal text-[36px] sm:text-[48px] leading-none tracking-[-0.03em] text-[#263a30]">
          {c.title}
        </h1>
        <p className="text-[#50574d] text-[14px] sm:text-[15px] max-w-2xl leading-relaxed">
          {c.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-8 items-start">
        {/* Stage Aperçu */}
        <div className="lg:sticky lg:top-[100px] space-y-4">
          <div className="relative rounded-3xl overflow-hidden bg-[linear-gradient(180deg,#e5e1dc,#f1efeb)] border border-[#dedbd3] h-[520px] sm:h-[640px] flex items-center justify-center">
            <img
              src={displayedResult ? displayedResult.url : activeModel.image_url}
              alt={modelName}
              className="h-full w-full object-contain object-center"
            />

            <span className="absolute top-4 start-4 border border-[#bcb9b0] bg-[#faf9f6]/92 rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-[#263a30]">
              {activeModel.code} · {modelName}
            </span>

            {displayedResult && (
              <span className="absolute top-4 end-4 inline-flex items-center gap-1.5 rounded-full bg-[#263a30] text-[#f6f4e9] px-3 py-1.5 text-[11px] font-medium">
                <Check className="w-3.5 h-3.5" />
                {displayedResult.cached ? c.cachedBadge : c.generatedBadge}
              </span>
            )}

            {/* Mini cartes des 3 pièces sélectionnées */}
            {selectedItems.length > 0 && (
              <div className="absolute bottom-4 end-4 flex flex-col gap-1.5 max-w-[200px]">
                {(['top', 'bottom', 'shoes'] as OutfitSlot[]).map((slot) => {
                  const p = outfit[slot];
                  if (!p) return null;
                  const pName = pickLocalized(locale, p.name_fr, p.name_en, p.name_ar);
                  return (
                    <div
                      key={slot}
                      className="flex items-center gap-2 rounded-xl bg-[#faf9f6]/95 border border-[#dedbd3] p-1.5 shadow-sm"
                    >
                      <img
                        src={getPrimaryImage(p)}
                        alt={pName}
                        className="w-10 h-10 rounded-lg object-cover bg-[#efebe3] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] font-medium text-[#242822] truncate">{pName}</p>
                        <p className="text-[10px] font-semibold text-[#263a30]" dir="ltr">
                          {formatTND(p.price)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {displayedResult && (
              <button
                type="button"
                onClick={() => setTryOnResult(null)}
                className="absolute bottom-4 start-4 rounded-full bg-[#faf9f6]/95 border border-[#d7d5cc] px-3.5 py-1.5 text-[11px] font-semibold text-[#263a30] hover:bg-white"
              >
                {c.resetBtn}
              </button>
            )}
          </div>

          <p className="rounded-xl border border-[#dedbd3] bg-[#f4f2ec] px-4 py-2.5 text-[12px] text-[#50574d]">
            {c.shoesNote}
          </p>

          {errorKey && (
            <p className="rounded-xl border border-[#e2d0a8] bg-[#f4ebd4] px-4 py-3 text-[13px] text-[#6d4f16]">
              {c.errors[errorKey] ?? c.errors.tryon_failed}
            </p>
          )}
        </div>

        {/* Panneau de contrôle */}
        <div className="space-y-6">
          {/* 1. 6 Modèles */}
          <section className="rounded-2xl border border-[#dedbd3] bg-white p-5 space-y-4">
            <h2 className="font-editorial text-[22px] text-[#263a30]">{c.stepModel}</h2>

            <div className="flex flex-wrap gap-1.5">
              {segmentTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSegmentFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition ${
                    segmentFilter === tab.id
                      ? 'bg-[#263a30] text-[#f6f4e9]'
                      : 'bg-[#f1efe9] text-[#50574d] hover:text-[#242822]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 gap-2.5">
              {visibleModels.map((m) => {
                const isSelected = m.slug === activeModel.slug;
                const label = pickLocalized(locale, m.name_fr, m.name_en, m.name_ar);
                return (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => {
                      setSelectedModelSlug(m.slug);
                      setErrorKey(null);
                    }}
                    className={`rounded-xl overflow-hidden border text-start transition ${
                      isSelected
                        ? 'border-[#263a30] ring-2 ring-[#263a30]/20 bg-[#f6f4e9]'
                        : 'border-[#e3e5dc] hover:border-[#b9c0b2]'
                    }`}
                  >
                    <div className="aspect-[3/4] bg-[#efebe3] overflow-hidden">
                      <img
                        src={m.image_url}
                        alt={label}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="px-2 py-1.5">
                      <p className="text-[11px] font-semibold text-[#263a30] truncate">{label}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Tenue complète : Top / Bottom / Shoes */}
          <section className="rounded-2xl border border-[#dedbd3] bg-white p-5 space-y-4">
            <h2 className="font-editorial text-[22px] text-[#263a30]">{c.stepOutfit}</h2>

            {/* Les 3 slots */}
            <div className="grid grid-cols-3 gap-2">
              {(['top', 'bottom', 'shoes'] as OutfitSlot[]).map((slot) => {
                const item = outfit[slot];
                const isActive = activeSlot === slot;
                return (
                  <div
                    key={slot}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveSlot(slot)}
                    onKeyDown={(e) => e.key === 'Enter' && setActiveSlot(slot)}
                    className={`relative rounded-xl border p-2 text-start cursor-pointer transition ${
                      isActive
                        ? 'border-[#263a30] bg-[#f6f4e9] ring-2 ring-[#263a30]/15'
                        : 'border-[#e3e5dc] hover:border-[#b9c0b2]'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#405747] mb-1.5">
                      {c.slots[slot]}
                    </p>
                    {item ? (
                      <div className="space-y-1">
                        <div className="aspect-square rounded-lg overflow-hidden bg-[#efebe3]">
                          <img
                            src={getPrimaryImage(item)}
                            alt={pickLocalized(locale, item.name_fr, item.name_en, item.name_ar)}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="text-[11px] font-medium text-[#242822] truncate">
                          {pickLocalized(locale, item.name_fr, item.name_en, item.name_ar)}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleClearSlot(slot);
                          }}
                          aria-label={c.clearSlot}
                          className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-white/90 border border-[#d7d5cc] grid place-items-center text-[#50574d] hover:text-[#7c2924]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="aspect-square rounded-lg border border-dashed border-[#c9cdc1] grid place-items-center p-2 text-center text-[10px] text-[#787d73]">
                        {c.emptySlot}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="text-[12px] text-[#50574d]">{c.pickHint}</p>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={c.searchPlaceholder}
                className="flex-1 rounded-lg border border-[#d7d5cc] px-3 py-2 text-[13px] focus:border-[#263a30] focus:outline-none"
              />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-[#d7d5cc] px-3 py-2 text-[13px] bg-white focus:border-[#263a30] focus:outline-none"
              >
                <option value="all">{c.allCategories}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {pickLocalized(locale, cat.name_fr, cat.name_en, cat.name_ar)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[240px] overflow-y-auto pe-1">
              {filteredProducts.map((p) => {
                const isSelected = outfit[activeSlot]?.id === p.id;
                const pTitle = pickLocalized(locale, p.name_fr, p.name_en, p.name_ar);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleAssignProduct(p)}
                    className={`rounded-xl border overflow-hidden text-start transition ${
                      isSelected
                        ? 'border-[#263a30] ring-2 ring-[#263a30]/20 bg-[#f6f4e9]'
                        : 'border-[#e3e5dc] hover:border-[#b9c0b2]'
                    }`}
                  >
                    <div className="aspect-square bg-[#efebe3] overflow-hidden">
                      <img
                        src={getPrimaryImage(p)}
                        alt={pTitle}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-2">
                      <p className="text-[11px] font-medium text-[#242822] truncate">{pTitle}</p>
                      <p className="text-[11px] font-semibold text-[#263a30]" dir="ltr">
                        {formatTND(p.price)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Total & Actions */}
            <div className="space-y-3 pt-3 border-t border-[#eceee6]">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#50574d]">
                  {c.totalLabel} ({selectedItems.length} {c.piecesLabel})
                </span>
                <span className="text-base font-semibold text-[#263a30]" dir="ltr">
                  {formatTND(outfitTotal)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleTryOn}
                  disabled={loading || selectedItems.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#263a30] px-4 py-3 text-[13px] font-semibold text-[#f6f4e9] transition hover:bg-[#1e2e26] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {c.generating}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      {c.tryOnBtn}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleAddOutfitToCart}
                  disabled={selectedItems.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#263a30] bg-white px-4 py-3 text-[13px] font-semibold text-[#263a30] transition hover:bg-[#eef0e9] disabled:opacity-45"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {c.addOutfitBtn}
                </button>
              </div>

              {outfit.top && (
                <div className="flex flex-wrap gap-3 text-[11px] text-[#50574d]">
                  {selectedItems.map((p) => (
                    <Link
                      key={p.id}
                      href={`/boutique/${p.slug}`}
                      className="underline underline-offset-4 hover:text-[#263a30]"
                    >
                      {pickLocalized(locale, p.name_fr, p.name_en, p.name_ar)}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
