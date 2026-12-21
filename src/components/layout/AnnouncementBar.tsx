'use client';

import React from 'react';
import { useLanguage } from '@/contexts/LanguageContext';

export function AnnouncementBar() {
  const { t } = useLanguage();
  return (
    <div className="h-8 bg-[#263a30] text-[#f6f4e9] flex items-center justify-center px-3 text-[10px] sm:text-[11px] tracking-[1.2px] font-semibold text-center uppercase">
      {t.notice}
    </div>
  );
}
