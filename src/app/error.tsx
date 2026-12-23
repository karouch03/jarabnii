'use client';

import { useLanguage } from '@/contexts/LanguageContext';

export default function StoreError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { locale } = useLanguage();
  const copy = {
    fr: ['La boutique est momentanément indisponible.', 'Réessayer'],
    en: ['The store is temporarily unavailable.', 'Try again'],
    ar: ['المتجر غير متاح مؤقتًا.', 'إعادة المحاولة'],
  }[locale];
  return <div className="max-w-xl mx-auto px-5 py-20 text-center space-y-5">
    <p role="alert" className="text-lg text-[#263a30]">{copy[0]}</p>
    <button type="button" onClick={reset} className="rounded-full bg-[#263a30] text-white px-6 py-3">{copy[1]}</button>
  </div>;
}
