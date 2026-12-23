'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';

/**
 * Final CTA Section - Section 8 of the landing page spec.
 * Visually attractive newsletter section with email input and subscribe button.
 */
export function FinalCTA() {
  return <section id="final-cta" className="py-24 bg-ink text-cloud relative overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_100%,rgba(232,163,61,0.12),transparent)] pointer-events-none" />
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-white">
          Ready to Start Your Journey in Ghana?
        </h2>
        <p className="text-lg md:text-xl text-muted-foreground text-gray-300 leading-relaxed">
          Book your verified vehicle today with transparent GHS pricing, advanced GPS safety, and
          24/7 support.
        </p>
        <div className="flex flex-col sm:flex-row justify-center gap-4 pt-4">
          <Button
            size="lg"
            asChild
            className="bg-gold text-ink hover:bg-gold/90 font-semibold text-base px-8 py-6"
          >
            <Link href="/search">Find a car</Link>
          </Button>
          <Button
            size="lg"
            variant="outline"
            asChild
            className="border-border text-white bg-white/10 hover:bg-white hover:text-ink font-semibold text-base px-8 py-6 backdrop-blur-sm"
          >
            <Link href="/auth/register">Create an account</Link>
          </Button>
        </div>
      </div>
    </div>
  </section>
}
