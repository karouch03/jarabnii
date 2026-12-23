'use client';

import React, { useState } from 'react';
import type { Category, Look, Product } from '@/types/database';
import type { TryOnModel } from '@/lib/data/tryon-models';
import { useLanguage } from '@/contexts/LanguageContext';
import { LookStudio } from './LookStudio';
import { VirtualTryOnStudio } from './VirtualTryOnStudio';

interface LookHubProps {
  looks: Look[];
  models: TryOnModel[];
  products: Product[];
  categories: Category[];
}

const labels = {
  fr: {
    tryOn: 'Essayage virtuel (6 modèles)',
    editorial: 'Looks éditoriaux',
  },
  en: {
    tryOn: 'Virtual Try-On (6 models)',
    editorial: 'Editorial looks',
  },
  ar: {
    tryOn: 'التجربة على الموديل (6 موديلات)',
    editorial: 'إطلالات جاهزة',
  },
};

export function LookHub({ looks, models, products, categories }: LookHubProps) {
  const { locale } = useLanguage();
  const [tab, setTab] = useState<'tryon' | 'editorial'>('tryon');
  const l = labels[locale];

  return (
    <div className="bg-[#faf9f6] min-h-screen">
      <div className="border-b border-[#dedbd3] bg-[#efebe3]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-[5.1%] pt-5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('tryon')}
            className={`px-4 py-2.5 text-[13px] font-semibold rounded-t-xl border border-b-0 transition ${
              tab === 'tryon'
                ? 'bg-[#faf9f6] text-[#263a30] border-[#dedbd3]'
                : 'bg-transparent text-[#50574d] border-transparent hover:text-[#263a30]'
            }`}
          >
            {l.tryOn}
          </button>
          <button
            type="button"
            onClick={() => setTab('editorial')}
            className={`px-4 py-2.5 text-[13px] font-semibold rounded-t-xl border border-b-0 transition ${
              tab === 'editorial'
                ? 'bg-[#faf9f6] text-[#263a30] border-[#dedbd3]'
                : 'bg-transparent text-[#50574d] border-transparent hover:text-[#263a30]'
            }`}
          >
            {l.editorial}
          </button>
        </div>
      </div>

      {tab === 'tryon' ? (
        <VirtualTryOnStudio models={models} products={products} categories={categories} />
      ) : (
        <LookStudio looks={looks} />
      )}
    </div>
  );
}
