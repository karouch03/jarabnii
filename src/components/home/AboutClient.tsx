'use client';

import React from 'react';
import Link from 'next/link';
import { Banknote, Clock, Instagram, Mail, Phone, RefreshCw, Truck } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { storeContact } from '@/lib/store-contact';

export function AboutClient() {
  const { t } = useLanguage();

  return (
    <div className="bg-[#faf9f6] min-h-screen">
      <section className="bg-[#efebe3] border-b border-[#dedbd3]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-20">
          <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
            <span className="eyebrow-dot" />
            <span>{t.aboutPage.eyebrow}</span>
          </div>
          <h1 className="font-editorial font-normal text-[40px] sm:text-[58px] leading-[1.03] tracking-[-0.04em] text-[#242822] mt-4 max-w-3xl">
            {t.aboutPage.title}
          </h1>
          <p className="text-[16px] sm:text-[18px] text-[#50574d] leading-relaxed mt-5 max-w-2xl">
            {t.aboutPage.intro}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/look"
              className="rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white px-7 py-3.5 text-[14px] font-semibold transition-colors"
            >
              {t.nav.looks}
            </Link>
            <Link
              href="/boutique"
              className="rounded-full border border-[#263a30] text-[#263a30] hover:bg-[#e6ece4] px-7 py-3.5 text-[14px] font-semibold transition-colors"
            >
              {t.nav.shop}
            </Link>
          </div>
        </div>
      </section>

      <section id="livraison" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-3xl bg-[#f4f1ea] border border-[#dedbd3] p-7 space-y-3">
          <div className="w-11 h-11 rounded-full bg-[#263a30] text-[#f6f4e9] grid place-items-center">
            <Truck className="w-5 h-5" />
          </div>
          <h2 className="font-editorial text-[26px] text-[#242822]">{t.aboutPage.deliveryTitle}</h2>
          <p className="text-[14px] text-[#50574d] leading-relaxed">{t.aboutPage.deliveryDesc}</p>
        </div>

        <div className="rounded-3xl bg-[#f4f1ea] border border-[#dedbd3] p-7 space-y-3">
          <div className="w-11 h-11 rounded-full bg-[#263a30] text-[#f6f4e9] grid place-items-center">
            <Banknote className="w-5 h-5" />
          </div>
          <h2 className="font-editorial text-[26px] text-[#242822]">{t.aboutPage.paymentTitle}</h2>
          <p className="text-[14px] text-[#50574d] leading-relaxed">{t.aboutPage.paymentDesc}</p>
        </div>

        <div className="rounded-3xl bg-[#f4f1ea] border border-[#dedbd3] p-7 space-y-3">
          <div className="w-11 h-11 rounded-full bg-[#263a30] text-[#f6f4e9] grid place-items-center">
            <RefreshCw className="w-5 h-5" />
          </div>
          <h2 className="font-editorial text-[26px] text-[#242822]">{t.aboutPage.returnsTitle}</h2>
          <p className="text-[14px] text-[#50574d] leading-relaxed">{t.aboutPage.returnsDesc}</p>
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pb-16">
        <div className="rounded-3xl bg-white border border-[#dedbd3] p-8 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div>
            <h2 className="font-editorial text-[34px] text-[#242822]">{t.aboutPage.contactTitle}</h2>
            <p className="text-[15px] text-[#50574d] leading-relaxed mt-2">{t.aboutPage.contactDesc}</p>
          </div>
          <div className="space-y-3 text-[14px] text-[#242822]">
            {storeContact.phone && <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#263a30]" />
              <a dir="ltr" href={`tel:${storeContact.phone.replace(/[^+\d]/g, '')}`}>{storeContact.phone}</a>
            </div>}
            {storeContact.email && <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#263a30]" />
              <a href={`mailto:${storeContact.email}`}>{storeContact.email}</a>
            </div>}
            {storeContact.instagram && <div className="flex items-center gap-3">
              <Instagram className="w-4 h-4 text-[#263a30]" />
              <span>{storeContact.instagram}</span>
            </div>}
            <div className="flex items-center gap-3 text-[#62685e]">
              <Clock className="w-4 h-4 text-[#263a30]" />
              <span>{t.aboutPage.hours}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
