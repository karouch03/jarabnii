'use client';

import React from 'react';

export function BrandLogo({
  size = 'md',
  light = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
}) {
  const boxClass =
    size === 'sm'
      ? 'w-[29px] h-[29px] rounded-[8px]'
      : size === 'lg'
        ? 'w-[40px] h-[40px] rounded-[11px]'
        : 'w-[35px] h-[35px] rounded-[10px]';
  const iconClass = size === 'sm' ? 'w-[18px] h-[18px]' : size === 'lg' ? 'w-[24px] h-[24px]' : 'w-[21px] h-[21px]';
  const textClass =
    size === 'sm'
      ? 'text-[22px] tracking-[-1.2px]'
      : size === 'lg'
        ? 'text-[34px] tracking-[-2px]'
        : 'text-[27px] sm:text-[30px] tracking-[-1.8px]';

  return (
    <span
      dir="ltr"
      className={`inline-flex items-center gap-2.5 font-extrabold leading-none select-none ${textClass} ${
        light ? 'text-[#f6f4e9]' : 'text-[#242822]'
      }`}
    >
      <span
        className={`grid place-items-center shrink-0 ${boxClass} ${
          light ? 'bg-[#f6f4e9] text-[#263a30]' : 'bg-[#263a30] text-white'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
          aria-hidden="true"
        >
          <path d="M15 4v12a4 4 0 0 1-8 0v-2M11 4h8" />
        </svg>
      </span>
      <span className="font-sans">Jarbnii</span>
    </span>
  );
}
