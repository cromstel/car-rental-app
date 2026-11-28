'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const faqs = [
  {
    question: 'How do I book a car on CIT Car Rentals?',
    answer:
      'Booking is simple. Navigate to our vehicle search page, select your preferred pick-up and drop-off locations, dates, and car type. Once you choose your vehicle, complete your verification and securely pay via Paystack using card or Mobile Money.',
  },
  {
    question: 'What requirements are needed for vehicle pickup?',
    answer:
      'You will need a valid driver’s license, a government-issued photo ID (Ghana Card or Passport), and verification via Smile ID during onboarding. A refundable security deposit is also required at pickup.',
  },
  {
    question: 'Are there GPS tracking and geofencing safeguards on the vehicles?',
    answer:
      'Yes! All our vehicles are equipped with Cartrack and Tramigo dual-vendor GPS tracking. This ensures real-time location monitoring and geofence alerts for your security and peace of mind.',
  },
  {
    question: 'What is the cancellation and refund policy?',
    answer:
      'Cancellations made at least 24 hours prior to your pick-up time are free of charge with a full refund. Cancellations within 24 hours incur a modest 5% late cancellation fee as per our rental agreement terms.',
  },
  {
    question: 'Do you offer corporate invoicing and fleet accounts?',
    answer:
      'Yes, we provide dedicated corporate accounts with flexible credit limits, payment terms, and monthly consolidated invoicing. You can apply for a corporate account directly through your customer profile.',
  },
  {
    question: 'How does the customer loyalty points system work?',
    answer:
      'Every completed booking earns you loyalty points based on your rental expenditure. Accumulate points to move up our BRONZE, SILVER, and GOLD tiers, unlocking special discounts and priority booking perks.',
  },
];

export const FAQ = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section className="py-24 bg-muted/30 border-y border-border/60">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground">
            Frequently Asked Questions
          </h2>
          <p className="text-lg text-muted-foreground">
            Got questions about our fleet, booking process, or safety measures? Find answers below.
          </p>
        </div>

        <div className="max-w-4xl mx-auto space-y-4">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={index}
                className="bg-card rounded-2xl border border-border/80 shadow-sm overflow-hidden transition-all hover:border-gold/50"
              >
                <button
                  onClick={() => toggleFAQ(index)}
                  className="w-full flex items-center justify-between p-6 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  <span className="font-display text-lg md:text-xl font-semibold text-foreground">
                    {faq.question}
                  </span>
                  <div
                    className={`flex items-center justify-center w-8 h-8 rounded-full bg-muted text-foreground transition-transform duration-200 ${
                      isOpen ? 'rotate-180 bg-gold text-ink font-bold' : ''
                    }`}
                  >
                    <ChevronDown className="h-5 w-5" />
                  </div>
                </button>
                {isOpen && (
                  <div className="px-6 pb-6 pt-0 text-muted-foreground leading-relaxed border-t border-border/40 pt-4">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
