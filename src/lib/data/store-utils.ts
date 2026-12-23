import type { Order, OrderStatus, Product } from '@/types/database';

export function getPrimaryImage(product: Product | undefined): string {
  if (!product?.images || product.images.length === 0) {
    return '/images/products/tee.webp';
  }
  const primary = product.images.find((i) => i.is_primary) ?? product.images[0];
  return primary.url;
}

export function getTotalStock(product: Product): number {
  return (product.variants ?? [])
    .filter((v) => v.is_active)
    .reduce((sum, v) => sum + v.stock, 0);
}

export function formatTND(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded} TND` : `${rounded.toFixed(2)} TND`;
}

export function isValidTunisianPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 8) return /^[234579]/.test(digits);
  if (digits.length === 11 && digits.startsWith('216')) {
    return /^[234579]/.test(digits.slice(3));
  }
  return false;
}

export function normalizeTunisianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('216')) return digits.slice(3);
  return digits;
}

export function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `JRB-${year}-${rand}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/(^-|-$)+/g, '');
}

export const ORDER_STATUSES: OrderStatus[] = [
  'new',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  new: 'bg-[#e6ece4] text-[#263a30] border-[#c5d2c1]',
  confirmed: 'bg-[#e3eaf3] text-[#1e3a5f] border-[#c1d0e2]',
  preparing: 'bg-[#f4ebd4] text-[#6d4f16] border-[#e2d0a8]',
  shipped: 'bg-[#e7e4f2] text-[#3a2f63] border-[#cdc7e2]',
  delivered: 'bg-[#263a30] text-[#f6f4e9] border-[#263a30]',
  cancelled: 'bg-[#f4e2e0] text-[#7c2924] border-[#e2c2be]',
  returned: 'bg-[#ece7df] text-[#554f46] border-[#d3cbc0]',
};

export function ordersToCsv(orders: Order[]): string {
  const headers = [
    'Numero',
    'Date',
    'Statut',
    'Client',
    'Telephone',
    'Gouvernorat',
    'Ville',
    'Adresse',
    'Note',
    'Articles',
    'SousTotal_TND',
    'Livraison_TND',
    'Total_TND',
  ];

  const escape = (val: unknown) => {
    const str = String(val ?? '').replace(/\r?\n/g, ' ');
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = orders.map((o) => {
    const itemsSummary = (o.items ?? [])
      .map((it) => `${it.product_name_fr} (${it.size}/${it.color}) x${it.quantity}`)
      .join(' | ');
    return [
      o.order_number,
      new Date(o.created_at).toISOString().slice(0, 16).replace('T', ' '),
      o.status,
      o.customer_name,
      o.customer_phone,
      o.governorate_name,
      o.city,
      o.address,
      o.note ?? '',
      itemsSummary,
      o.subtotal,
      o.shipping_fee,
      o.total,
    ]
      .map(escape)
      .join(',');
  });

  // BOM UTF-8 pour ouverture correcte dans Excel (français / arabe)
  return '\uFEFF' + [headers.join(','), ...rows].join('\n');
}
