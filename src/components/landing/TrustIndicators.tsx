'use client';

import { Car, Shield, Globe, Star } from 'lucide-react';

const trustIndicators = [
  {
    id: 'vehicles',
    icon: Car,
    value: '50+',
    label: 'Vehicles',
  },
  {
    id: 'verified',
    icon: Shield,
    value: '100%',
    label: 'Verified',
  },
  {
    id: 'locations',
    icon: Globe,
    value: '5',
    label: 'Locations',
  },
  {
    id: 'rating',
    icon: Star,
    value: '4.5',
    label: 'Rating',
  },
];

export const TrustIndicators = () => (
  <section className="py-12 bg-white">
    <div className="container mx-auto px-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {trustIndicators.map((indicator) => {
          const Icon = indicator.icon;
          return (
            <div key={indicator.id} className="text-center">
              <div className="flex justify-center mb-2">
                <Icon className="h-8 w-8 text-blue-600" />
              </div>
              <div className="text-2xl md:text-3xl font-bold text-gray-900">{indicator.value}</div>
              <div className="text-sm text-gray-600">{indicator.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);
