'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import type { Locale } from '@/types/database';

export function SiteHeader() {
  const pathname = usePathname();
  const { locale, setLocale, t } = useLanguage();
  const { count, openCart } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: '/boutique', label: t.nav.shop },
    { href: '/look', label: t.nav.looks },
    { href: '/a-propos', label: t.nav.about },
  ];

  return (
    <header className="sticky top-0 z-40 h-[62px] sm:h-[77px] bg-[#faf9f6]/95 backdrop-blur-md border-b border-[#dedbd3]">
      <div className="h-full max-w-[1680px] mx-auto px-4 sm:px-[5.1%] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="md:hidden grid place-items-center w-9 h-9 rounded-full border border-[#d7d5cc] text-[#242822]"
            aria-label={t.nav.menu}
          >
            <Menu className="w-[18px] h-[18px]" strokeWidth={1.8} />
          </button>
          <Link href="/" aria-label="JR">
            <span className="hidden sm:inline-flex">
              <BrandLogo size="md" />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo size="sm" />
            </span>
          </Link>
        </div>

        <nav className="hidden md:flex items-center gap-7 lg:gap-8" aria-label="Navigation principale">
          {navLinks.map((link) => {
            const active =
              pathname === link.href ||
              (link.href !== '/' && pathname?.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-[14px] font-semibold transition-colors ${
                  active ? 'text-[#263a30] underline underline-offset-8 decoration-2' : 'text-[#454c43] hover:text-[#243e30]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <label className="sr-only" htmlFor="header-lang-select">
            Langue
          </label>
          <select
            id="header-lang-select"
            value={locale}
            onChange={(e) => setLocale(e.target.value as Locale)}
            className="border border-[#d7d5cc] rounded-full bg-transparent px-2.5 py-1.5 sm:px-3 sm:py-2 text-[12px] font-bold text-[#242822] hover:border-[#536e57] transition-colors"
            aria-label="Langue"
          >
            <option value="fr">FR</option>
            <option value="ar">عربي</option>
            <option value="en">EN</option>
          </select>

          <motion.button
            id="jarbnii-cart-target"
            type="button"
            onClick={openCart}
            key={count}
            initial={count > 0 ? { scale: 1 } : false}
            animate={count > 0 ? { scale: [1, 1.14, 0.96, 1] } : undefined}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex items-center gap-2 border border-[#d6d5cd] hover:border-[#536e57] rounded-full px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-[13px] font-semibold text-[#242822] transition-colors bg-[#faf9f6]"
            aria-label={t.nav.cart}
          >
            <ShoppingBag className="w-[17px] h-[17px]" strokeWidth={1.7} />
            <span className="hidden sm:inline">{t.nav.cart}</span>
            <motion.span
              key={`badge-${count}`}
              initial={count > 0 ? { scale: 0.65 } : false}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18 }}
              className="bg-[#263a30] text-white rounded-full min-w-[21px] h-[21px] px-1.5 grid place-items-center text-[11px] font-bold"
            >
              {count}
            </motion.span>
          </motion.button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#17241b]/45 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ x: locale === 'ar' ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: locale === 'ar' ? '100%' : '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="relative z-10 w-[82%] max-w-[320px] h-full bg-[#faf9f6] shadow-2xl flex flex-col p-5"
            >
              <div className="flex items-center justify-between pb-5 border-b border-[#dedbd3]">
                <BrandLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="w-8 h-8 rounded-full bg-[#e8e6df] grid place-items-center"
                  aria-label={t.nav.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="flex flex-col py-6 gap-2">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className="py-3 px-3 rounded-xl text-[17px] font-medium text-[#242822] hover:bg-[#efebe3] transition-colors"
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  href="/commande"
                  onClick={() => setMobileOpen(false)}
                  className="py-3 px-3 rounded-xl text-[17px] font-medium text-[#242822] hover:bg-[#efebe3] transition-colors"
                >
                  {t.cart.checkout}
                </Link>
                <div className="my-3 border-t border-[#dedbd3]" />
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="py-2.5 px-3 rounded-xl text-[14px] text-[#62685e] hover:bg-[#efebe3]"
                >
                  {t.nav.admin}
                </Link>
              </nav>
              <div className="mt-auto pt-4 border-t border-[#dedbd3] text-xs text-[#62685e] leading-relaxed">
                {t.footer.currencyNote}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </header>
  );
}
