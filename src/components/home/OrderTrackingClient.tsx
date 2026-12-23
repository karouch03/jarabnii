'use client';

import React, { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { PackageSearch } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatTND, ORDER_STATUS_COLORS } from '@/lib/data/store-utils';
import type { OrderStatus } from '@/types/database';

interface TrackedOrderItem {
  product_name_fr: string;
  product_name_en: string;
  product_name_ar: string;
  size: string;
  color: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  image_url: string | null;
}

interface TrackedOrder {
  order_number: string;
  status: OrderStatus;
  governorate_name: string;
  city: string;
  subtotal: number;
  shipping_fee: number;
  total: number;
  created_at: string;
  updated_at: string;
  items: TrackedOrderItem[];
}

const FLOW_STEPS: OrderStatus[] = [
  'new',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
];

const copy = {
  fr: {
    title: 'Suivre ma commande',
    subtitle:
      'Saisissez votre numéro de commande (ex. JRB-2026-XXXXXXXX) et le téléphone tunisien utilisé lors de l’achat.',
    orderNumberLabel: 'Numéro de commande',
    phoneLabel: 'Téléphone',
    submit: 'Rechercher',
    searching: 'Recherche en cours...',
    itemsTitle: 'Articles',
    destination: 'Destination',
    subtotal: 'Sous-total',
    shipping: 'Livraison',
    freeShipping: 'Offerte',
    total: 'Total à la livraison',
    termsLink: 'Conditions générales et retours',
    closedNote: 'Statut actuel de votre commande :',
    statuses: {
      new: 'Nouvelle',
      confirmed: 'Confirmée',
      preparing: 'En préparation',
      shipped: 'Expédiée',
      delivered: 'Livrée',
      cancelled: 'Annulée',
      returned: 'Retournée',
    } as Record<OrderStatus, string>,
    errors: {
      invalid_input: 'Veuillez vérifier le numéro de commande et le numéro de téléphone.',
      demo_mode: 'Le suivi de commande nécessite la connexion à la base de données.',
      server_config: 'Configuration serveur incomplète.',
      not_found: 'Aucune commande ne correspond à ces informations.',
      server_error: 'Impossible de récupérer la commande pour le moment.',
    } as Record<string, string>,
  },
  en: {
    title: 'Track my order',
    subtitle:
      'Enter your order number (e.g. JRB-2026-XXXXXXXX) and the Tunisian phone number used at checkout.',
    orderNumberLabel: 'Order number',
    phoneLabel: 'Phone',
    submit: 'Track order',
    searching: 'Searching...',
    itemsTitle: 'Items',
    destination: 'Destination',
    subtotal: 'Subtotal',
    shipping: 'Shipping',
    freeShipping: 'Free',
    total: 'Total due on delivery',
    termsLink: 'Terms and returns policy',
    closedNote: 'Current order status:',
    statuses: {
      new: 'New',
      confirmed: 'Confirmed',
      preparing: 'Preparing',
      shipped: 'Shipped',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
      returned: 'Returned',
    } as Record<OrderStatus, string>,
    errors: {
      invalid_input: 'Please check your order number and phone number.',
      demo_mode: 'Order tracking is unavailable in demo mode.',
      server_config: 'Server configuration is incomplete.',
      not_found: 'No order matches these details.',
      server_error: 'Unable to retrieve the order right now.',
    } as Record<string, string>,
  },
  ar: {
    title: 'تتبّع طلبي',
    subtitle:
      'أدخل رقم الطلب (مثال: JRB-2026-XXXXXXXX) ورقم الهاتف التونسي المستخدم عند إتمام الطلب.',
    orderNumberLabel: 'رقم الطلب',
    phoneLabel: 'رقم الهاتف',
    submit: 'بحث',
    searching: 'جارٍ البحث...',
    itemsTitle: 'المنتجات',
    destination: 'الوجهة',
    subtotal: 'المجموع الفرعي',
    shipping: 'التوصيل',
    freeShipping: 'مجاني',
    total: 'الإجمالي عند الاستلام',
    termsLink: 'الشروط العامة وسياسة الاستبدال',
    closedNote: 'الحالة الحالية لطلبك:',
    statuses: {
      new: 'جديد',
      confirmed: 'مؤكّد',
      preparing: 'قيد التحضير',
      shipped: 'تم الشحن',
      delivered: 'تم التسليم',
      cancelled: 'ملغى',
      returned: 'مُرتجع',
    } as Record<OrderStatus, string>,
    errors: {
      invalid_input: 'يُرجى التحقق من رقم الطلب ورقم الهاتف.',
      demo_mode: 'تتبّع الطلبات غير متاح في وضع العرض التجريبي.',
      server_config: 'إعدادات الخادم غير مكتملة.',
      not_found: 'لم يتم العثور على طلب مطابق لهذه البيانات.',
      server_error: 'تعذّر جلب بيانات الطلب حالياً.',
    } as Record<string, string>,
  },
};

