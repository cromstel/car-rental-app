'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

export function Showcase() {
  return <section className="py-24 bg-muted/20 border-t border-border/60">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-sm font-medium text-gold">
            <span>Corporate & Personal Excellence</span>
          </div>
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground leading-tight">
            The Smart Choice for Car Rental & Fleet Management
          </h2>
          <p className="text-lg text-muted-foreground leading-relaxed">
            Whether you need a reliable sedan for business meetings in Accra, a rugged SUV for
            family getaways across Ghana, or corporate fleet accounts with consolidated invoicing,
            CIT Car Rentals delivers unmatched reliability.
          </p>
          <div className="space-y-3 pt-2">
            {[
              'Cartrack & Tramigo dual-vendor GPS tracking',
              'Instant Smile ID biometric & document KYC verification',
              'Paystack secure card & Mobile Money (MoMo) payments',
              'Corporate credit limits & monthly invoicing profiles',
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 text-gold shrink-0" />
                <span className="text-foreground font-medium text-lg">{feature}</span>
              </div>
            ))}
          </div>
          <div className="pt-4">
            <Button
              size="lg"
              asChild
              className="bg-gold text-ink hover:bg-gold/90 font-semibold text-base px-8 py-6 shadow-lg"
            >
              <Link href="/search">
                Explore Our Fleet <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="relative">
          <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-border/85 aspect-[4/3] bg-card/50 dark:bg-card/30">
            <Image
              src="/assets/images/about-banner.webp"
              alt="CIT Car Rentals Fleet Showcase"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover w-full h-full hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/30 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 text-white space-y-2">
              <span className="text-gold font-bold text-xs sm:text-sm uppercase tracking-widest bg-ink/70 px-3 py-1 rounded-md inline-block shadow-sm">
                Ghana & West Africa
              </span>
              <h3 className="font-display text-xl sm:text-2xl font-bold leading-snug drop-shadow-md">
                Meticulously Maintained Luxury & Utility Vehicles
              </h3>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
}
