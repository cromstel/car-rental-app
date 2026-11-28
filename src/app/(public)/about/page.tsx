import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Shield, Car, HeartHandshake } from 'lucide-react';

export const metadata: Metadata = {
  title: 'About Us',
  description:
    'Learn about CIT Car Rentals — our mission, verified fleet, and commitment to safe, reliable mobility across Ghana.',
};

const AboutPage = () => (
  <main className="flex flex-col min-h-screen">
    {/* Hero Section with about-banner.webp background */}
    <section className="relative w-full bg-ink text-cloud py-24 md:py-32 lg:py-40 overflow-hidden">
      <div className="absolute inset-0 z-0">
        <Image
          src="/assets/images/about-banner.webp"
          alt="CIT Car Rentals fleet in Ghana"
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
            <span>About CIT Car Rentals</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-tight drop-shadow-sm">
            Driving Excellence & Trust Across Ghana
          </h1>
          <p className="text-lg md:text-xl text-gray-200 leading-relaxed max-w-2xl font-normal drop-shadow-sm">
            CIT Car Rentals combines state-of-the-art vehicle fleet management, dual-vendor
            GPS tracking, rigorous Smile ID KYC verification, and transparent GHS pricing to serve
            individuals, branches, and corporate clients nationwide.
          </p>
        </div>
      </div>
    </section>

    {/* Content Section */}
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-16 px-4 sm:px-6 lg:px-8 py-16">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card className="border-border/60 shadow-sm p-8 bg-card">
          <h2 className="font-display text-2xl font-semibold mb-3 text-foreground">Our Mission</h2>
          <p className="text-muted-foreground leading-relaxed">
            To provide frictionless, safe, and fully transparent car rental and corporate fleet
            solutions across Ghana, empowering travelers and businesses with dependable vehicles and
            unwavering support.
          </p>
        </Card>
        <Card className="border-border/60 shadow-sm p-8 bg-card">
          <h2 className="font-display text-2xl font-semibold mb-3 text-foreground">Our Vision</h2>
          <p className="text-muted-foreground leading-relaxed">
            To be West Africa&apos;s leading technology-driven mobility platform, setting the
            benchmark for vehicle safety, customer loyalty rewards, and operational transparency.
          </p>
        </Card>
      </div>

      <section className="space-y-8">
        <h2 className="font-display text-3xl font-bold text-foreground text-center">
          Core Pillars of Our Service
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-card border border-border/60 rounded-2xl p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gold/10 text-gold mb-4">
              <Shield className="h-6 w-6" />
            </div>
            <h3 className="font-display text-xl font-semibold mb-2 text-foreground">
              Verified Security
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Every customer undergoes Smile ID document and biometric verification before booking.
              All vehicles are equipped with dual Cartrack/Tramigo GPS tracking.
            </p>
          </div>

          <div className="bg-card border border-border/60 rounded-2xl p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gold/10 text-gold mb-4">
              <Car className="h-6 w-6" />
            </div>
            <h3 className="font-display text-xl font-semibold mb-2 text-foreground">
              Pristine Fleet
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              From efficient salon cars to robust SUVs, our vehicles undergo scheduled maintenance
              inspections with detailed condition logs recorded for every trip.
            </p>
          </div>

          <div className="bg-card border border-border/60 rounded-2xl p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gold/10 text-gold mb-4">
              <HeartHandshake className="h-6 w-6" />
            </div>
            <h3 className="font-display text-xl font-semibold mb-2 text-foreground">
              Transparent GHS Pricing
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              No surprise fees at the counter. Full pricing breakdowns including deposits,
              insurance, and dynamic discount tiers are shown upfront.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-ink text-cloud p-8 md:p-12 text-center space-y-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_100%,rgba(232,163,61,0.12),transparent)] pointer-events-none" />
        <h2 className="font-display text-3xl font-bold text-white">
          Ready to experience seamless travel in Ghana?
        </h2>
        <p className="text-muted-foreground text-gray-300 max-w-xl mx-auto">
          Browse our available fleet across 5 strategic locations and book your vehicle today.
        </p>
        <div className="flex justify-center gap-4 pt-2">
          <Button
            size="lg"
            asChild
            className="bg-gold text-ink hover:bg-gold/90 font-semibold px-8 py-6"
          >
            <Link href="/search">Find a car</Link>
          </Button>
          <Button
            size="lg"
            variant="outline"
            asChild
            className="border-border text-white bg-white/10 hover:bg-white hover:text-ink font-semibold px-8 py-6"
          >
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
      </section>
    </div>
  </main>
);

export default AboutPage;
