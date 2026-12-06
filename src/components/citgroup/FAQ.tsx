'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ArrowRight, HelpCircle, Sparkles } from 'lucide-react';

const faqs = [
  {
    id: 'booking-policy',
    question: 'What is your booking cancellation policy?',
    answer:
      'Bookings cancelled within 24 hours of pickup are free. Cancellations after 24 hours incur a 5% fee of the total booking amount. Refunds are processed within 3-5 business days for card payments and 1-2 days for cash payments.',
  },
  {
    id: 'pricing-policy',
    question: 'How is pricing calculated?',
    answer:
      'Pricing is calculated based on the base daily rate, vehicle type, weekend/holiday multipliers, and applicable taxes/fees. All prices are shown in Ghanaian Cedi (GHS) and include all mandatory fees. There are no hidden charges.',
  },
  {
    id: 'payment-methods',
    question: 'What payment methods do you accept?',
    answer:
      'We accept Card, Mobile Money (MoMo), Cash on pickup, and Invoice (corporate accounts only). All payments are processed securely through Paystack, which provides fraud protection and secure transaction handling.',
  },
  {
    id: 'gps-coverage',
    question: 'What GPS tracking do you offer?',
    answer:
      'We use a dual-vendor GPS system with Cartrack and Tramigo tracking. Vehicles are equipped with real-time tracking that allows you to monitor your vehicle’s location and receive geofence breach alerts for added safety.',
  },
  {
    id: 'kyc-process',
    question: 'How does the Smile ID KYC process work?',
    answer:
      'The Smile ID KYC process involves submitting a government-issued ID document and a selfie. Our system verifies the documents and matches the selfie to ensure authenticity. The process typically takes 24-48 hours for approval.',
  },
  {
    id: 'support-hours',
    question: 'What are your support hours?',
    answer:
      'Our AI support agent is available 24/7. For complex issues, our human support team is available Monday to Friday, 8:00 AM to 8:00 PM GMT.',
  },
  {
    id: 'booking-process',
    question: 'How do I book a car on CIT Car Rentals?',
    answer:
      'Search for an available vehicle by branch and dates, review the full price breakdown with no hidden fees, then complete payment via Paystack. Corporate customers on an approved account can select Invoice instead.',
  },
  {
    id: 'pickup-requirements',
    question: 'What requirements are needed for vehicle pickup?',
    answer:
      'A valid driver’s licence, a Ghana Card or Passport, and a completed KYC verification (document and selfie via Smile ID) are required before handover. Staff verify all documents and record vehicle condition at pickup.',
  },
  {
    id: 'corporate-invoicing',
    question: 'Do you offer corporate invoicing and fleet accounts?',
    answer:
      'Yes. Approved corporate accounts receive a credit limit, agreed payment terms, and consolidated monthly invoices instead of one-off payments. Approval is reviewed by our Finance team.',
  },
  {
    id: 'loyalty-points',
    question: 'How does the customer loyalty points system work?',
    answer:
      'You earn loyalty points on completed rentals and redeem them against future bookings. Points are credited once a booking is completed, and your current balance and tier are shown in your loyalty dashboard.',
  },
];

export const CITGroupFAQ = () => {
  const [openId, setOpenId] = useState<string | null>(null);

  const toggleFaq = (id: string) => {
    setOpenId(openId === id ? null : id);
  };

  return (
    <section
      id="faq"
      className="py-24 bg-gradient-to-b from-background via-muted/10 to-background transition-colors duration-300 relative overflow-hidden"
    >
      {/* Decorative ambient lighting */}
      <div className="absolute top-1/3 right-10 w-96 h-96 bg-accent/10 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-96 h-96 bg-primary/10 blur-[140px] rounded-full pointer-events-none" />

      <div className="relative max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16 space-y-3">
          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-accent/10 text-accent text-xs font-bold uppercase tracking-wider shadow-sm">
            <Sparkles className="w-3.5 h-3.5" /> Got Questions? We’ve Got Answers
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Everything you need to know about booking, payments, dual GPS tracking, and vehicle
            pickup across Ghana.
          </p>
        </div>

        <div className="space-y-4 max-w-4xl mx-auto">
          {faqs.map((faq) => {
            const isOpen = openId === faq.id;
            return (
              <div
                key={faq.id}
                className={`rounded-2xl border transition-all duration-300 overflow-hidden shadow-sm ${
                  isOpen
                    ? 'bg-card border-primary/50 shadow-md ring-1 ring-primary/20'
                    : 'bg-card/70 hover:bg-card border-border/80 hover:border-border'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(faq.id)}
                  className="flex items-center justify-between w-full text-left p-6 font-semibold text-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${faq.id}`}
                >
                  <div className="flex items-center gap-3.5 pr-4">
                    <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-accent/10 text-accent text-xs font-extrabold shrink-0">
                      Q
                    </span>
                    <span className="text-base sm:text-lg font-bold">{faq.question}</span>
                  </div>
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center bg-muted/60 text-muted-foreground transition-transform duration-300 shrink-0 ${
                      isOpen ? 'transform rotate-180 bg-primary/10 text-primary' : ''
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </button>
                {isOpen && (
                  <div
                    id={`faq-${faq.id}`}
                    className="px-6 pb-6 pt-0 text-sm sm:text-base text-muted-foreground leading-relaxed animate-fadeIn"
                  >
                    <div className="pt-4 border-t border-border/60">{faq.answer}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Creative callout banner & link to full FAQ page */}
        <div className="mt-14 max-w-4xl mx-auto rounded-2xl bg-gradient-to-r from-primary/10 via-accent/10 to-primary/5 border border-primary/20 p-8 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-sm">
          <div className="flex items-center gap-4 text-center sm:text-left">
            <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center shrink-0 shadow-md mx-auto sm:mx-0">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground">Still have questions?</h3>
              <p className="text-sm text-muted-foreground">
                Explore our comprehensive knowledge base or chat with our 24/7 AI support assistant.
              </p>
            </div>
          </div>
          <Link
            href="/faq"
            className="inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground font-semibold px-6 py-3 rounded-full hover:bg-primary/90 transition-all shadow-md shrink-0"
          >
            Visit Full FAQ Hub <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
};
