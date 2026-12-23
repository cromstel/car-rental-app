'use client';

import { Diamond, Zap, Shield, Headphones, CheckCircle2 } from 'lucide-react';

const benefits = [
  {
    id: 'premium-fleet',
    icon: Diamond,
    title: 'Premium Fleet',
    description:
      'Meticulously maintained sedans, SUVs, and vans ready for any journey across Ghana.',
    badge: 'Luxury & Utility',
  },
  {
    id: 'instant-booking',
    icon: Zap,
    title: 'Instant Booking',
    description:
      'Book your vehicle in minutes with real-time availability and transparent pricing.',
    badge: 'Fast & Seamless',
  },
  {
    id: 'secure-payments',
    icon: Shield,
    title: 'Secure Payments',
    description:
      '100% secure transactions powered by Paystack with Card, Mobile Money, and Invoicing.',
    badge: 'PCI-DSS Compliant',
  },
  {
    id: '24-7-support',
    icon: Headphones,
    title: '24/7 Support',
    description:
      'Round-the-clock AI assistant and expert human team ready to assist whenever you need.',
    badge: 'Always Available',
  },
];

/**
 * Section 4 – Trust / Service Benefits (Creative & Modern Redesign).
 * Features glassmorphism cards, glowing gradient badges, hover scale effects, and rich typography.
 */
export function TrustBenefits() {
  return <section className="py-24 bg-gradient-to-b from-muted/30 via-background to-muted/20 transition-colors duration-300 relative overflow-hidden">
    {/* Decorative backdrop glow */}
    <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-80 h-80 bg-primary/10 blur-[130px] rounded-full pointer-events-none" />
    <div className="absolute bottom-10 right-1/4 w-80 h-80 bg-accent/10 blur-[130px] rounded-full pointer-events-none" />

    <div className="relative max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-16 space-y-3">
        <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider shadow-sm">
          <CheckCircle2 className="w-3.5 h-3.5" /> Why Choose CIT Car Rentals
        </span>
        <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
          Built for Reliability & Trust
        </h2>
        <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
          Experience first-class car rental services tailored to individuals, families, and
          corporate fleets in Ghana.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {benefits.map((benefit) => {
          const Icon = benefit.icon;
          return (
            <div
              key={benefit.id}
              className="bg-card/80 dark:bg-card/60 backdrop-blur-xl rounded-3xl p-8 border border-border/80 shadow-lg hover:shadow-2xl hover:border-primary/50 transition-all duration-500 group relative overflow-hidden flex flex-col justify-between"
            >
              {/* Top ambient highlight on hover */}
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/15 text-primary dark:text-accent shadow-inner border border-primary/20 group-hover:scale-110 group-hover:bg-primary group-hover:text-white transition-all duration-300">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-muted/60 text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                    {benefit.badge}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-foreground mb-3 group-hover:text-primary transition-colors">
                  {benefit.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                  {benefit.description}
                </p>
              </div>

              <div className="pt-4 border-t border-border/50 flex items-center text-xs font-semibold text-primary gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <span>Learn more</span>
                <span className="transform group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </section>
}
