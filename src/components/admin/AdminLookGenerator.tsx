'use client';

import React, { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import type { Product } from '@/types/database';
import { DEFAULT_TRYON_MODELS } from '@/lib/data/tryon-models';

interface AdminLookGeneratorProps {
  products: Product[];
  onGenerated: (payload: {
    imageUrl: string;
    items: Record<string, { x: number; y: number }>;
  }) => void;
}

export function AdminLookGenerator({ products, onGenerated }: AdminLookGeneratorProps) {
  const activeProducts = products.filter((p) => p.is_active);
  const [modelSlug, setModelSlug] = useState(DEFAULT_TRYON_MODELS[0].slug);
  const [topId, setTopId] = useState('');
  const [bottomId, setBottomId] = useState('');
  const [shoesId, setShoesId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!topId && !bottomId && !shoesId) {
      setError('Sélectionnez au moins un article (Haut, Bas ou Chaussures).');
      return;
    }

    setLoading(true);
    setError(null);
    setPreviewUrl(null);

    try {
      const res = await fetch('/api/try-on', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model_slug: modelSlug,
          top_product_id: topId || null,
          bottom_product_id: bottomId || null,
          shoes_product_id: shoesId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === 'hf_quota_exceeded') {
          setError('Quota gratuit Hugging Face atteint. Réessayez plus tard ou ajoutez HF_TOKEN / FASHN_API_KEY.');
        } else {
          setError(data.reason ? `${data.error} (${data.reason})` : (data.error ?? 'Échec de la génération IA.'));
        }
        return;
      }

      const items: Record<string, { x: number; y: number }> = {};
      if (topId) items[topId] = { x: 50, y: 36 };
      if (bottomId) items[bottomId] = { x: 50, y: 66 };
      if (shoesId) items[shoesId] = { x: 50, y: 90 };

      setPreviewUrl(data.result_url);
      onGenerated({ imageUrl: data.result_url, items });
    } catch {
      setError('Erreur réseau lors de la génération.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#f1efe8] border border-[#d6d3c9] p-4 space-y-3">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-[#263a30]">
        <Sparkles className="w-4 h-4" />
        <span>Générer un look IA (Admin uniquement)</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {DEFAULT_TRYON_MODELS.map((m) => (
          <button
            key={m.slug}
            type="button"
            onClick={() => setModelSlug(m.slug)}
            className={`rounded-lg border overflow-hidden text-center transition ${
              modelSlug === m.slug
                ? 'border-[#263a30] ring-2 ring-[#263a30]/20 bg-white'
                : 'border-[#d3d1c7] bg-white/70 hover:border-[#263a30]'
            }`}
          >
            <img
              src={m.image_url}
              alt={m.name_fr}
              className="w-full h-14 object-cover object-top"
            />
            <span className="block py-1 text-[10px] font-semibold text-[#263a30] truncate px-1">
              {m.name_fr}
            </span>
          </button>
        ))}
      </div>

      <div className="space-y-2 text-[12px]">
        <select
          value={topId}
          onChange={(e) => setTopId(e.target.value)}
          className="w-full rounded-lg border border-[#d3d1c7] bg-white px-2.5 py-2"
        >
          <option value="">Haut / T-shirt (optionnel)</option>
          {activeProducts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name_fr}
            </option>
          ))}
        </select>

        <select
          value={bottomId}
          onChange={(e) => setBottomId(e.target.value)}
          className="w-full rounded-lg border border-[#d3d1c7] bg-white px-2.5 py-2"
        >
          <option value="">Bas / Pantalon (optionnel)</option>
          {activeProducts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name_fr}
            </option>
          ))}
        </select>

        <select
          value={shoesId}
          onChange={(e) => setShoesId(e.target.value)}
          className="w-full rounded-lg border border-[#d3d1c7] bg-white px-2.5 py-2"
        >
          <option value="">Chaussures (ajoutées aux hotspots)</option>
          {activeProducts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name_fr}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="rounded-lg border border-[#e2c2be] bg-[#f4e2e0] px-2.5 py-2 text-[11px] text-[#7c2924]">
          {error}
        </p>
      )}

      {previewUrl && (
        <div className="rounded-xl overflow-hidden border border-[#d3d1c7] bg-white">
          <img
            src={previewUrl}
            alt="Aperçu look IA généré"
            className="w-full h-48 object-contain"
          />
          <p className="text-[11px] text-[#263a30] bg-[#e6ece4] px-2.5 py-1.5 text-center font-medium">
            Image & articles remplis automatiquement ci-dessous ↓
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={handleGenerate}
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#263a30] text-[#f6f4e9] py-2 text-[12px] font-semibold disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Génération en cours...
          </>
        ) : (
          <>
            <Sparkles className="w-3.5 h-3.5" />
            Générer avec l’IA
          </>
        )}
      </button>
    </div>
  );
}
