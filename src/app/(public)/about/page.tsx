import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Shield, Car, HeartHandshake, MapPin, Award, Cpu, Clock, CheckCircle2 } from 'lucide-react';
import { HeroSection } from '@/components/ui/HeroSection';

export const metadata: Metadata = {
  title: 'About Us | CIT Car Rental Service',
  description:
    'Discover CIT Car Rentals — Ghana’s premier tech-driven mobility and corporate fleet management platform with real-time GPS tracking and Smile ID verification.',
};

const STATS = [
  {
    label: 'Active Fleet Vehicles',
    value: '150+',
    icon: Car,
    desc: 'Sedans, 4x4 SUVs & Executive Vans',
  },
  {
    label: 'Strategic Branches',
    value: '3 Major Hubs',
    icon: MapPin,
    desc: 'Kotoka Airport, Accra Ridge & Kumasi',
  },
  {
    label: 'Verified Customers',
    value: '10,000+',
    icon: Shield,
    desc: 'Individual & Corporate Travelers',
  },
  {
    label: 'GPS Uptime Guarantee',
    value: '99.9%',
    icon: Cpu,
    desc: 'Cartrack & Tramigo Dual Failover',
  },
];

const MILESTONES = [
  {
    year: '2023',
    title: 'Platform Inception & Launch',
    description:
      'Founded in Accra with a vision to modernize car rentals across Ghana using digital KYC and transparent GHS pricing.',
  },
  {
    year: '2024',
    title: 'Dual-Vendor GPS & Geofencing',
    description:
      'Integrated Cartrack and Tramigo telemetry with automated geofence breach detection for maximum fleet safety.',
  },
  {
    year: '2025',
    title: 'Corporate Invoicing & Loyalty Tiers',
    description:
      'Rolled out corporate credit-limit invoicing, automated Paystack payment reconciliation, and Bronze-to-Gold loyalty rewards.',
  },
  {
    year: '2026',
    title: 'AI Support & Regional Expansion',
    description:
      'Launched 24/7 AI-assisted customer support with intelligent escalation guardrails and expanded regional branch coverage.',
  },
];

const LEADERSHIP = [
  {
    name: 'Kwame Mensah',
    role: 'Chief Executive Officer',
    bio: 'Over 15 years of executive experience in West African logistics, fleet operations, and infrastructure mobility.',
  },
  {
    name: 'Dr. Abena Serwaa',
    role: 'Chief Technology Officer',
    bio: 'Former senior software architect specializing in secure real-time telemetry systems, Next.js architecture, and cloud resilience.',
  },
  {
    name: 'Kofi Boateng',
    role: 'Head of Fleet & Safety Operations',
    bio: 'Expert in automotive safety compliance, geofence boundary monitoring, and multi-vendor GPS failover protocols.',
  },
];

const BRANCH_LOCATIONS = [
  {
    city: 'Accra — Kotoka International Airport',
    address: 'Airport City Terminal, Arrival Concourse',
    hours: '24/7 Flight Pickup & Dropoff',
    contact: 'Dedicated Airport Dispatch',
  },
  {
    city: 'Accra — Ridge Headquarters',
    address: 'Independence Avenue, City Centre',
    hours: 'Mon–Sat: 8:00 AM – 6:00 PM',
    contact: 'Corporate & Executive Bookings',
  },
  {
    city: 'Kumasi — Ashanti Regional Hub',
    address: 'Ahodwo Roundabout Bypass, Kumasi',
    hours: 'Mon–Sat: 8:30 AM – 5:30 PM',
    contact: 'Regional Fleet & Support',
  },
];

