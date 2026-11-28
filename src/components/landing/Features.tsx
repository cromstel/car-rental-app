'use client';

import { Car, MapPin, Shield, Clock, Heart, Navigation } from 'lucide-react';

const features = [
  {
    id: 'wide-selection',
    icon: Car,
    title: 'Wide Fleet Selection',
    description:
      'Choose from premium salon cars and rugged SUVs meticulously maintained for your journeys.',
  },
  {
    id: 'ghana-coverage',
    icon: MapPin,
    title: 'Ghana-wide Coverage',
    description: 'Convenient pickup and drop-off across 5 strategic branch locations nationwide.',
  },
  {
    id: 'verified-fleet',
    icon: Navigation,
    title: 'Real-Time GPS Tracking',
    description:
      'Cartrack and Tramigo dual-vendor GPS tracking with instant geofence alerts for ultimate safety.',
  },
  {
    id: 'transparent-pricing',
    icon: Clock,
    title: 'Transparent GHS Pricing',
    description:
      'Clear pricing with no hidden fees, dynamic discount tiers, and secure Paystack integration.',
  },
  {
    id: 'quality-assurance',
    icon: Shield,
    title: 'Smile ID Verification',
    description:
      'Seamless biometric and document KYC onboarding to verify driver identity instantly.',
  },
  {
    id: 'support-247',
    icon: Heart,
    title: '24/7 AI & Human Support',
    description:
      'Instant AI support agent assistance backed by dedicated human response teams around the clock.',
  },
];

export const Features = () => (
  <section className="py-24 bg-background">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
        <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground">
          Engineered for Safety, Reliability & Comfort
        </h2>
        <p className="text-lg text-muted-foreground">
          Discover why CIT Car Rentals is Ghana&apos;s trusted platform for personal and corporate
          fleet mobility.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {features.map((feature) => {
          const Icon = feature.icon;
          return (
            <div
              key={feature.id}
              className="bg-card rounded-2xl p-8 border border-border/60 shadow-sm hover:shadow-lg transition-all hover:border-gold/50 group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-center w-14 h-14 rounded-xl bg-ink text-gold mb-6 group-hover:scale-105 transition-transform">
                  <Icon className="h-7 w-7" />
                </div>
                <h3 className="font-display text-2xl font-semibold text-foreground mb-3">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed">{feature.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);
