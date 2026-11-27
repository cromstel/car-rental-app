'use client';

import { Search, CreditCard, Car, Key, Clock, Shield } from 'lucide-react';

const steps = [
  {
    icon: Search,
    title: 'Search & Compare',
    description:
      'Enter your pickup location, dates, and preferred vehicle type. Our system shows real-time availability with transparent GHS pricing.',
  },
  {
    icon: CreditCard,
    title: 'Book & Pay',
    description:
      'Choose your payment method — card, mobile money, or corporate invoice. Review the full cost breakdown including deposit, taxes, and fees.',
  },
  {
    icon: Shield,
    title: 'Verify Your Identity',
    description:
      'Complete quick identity verification (KYC) so we can hand you the keys confidently. Document and selfie checks powered by Smile ID.',
  },
  {
    icon: Car,
    title: 'Pick Up Your Vehicle',
    description:
      'Arrive at your selected branch during operating hours. Our staff completes a joint inspection, hands over the keys, and you sign the rental agreement.',
  },
  {
    icon: Key,
    title: 'Drive & Enjoy',
    description:
      'All vehicles are GPS-tracked for your safety. Roadside assistance is included. Drive wherever you need across Ghana.',
  },
  {
    icon: Clock,
    title: 'Return & Settle',
    description:
      'Drop off at the same branch. We inspect the vehicle, verify the fuel level and mileage, and release your deposit within 5–7 business days.',
  },
];

export const HowItWorks = () => (
  <section className="py-16 bg-gray-50">
    <div className="container mx-auto px-4">
      <div className="text-center mb-12">
        <h2 className="font-display text-3xl md:text-4xl font-bold text-gray-900 mb-4">
          How It Works
        </h2>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Renting a car with CIT Car Rentals Africa is simple — six steps from search to return.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <div key={index} className="relative">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                    <Icon className="h-6 w-6" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-bold text-blue-600">Step {index + 1}</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-gray-900 mb-2">
                    {step.title}
                  </h3>
                  <p className="text-gray-600">{step.description}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);
