'use client';

import React from 'react';
import Link from 'next/link';
import { Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useLanguage } from '@/contexts/LanguageContext';
import { storeContact } from '@/lib/store-contact';

export function SiteFooter() {
  const { t, locale } = useLanguage();
  const privacyLabel = { fr: 'Données personnelles', en: 'Personal data', ar: 'البيانات الشخصية' }[locale];
  const trackLabel = { fr: 'Suivre ma commande', en: 'Track order', ar: 'تتبّع طلبي' }[locale];
  const termsLabel = { fr: 'Conditions générales', en: 'Terms & returns', ar: 'الشروط العامة' }[locale];

  return (
    <footer className="bg-[#263a30] text-[#f6f4e9]">
      <div className="max-w-[1600px] mx-auto px-5 sm:px-[5.1%] py-12 sm:py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <Link href="/">
            <BrandLogo size="sm" light />
          </Link>
          <p className="text-[13px] text-[#d9dfd5] leading-relaxed max-w-[260px]">
            {t.footer.tagline}
          </p>
          <p className="text-[11px] uppercase tracking-[1.2px] text-[#b9c6b6]">
            {t.footer.currencyNote}
          </p>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[1.5px] text-[#b9c6b6] mb-4">
            {t.footer.navTitle}
          </h3>
          <ul className="space-y-2.5 text-[13px]">
            <li>
              <Link href="/" className="text-[#f6f4e9]/90 hover:text-white hover:underline underline-offset-4">
                JR
              </Link>
            </li>
            <li>
              <Link href="/boutique" className="text-[#f6f4e9]/90 hover:text-white hover:underline underline-offset-4">
                {t.nav.shop}
              </Link>
            </li>
            <li>
              <Link href="/look" className="text-[#f6f4e9]/90 hover:text-white hover:underline underline-offset-4">
                {t.nav.looks}
              </Link>
            </li>
            <li>
              <Link href="/a-propos" className="text-[#f6f4e9]/90 hover:text-white hover:underline underline-offset-4">
                {t.nav.about}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[1.5px] text-[#b9c6b6] mb-4">
            {t.footer.infoTitle}
          </h3>
          <ul className="space-y-2.5 text-[13px]">
            <li>
              <Link href="/a-propos#livraison" className="text-[#f6f4e9]/90 hover:text-white hover:underline underline-offset-4">
                {t.footer.delivery}
              </Link>
            </li>
            <li>
              <Link href="/suivi" className="text-[#f6f4e9]/90 hover:text-white hover:underline underline-offset-4">
                {trackLabel}
              </Link>
            </li>
            <li>
              <Link href="/conditions-generales" className="text-[#f6f4e9]/90 hover:text-white hover:underline underline-offset-4">
                {termsLabel}
              </Link>
            </li>
            <li><Link href="/confidentialite" className="text-[#f6f4e9]/90 hover:underline">{privacyLabel}</Link></li>
            <li className="text-[#d9dfd5]">{t.footer.privacy}</li>
            <li>
              <Link href="/commande" className="text-[#f6f4e9]/90 hover:text-white hover:underline underline-offset-4">
                {t.cart.checkout}
              </Link>
            </li>
            <li>
              <Link href="/admin" className="text-[#b9c6b6] hover:text-white hover:underline underline-offset-4 text-[12px]">
                {t.nav.admin}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[1.5px] text-[#b9c6b6] mb-4">
            {t.footer.contactTitle}
          </h3>
          <ul className="space-y-2.5 text-[13px] text-[#d9dfd5]">
            <li className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 shrink-0 text-[#b9c6b6]" />
              <span>{t.footer.location}</span>
            </li>
            {storeContact.phone && <li className="flex items-center gap-2.5" dir="ltr">
              <Phone className="w-4 h-4 shrink-0 text-[#b9c6b6]" />
              <a href={`tel:${storeContact.phone.replace(/[^+\d]/g, '')}`}>{storeContact.phone}</a>
            </li>}
            {storeContact.email && <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 shrink-0 text-[#b9c6b6]" />
              <a href={`mailto:${storeContact.email}`}>{storeContact.email}</a>
            </li>}
            {storeContact.instagram && <li className="flex items-center gap-2.5">
              <Instagram className="w-4 h-4 shrink-0 text-[#b9c6b6]" />
              <span>{storeContact.instagram}</span>
            </li>}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-[5.1%] py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-[#b9c6b6]">
          <span>{t.footer.rights}</span>
          <span>{t.notice}</span>
        </div>
      </div>
    </footer>
  );
}