export function OrderTrackingClient() {
  const { locale } = useLanguage();
  const content = copy[locale];

  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorKey(null);
    setOrder(null);

    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_number: orderNumber.trim().toUpperCase(),
          customer_phone: phone.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorKey(data.error ?? 'server_error');
        return;
      }

      setOrder(data.order);
    } catch {
      setErrorKey('server_error');
    } finally {
      setLoading(false);
    }
  }

  const currentStepIndex = order ? FLOW_STEPS.indexOf(order.status) : -1;
  const isClosedNegative =
    order?.status === 'cancelled' || order?.status === 'returned';

  const itemName = (item: TrackedOrderItem) => {
    if (locale === 'ar') return item.product_name_ar || item.product_name_fr;
    if (locale === 'en') return item.product_name_en || item.product_name_fr;
    return item.product_name_fr;
  };

  return (
    <article className="max-w-2xl mx-auto px-5 py-14 sm:py-20 space-y-8">
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[1.4px] text-[#50574d]">
          <PackageSearch className="w-4 h-4 text-[#263a30]" />
          <span>COD · TND</span>
        </div>
        <h1 className="font-editorial text-4xl text-[#263a30]">{content.title}</h1>
        <p className="text-[#50574d] leading-relaxed">{content.subtitle}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-[#d6d9ce] bg-[#faf9f2] p-6"
      >
        <div className="space-y-1.5">
          <label htmlFor="track-order-number" className="block text-sm font-medium text-[#263a30]">
            {content.orderNumberLabel}
          </label>
          <input
            id="track-order-number"
            type="text"
            required
            dir="ltr"
            placeholder="JRB-2026-A1B2C3D4"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            className="w-full rounded-lg border border-[#c9cdc1] bg-white px-3.5 py-2.5 text-sm uppercase text-[#263a30] focus:border-[#263a30] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="track-phone" className="block text-sm font-medium text-[#263a30]">
            {content.phoneLabel}
          </label>
          <input
            id="track-phone"
            type="tel"
            required
            dir="ltr"
            placeholder="20 123 456"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-[#c9cdc1] bg-white px-3.5 py-2.5 text-sm text-[#263a30] focus:border-[#263a30] focus:outline-none"
          />
        </div>

        {errorKey && (
          <p className="rounded-lg border border-[#e2c2be] bg-[#f4e2e0] px-3.5 py-2.5 text-sm text-[#7c2924]">
            {content.errors[errorKey] ?? content.errors.server_error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[#263a30] px-4 py-3 text-sm font-medium text-[#f6f4e9] transition hover:bg-[#1e2e26] disabled:opacity-60"
        >
          {loading ? content.searching : content.submit}
        </button>
      </form>

      {order && (
        <section className="space-y-6 rounded-xl border border-[#d6d9ce] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceee6] pb-4">
            <div>
              <p className="text-xs text-[#50574d]">{content.orderNumberLabel}</p>
              <p className="font-mono text-base font-semibold text-[#263a30]" dir="ltr">
                {order.order_number}
              </p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-medium ${ORDER_STATUS_COLORS[order.status]}`}
            >
              {content.statuses[order.status]}
            </span>
          </div>

          {!isClosedNegative ? (
            <ol className="grid grid-cols-5 gap-2 text-center text-[11px] sm:text-xs">
              {FLOW_STEPS.map((step, idx) => {
                const active = idx <= currentStepIndex;
                return (
                  <li key={step} className="space-y-2">
                    <div
                      className={`h-1.5 rounded-full ${
                        active ? 'bg-[#263a30]' : 'bg-[#e3e5dc]'
                      }`}
                    />
                    <span className={active ? 'font-medium text-[#263a30]' : 'text-[#8b9085]'}>
                      {content.statuses[step]}
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="rounded-lg border border-[#e2d0a8] bg-[#f4ebd4] px-3.5 py-2.5 text-sm text-[#6d4f16]">
              {content.closedNote} {content.statuses[order.status]}
            </p>
          )}

          <div className="space-y-2.5 border-t border-[#eceee6] pt-4 text-sm">
            <p className="font-medium text-[#263a30]">{content.itemsTitle}</p>
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 text-[#50574d]">
                <span>
                  {itemName(item)} ({item.size} / {item.color}) × {item.quantity}
                </span>
                <span className="whitespace-nowrap font-medium text-[#263a30]" dir="ltr">
                  {formatTND(Number(item.line_total))}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 border-t border-[#eceee6] pt-4 text-sm">
            <div className="flex justify-between gap-3 text-[#50574d]">
              <span>{content.destination}</span>
              <span className="text-[#263a30]">
                {order.governorate_name} — {order.city}
              </span>
            </div>
            <div className="flex justify-between gap-3 text-[#50574d]">
              <span>{content.subtotal}</span>
              <span dir="ltr">{formatTND(Number(order.subtotal))}</span>
            </div>
            <div className="flex justify-between gap-3 text-[#50574d]">
              <span>{content.shipping}</span>
              <span>
                {Number(order.shipping_fee) === 0
                  ? content.freeShipping
                  : formatTND(Number(order.shipping_fee))}
              </span>
            </div>
            <div className="flex justify-between gap-3 pt-2 text-base font-semibold text-[#263a30]">
              <span>{content.total}</span>
              <span dir="ltr">{formatTND(Number(order.total))}</span>
            </div>
          </div>
        </section>
      )}

      <div className="text-center text-sm text-[#50574d]">
        <Link href="/conditions-generales" className="underline underline-offset-4 hover:text-[#263a30]">
          {content.termsLink}
        </Link>
      </div>
    </article>
  );
}
