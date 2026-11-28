'use client';

import { Car, MapPin, Shield, Clock, Star, Heart } from 'lucide-react';

const features = [
  {
    id: 'wide-selection',
    icon: Car,
    title: 'Wide Selection',
    description: 'Choose from premium salon cars and SUVs for every occasion',
  },
  {
    id: 'ghana-coverage',
    icon: MapPin,
    title: 'Ghana-wide Coverage',
    description: 'Access vehicles at 5 locations across Ghana',
  },
  {
    id: 'verified-fleet',
    icon: Shield,
    title: 'Verified Fleet',
    description: 'All vehicles are verified and GPS-tracked for your safety',
  },
  {
    id: 'transparent-pricing',
    icon: Clock,
    title: 'Transparent Pricing',
    description: 'Clear GHS pricing with no hidden fees',
  },
  {
    id: 'quality-assurance',
    icon: Star,
    title: 'Quality Assurance',
    description: 'Regular maintenance and inspection reports',
  },
  {
    id: 'support-247',
    icon: Heart,
    title: '24/7 Support',
    description: 'Reachable support team ready to assist you',
  },
];

export const Features = () => (
  <section className="py-16 bg-gray-50">
    <div className="container mx-auto px-4">
      <div className="text-center mb-12">
        <h2 className="font-display text-3xl md:text-4xl font-bold text-gray-900 mb-4">
          Why Choose Us?
        </h2>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          We&apos;re committed to providing the best car rental experience across Ghana.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {features.map((feature) => {
          const Icon = feature.icon;
          return (
            <div
              key={feature.id}
              className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center mb-4">
                <div className="bg-blue-100 rounded-lg p-3 mr-4">
                  <Icon className="h-6 w-6 text-blue-600" />
                </div>
                <h3 className="font-display text-xl font-semibold text-gray-900">
                  {feature.title}
                </h3>
              </div>
              <p className="text-gray-600">{feature.description}</p>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);
