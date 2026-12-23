'use client';

import Link from 'next/link';
import { FleetCard } from './FleetCard';

const sampleFleet = [
  {
    id: 'toyota-corolla',
    image: '/assets/citgroup/02-economy-sedan.png',
    alt: 'Toyota Corolla Sedan',
    category: 'Economy Sedan',
    price: 'GH₵ 350',
    description:
      'Extremely fuel-efficient and reliable sedan for city cruising and daily business trips.',
    features: ['5 Seater', 'Bluetooth Audio', 'Cartrack GPS'],
    href: '/fleet',
  },
  {
    id: 'toyota-prado',
    image: '/assets/citgroup/03-premium-suv.png',
    alt: 'Toyota Land Cruiser Prado',
    category: 'Premium SUV',
    price: 'GH₵ 1,200',
    description:
      'Luxury 4x4 offering commanding road presence and supreme comfort across all terrains.',
    features: ['7 Seater', '4x4 All-Terrain', 'Leather Interior'],
    href: '/fleet',
  },
  {
    id: 'mercedes-e-class',
    image: '/assets/citgroup/04-luxury-sedan.png',
    alt: 'Mercedes-Benz E-Class',
    category: 'Luxury Sedan',
    price: 'GH₵ 1,800',
    description: 'Executive VIP styling with advanced climate control and premium sound system.',
    features: ['Executive Styling', 'Burmester Audio', 'Tramigo GPS'],
    href: '/fleet',
  },
  {
    id: 'toyota-hiace',
    image: '/assets/citgroup/05-passenger-van.png',
    alt: 'Toyota HiAce Commuter',
    category: 'Passenger Van',
    price: 'GH₵ 1,500',
    description:
      'High-capacity passenger van ideal for corporate team transport and airport shuttles.',
    features: ['15 Seater', 'Dual AC Zones', 'Ample Luggage Bay'],
    href: '/fleet',
  },
  {
    id: 'toyota-land-cruiser',
    image: '/assets/citgroup/Toyota-Land-Cruiser-suv.png',
    alt: 'Toyota Land Cruiser V8',
    category: 'Executive 4x4',
    price: 'GH₵ 2,200',
    description:
      'The pinnacle of rugged durability and luxury for executive convoys and expeditions.',
    features: ['V8 Engine', 'Dual GPS Tracking', 'Custom Leather'],
    href: '/fleet',
  },
  {
    id: 'hyundai-tucson',
    image: '/assets/citgroup/03-premium-suv.png',
    alt: 'Hyundai Tucson',
    category: 'Compact SUV',
    price: 'GH₵ 750',
    description: 'Sleek, modern compact SUV offering great fuel economy and nimble handling.',
    features: ['5 Seater', 'Panoramic Roof', 'Cartrack GPS'],
    href: '/fleet',
  },
  {
    id: 'kia-sportage',
    image: '/assets/citgroup/03-premium-suv.png',
    alt: 'Kia Sportage',
    category: 'Compact SUV',
    price: 'GH₵ 700',
    description:
      'Stylish crossover equipped with smart safety features and comfortable suspension.',
    features: ['5 Seater', 'Apple CarPlay', 'Reverse Camera'],
    href: '/fleet',
  },
  {
    id: 'honda-civic',
    image: '/assets/citgroup/02-economy-sedan.png',
    alt: 'Honda Civic',
    category: 'Sedan',
    price: 'GH₵ 450',
    description: 'Sporty handling meets exceptional cabin space and fuel efficiency.',
    features: ['5 Seater', 'Sport Tuned', 'Tramigo GPS'],
    href: '/fleet',
  },
  {
    id: 'mitsubishi-l200',
    image: '/assets/citgroup/Toyota-Land-Cruiser-suv.png',
    alt: 'Mitsubishi L200 Pickup',
    category: 'Utility Pickup',
    price: 'GH₵ 950',
    description: 'Heavy-duty 4x4 pickup engineered for rugged site visits and cargo transport.',
    features: ['Double Cab', 'Cargo Bed', '4x4 Off-Road'],
    href: '/fleet',
  },
  {
    id: 'lexus-rx350',
    image: '/assets/citgroup/03-premium-suv.png',
    alt: 'Lexus RX 350',
    category: 'Luxury SUV',
    price: 'GH₵ 1,600',
    description: 'Uncompromising luxury, whisper-quiet cabin, and smooth V6 performance.',
    features: ['5 Seater', 'Mark Levinson Audio', 'Ventilated Seats'],
    href: '/fleet',
  },
];

/**
 * Section displaying 10 sample fleet vehicles with cards, pricing, and details.
 */
export function FleetSection() {
  return <section id="fleet" className="py-24 bg-card border-t border-border/60">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-16 space-y-3">
        <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-gold/15 text-gold font-semibold text-xs uppercase tracking-wider">
          Complete Inventory Spotlight
        </span>
        <h2 className="text-3xl sm:text-4xl font-bold font-display text-foreground">
          Explore 10 Best Fleet of Vehicles
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          From economical daily drivers to luxurious VIP 4x4s and spacious passenger vans, discover
          our curated selection available across Ghana.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        {sampleFleet.map((vehicle) => (
          <FleetCard key={vehicle.id} {...vehicle} />
        ))}
      </div>

      <div className="mt-14 flex justify-center">
        <Link
          href="/fleet"
          className="inline-flex items-center justify-center gap-2 bg-gold text-ink font-semibold text-base px-8 py-4 rounded-2xl shadow-lg hover:bg-gold/90 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
        >
          View All Cars in Fleet →
        </Link>
      </div>
    </div>
  </section>
}
