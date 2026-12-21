'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatTND } from '@/lib/data/store-utils';
import { pickLocalized } from '@/types/database';

export function CartDrawer() {
  const { items, subtotal, isOpen, closeCart, updateQty, removeItem } = useCart();
  const { locale, isRtl, t } = useLanguage();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCart();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, closeCart]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="fixed inset-0 bg-[#17241b]/45 backdrop-blur-[2px]"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-drawer-title"
            initial={{ x: isRtl ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: isRtl ? '-100%' : '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className={`relative z-10 w-full max-w-[430px] h-full bg-[#faf9f6] shadow-2xl flex flex-col ${
              isRtl ? 'rounded-r-2xl mr-auto' : 'rounded-l-2xl ml-auto'
            }`}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#dedbd3]">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#263a30]" strokeWidth={1.7} />
                <h2 id="cart-drawer-title" className="font-editorial text-[26px] leading-none tracking-[-0.5px]">
                  {t.cart.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeCart}
                className="w-8 h-8 rounded-full bg-[#e8e6df] hover:bg-[#ddd9cf] grid place-items-center transition-colors"
                aria-label={t.nav.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-16 h-16 rounded-full bg-[#efebe3] grid place-items-center mb-4 text-[#405747]">
                    <ShoppingBag className="w-7 h-7" strokeWidth={1.4} />
                  </div>
                  <p className="text-[#50574d] text-[15px] mb-5">{t.cart.empty}</p>
                  <Link
                    href="/boutique"
                    onClick={closeCart}
                    className="inline-flex items-center justify-center rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white px-6 py-3 text-sm font-semibold transition-colors"
                  >
                    {t.cart.emptyCta}
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-[#dedbd2]">
                  {items.map((item) => {
                    const title = pickLocalized(
                      locale,
                      item.name_fr,
                      item.name_en,
                      item.name_ar
                    );
                    return (
                      <li key={item.key} className="py-4 flex gap-3.5 items-start">
                        <Link
                          href={`/boutique/${item.slug}`}
                          onClick={closeCart}
                          className="w-[70px] h-[84px] rounded-xl overflow-hidden bg-[#e9e6df] shrink-0 block"
                        >
                          <img
                            src={item.image_url}
                            alt={title}
                            className="w-full h-full object-cover"
                          />
                        </Link>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/boutique/${item.slug}`}
                              onClick={closeCart}
                              className="text-[14px] font-semibold text-[#242822] leading-snug hover:text-[#263a30] line-clamp-2"
                            >
                              {title}
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeItem(item.key)}
                              className="text-[#71766d] hover:text-[#7c2924] p-1 transition-colors shrink-0"
                              aria-label={t.cart.remove}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[12px] text-[#62685e]">
                            <span>
                              {t.cart.size}: <strong className="text-[#242822]">{item.size}</strong>
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              {item.color_hex && (
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/15 inline-block"
                                  style={{ backgroundColor: item.color_hex }}
                                />
                              )}
                              {item.color}
                            </span>
                          </div>
                          <div className="mt-3 flex items-center justify-between">
                            <div className="inline-flex items-center border border-[#d6d5cc] rounded-full overflow-hidden bg-white">
                              <button
                                type="button"
                                onClick={() => updateQty(item.key, -1)}
                                className="w-7 h-7 grid place-items-center hover:bg-[#efebe3] transition-colors"
                                aria-label="−"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-8 text-center text-[13px] font-semibold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(item.key, 1)}
                                disabled={item.quantity >= item.max_stock}
                                className="w-7 h-7 grid place-items-center hover:bg-[#efebe3] disabled:opacity-40 transition-colors"
                                aria-label="+"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <span className="text-[14px] font-semibold text-[#242822]">
                              {formatTND(item.unit_price * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-[#dedbd3] px-6 py-5 bg-[#f4f1ea] space-y-3">
                <div className="flex justify-between text-[13px] text-[#50574d]">
                  <span>{t.cart.subtotal}</span>
                  <span className="font-semibold text-[#242822]">{formatTND(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[13px] text-[#50574d]">
                  <span>{t.cart.shipping}</span>
                  <span>{t.cart.shippingCalc}</span>
                </div>
                <div className="pt-2 border-t border-[#dedbd3] flex justify-between text-[15px] font-bold text-[#242822]">
                  <span>{t.cart.total}</span>
                  <span>{formatTND(subtotal)}</span>
                </div>
                <p className="text-[11px] text-[#62685e] text-center">{t.cart.codOnly}</p>
                <Link
                  href="/commande"
                  onClick={closeCart}
                  className="w-full inline-flex items-center justify-center rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white py-3.5 text-[14px] font-semibold transition-colors"
                >
                  {t.cart.checkout}
                </Link>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
