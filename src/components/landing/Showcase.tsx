'use client';

import { Smartphone, Globe, Shield, CreditCard, MapPin, Clock } from 'lucide-react';

const showcaseItems = [
  {
    icon: Smartphone,
    title: 'Mobile-first booking',
    description:
      'Search, book, and manage your rental from any device. Our responsive app works on desktop, tablet, and mobile.',
  },
  {
    icon: Globe,
    title: 'Ghana-wide coverage',
    description:
      'Pick up and drop off at any of our 5 branches across Accra, Kumasi, and beyond. One-way rentals available.',
  },
  {
    icon: Shield,
    title: 'Verified & insured',
    description:
      'Every vehicle is inspected, GPS-tracked, and fully insured. Drive with complete peace of mind.',
  },
  {
    icon: CreditCard,
    title: 'Secure payments',
    description:
      'Pay by card, mobile money, or corporate invoice. All transactions are encrypted and PCI-compliant.',
  },
  {
    icon: MapPin,
    title: 'Real-time GPS',
    description:
      'Track your vehicle in real time with our dual-vendor GPS system (Cartrack + Tramigo). Geofencing for safety.',
  },
  {
    icon: Clock,
    title: '24/7 support',
    description:
      'Our support team is available around the clock. Get help via chat, phone, or email whenever you need it.',
  },
];

export const Showcase = () => (
  <section className="py-16 bg-white">
    <div className="container mx-auto px-4">
      <div className="text-center mb-12">
        <h2 className="font-display text-3xl md:text-4xl font-bold text-gray-900 mb-4">
          Why CIT Car Rentals?
        </h2>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          We combine premium vehicles, cutting-edge technology, and human-centered service to
          deliver the best car rental experience in Ghana.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {showcaseItems.map((item, index) => {
          const Icon = item.icon;
          return (
            <div
              key={index}
              className="flex flex-col items-center text-center p-6 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-blue-600 mb-4">
                <Icon className="h-7 w-7" />
              </div>
              <h3 className="font-display text-xl font-semibold text-gray-900 mb-2">
                {item.title}
              </h3>
              <p className="text-gray-600">{item.description}</p>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);
