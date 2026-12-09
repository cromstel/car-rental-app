'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Wallet, ShieldCheck, MapPin, Star, Percent, Radio, Clock } from 'lucide-react';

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

const stats = [
  { id: 'branches', icon: MapPin, value: '8', label: 'Branches across Ghana' },
  { id: 'fleet-classes', icon: Star, value: '3', label: 'Vehicle classes: Salon, SUV, VAN' },
  { id: 'discount', icon: Percent, value: '10–12%', label: 'Off longer rentals' },
  { id: 'support', icon: Clock, value: '24/7', label: 'AI and human support' },
];

/**
 * Section 6 – Why Choose CITGROUP.
 * Fully optimized for both light and dark themes.
 */
export const WhyChooseUs = () => (
  <section
    id="why-choose-us"
    className="py-20 bg-[#071D42] dark:bg-[#061226] text-white relative overflow-hidden transition-colors duration-300"
  >
    <div className="relative z-20 max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
        {/* Left: Promotional image (customer service with creative glowing frame & edge gradient effects) */}
        <div className="relative h-[500px] lg:h-[600px] w-full hidden lg:block group">
          {/* Ambient glowing backdrop blur */}
          <div className="absolute -inset-3 bg-gradient-to-r from-accent/40 via-primary/30 to-accent/40 rounded-3xl blur-2xl opacity-80 group-hover:opacity-100 transition duration-700 group-hover:duration-200 animate-pulse pointer-events-none" />

          <div className="relative h-full w-full rounded-2xl overflow-hidden border-2 border-accent/40 shadow-2xl bg-[#0b1f4a]">
            {/* Inner edge glowing border highlights */}
            <div className="absolute inset-0 ring-1 ring-inset ring-white/30 rounded-2xl pointer-events-none z-10" />
            <div className="absolute inset-0 shadow-[inset_0_0_40px_rgba(8,102,245,0.3)] rounded-2xl pointer-events-none z-10" />

            <Image
              src="/assets/citgroup/citgroup-customer-service.png"
              alt="Customer service representative"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="w-full h-full object-cover object-center transform transition-transform duration-700 group-hover:scale-105"
            />
            {/* Multi-directional gradient vignette & edge shading overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#071D42]/80 via-transparent to-[#071D42]/30 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-r from-accent/10 via-transparent to-primary/10 pointer-events-none" />

            {/* Floating Live Support Badge */}
            <div className="absolute bottom-6 left-6 right-6 p-4 rounded-2xl bg-black/50 backdrop-blur-md border border-white/20 shadow-xl flex items-center justify-between z-20">
              <div className="flex items-center gap-3">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
                </span>
                <div>
                  <p className="text-xs font-bold text-white uppercase tracking-wider">
                    24/7 Support Active
                  </p>
                  <p className="text-[11px] text-[#D8E2F3]">Dedicated assistance across Ghana</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-accent text-white shadow-md">
                Online
              </span>
            </div>
          </div>
        </div>

        {/* Right: Text and benefits */}
        <div className="space-y-6">
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded bg-accent/20 text-accent text-xs font-semibold uppercase tracking-wider">
              Why Choose CITGROUP
            </span>
          </div>

          <h2 className="text-3xl font-bold text-white tracking-tight">
            The Smart Choice for Car Rental
          </h2>

          <p className="text-base text-[#D8E2F3] leading-relaxed">
            One platform for verified vehicles, transparent pricing, tracked journeys and
            round-the-clock support — built for individuals and corporate fleets alike.
          </p>

          <ul className="space-y-6">
            {benefits.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <li key={benefit.id} className="flex items-start gap-4">
                  <div className="flex shrink-0 items-center justify-center w-10 h-10 rounded-xl bg-[#0866F5] text-white shadow-md">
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
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-8 py-4 text-base font-semibold text-primary-foreground shadow-md transition-all hover:bg-primary/90 hover:shadow-lg"
          >
            LEARN MORE
          </Link>
        </div>
      </div>

      {/* Headline stats — Creative Redesign with floating glow badges, interactive hover lift, and gradient accents */}
      <dl className="mt-16 grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.id}
              className="group relative rounded-3xl border border-white/15 bg-gradient-to-b from-white/[0.08] to-white/[0.02] dark:from-white/[0.06] dark:to-white/[0.01] backdrop-blur-xl p-6 text-center shadow-xl hover:shadow-2xl hover:border-accent/60 hover:-translate-y-1.5 transition-all duration-500 overflow-hidden"
            >
              {/* Top ambient highlight line on hover */}
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-accent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

              {/* Background radial glow */}
              <div className="absolute -right-10 -bottom-10 w-28 h-28 bg-accent/10 blur-2xl rounded-full group-hover:bg-accent/20 transition-colors pointer-events-none" />

              <div className="relative z-10 flex flex-col items-center">
                <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-accent/15 text-accent border border-accent/30 shadow-inner mb-3 group-hover:scale-110 group-hover:bg-accent group-hover:text-ink transition-all duration-300">
                  <Icon className="h-6 w-6" />
                </div>
                <dt className="sr-only">{stat.label}</dt>
                <dd className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-1 group-hover:text-accent transition-colors">
                  {stat.value}
                </dd>
                <p className="text-xs sm:text-sm font-medium text-[#D8E2F3] leading-snug">
                  {stat.label}
                </p>
              </div>

              <div className="absolute bottom-2 right-3 font-mono text-[10px] text-white/20 select-none">
                0{idx + 1}
              </div>
            </div>
          );
        })}
      </dl>

      {/* Mobile: promotional image below the copy with matching glowing effects */}
      <div className="lg:hidden mt-8 relative h-[400px] overflow-hidden rounded-2xl border border-white/15 shadow-xl group">
        <div className="absolute inset-0 bg-gradient-to-r from-accent/20 to-primary/20 blur-xl opacity-50" />
        <div className="relative h-full w-full rounded-2xl overflow-hidden">
          <Image
            src="/assets/citgroup/citgroup-customer-service.png"
            alt="Customer service representative"
            fill
            sizes="(min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)"
            className="w-full h-full object-cover object-center"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071D42]/60 via-transparent to-transparent pointer-events-none" />
          <div className="absolute bottom-4 left-4 right-4 p-3 rounded-xl bg-black/40 backdrop-blur-md border border-white/15 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <div>
                <p className="text-[11px] font-bold text-white uppercase tracking-wider">
                  24/7 Support Active
                </p>
                <p className="text-[10px] text-[#D8E2F3]">Ghana Nationwide</p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-accent text-white">
              Online
            </span>
          </div>
        </div>
      </div>
    </div>
  </section>
);
