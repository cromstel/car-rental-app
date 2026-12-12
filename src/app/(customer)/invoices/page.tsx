import type { Metadata } from 'next';
import InvoicesClient from './InvoicesClient';

export const metadata: Metadata = {
  title: 'Invoices | CIT Car Rentals',
  description: 'Your corporate and direct-billed invoices',
};

export default function Page() {
  return <InvoicesClient />;
}
