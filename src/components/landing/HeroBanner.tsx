'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export const HeroBanner = () => (
  <section className="relative w-full bg-ink text-cloud py-24 md:py-32 lg:py-40 overflow-hidden">
    {/* Background Image & Overlays */}
    <div className="absolute inset-0 z-0">
      <Image
        src="/assets/images/hero-banner.webp"
        alt="Premium car rental services in Ghana"
        fill
        priority
        className="object-cover object-center opacity-40"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/70 to-ink/40 z-10" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-black/30 z-10" />
    </div>

    <div className="relative z-20 max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-ink/60 backdrop-blur-md px-4 py-1.5 text-sm font-medium text-gold shadow-sm">
          <span>Ghana&apos;s Premier Fleet & Rental Platform</span>
        </div>
        <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-tight drop-shadow-sm">
          Premium Car Rental & Fleet Management Across Ghana
        </h1>
        <p className="text-lg md:text-xl text-gray-200 leading-relaxed max-w-2xl font-normal drop-shadow-sm">
          Book verified salon cars and SUVs with real-time GPS tracking, transparent GHS pricing,
          and 24/7 dedicated support.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 pt-4">
          <Button
            size="lg"
            asChild
            className="bg-gold text-ink hover:bg-gold/90 font-semibold text-base px-8 py-6 shadow-lg"
          >
            <Link href="/search">Find a car</Link>
          </Button>
          <Button
            size="lg"
            variant="outline"
            asChild
            className="border-white/30 text-white bg-black/30 hover:bg-white hover:text-ink font-semibold text-base px-8 py-6 backdrop-blur-md transition-all"
          >
            <Link href="/auth/register">Create an account</Link>
          </Button>
        </div>
      </div>
    </div>
  </section>
);
