'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';

export function Toast() {
  const { toastMessage } = useCart();

  return (
    <AnimatePresence>
      {toastMessage && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 rounded-full bg-[#263a30] text-[#f6f4e9] px-5 py-3 text-sm font-medium shadow-[0_8px_30px_rgba(23,36,27,0.28)] whitespace-nowrap"
        >
          <span className="grid place-items-center w-4 h-4 rounded-full bg-[#597759] text-white">
            <Check className="w-3 h-3" strokeWidth={2.8} />
          </span>
          <span>{toastMessage}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
