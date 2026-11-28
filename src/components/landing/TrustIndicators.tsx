'use client';

import { Car, Shield, Globe, Star } from 'lucide-react';

const trustIndicators = [
  {
    id: 'vehicles',
    icon: Car,
    value: '50+',
    label: 'Verified Vehicles',
  },
  {
    id: 'verified',
    icon: Shield,
    value: '100%',
    label: 'Smile ID KYCs',
  },
  {
    id: 'locations',
    icon: Globe,
    value: '5',
    label: 'Branch Locations',
  },
  {
    id: 'rating',
    icon: Star,
    value: '4.9',
    label: 'Customer Rating',
  },
];

export const TrustIndicators = () => (
  <section className="py-16 bg-card border-b border-border/40">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
        {trustIndicators.map((indicator) => {
          const Icon = indicator.icon;
          return (
            <div
              key={indicator.id}
              className="flex flex-col items-center text-center p-6 rounded-xl bg-background/50 border border-border/60 shadow-sm transition-all hover:shadow-md hover:border-gold/50"
            >
              <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gold/10 text-gold mb-4">
                <Icon className="h-6 w-6" />
              </div>
              <div className="text-3xl md:text-4xl font-display font-bold text-foreground mb-1">
                {indicator.value}
              </div>
              <div className="text-sm font-medium text-muted-foreground">{indicator.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);
