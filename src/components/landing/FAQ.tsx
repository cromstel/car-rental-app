'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';

const faqs = [
  {
    question: 'How do I book a vehicle?',
    answer:
      'Create an account, verify your email and phone, then search for available vehicles by date and location. Pick your preferred vehicle, review the transparent GHS pricing, and confirm your booking.',
  },
  {
    question: 'What documents do I need to rent a car?',
    answer:
      "A valid Ghanaian driver's licence, government-issued photo ID (national ID or passport), and proof of address. Corporate customers also need company registration details.",
  },
  {
    question: 'Is my deposit refundable?',
    answer:
      'Yes. The deposit is held on your payment method and released within 5–7 business days after the vehicle is returned in good condition, with no new damage or late return.',
  },
  {
    question: 'Can I cancel or modify my booking?',
    answer:
      'Cancellations made more than 24 hours before pickup are free. Within 24 hours a 5% fee applies. Modifications are subject to vehicle availability and may incur a change fee.',
  },
  {
    question: 'Is GPS tracking included?',
    answer:
      'All vehicles are GPS-tracked via our dual-vendor system (Cartrack and Tramigo) for your safety and for geofencing. You can view real-time location in your bookings dashboard.',
  },
  {
    question: 'What happens if the vehicle breaks down?',
    answer:
      'Roadside assistance is included with every booking. Our 24/7 support team dispatches a replacement vehicle or arranges recovery. Call the support number in your booking confirmation.',
  },
];

export const FAQ = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section className="py-16 bg-white">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="font-display text-3xl md:text-4xl font-bold text-gray-900 mb-4">
            Frequently Asked Questions
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Find answers to common questions about renting with CIT Car Rentals Africa.
          </p>
        </div>
        <div className="max-w-3xl mx-auto space-y-4">
          {faqs.map((faq, index) => (
            <div key={index} className="border border-gray-200 rounded-lg overflow-hidden">
              <button
                className="w-full flex items-center justify-between p-5 text-left bg-white hover:bg-gray-50 transition-colors"
                onClick={() => setOpenIndex(openIndex === index ? null : index)}
              >
                <span className="font-semibold text-gray-900 pr-4">{faq.question}</span>
                {openIndex === index ? (
                  <ChevronUp className="h-5 w-5 text-blue-600 flex-shrink-0" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-gray-400 flex-shrink-0" />
                )}
              </button>
              {openIndex === index && <div className="px-5 pb-5 text-gray-600">{faq.answer}</div>}
            </div>
          ))}
        </div>
        <div className="text-center mt-8">
          <Link
            href="/faq"
            className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium transition-colors"
          >
            View all FAQs
            <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
      </div>
    </section>
  );
};
