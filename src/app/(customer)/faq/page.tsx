import type { Metadata } from 'next';
import { FAQClient } from './FAQClient';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description:
    'Find answers to common questions about renting with CIT Car Rentals Africa — bookings, payments, verification, insurance, and more.',
};

export default function FAQPage() {
  return <FAQClient />;
}
