import type { Metadata } from 'next';
import BookingsClient from './BookingsClient';

export const metadata: Metadata = {
  title: 'Your Bookings | CIT Car Rentals',
  description: 'Manage your vehicle reservations and active rentals',
};

export default function Page() {
  return <BookingsClient />;
}
