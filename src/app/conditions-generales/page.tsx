import type { Metadata } from 'next';
import { TermsClient } from '@/components/home/TermsClient';

export const metadata: Metadata = {
  title: 'Conditions générales de vente | JR',
  description:
    'Conditions de commande, paiement à la livraison (COD), livraison dans les 24 gouvernorats de Tunisie et politique de retours.',
};

export default function TermsPage() {
  return <TermsClient />;
}
