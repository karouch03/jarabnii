'use client';

import { useLanguage } from '@/contexts/LanguageContext';
import { storeContact } from '@/lib/store-contact';

const copy = {
  fr: {
    title: 'Données personnelles',
    sections: [
      ['Commande', 'Pour préparer et livrer une commande, le formulaire recueille votre nom, téléphone, gouvernorat, ville, adresse et, si vous le souhaitez, une note. Les articles et montants commandés sont également enregistrés.'],
      ['Dans votre navigateur', 'Le panier et la langue choisie sont conservés localement dans votre navigateur. Vous pouvez les effacer depuis les paramètres de votre navigateur.'],
      ['Contact', 'Pour toute question concernant vos données ou une demande de correction, contactez la boutique avec les coordonnées affichées sur la page À propos.'],
    ],
  },
  en: {
    title: 'Personal data',
    sections: [
      ['Orders', 'To prepare and deliver an order, the form collects your name, phone, governorate, city, address and an optional note. Ordered items and amounts are also recorded.'],
      ['In your browser', 'Your cart and language choice are stored locally in your browser. You can clear them in your browser settings.'],
      ['Contact', 'For questions about your data or to request a correction, contact the store using the details on the About page.'],
    ],
  },
  ar: {
    title: 'البيانات الشخصية',
    sections: [
      ['الطلبات', 'لتحضير الطلب وتوصيله، يجمع النموذج الاسم ورقم الهاتف والولاية والمدينة والعنوان وملاحظة اختيارية. تُسجّل أيضًا المنتجات والمبالغ المطلوبة.'],
      ['في المتصفح', 'تُحفظ السلة واللغة المختارة محليًا في متصفحك. يمكنك مسحهما من إعدادات المتصفح.'],
      ['التواصل', 'للاستفسار عن بياناتك أو طلب تصحيحها، تواصل مع المتجر عبر المعلومات الموجودة في صفحة من نحن.'],
    ],
  },
};

export function PrivacyClient() {
  const { locale } = useLanguage();
  const content = copy[locale];
  return <article className="max-w-3xl mx-auto px-5 py-14 sm:py-20 space-y-7">
    <h1 className="font-editorial text-4xl text-[#263a30]">{content.title}</h1>
    {content.sections.map(([title, text]) => <section key={title} className="space-y-2">
      <h2 className="font-editorial text-2xl">{title}</h2>
      <p className="text-[#50574d] leading-relaxed">{text}</p>
    </section>)}
    {storeContact.email && <a className="underline" href={`mailto:${storeContact.email}`}>{storeContact.email}</a>}
  </article>;
}