export default function AboutPage() {
  return (
    <main className="flex flex-col min-h-screen">
      <HeroSection
        backgroundImage="/assets/images/hero-banner.webp"
        backgroundAlt="CIT Car Rentals fleet in Ghana"
        badge="Ghana's Premier Mobility Platform"
        title="Driving Excellence & Trust Across West Africa"
        description="CIT Car Rentals combines state-of-the-art vehicle fleet management, dual-vendor GPS tracking, rigorous Smile ID KYC verification, and transparent GHS pricing to serve individuals, branches, and corporate clients nationwide."
        overlayOpacity={0.15}
      />

    {/* Stats Bar */}
    <section className="bg-ink text-cloud border-y border-border/40 py-12">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {STATS.map((stat) => {
            const IconComponent = stat.icon;
            return (
              <div
                key={stat.label}
                className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold text-ink font-bold shadow-md">
                  {IconComponent && <IconComponent className="h-6 w-6" />}
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
                    {stat.value}
                  </p>
                  <p className="text-sm font-semibold text-gold mt-0.5">{stat.label}</p>
                  <p className="text-xs text-gray-300 mt-1">{stat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>

    {/* Content Section */}
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-20 px-4 sm:px-6 lg:px-8 py-20">
      {/* Mission & Vision */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card className="border-border/60 shadow-lg p-8 bg-gradient-to-br from-card to-muted/20 rounded-3xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-gold/10 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform" />
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-gold/15 text-gold">
              <Award className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl font-bold text-foreground">Our Mission</h2>
          </div>
          <p className="text-muted-foreground leading-relaxed text-base">
            To provide frictionless, safe, and fully transparent car rental and corporate fleet
            solutions across Ghana, empowering travelers and businesses with dependable vehicles,
            absolute peace of mind, and unwavering support.
          </p>
        </Card>

        <Card className="border-border/60 shadow-lg p-8 bg-gradient-to-br from-card to-muted/20 rounded-3xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform" />
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-primary/15 text-primary">
              <Cpu className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl font-bold text-foreground">Our Vision</h2>
          </div>
          <p className="text-muted-foreground leading-relaxed text-base">
            To be West Africa&apos;s leading technology-driven mobility platform, setting the
            benchmark for vehicle safety, automated telemetry, customer loyalty rewards, and
            absolute operational transparency.
          </p>
        </Card>
      </div>

      {/* Core Pillars */}
      <section className="space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
            Core Pillars of Our Service
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base">
            Engineered from the ground up for safety, compliance, and effortless customer
            experience.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-card border border-border/60 rounded-3xl p-8 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
            <div>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/10 text-gold mb-6 shadow-sm">
                <Shield className="h-7 w-7" />
              </div>
              <h3 className="font-display text-xl font-bold mb-3 text-foreground">
                Verified Security & KYC
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Every customer completes rigorous identity checks via Smile ID (Ghana Card,
                Passport, and liveness biometrics) before booking. Vehicles feature dual Cartrack
                and Tramigo GPS monitoring.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-border/40 flex items-center gap-2 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="w-4 h-4" /> 100% Verified Customer Base
            </div>
          </div>

          <div className="bg-card border border-border/60 rounded-3xl p-8 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
            <div>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/10 text-gold mb-6 shadow-sm">
                <Car className="h-7 w-7" />
              </div>
              <h3 className="font-display text-xl font-bold mb-3 text-foreground">
                Pristine Fleet & Maintenance
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                From economical urban salon cars to luxurious 4x4 SUVs and executive passenger vans,
                our entire fleet undergoes rigid multi-point safety inspections and dynamic photo
                logging per trip.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-border/40 flex items-center gap-2 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="w-4 h-4" /> Scheduled Multi-Point Inspections
            </div>
          </div>

          <div className="bg-card border border-border/60 rounded-3xl p-8 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
            <div>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/10 text-gold mb-6 shadow-sm">
                <HeartHandshake className="h-7 w-7" />
              </div>
              <h3 className="font-display text-xl font-bold mb-3 text-foreground">
                Transparent GHS Pricing
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Zero hidden counter fees. Enjoy clear GHS breakdowns covering daily base rates,
                optional insurance tiers, loyalty point discounts, and flexible corporate invoice
                credit terms.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-border/40 flex items-center gap-2 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="w-4 h-4" /> Upfront Breakdown & Paystack Security
            </div>
          </div>
        </div>
      </section>

      {/* Company Milestones / Timeline */}
      <section className="space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
            Our Journey & Growth
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base">
            Milestones that mark our dedication to innovation in African mobility.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {MILESTONES.map((m) => (
            <div
              key={m.year}
              className="bg-card border border-border/60 rounded-3xl p-6 shadow-sm relative overflow-hidden flex flex-col justify-between"
            >
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-gold/15 text-gold font-bold text-xs mb-4">
                  {m.year}
                </span>
                <h3 className="font-display font-bold text-lg text-foreground mb-2">{m.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{m.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Leadership Team */}
      <section className="space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
            Leadership Team
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base">
            Experienced professionals dedicated to safety, technology, and customer satisfaction.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {LEADERSHIP.map((leader) => (
            <div
              key={leader.name}
              className="bg-card border border-border/60 rounded-3xl p-8 shadow-sm space-y-4 text-center"
            >
              <div className="w-20 h-20 rounded-full bg-gold/20 text-gold flex items-center justify-center font-display font-bold text-2xl mx-auto shadow-inner">
                {leader.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')}
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-foreground">{leader.name}</h3>
                <p className="text-xs font-semibold text-gold mt-0.5">{leader.role}</p>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{leader.bio}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Strategic Hubs / Branches */}
      <section className="space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
            Our Strategic Branch Hubs
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base">
            Conveniently located across Ghana for seamless vehicle pickup, dropoff, and support.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {BRANCH_LOCATIONS.map((branch) => (
            <div
              key={branch.city}
              className="bg-card border border-border/60 rounded-3xl p-6 shadow-sm space-y-3"
            >
              <div className="flex items-center gap-2 text-gold font-semibold text-sm">
                <MapPin className="w-4 h-4" /> {branch.city}
              </div>
              <p className="text-xs text-muted-foreground">{branch.address}</p>
              <div className="pt-3 border-t border-border/40 text-xs space-y-1">
                <p className="flex items-center gap-2 text-foreground font-medium">
                  <Clock className="w-3.5 h-3.5 text-muted-foreground" /> {branch.hours}
                </p>
                <p className="text-muted-foreground">{branch.contact}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Call to Action */}
      <section className="rounded-3xl bg-ink text-cloud p-10 md:p-16 text-center space-y-6 relative overflow-hidden shadow-2xl">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_100%,rgba(232,163,61,0.2),transparent)] pointer-events-none" />
        <h2 className="font-display text-3xl sm:text-4xl font-bold text-white relative z-10">
          Ready to experience seamless travel in Ghana?
        </h2>
        <p className="text-gray-300 text-sm sm:text-base max-w-xl mx-auto relative z-10">
          Browse our available fleet across strategic locations and book your verified vehicle
          today.
        </p>
        <div className="flex justify-center gap-4 pt-4 relative z-10">
          <Button
            size="lg"
            asChild
            className="bg-gold text-ink hover:bg-gold/90 font-semibold px-8 py-6 rounded-2xl shadow-lg"
          >
            <Link href="/search">Find a car</Link>
          </Button>
          <Button
            size="lg"
            variant="outline"
            asChild
            className="border-border text-white bg-white/10 hover:bg-white hover:text-ink font-semibold px-8 py-6 rounded-2xl transition-all"
          >
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
      </section>
    </div>
  </main>
  );
}
