import type { Metadata } from 'next';
import { OrderTrackingClient } from '@/components/home/OrderTrackingClient';

export const metadata: Metadata = {
  title: 'Suivi de commande | JR',
  description:
    'Suivez l’état de votre commande JR avec votre numéro de commande et votre téléphone tunisien.',
};

export default function OrderTrackingPage() {
  return <OrderTrackingClient />;
}
