'use client';

import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';

const copy = {
  fr: {
    code: 'Erreur 404',
    title: 'Page introuvable',
    description:
      'La page que vous recherchez n’existe plus ou a été déplacée. Explorez nos collections ou retournez à l’accueil.',
    home: 'Retour à l’accueil',
    shop: 'Voir la boutique',
    look: 'JR Look',
  },
  en: {
    code: 'Error 404',
    title: 'Page not found',
    description:
      'The page you are looking for no longer exists or has been moved. Explore our collections or head back home.',
    home: 'Back to home',
    shop: 'Browse shop',
    look: 'JR Look',
  },
  ar: {
    code: 'خطأ 404',
    title: 'الصفحة غير موجودة',
    description:
      'الصفحة التي تبحث عنها غير موجودة أو تم نقلها. يمكنك تصفّح المنتجات أو العودة إلى الصفحة الرئيسية.',
    home: 'العودة للرئيسية',
    shop: 'تصفّح المتجر',
    look: 'JR Look',
  },
};

export function NotFoundClient() {
  const { locale } = useLanguage();
  const content = copy[locale];

  return (
    <section className="max-w-2xl mx-auto px-5 py-20 sm:py-28 text-center space-y-6">
      <p className="text-xs font-bold uppercase tracking-[1.6px] text-[#6b7168]">
        {content.code}
      </p>
      <h1 className="font-editorial text-4xl sm:text-5xl text-[#263a30]">
        {content.title}
      </h1>
      <p className="text-[#50574d] leading-relaxed max-w-md mx-auto">
        {content.description}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          href="/"
          className="rounded-lg bg-[#263a30] px-5 py-2.5 text-sm font-medium text-[#f6f4e9] transition hover:bg-[#1e2e26]"
        >
          {content.home}
        </Link>
        <Link
          href="/boutique"
          className="rounded-lg border border-[#263a30] px-5 py-2.5 text-sm font-medium text-[#263a30] transition hover:bg-[#eef0e9]"
        >
          {content.shop}
        </Link>
        <Link
          href="/look"
          className="px-4 py-2.5 text-sm font-medium text-[#50574d] underline underline-offset-4 hover:text-[#263a30]"
        >
          {content.look}
        </Link>
      </div>
    </section>
  );
}
