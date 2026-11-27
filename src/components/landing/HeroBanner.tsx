'use client';

import Image from 'next/image';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export const HeroBanner = () => (
  <section className="relative w-full bg-black text-white overflow-hidden py-16 sm:py-24 lg:py-32 flex items-center min-h-[480px]">
    {/* Background Image */}
    <div className="absolute inset-0 z-0 opacity-90">
      <Image
        src="/assets/images/hero-banner.webp"
        alt="Premium car rental services"
        fill
        priority
        sizes="100vw"
        unoptimized
        className="object-cover object-center scale-105 transform duration-1000 ease-out"
      />
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/45" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
    </div>

    <div className="relative z-10 container mx-auto px-4">
      <div className="max-w-3xl">
        <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold mb-4">
          Premium Car Rental Services Across Ghana
        </h1>
        <p className="text-lg md:text-xl mb-6 text-gray-200">
          Book verified, GPS-tracked rental vehicles with transparent GHS pricing.
          Salon cars and SUVs available for your Ghana adventures.
        </p>
        <div className="flex flex-col sm:flex-row gap-4">
          <Button size="lg" asChild className="bg-blue-600 hover:bg-blue-700 text-white">
            <Link href="/search">Find a car</Link>
          </Button>
          <Button size="lg" variant="outline" asChild className="border-white text-white hover:bg-white hover:text-gray-900">
            <Link href="/register">Create an account</Link>
          </Button>
        </div>
      </div>
    </div>
  </section>
);
