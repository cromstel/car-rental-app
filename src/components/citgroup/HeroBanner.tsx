'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ShieldCheck, Headphones, Globe2, ArrowRight } from 'lucide-react';

const TRUST_ITEMS = [
  { id: 'secure', icon: ShieldCheck, first: 'Trusted', second: '& Secure' },
  { id: 'support', icon: Headphones, first: '24/7', second: 'Support' },
  { id: 'global', icon: Globe2, first: 'Worldwide', second: 'Service' },
] as const;

/**
 * CITGROUP Hero Banner — Section 2 of the landing page spec.
 * Uses 01-hero-african-estate.png as the hero background with sharp black wash.
 */
export const CITGroupHeroBanner = () => (
  <section className="relative flex min-h-[600px] w-full items-center overflow-hidden bg-black lg:min-h-[680px]">
    <div className="absolute inset-0 z-0" style={{ imageRendering: '-webkit-optimize-contrast' }}>
      <Image
        src="/assets/images/hero-banners/landing-hero-banner.webp"
        alt="Premium vehicles ready for hire across Ghana"
        fill
        priority="true"
        quality={95}
        sizes="100vw"
        className="object-cover object-center"
      />
      {/* Pure black wash for maximum image sharpness and contrast */}
      <div className="absolute inset-0 z-10 bg-gradient-to-r from-black/75 via-black/40 to-transparent" />
      <div className="absolute inset-x-0 top-0 z-10 h-36 bg-gradient-to-b from-black/50 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 z-10 h-40 bg-gradient-to-t from-black via-black/60 to-transparent" />
    </div>

    <div className="relative z-20 mx-auto w-full max-w-[1400px] px-4 pb-24 pt-36 sm:px-6 lg:px-8 lg:pt-40">
      <div className="max-w-3xl">
        <h1 className="font-display text-[2.75rem] font-extrabold uppercase leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-[3.25rem]">
          Premium Car Rental & Fleet
          <br />
          <span className="text-white">Management Across Ghana</span>
        </h1>

        <p className="mt-7 max-w-xl text-lg font-normal leading-relaxed text-zinc-300 sm:text-xl">
          Premium cars. Easy booking. Unforgettable drives.
        </p>

        <ul className="mt-10 flex flex-wrap items-center gap-6 sm:gap-10">
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.id} className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-sky-400/60 text-sky-400 bg-black/40 backdrop-blur-sm">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-medium text-zinc-200 leading-tight">
                  {item.first} {item.second}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-col items-center sm:items-start">
          <Link
            href="#booking"
            className="mt-10 inline-flex items-center justify-center gap-2 rounded-full bg-[#0866F5] px-8 py-4 text-base font-semibold text-white shadow-lg transition-colors duration-300 hover:bg-[#0756cc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            Book Your Ride
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  </section>
);
