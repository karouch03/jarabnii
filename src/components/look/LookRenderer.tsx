'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Box, Layers, Plus } from 'lucide-react';
import type { Locale, Look, LookItem, LookMediaMode } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import dynamic from 'next/dynamic';

const LookModelViewer = dynamic(
  () => import('./LookModelViewer').then((module) => module.LookModelViewer),
  { ssr: false }
);

interface LookRendererProps {
  look: Look;
  mode: LookMediaMode;
  combinationKey?: string;
  activeItemId?: string | null;
  onSelectItem?: (item: LookItem) => void;
  showHotspots?: boolean;
  locale: Locale;
  className?: string;
}

/**
 * Abstraction de rendu pour Jarbnii Look :
 * - 'photo'        : Photos préparées avec transitions fluides (actif par défaut)
 * - 'composite_2d' : Architecture prête pour superposer des calques PNG alignés
 * - 'model_3d'     : Prêt pour des modèles réels .glb / .gltf (AUCUNE fausse rotation CSS)
 */
export function LookRenderer({
  look,
  mode,
  combinationKey = 'default',
  activeItemId,
  onSelectItem,
  showHotspots = true,
  locale,
  className = '',
}: LookRendererProps) {
  const { t } = useLanguage();
  const mediaList = look.media ?? [];
  const lookName = pickLocalized(locale, look.name_fr, look.name_en, look.name_ar);

  const photoMedia =
    mediaList.find((m) => m.mode === 'photo' && m.combination_key === combinationKey) ??
    mediaList.find((m) => m.mode === 'photo' && m.is_primary) ??
    mediaList.find((m) => m.mode === 'photo');

  const compositeLayers = mediaList
    .filter((m) => m.mode === 'composite_2d')
    .sort((a, b) => Number(a.layer_metadata?.zIndex ?? a.sort_order) - Number(b.layer_metadata?.zIndex ?? b.sort_order));

  const model3DMedia = mediaList.find((m) => m.mode === 'model_3d');

  if (mode === 'model_3d' && !model3DMedia) {
    return (
      <div className={`relative w-full h-full flex items-center justify-center p-6 text-center bg-[#ece8df] ${className}`}>
        <div className="max-w-xs space-y-3 rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-6 shadow-sm">
          <div className="mx-auto w-12 h-12 rounded-full bg-[#e6ece4] text-[#263a30] grid place-items-center">
            <Box className="w-6 h-6" strokeWidth={1.6} />
          </div>
          <h4 className="font-editorial text-[22px] text-[#242822]">{t.lookStudio.mode3D}</h4>
          <p className="text-[13px] text-[#50574d] leading-relaxed">
            {t.lookStudio.model3DUnavailable}
          </p>
          <p className="text-[11px] font-semibold tracking-[1px] uppercase text-[#405747]">
            Format requis : .GLB / .GLTF
          </p>
        </div>
      </div>
    );
  }

  if (mode === 'model_3d' && model3DMedia) {
    return <LookModelViewer url={model3DMedia.media_url} label={lookName}
      errorLabel={t.lookStudio.model3DUnavailable} />;
  }

  if (mode === 'composite_2d' && compositeLayers.length === 0) {
    return (
      <div className={`relative w-full h-full flex items-center justify-center p-6 ${className}`}>
        {photoMedia && (
          <img
            src={photoMedia.media_url}
            alt={lookName}
            className="absolute inset-0 w-full h-full object-contain opacity-25 blur-[1px] model-mask"
          />
        )}
        <div className="relative z-10 max-w-xs space-y-3 rounded-2xl bg-[#faf9f6]/95 border border-[#dedbd3] p-6 text-center shadow-sm backdrop-blur-sm">
          <div className="mx-auto w-12 h-12 rounded-full bg-[#e6ece4] text-[#263a30] grid place-items-center">
            <Layers className="w-6 h-6" strokeWidth={1.6} />
          </div>
          <h4 className="font-editorial text-[22px] text-[#242822]">{t.lookStudio.modeComposite}</h4>
          <p className="text-[13px] text-[#50574d] leading-relaxed">
            {t.lookStudio.compositeSoon}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative h-full aspect-[2/3] max-w-full ${className}`}>
      <AnimatePresence mode="wait">
        {mode === 'composite_2d' && compositeLayers.length > 0 ? (
          <motion.div
            key={`${look.id}-composite-${combinationKey}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="relative w-full h-full"
          >
            {compositeLayers.map((layer) => (
              <img
                key={layer.id}
                src={layer.media_url}
                alt={lookName}
                className="absolute inset-0 w-full h-full object-contain model-mask"
                style={{ zIndex: Number(layer.layer_metadata?.zIndex ?? layer.sort_order) }}
              />
            ))}
          </motion.div>
        ) : (
          <motion.img
            key={`${look.id}-${photoMedia?.id ?? 'none'}-${combinationKey}`}
            src={photoMedia?.media_url ?? '/images/looks/black.webp'}
            alt={lookName}
            initial={{ opacity: 0, scale: 1.015 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="w-full h-full object-contain object-center select-none model-mask"
            draggable={false}
          />
        )}
      </AnimatePresence>

      {showHotspots &&
        (look.items ?? []).map((item) => {
          const isActive = activeItemId === item.id;
          const productTitle = item.product
            ? pickLocalized(locale, item.product.name_fr, item.product.name_en, item.product.name_ar)
            : '';

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem?.(item)}
              aria-label={productTitle}
              style={{ left: `${item.hotspot_x}%`, top: `${item.hotspot_y}%` }}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 w-[26px] h-[26px] rounded-full grid place-items-center border transition-all duration-200 z-10 ${
                isActive
                  ? 'bg-[#263a30] text-white border-[#263a30] scale-125 shadow-[0_0_0_6px_rgba(38,58,48,0.2)]'
                  : 'bg-[#faf9f6] text-[#263a30] border-[#263a30] shadow-[0_0_0_5px_rgba(250,249,246,0.45)] hover:scale-115 hover:bg-[#263a30] hover:text-white'
              }`}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-1/2 -translate-x-1/2 -top-9 whitespace-nowrap rounded-full bg-[#263a30] text-[#f6f4e9] text-[11px] font-medium px-2.5 py-1 shadow-md hidden sm:block">
                {productTitle}
              </span>
            </button>
          );
        })}
    </div>
  );
}
