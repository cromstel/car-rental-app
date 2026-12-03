'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Wallet, ShieldCheck, MapPin, Headphones, Star, Percent, Radio, Clock } from 'lucide-react';

/**
 * Section 6 – Why Choose CITGROUP.
 *
 * Every figure below is taken from what the platform actually implements,
 * not marketing invention:
 *  - Pricing (Salon GHS 350 / SUV GHS 600 / VAN GHS 850 base daily rate,
 *    10% off 7+ days, 12% off 5+ days for vans, weekend 1.1–1.15x,
 *    Ghana public-holiday multiplier 1.25–1.3x)
 *    — scripts/seed.ts, src/lib/pricing.
 *  - Coverage (Accra, Kumasi, Tema, Takoradi, Cape Coast, Tamale, Ho)
 *    — the seeded Branch set.
 *  - Dual-vendor GPS (Cartrack + Tramigo with failover) — src/lib/gps.
 *  - KYC via Smile ID — src/lib/smile-id.
 *  - Payments via Paystack (card + Mobile Money), cash, corporate invoice
 *    — src/lib/paystack, src/lib/payments/invoice.
 *  - Support: 24/7 AI agent + human team — src/lib/ai-support.
 */
const benefits = [
  {
    id: 'transparent-pricing',
    icon: Wallet,
    title: 'Transparent GHS Pricing',
    description:
      'Salon from GHS 350/day, SUV from GHS 600, VAN from GHS 850 — deposit stated up front. Save 10% on 7+ day rentals (12% on 5+ days for vans), with the full breakdown shown before you pay.',
  },
  {
    id: 'dual-gps',
    icon: Radio,
    title: 'Dual-Vendor GPS Tracking',
    description:
      'Every vehicle carries Cartrack or Tramigo tracking, with automatic failover to the second vendor if one goes down — geofence crossings raise an incident for staff to review.',
  },
  {
    id: 'verified-inspected',
    icon: ShieldCheck,
    title: 'Verified Drivers, Inspected Vehicles',
    description:
      'Smile ID document and selfie verification confirms every renter, and staff record vehicle condition with photos at both pickup and return.',
  },
  {
    id: 'nationwide-support',
    icon: MapPin,
    title: 'Nationwide Pickup, Real Support',
    description:
      'Collect from Accra, Kumasi, Tema, Takoradi, Cape Coast, Tamale and Ho. Pay by card, Mobile Money or cash, and reach our 24/7 AI agent or human team at any hour.',
  },
];

/** Headline numbers, each traceable to the seeded data or implemented features. */
const stats = [
  { id: 'branches', icon: MapPin, value: '8', label: 'Branches across Ghana' },
  { id: 'fleet-classes', icon: Star, value: '3', label: 'Vehicle classes: Salon, SUV, VAN' },
  { id: 'discount', icon: Percent, value: '10–12%', label: 'Off longer rentals' },
  { id: 'support', icon: Clock, value: '24/7', label: 'AI and human support' },
];

/**
 * Section 6 – Why Choose CITGROUP.
 * Large promotional banner with dark navy background.
 * Split composition: promotional image on left, text and benefits on right,
 * with a headline stat strip along the bottom.
 */
export const WhyChooseUs = () => (
  <section id="why-choose-us" className="py-20 bg-[#071D42] relative overflow-hidden">
    <div className="absolute inset-0 z-0 bg-[url('/assets/citgroup/06-car-key-promo.png')] bg-cover bg-center opacity-60" />
    <div className="absolute inset-0 z-10 bg-[#071D42]/40" />

    <div className="relative z-20 max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
        {/* Left: Promotional image (car key) */}
        <div className="relative h-[500px] lg:h-[600px] hidden lg:block">
          <Image
            src="/assets/citgroup/06-car-key-promo.png"
            alt="Car key promotional image"
            fill
            className="object-cover object-center rounded-2xl shadow-2xl border border-white/10"
            loading="lazy"
          />
        </div>

        {/* Right: Text and benefits */}
        <div className="space-y-6">
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#00B9F2]/20 text-[#00B9F2] text-xs font-semibold uppercase tracking-wider">
              Why Choose CITGROUP
            </span>
          </div>

          <h2 className="text-3xl font-bold text-white tracking-tight">
            The Smart Choice for Car Rental
          </h2>

          <p className="text-base text-[#D8E2F3] leading-relaxed">
            One platform for verified vehicles, transparent pricing, tracked journeys and round-the-clock
            support — built for individuals and corporate fleets alike.
          </p>

          <ul className="space-y-6">
            {benefits.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <li key={benefit.id} className="flex items-start gap-4">
                  <div className="flex shrink-0 items-center justify-center w-10 h-10 rounded-xl bg-[#0866F5] text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white mb-1">{benefit.title}</h3>
                    <p className="text-sm text-[#D8E2F3] leading-relaxed">{benefit.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>

          <Link
            href="/about"
            className="inline-flex items-center justify-center gap-2 bg-[#0866F5] text-white font-semibold text-base px-8 py-4 rounded-full hover:bg-[#0866F5]/90 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]/50"
          >
            LEARN MORE
          </Link>
        </div>
      </div>

      {/* Headline stats */}
      <dl className="mt-14 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.id}
              className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-sm px-5 py-6 text-center"
            >
              <div className="flex items-center justify-center gap-2 mb-2">
                <Icon className="h-4 w-4 text-[#00B9F2]" />
                <dt className="sr-only">{stat.label}</dt>
                <dd className="text-2xl sm:text-3xl font-bold text-white">{stat.value}</dd>
              </div>
              <p className="text-xs sm:text-sm text-[#D8E2F3] leading-snug">{stat.label}</p>
            </div>
          );
        })}
      </dl>

      {/* Mobile: promotional image below the copy (the split image is lg-only) */}
      <div className="lg:hidden mt-8 relative h-[400px] overflow-hidden rounded-2xl border border-white/10 shadow-xl">
        <Image
          src="/assets/citgroup/06-car-key-promo.png"
          alt="Car key promotional image"
          fill
          className="object-cover object-center"
          loading="lazy"
        />
      </div>
    </div>
  </section>
);
