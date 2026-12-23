'use client';

import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { storeContact } from '@/lib/store-contact';

const copy = {
  fr: {
    title: 'Conditions générales de vente',
    updated: 'Dernière mise à jour : décembre 2026',
    trackCta: 'Suivre une commande',
    privacyCta: 'Données personnelles',
    sections: [
      [
        '1. Commandes et validation',
        'Toute commande passée sur JR nécessite un nom complet, un numéro de téléphone tunisien valide (8 chiffres) et une adresse de livraison précise. Notre équipe peut vous contacter par téléphone afin de confirmer votre commande avant expédition.',
      ],
      [
        '2. Prix et paiement à la livraison (COD)',
        'Les prix affichés sont en dinars tunisiens (TND). Le paiement s’effectue exclusivement en espèces à la livraison (Cash on Delivery) auprès du livreur. Les frais de livraison dépendent du gouvernorat sélectionné et peuvent être offerts selon le seuil affiché au panier.',
      ],
      [
        '3. Livraison dans les 24 gouvernorats',
        'Nous livrons dans les 24 gouvernorats de Tunisie. Les délais indicatifs varient généralement entre 1 et 4 jours ouvrables selon la région et la disponibilité des articles.',
      ],
      [
        '4. Échanges et retours',
        'Vous pouvez demander un échange de taille ou un retour dans un délai de 7 jours suivant la réception, à condition que l’article soit non porté, dans son état et son emballage d’origine avec ses étiquettes.',
      ],
      [
        '5. Disponibilité des stocks',
        'Les stocks sont mis à jour automatiquement. Si un article devient indisponible après validation de votre commande, nous vous contacterons pour proposer un échange ou une annulation sans frais.',
      ],
      [
        '6. Confidentialité',
        'Les données collectées servent uniquement au traitement et à la livraison de vos commandes. Consultez notre page dédiée aux données personnelles pour en savoir plus.',
      ],
    ],
  },
  en: {
    title: 'Terms and Conditions',
    updated: 'Last updated: December 2026',
    trackCta: 'Track an order',
    privacyCta: 'Personal data',
    sections: [
      [
        '1. Orders and confirmation',
        'Placing an order on JR requires your full name, a valid Tunisian phone number (8 digits), and an accurate delivery address. Our team may contact you by phone to confirm your order prior to dispatch.',
      ],
      [
        '2. Pricing and Cash on Delivery (COD)',
        'All prices are displayed in Tunisian dinars (TND). Payment is accepted exclusively in cash upon delivery. Shipping fees depend on the selected governorate and may be waived above the free-shipping threshold shown at checkout.',
      ],
      [
        '3. Delivery across 24 governorates',
        'We deliver to all 24 governorates of Tunisia. Estimated delivery times generally range from 1 to 4 business days depending on your location and item availability.',
      ],
      [
        '4. Exchanges and returns',
        'You may request a size exchange or return within 7 days of delivery, provided the item is unworn and returned in its original condition and packaging with tags attached.',
      ],
      [
        '5. Stock availability',
        'Inventory is updated automatically. If an item becomes unavailable after your order is placed, we will contact you to offer an alternative or cancel the order at no cost.',
      ],
      [
        '6. Privacy',
        'Collected information is used strictly to process and deliver your orders. Visit our personal data page for more details.',
      ],
    ],
  },
  ar: {
    title: 'الشروط العامة للبيع',
    updated: 'آخر تحديث: ديسمبر 2026',
    trackCta: 'تتبّع طلب',
    privacyCta: 'البيانات الشخصية',
    sections: [
      [
        '1. الطلب وتأكيده',
        'يتطلب أي طلب على متجر JR اسماً كاملاً ورقم هاتف تونسي فعّال (8 أرقام) وعنوان توصيل واضحاً. قد يتواصل معك فريقنا هاتفياً لتأكيد الطلب قبل الشحن.',
      ],
      [
        '2. الأسعار والدفع عند الاستلام (COD)',
        'تُعرض جميع الأسعار بالدينار التونسي (TND). يتم الدفع نقداً عند الاستلام فقط لدى شركة التوصيل. تُحتسب رسوم التوصيل حسب الولاية المختارة وتكون مجانية عند بلوغ الحدّ المبيّن في صفحة الطلب.',
      ],
      [
        '3. التوصيل إلى 24 ولاية',
        'نوفّر التوصيل إلى جميع ولايات الجمهورية التونسية الـ 24. تتراوح مدة التوصيل التقديرية عادةً بين يوم واحد و4 أيام عمل حسب الولاية وتوفّر المنتج.',
      ],
      [
        '4. الاستبدال والإرجاع',
        'يمكنك طلب استبدال المقاس أو إرجاع المنتج خلال 7 أيام من تاريخ الاستلام، بشرط أن يكون المنتج غير مستعمل وفي حالته وتغليفه الأصلي مع جميع البطاقات.',
      ],
      [
        '5. توفّر المخزون',
        'يُحدَّث المخزون تلقائياً. في حال نفاد مقاس أو لون بعد تسجيل الطلب، سنتواصل معك لاقتراح بديل أو إلغاء الطلب دون أي التزام.',
      ],
      [
        '6. الخصوصية وحماية البيانات',
        'تُستخدم البيانات المسجّلة فقط لمعالجة طلبك وتوصيله. يمكنك الاطلاع على صفحة البيانات الشخصية لمزيد من التفاصيل.',
      ],
    ],
  },
};

export function TermsClient() {
  const { locale } = useLanguage();
  const content = copy[locale];

  return (
    <article className="max-w-3xl mx-auto px-5 py-14 sm:py-20 space-y-7">
      <div className="space-y-2">
        <h1 className="font-editorial text-4xl text-[#263a30]">{content.title}</h1>
        <p className="text-sm text-[#6b7168]">{content.updated}</p>
      </div>

      {content.sections.map(([title, text]) => (
        <section key={title} className="space-y-2">
          <h2 className="font-editorial text-2xl text-[#263a30]">{title}</h2>
          <p className="text-[#50574d] leading-relaxed">{text}</p>
        </section>
      ))}

      <div className="flex flex-wrap items-center gap-5 pt-4 border-t border-[#e3e5dc] text-sm text-[#263a30]">
        <Link href="/suivi" className="underline underline-offset-4 hover:opacity-80">
          {content.trackCta}
        </Link>
        <Link href="/confidentialite" className="underline underline-offset-4 hover:opacity-80">
          {content.privacyCta}
        </Link>
        {storeContact.email && (
          <a className="underline underline-offset-4 hover:opacity-80" href={`mailto:${storeContact.email}`}>
            {storeContact.email}
          </a>
        )}
      </div>
    </article>
  );
}
