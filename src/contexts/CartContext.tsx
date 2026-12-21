'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { CartItem } from '@/types/database';

const STORAGE_KEY = 'jarbnii_cart_v1';

interface CartContextValue {
  items: CartItem[];
  count: number;
  subtotal: number;
  isOpen: boolean;
  toastMessage: string | null;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, 'key'>, openDrawer?: boolean) => boolean;
  addItemsBulk: (items: Omit<CartItem, 'key'>[], openDrawer?: boolean) => number;
  updateQty: (key: string, delta: number) => void;
  setQty: (key: string, qty: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
  showToast: (message: string) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function makeCartKey(productId: string, variantId: string | null, size: string, color: string) {
  return `${productId}__${variantId ?? `${size}_${color}`}`;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // Ignore parse errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items, hydrated]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback(
    (incoming: Omit<CartItem, 'key'>, openDrawer = false) => {
      if (incoming.max_stock <= 0) return false;
      const key = makeCartKey(incoming.productId, incoming.variantId, incoming.size, incoming.color);
      let added = true;
      setItems((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          const nextQty = Math.min(existing.max_stock, existing.quantity + incoming.quantity);
          if (nextQty === existing.quantity) {
            added = false;
            return prev;
          }
          return prev.map((i) => (i.key === key ? { ...i, quantity: nextQty } : i));
        }
        return [
          ...prev,
          {
            ...incoming,
            key,
            quantity: Math.min(incoming.max_stock, Math.max(1, incoming.quantity)),
          },
        ];
      });
      if (openDrawer) setIsOpen(true);
      return added;
    },
    []
  );

  const addItemsBulk = useCallback(
    (list: Omit<CartItem, 'key'>[], openDrawer = true) => {
      let addedCount = 0;
      setItems((prev) => {
        const next = [...prev];
        for (const incoming of list) {
          if (incoming.max_stock <= 0) continue;
          const key = makeCartKey(
            incoming.productId,
            incoming.variantId,
            incoming.size,
            incoming.color
          );
          const idx = next.findIndex((i) => i.key === key);
          if (idx >= 0) {
            const newQty = Math.min(next[idx].max_stock, next[idx].quantity + incoming.quantity);
            if (newQty > next[idx].quantity) {
              next[idx] = { ...next[idx], quantity: newQty };
              addedCount++;
            }
          } else {
            next.push({
              ...incoming,
              key,
              quantity: Math.min(incoming.max_stock, Math.max(1, incoming.quantity)),
            });
            addedCount++;
          }
        }
        return next;
      });
      if (openDrawer && addedCount > 0) setIsOpen(true);
      return addedCount;
    },
    []
  );

  const updateQty = useCallback((key: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const nextQty = Math.min(item.max_stock, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          return { ...item, quantity: Math.min(item.max_stock, Math.max(0, qty)) };
        })
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const count = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);
  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.unit_price * i.quantity, 0),
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count,
      subtotal,
      isOpen,
      toastMessage,
      openCart,
      closeCart,
      addItem,
      addItemsBulk,
      updateQty,
      setQty,
      removeItem,
      clearCart,
      showToast,
    }),
    [
      items,
      count,
      subtotal,
      isOpen,
      toastMessage,
      openCart,
      closeCart,
      addItem,
      addItemsBulk,
      updateQty,
      setQty,
      removeItem,
      clearCart,
      showToast,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
