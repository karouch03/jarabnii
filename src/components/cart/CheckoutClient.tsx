'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Banknote, CheckCircle2, ShoppingBag, Truck } from 'lucide-react';
import type { Order, ShippingRate } from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import {
  formatTND,
  generateOrderNumber,
  isValidTunisianPhone,
  normalizeTunisianPhone,
} from '@/lib/data/store-utils';

const LOCAL_ORDERS_KEY = 'jarbnii_demo_orders_v1';

interface OrderConfirmation {
  order_number: string;
  subtotal: number;
  shipping_fee: number;
  total: number;
  governorate_name: string;
  customer_name: string;
  customer_phone: string;
  city: string;
  address: string;
  demoMode: boolean;
}

export function CheckoutClient({ shippingRates }: { shippingRates: ShippingRate[] }) {
  const { locale, t } = useLanguage();
  const { items, subtotal, clearCart } = useCart();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [governorateCode, setGovernorateCode] = useState(shippingRates[0]?.governorate_code ?? 'TUN');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  const selectedRate = useMemo(
    () => shippingRates.find((r) => r.governorate_code === governorateCode) ?? shippingRates[0],
    [shippingRates, governorateCode]
  );

  const shippingFee = useMemo(() => {
    if (!selectedRate || items.length === 0) return 0;
    if (
      selectedRate.free_shipping_threshold !== null &&
      subtotal >= selectedRate.free_shipping_threshold
    ) {
      return 0;
    }
    return selectedRate.fee;
  }, [selectedRate, subtotal, items.length]);

  const total = subtotal + shippingFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim() || !city.trim() || !address.trim()) {
      setErrorMsg(t.checkout.errors.required);
      return;
    }
    if (!isValidTunisianPhone(phone)) {
      setErrorMsg(t.checkout.errors.phone);
      return;
    }
    if (!selectedRate) {
      setErrorMsg(t.checkout.errors.governorate);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: fullName.trim(),
          customer_phone: normalizeTunisianPhone(phone),
          governorate_code: selectedRate.governorate_code,
          city: city.trim(),
          address: address.trim(),
          note: note.trim() || undefined,
          locale,
          items: items.map((i) => ({
            product_id: i.productId,
            variant_id: i.variantId,
            size: i.size,
            color: i.color,
            quantity: i.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || t.checkout.errors.generic);
        setSubmitting(false);
        return;
      }

      // En mode démo local (sans Supabase), stocker dans localStorage pour que /admin voie immédiatement la commande
      if (data.demoMode) {
        const orderRecord: Order = {
          id: data.id || `ord-${Date.now()}`,
          order_number: data.order_number || generateOrderNumber(),
          status: 'new',
          payment_method: 'cod',
          customer_name: fullName.trim(),
          customer_phone: normalizeTunisianPhone(phone),
          governorate_code: selectedRate.governorate_code,
          governorate_name: selectedRate.governorate_fr,
          city: city.trim(),
          address: address.trim(),
          note: note.trim() || null,
          subtotal: data.subtotal,
          shipping_fee: data.shipping_fee,
          total: data.total,
          stock_deducted: true,
          stock_deducted_at: new Date().toISOString(),
          stock_restored_at: null,
          locale,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          items: items.map((i, idx) => ({
            id: `oi-${Date.now()}-${idx}`,
            order_id: data.id || `ord-${Date.now()}`,
            product_id: i.productId,
            variant_id: i.variantId,
            product_sku: i.sku,
            product_name_fr: i.name_fr,
            product_name_en: i.name_en,
            product_name_ar: i.name_ar,
            size: i.size,
            color: i.color,
            image_url: i.image_url,
            unit_price: i.unit_price,
            quantity: i.quantity,
            line_total: i.unit_price * i.quantity,
            created_at: new Date().toISOString(),
          })),
        };
        try {
          const existing = JSON.parse(window.localStorage.getItem(LOCAL_ORDERS_KEY) || '[]');
          window.localStorage.setItem(
            LOCAL_ORDERS_KEY,
            JSON.stringify([orderRecord, ...(Array.isArray(existing) ? existing : [])])
          );
        } catch {
          // ignore
        }
      }

      setConfirmation({
        order_number: data.order_number,
        subtotal: data.subtotal,
        shipping_fee: data.shipping_fee,
        total: data.total,
        governorate_name: data.governorate_name ?? selectedRate.governorate_fr,
        customer_name: fullName.trim(),
        customer_phone: normalizeTunisianPhone(phone),
        city: city.trim(),
        address: address.trim(),
        demoMode: Boolean(data.demoMode),
      });
      clearCart();
    } catch {
      setErrorMsg(t.checkout.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <div className="bg-[#faf9f6] min-h-[75vh] flex items-center justify-center px-4 py-14">
        <div className="max-w-xl w-full rounded-3xl bg-[#f4f1ea] border border-[#dedbd3] p-8 sm:p-10 text-center space-y-5">
          <div className="mx-auto w-16 h-16 rounded-full bg-[#263a30] text-[#f6f4e9] grid place-items-center">
            <CheckCircle2 className="w-8 h-8" strokeWidth={1.7} />
          </div>
          <div className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#405747]">
            {t.checkout.success.eyebrow}
          </div>
          <h1 className="font-editorial text-[36px] sm:text-[42px] leading-tight text-[#242822]">
            {t.checkout.success.title}
          </h1>
          <div className="inline-block rounded-full bg-[#faf9f6] border border-[#d7d5cc] px-5 py-2 text-[14px]">
            <span className="text-[#62685e]">{t.checkout.success.orderNumber}: </span>
            <strong className="text-[#263a30] tracking-[0.8px]" dir="ltr">
              {confirmation.order_number}
            </strong>
          </div>
          <p className="text-[14px] text-[#50574d] leading-relaxed">
            {t.checkout.success.subtitle}
          </p>

          {confirmation.demoMode && (
            <div className="rounded-2xl bg-[#e6ece4] border border-[#c5d2c1] px-4 py-3 text-[12px] text-[#263a30] leading-relaxed">
              {t.checkout.success.demoNotice}
            </div>
          )}

          <div className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-5 text-start text-[13px] space-y-2">
            <div className="flex justify-between">
              <span className="text-[#62685e]">{t.checkout.fullName}</span>
              <span className="font-semibold">{confirmation.customer_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#62685e]">{t.checkout.phone}</span>
              <span className="font-semibold" dir="ltr">{confirmation.customer_phone}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#62685e]">{t.checkout.governorate}</span>
              <span className="font-semibold">{confirmation.governorate_name} — {confirmation.city}</span>
            </div>
            <div className="pt-2 border-t border-[#dedbd3] flex justify-between text-[15px] font-bold text-[#263a30]">
              <span>{t.checkout.total}</span>
              <span>{formatTND(confirmation.total)}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/"
              className="flex-1 rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white py-3.5 text-[14px] font-semibold transition-colors"
            >
              {t.checkout.success.backHome}
            </Link>
            <Link
              href="/boutique"
              className="flex-1 rounded-full border border-[#263a30] text-[#263a30] hover:bg-[#efebe3] py-3.5 text-[14px] font-semibold transition-colors"
            >
              {t.checkout.success.continueShop}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-[#faf9f6] min-h-[70vh] flex flex-col items-center justify-center px-4 py-16 text-center">
        <div className="w-16 h-16 rounded-full bg-[#efebe3] grid place-items-center mb-4 text-[#405747]">
          <ShoppingBag className="w-7 h-7" strokeWidth={1.5} />
        </div>
        <h1 className="font-editorial text-[34px] text-[#242822]">{t.cart.empty}</h1>
        <p className="text-[14px] text-[#62685e] mt-2 mb-6 max-w-md">{t.checkout.emptyCart}</p>
        <Link
          href="/boutique"
          className="rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white px-7 py-3.5 text-[14px] font-semibold"
        >
          {t.cart.emptyCta}
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-[#faf9f6] min-h-screen">
      <div className="bg-[#efebe3] border-b border-[#dedbd3]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-[5.1%] py-9">
          <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[1.5px] uppercase text-[#405747]">
            <span className="eyebrow-dot" />
            <span>{t.checkout.eyebrow}</span>
          </div>
          <h1 className="font-editorial font-normal text-[38px] sm:text-[50px] tracking-[-0.04em] leading-none mt-2">
            {t.checkout.title}
          </h1>
          <p className="text-[#50574d] text-[14px] sm:text-[15px] mt-2">{t.checkout.subtitle}</p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-[1440px] mx-auto px-4 sm:px-[5.1%] py-9 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8 items-start"
      >
        {/* Left Form */}
        <div className="space-y-6 rounded-3xl bg-white border border-[#dedbd3] p-6 sm:p-8">
          <h2 className="font-editorial text-[26px] text-[#242822]">{t.checkout.customerInfo}</h2>

          {errorMsg && (
            <div role="alert" className="rounded-xl bg-[#f4e2e0] border border-[#e2c2be] text-[#7c2924] px-4 py-3 text-[13px] font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-[13px] font-semibold text-[#242822]">
              <span>{t.checkout.fullName} *</span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t.checkout.fullNamePlaceholder}
                autoComplete="name"
                className="w-full rounded-xl border border-[#d3d1c7] bg-[#faf9f6] px-4 py-3 text-[14px] font-normal focus:border-[#263a30]"
              />
            </label>

            <label className="block space-y-1.5 text-[13px] font-semibold text-[#242822]">
              <span>{t.checkout.phone} *</span>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.checkout.phonePlaceholder}
                autoComplete="tel"
                dir="ltr"
                className="w-full rounded-xl border border-[#d3d1c7] bg-[#faf9f6] px-4 py-3 text-[14px] font-normal focus:border-[#263a30]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-[13px] font-semibold text-[#242822]">
              <span>{t.checkout.governorate} *</span>
              <select
                required
                value={governorateCode}
                onChange={(e) => setGovernorateCode(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-[#faf9f6] px-4 py-3 text-[14px] font-normal focus:border-[#263a30]"
              >
                {shippingRates.map((rate) => (
                  <option key={rate.governorate_code} value={rate.governorate_code}>
                    {pickLocalized(locale, rate.governorate_fr, rate.governorate_en, rate.governorate_ar)} — {formatTND(rate.fee)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5 text-[13px] font-semibold text-[#242822]">
              <span>{t.checkout.city} *</span>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t.checkout.cityPlaceholder}
                className="w-full rounded-xl border border-[#d3d1c7] bg-[#faf9f6] px-4 py-3 text-[14px] font-normal focus:border-[#263a30]"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-[13px] font-semibold text-[#242822]">
            <span>{t.checkout.address} *</span>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t.checkout.addressPlaceholder}
              autoComplete="street-address"
              className="w-full rounded-xl border border-[#d3d1c7] bg-[#faf9f6] px-4 py-3 text-[14px] font-normal focus:border-[#263a30]"
            />
          </label>

          <label className="block space-y-1.5 text-[13px] font-semibold text-[#242822]">
            <span>{t.checkout.note}</span>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.checkout.notePlaceholder}
              className="w-full rounded-xl border border-[#d3d1c7] bg-[#faf9f6] px-4 py-3 text-[14px] font-normal focus:border-[#263a30] resize-none"
            />
          </label>

          <div className="pt-4 border-t border-[#dedbd3]">
            <h3 className="text-[13px] font-bold uppercase tracking-[1.2px] text-[#405747] mb-3">
              {t.checkout.paymentMethod}
            </h3>
            <div className="flex items-start gap-3.5 rounded-2xl border-2 border-[#263a30] bg-[#e6ece4]/60 p-4">
              <div className="w-10 h-10 rounded-full bg-[#263a30] text-[#f6f4e9] grid place-items-center shrink-0">
                <Banknote className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[14px] font-bold text-[#242822]">{t.checkout.codLabel}</p>
                <p className="text-[12px] text-[#50574d] mt-0.5">{t.checkout.codSub}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Summary */}
        <aside className="rounded-3xl bg-[#f4f1ea] border border-[#dedbd3] p-6 sm:p-8 space-y-5 lg:sticky lg:top-[100px]">
          <h2 className="font-editorial text-[26px] text-[#242822]">{t.checkout.summaryTitle}</h2>

          <ul className="divide-y divide-[#dedbd3] max-h-[340px] overflow-y-auto pe-1">
            {items.map((item) => (
              <li key={item.key} className="py-3 flex items-center gap-3">
                <img
                  src={item.image_url}
                  alt={item.name_fr}
                  className="w-14 h-16 rounded-lg object-cover bg-[#e9e6df] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-bold text-[#242822] truncate">
                    {pickLocalized(locale, item.name_fr, item.name_en, item.name_ar)}
                  </p>
                  <p className="text-[12px] text-[#62685e]">
                    {item.size} · {item.color} · x{item.quantity}
                  </p>
                </div>
                <span className="text-[13px] font-semibold whitespace-nowrap">
                  {formatTND(item.unit_price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="space-y-2.5 pt-3 border-t border-[#dedbd3] text-[14px]">
            <div className="flex justify-between text-[#50574d]">
              <span>{t.checkout.subtotal}</span>
              <span className="font-semibold text-[#242822]">{formatTND(subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#50574d]">
              <span>{t.checkout.shipping}</span>
              <span className="font-semibold text-[#242822]">
                {shippingFee === 0 ? t.checkout.free : formatTND(shippingFee)}
              </span>
            </div>
            {selectedRate && (
              <div className="flex items-center gap-2 text-[12px] text-[#405747]">
                <Truck className="w-4 h-4 shrink-0" />
                <span>
                  {t.checkout.estimatedDelay}: {selectedRate.estimated_days_min}–{selectedRate.estimated_days_max} {t.checkout.days}
                </span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-3 border-t border-[#dedbd3]">
              <span className="text-[15px] font-bold text-[#242822]">{t.checkout.total}</span>
              <span className="font-editorial text-[30px] text-[#263a30]">
                {formatTND(total)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-[#263a30] hover:bg-[#3b5544] disabled:opacity-60 text-white py-4 text-[14px] font-semibold transition-colors"
          >
            {submitting ? t.checkout.submitting : t.checkout.submit}
          </button>
        </aside>
      </form>
    </div>
  );
}
