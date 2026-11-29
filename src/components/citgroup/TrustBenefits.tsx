'use client';

import { Diamond, Zap, Shield, Headphones } from 'lucide-react';

const benefits = [
  {
    id: 'premium-fleet',
    icon: Diamond,
    title: 'Premium Fleet',
    description: 'Drive in style with our premium selection.',
  },
  {
    id: 'instant-booking',
    icon: Zap,
    title: 'Instant Booking',
    description: 'Book your car in minutes.',
  },
  {
    id: 'secure-payments',
    icon: Shield,
    title: 'Secure Payments',
    description: 'Your payment is 100% secure.',
  },
  {
    id: '24-7-support',
    icon: Headphones,
    title: '24/7 Support',
    description: "We're here to help anytime.",
  },
];

/**
 * Section 4 – Trust / Service Benefits.
 * Four equally spaced benefit cards with blue outline icons.
 */
export const TrustBenefits = () => (
  <section className="py-20 bg-[#F5F8FC]">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {benefits.map((benefit) => {
          const Icon = benefit.icon;
          return (
            <div
              key={benefit.id}
              className="bg-white rounded-2xl p-8 border border-[#E5EAF2] shadow-sm hover:shadow-md transition-all duration-300 group"
            >
              <div className="flex items-center justify-center w-14 h-14 rounded-xl border border-[#0866F5]/30 text-[#0866F5] mb-6 group-hover:border-[#0866F5] transition-colors">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-[#172B4D] mb-3">{benefit.title}</h3>
              <p className="text-sm text-[#667085] leading-relaxed">
                {benefit.description}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);
