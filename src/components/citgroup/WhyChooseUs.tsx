'use client';

import Image from 'next/image';
import Link from 'next/link';

const benefits = [
  { id: 'competitive', title: 'Competitive Prices' },
  { id: 'global', title: 'Global Coverage' },
  { id: 'flexible', title: 'Flexible Rental Plans' },
  { id: 'service', title: 'Exceptional Customer Service' },
];

/**
 * Section 6 – Why Choose CITGROUP.
 * Large promotional banner with dark navy background.
 * Split composition: promotional image on left, text and benefits on right.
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

          <ul className="space-y-6">
            {benefits.map((benefit) => (
              <li key={benefit.id} className="flex items-start gap-4">
                <div className="flex shrink-0 items-center justify-center w-6 h-6 rounded-full bg-[#0866F5] text-white text-xs font-bold mt-0.5">
                  ✓
                </div>
                <span className="text-sm text-[#D8E2F3] font-medium">{benefit.title}</span>
              </li>
            ))}
          </ul>

          <Link
            href="/about"
            className="inline-flex items-center justify-center gap-2 bg-[#0866F5] text-white font-semibold text-base px-8 py-4 rounded-full hover:bg-[#0866F5]/90 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]/50"
          >
            LEARN MORE
          </Link>
        </div>
      </div>

      {/* Mobile: image on top */}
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
