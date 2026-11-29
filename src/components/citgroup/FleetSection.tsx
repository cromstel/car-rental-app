'use client';

import Image from 'next/image';
import Link from 'next/link';
import { FleetCard } from './FleetCard';

const vehicles = [
  {
    id: 'economy',
    image: '/assets/citgroup/02-economy-sedan.png',
    alt: 'Economy Sedan',
    category: 'Economy',
    price: '$25',
    href: '/search',
  },
  {
    id: 'suv',
    image: '/assets/citgroup/03-premium-suv.png',
    alt: 'Premium SUV',
    category: 'SUV',
    price: '$45',
    href: '/search',
  },
  {
    id: 'luxury',
    image: '/assets/citgroup/04-luxury-sedan.png',
    alt: 'Luxury Sedan',
    category: 'Luxury',
    price: '$75',
    href: '/search',
  },
  {
    id: 'van',
    image: '/assets/citgroup/05-passenger-van.png',
    alt: 'Passenger Van',
    category: 'Van',
    price: '$65',
    href: '/search',
  },
];

/**
 * Section 5 – Popular Cars / Our Fleet.
 * Four premium vehicle cards with images, categories, and prices.
 */
export const FleetSection = () => (
  <section id="fleet" className="py-20 bg-white">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-16">
        <h2 className="text-3xl font-bold text-[#172B4D] mb-2">OUR FLEET</h2>
        <h3 className="text-xl font-bold text-[#00B9F2] mb-4">Popular Cars</h3>
        <p className="text-sm text-[#667085] max-w-2xl mx-auto leading-relaxed">
          Choose from our wide range of vehicles.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {vehicles.map((vehicle) => (
          <FleetCard key={vehicle.id} {...vehicle} />
        ))}
      </div>

      <div className="mt-12 flex justify-center">
        <Link
          href="/search"
          className="inline-flex items-center justify-center gap-2 bg-[#0866F5] text-white font-semibold text-base px-8 py-4 rounded-full hover:bg-[#0866F5]/90 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]/50"
        >
          VIEW ALL CARS
        </Link>
      </div>
    </div>
  </section>
);
