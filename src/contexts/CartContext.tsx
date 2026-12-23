'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import type { CartItem } from '@/types/database';

const STORAGE_KEY = 'jarbnii_cart_v1';

interface BagDropItem {
  id: string;
  image_url: string;
  name: string;
  delay: number;
  tilt: number;
  offsetX: number;
}

interface BagDropScene {
  id: string;
  items: BagDropItem[];
  totalAdded: number;
  label: string;
}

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

function getAddedLabel(count: number): string {
  const lang = typeof document !== 'undefined' ? document.documentElement.lang : 'fr';
  if (lang === 'ar') {
    return count > 1 ? `تمت إضافة ${count} قطع إلى السلة` : 'تمت الإضافة إلى السلة';
  }
  if (lang === 'en') {
    return count > 1 ? `${count} items added to bag` : 'Added to your bag';
  }
  return count > 1 ? `${count} articles ajoutés au panier` : 'Ajouté au panier';
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const itemsRef = useRef<CartItem[]>([]);
  const commitItems = useCallback((next: CartItem[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [bagScene, setBagScene] = useState<BagDropScene | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sceneTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerBagDrop = useCallback((added: Omit<CartItem, 'key'>[]) => {
    if (typeof window === 'undefined' || added.length === 0) return;

    const preview = added.slice(0, 3);
    const sceneId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const offsets = preview.length === 1 ? [0] : preview.length === 2 ? [-18, 18] : [-26, 0, 26];
    const tilts = preview.length === 1 ? [-6] : preview.length === 2 ? [-10, 9] : [-12, 3, 11];

    const scene: BagDropScene = {
      id: sceneId,
      totalAdded: added.length,
      label: getAddedLabel(added.length),
      items: preview.map((item, idx) => ({
        id: `${sceneId}-${idx}`,
        image_url: item.image_url,
        name: item.name_fr,
        delay: 0.16 + idx * 0.14,
        tilt: tilts[idx] ?? 0,
        offsetX: offsets[idx] ?? 0,
      })),
    };

    if (sceneTimerRef.current) clearTimeout(sceneTimerRef.current);
    setBagScene(scene);

    const totalDurationMs = preview.length === 1 ? 1250 : preview.length === 2 ? 1450 : 1620;
    sceneTimerRef.current = setTimeout(() => {
      setBagScene((current) => (current?.id === sceneId ? null : current));
    }, totalDurationMs);
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) commitItems(parsed);
      }
    } catch {
      // Ignore parse errors
    } finally {
      setHydrated(true);
    }
  }, [commitItems]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items, hydrated]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (sceneTimerRef.current) clearTimeout(sceneTimerRef.current);
    };
  }, []);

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
      const prev = itemsRef.current;
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const nextQty = Math.min(existing.max_stock, existing.quantity + incoming.quantity);
        if (nextQty <= existing.quantity) return false;
        commitItems(prev.map((i) => (i.key === key ? { ...i, quantity: nextQty } : i)));
      } else {
        commitItems([
          ...prev,
          { ...incoming, key, quantity: Math.min(incoming.max_stock, Math.max(1, incoming.quantity)) },
        ]);
      }
      triggerBagDrop([incoming]);
      if (openDrawer) {
        window.setTimeout(() => setIsOpen(true), 1180);
      }
      return true;
    },
    [commitItems, triggerBagDrop]
  );

  const addItemsBulk = useCallback(
    (list: Omit<CartItem, 'key'>[], openDrawer = true) => {
      let addedCount = 0;
      const addedList: Omit<CartItem, 'key'>[] = [];
      const next = [...itemsRef.current];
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
            addedList.push(incoming);
          }
        } else {
          next.push({
            ...incoming,
            key,
            quantity: Math.min(incoming.max_stock, Math.max(1, incoming.quantity)),
          });
          addedCount++;
          addedList.push(incoming);
        }
      }
      if (addedCount > 0) {
        commitItems(next);
        triggerBagDrop(addedList);
      }
      if (openDrawer && addedCount > 0) {
        window.setTimeout(() => setIsOpen(true), addedList.length >= 3 ? 1520 : 1320);
      }
      return addedCount;
    },
    [commitItems, triggerBagDrop]
  );

  const updateQty = useCallback((key: string, delta: number) => {
    commitItems(
      itemsRef.current
        .map((item) => {
          if (item.key !== key) return item;
          const nextQty = Math.min(item.max_stock, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  }, [commitItems]);

  const setQty = useCallback((key: string, qty: number) => {
    commitItems(
      itemsRef.current
        .map((item) => {
          if (item.key !== key) return item;
          return { ...item, quantity: Math.min(item.max_stock, Math.max(0, qty)) };
        })
        .filter((item) => item.quantity > 0)
    );
  }, [commitItems]);

  const removeItem = useCallback((key: string) => {
    commitItems(itemsRef.current.filter((item) => item.key !== key));
  }, [commitItems]);

  const clearCart = useCallback(() => {
    commitItems([]);
  }, [commitItems]);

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

  const impactDelay = bagScene ? 0.16 + (bagScene.items.length - 1) * 0.14 + 0.38 : 0.5;

  return (
    <CartContext.Provider value={value}>
      {children}

      {/* Scène éditoriale : le sac Jarbnii apparaît devant le client et les articles tombent À L'INTÉRIEUR */}
      <AnimatePresence>
        {bagScene && (
          <motion.div
            key={bagScene.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-none fixed inset-0 z-[9999] flex items-center justify-center bg-[#17241b]/28 backdrop-blur-[3px]"
            aria-hidden="true"
          >
            <motion.div
              initial={{ scale: 0.82, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.88, y: -18, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="flex flex-col items-center gap-4"
            >
              {/* Scène du sac avec profondeur (arrière -> articles -> face avant) */}
              <motion.div
                className="relative w-[190px] h-[250px] flex items-end justify-center"
                animate={{
                  scaleY: [1, 1, 0.91, 1.05, 1],
                  scaleX: [1, 1, 1.06, 0.97, 1],
                  y: [0, 0, 7, -3, 0],
                }}
                transition={{
                  duration: 0.55,
                  delay: impactDelay - 0.14,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                {/* Ombre au sol */}
                <div className="absolute bottom-0 w-[132px] h-[16px] rounded-full bg-[#17241b]/25 blur-[6px]" />

                {/* Anses du sac (arrière) */}
                <svg
                  viewBox="0 0 120 70"
                  className="absolute bottom-[122px] w-[108px] h-[64px] z-[1]"
                  fill="none"
                >
                  <path
                    d="M28 66 C28 18, 92 18, 92 66"
                    stroke="#1c2c24"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                </svg>

                {/* Intérieur sombre du sac (ouverture) */}
                <div className="absolute bottom-[114px] w-[144px] h-[22px] rounded-t-md bg-[#121d17] z-[2] shadow-inner" />

                {/* Articles qui tombent DU HAUT jusque DANS le sac (z-[5] derrière la face avant z-[10]) */}
                <div className="absolute inset-x-0 top-0 bottom-[62px] overflow-hidden z-[5] flex justify-center">
                  {bagScene.items.map((item) => (
                    <motion.div
                      key={item.id}
                      initial={{
                        y: -12,
                        x: item.offsetX,
                        rotate: item.tilt,
                        scale: 1,
                        opacity: 0,
                      }}
                      animate={{
                        y: [0, 22, 138],
                        x: [item.offsetX, item.offsetX * 0.7, item.offsetX * 0.25],
                        rotate: [item.tilt, -item.tilt * 0.4, 0],
                        scale: [0.95, 1.04, 0.62],
                        opacity: [0, 1, 0.95],
                      }}
                      transition={{
                        duration: 0.56,
                        delay: item.delay,
                        times: [0, 0.28, 1],
                        ease: [0.42, 0, 0.62, 1],
                      }}
                      className="absolute top-0 w-[68px] h-[84px] rounded-xl overflow-hidden border-2 border-[#f6f4e9] bg-white shadow-[0_12px_28px_rgba(23,36,27,0.32)]"
                    >
                      <img
                        src={item.image_url}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </motion.div>
                  ))}
                </div>

                {/* Face avant du sac de shopping Jarbnii (z-[10] cache les articles une fois dedans !) */}
                <div className="relative z-[10] w-[148px] h-[126px] rounded-b-[20px] rounded-t-[4px] bg-[linear-gradient(155deg,#2f483b_0%,#263a30_58%,#1d2e26_100%)] border border-[#446050]/60 shadow-[0_22px_45px_rgba(23,36,27,0.36)] flex flex-col items-center justify-center overflow-hidden">
                  {/* Pli supérieur du sac */}
                  <div className="absolute top-0 inset-x-0 h-[14px] bg-[linear-gradient(180deg,rgba(255,255,255,0.12),rgba(0,0,0,0.08))] border-b border-white/10" />

                  {/* Monogramme JR */}
                  <div className="w-11 h-10 rounded-xl border border-[#f6f4e9]/35 bg-[#f6f4e9]/10 grid place-items-center mb-1.5">
                    <span className="font-editorial text-[20px] leading-none text-[#f6f4e9] tracking-tight">JR</span>
                  </div>
                  <span className="text-[10px] font-bold tracking-[3px] uppercase text-[#e6ece4]/90">
                    JR
                  </span>

                  {/* Reflet soyeux qui glisse */}
                  <motion.div
                    initial={{ x: '-140%' }}
                    animate={{ x: '160%' }}
                    transition={{ duration: 0.7, delay: impactDelay, ease: 'easeInOut' }}
                    className="absolute inset-y-0 w-10 bg-white/12 -skew-x-12"
                  />
                </div>

                {/* Anse avant du sac */}
                <svg
                  viewBox="0 0 120 70"
                  className="absolute bottom-[114px] w-[108px] h-[64px] z-[11] drop-shadow-sm"
                  fill="none"
                >
                  <path
                    d="M32 66 C32 22, 88 22, 88 66"
                    stroke="#d7dfd4"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                  />
                </svg>

                {/* Badge confirmation +check qui pop après la chute */}
                <motion.div
                  initial={{ scale: 0, opacity: 0, y: 10 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  transition={{
                    type: 'spring',
                    stiffness: 420,
                    damping: 18,
                    delay: impactDelay,
                  }}
                  className="absolute -top-0 right-1 z-[15] flex items-center gap-1 rounded-full bg-[#f6f4e9] text-[#263a30] border border-[#263a30]/20 px-2.5 py-1 shadow-lg"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                  <span className="text-[12px] font-bold tabular-nums">+{bagScene.totalAdded}</span>
                </motion.div>
              </motion.div>

              {/* Message élégant sous le sac */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: impactDelay - 0.05, duration: 0.25 }}
                className="rounded-full bg-[#263a30] text-[#f6f4e9] px-5 py-2 text-[13px] font-semibold shadow-xl border border-white/10"
              >
                {bagScene.label}
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
