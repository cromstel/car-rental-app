import type { Metadata } from 'next';
import Image from 'next/image';
import { LogoFull } from '@/components/ui/LogoFull';
import { MapPin, Shield, Smartphone, Users, Clock, Globe, Award, Heart, Truck, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'About CIT Car Rentals Africa',
  description:
    "Learn about CIT Car Rentals Africa — Ghana's premium car rental service with GPS-tracked vehicles, transparent GHS pricing, and 24/7 support.",
};

const stats = [
  { value: '5+', label: 'Branches Nationwide', icon: MapPin },
  { value: '200+', label: 'Vehicles in Fleet', icon: Truck },
  { value: '50K+', label: 'Happy Customers', icon: Heart },
  { value: '24/7', label: 'Support Available', icon: Clock },
];

const values = [
  {
    icon: Shield,
    title: 'Safety First',
    description:
      'Every vehicle is GPS-tracked via our dual-vendor system (Cartrack + Tramigo) with real-time geofencing. We maintain the highest safety standards in Ghana.',
  },
  {
    icon: Smartphone,
    title: 'Seamless Technology',
    description:
      'Mobile-first booking platform with transparent pricing, instant confirmations, and real-time vehicle tracking — all from your phone.',
  },
  {
    icon: Users,
    title: 'Customer-Centric',
    description:
      'Dedicated 24/7 support team, flexible pickup/drop-off options, and loyalty rewards. We exist to serve your journey.',
  },
  {
    icon: Globe,
    title: 'Ghana-Wide Coverage',
    description:
      'Branches across Accra, Kumasi, Takoradi, Tamale, and Cape Coast. One-way rentals available between all locations.',
  },
  {
    icon: Award,
    title: 'Verified Quality',
    description:
      "Every vehicle undergoes rigorous inspection before each rental. Fully insured, well-maintained, and ready for Ghana's roads.",
  },
  {
    icon: Heart,
    title: 'Trusted Partner',
    description:
      'Chosen by corporations, tourists, and locals alike. Transparent GHS pricing with no hidden fees — ever.',
  },
];

const team = [
  {
    name: 'Kwame Asante',
    role: 'Founder & CEO',
    bio: "20+ years in Ghana's automotive and logistics sectors. Vision: modernize car rental for the digital age.",
  },
  {
    name: 'Ama Mensah',
    role: 'COO',
    bio: 'Operations expert with background in fleet management across West Africa. Ensures every vehicle is ready, every time.',
  },
  {
    name: 'Kofi Owusu',
    role: 'CTO',
    bio: 'Built the dual-vendor GPS platform and mobile booking engine. Passionate about tech that solves real problems.',
  },
  {
    name: 'Efua Baidoo',
    role: 'Head of Customer Experience',
    bio: 'Leads the 24/7 support team and loyalty program. Former hospitality leader at a major Accra hotel group.',
  },
];

const milestones = [
  {
    year: '2018',
    title: 'Founded in Accra',
    description: 'Started with 10 vehicles and a mission to bring transparency to car rental.',
  },
  {
    year: '2019',
    title: 'GPS Tracking Launched',
    description: 'First in Ghana to equip entire fleet with real-time GPS (Cartrack partnership).',
  },
  {
    year: '2020',
    title: 'Mobile App & Online Booking',
    description: 'Launched mobile-first platform with instant booking and transparent GHS pricing.',
  },
  {
    year: '2021',
    title: 'Dual-Vendor GPS Failover',
    description: 'Added Tramigo as secondary GPS provider for 99.9% uptime guarantee.',
  },
  {
    year: '2022',
    title: 'Corporate & Loyalty Programs',
    description:
      'Launched corporate invoicing, credit terms, and Bronze/Silver/Gold loyalty tiers.',
  },
  {
    year: '2023',
    title: 'Nationwide Expansion',
    description:
      'Expanded to 5 branches across Ghana: Accra, Kumasi, Takoradi, Tamale, Cape Coast.',
  },
  {
    year: '2024',
    title: 'AI Support Agent',
    description: 'Integrated Claude AI for 24/7 first-line customer support with human escalation.',
  },
  {
    year: '2025',
    title: '200+ Fleet & 50K Customers',
    description: 'Milestone reached: 200+ verified vehicles serving 50,000+ happy customers.',
  },
];

const AboutPage = () => (
  <main className="flex min-h-screen flex-col bg-background text-foreground antialiased selection:bg-accent selection:text-accent-foreground">
    {/* Immersive Hero Header */}
    <section className="relative w-full bg-black text-white overflow-hidden py-16 sm:py-24 lg:py-32 flex items-center min-h-[480px]">
      <div className="absolute inset-0 z-0 opacity-90">
        <Image
          src="/assets/images/about-banner.webp"
          alt="CIT Car Rentals fleet"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center scale-105 transform duration-1000 ease-out"
        />
        <div className="absolute inset-0 bg-black/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
      </div>

      <div className="relative z-10 container mx-auto px-4 text-center">
        <div className="max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/20 border border-accent/40 text-accent text-xs font-semibold tracking-wider uppercase mb-6">
            <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
            Ghana’s Premier Mobility Partner
          </div>
          <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-4 sm:mb-6 leading-[1.1]">
            About CIT Car Rentals Africa
          </h1>
          <p className="text-base sm:text-xl text-muted-foreground/90 font-sans mb-6 sm:mb-8 leading-relaxed px-2">
            Ghana&apos;s premium car rental service — verified vehicles, GPS-tracked for safety, transparent GHS pricing, and 24/7 support across the nation.
          </p>
        </div>
      </div>
    </section>

    {/* Mission Section */}
    <section className="py-20 bg-background">
      <div className="container mx-auto px-4">
        <div className="max-w-4xl mx-auto text-center mb-16">
          <h2 className="font-display text-3xl md:text-4xl font-bold mb-4">
            Our Mission
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            To provide safe, reliable, and transparent car rental services across Ghana — empowering
            every journey with technology you can trust.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {values.map((value) => {
            const Icon = value.icon;
            return (
              <div
                key={value.title}
                className="flex flex-col items-center text-center p-6 rounded-2xl border border-border bg-card shadow-sm hover:shadow-md hover:border-accent transition-all duration-300"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-accent mb-5">
                  <Icon className="h-7 w-7" />
                </div>
                <h3 className="font-display text-xl font-bold mb-2">
                  {value.title}
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{value.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>

    {/* Stats Section */}
    <section className="py-20 bg-ink text-white">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-5xl mx-auto">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent mx-auto mb-4">
                  <Icon className="h-7 w-7" />
                </div>
                <div className="font-display text-4xl md:text-5xl font-bold text-white">
                  {stat.value}
                </div>
                <div className="text-muted-foreground mt-1 text-sm font-medium">{stat.label}</div>
              </div>
            );
          })}
        </div>
      </div>
    </section>

    {/* Timeline Section */}
    <section className="py-20 bg-muted/20">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <h2 className="font-display text-3xl md:text-4xl font-bold mb-4">
            Our Journey
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            From a small Accra startup to Ghana&apos;s leading car rental platform — every milestone
            driven by our commitment to you.
          </p>
        </div>
        <div className="max-w-3xl mx-auto">
          <div className="relative">
            <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-border" />
            {milestones.map((milestone, index) => (
              <div key={index} className="relative flex gap-6 pb-12 last:pb-0">
                <div className="flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-2xl bg-accent text-accent-foreground font-bold text-lg z-10 border-4 border-background shadow-lg">
                  {milestone.year.slice(-2)}
                </div>
                <div className="flex-1 pt-1 bg-card p-6 rounded-2xl border border-border shadow-sm">
                  <h3 className="font-display text-lg font-bold">
                    {milestone.title}
                  </h3>
                  <p className="text-muted-foreground text-sm mt-1 leading-relaxed">{milestone.description}</p>
                  <span className="text-xs text-accent font-semibold block mt-2">{milestone.year}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>

    {/* Team Section */}
    <section className="py-20 bg-background">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <h2 className="font-display text-3xl md:text-4xl font-bold mb-4">
            Leadership Team
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Experienced professionals dedicated to making every rental seamless.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-6xl mx-auto">
          {team.map((member, index) => (
            <div
              key={index}
              className="bg-card rounded-2xl border border-border overflow-hidden hover:shadow-md hover:border-accent transition-all duration-300"
            >
              <div className="aspect-square bg-gradient-to-br from-ink to-blue-950 flex items-center justify-center">
                <span className="text-accent font-display text-4xl font-bold">
                  {member.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')}
                </span>
              </div>
              <div className="p-6 text-center">
                <h3 className="font-display text-lg font-bold">{member.name}</h3>
                <p className="text-accent text-sm font-semibold mt-1">{member.role}</p>
                <p className="text-muted-foreground text-xs sm:text-sm mt-3 leading-relaxed">{member.bio}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* Commitment Section */}
    <section className="py-20 bg-muted/20">
      <div className="container mx-auto px-4">
        <div className="max-w-4xl mx-auto text-center mb-16">
          <h2 className="font-display text-3xl md:text-4xl font-bold mb-4">
            Our Commitment to You
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {[
            {
              icon: Shield,
              title: 'Safety Guaranteed',
              items: [
                'Dual-vendor GPS tracking (Cartrack + Tramigo)',
                'Real-time geofence alerts',
                'Pre-rental vehicle inspection',
                'Comprehensive insurance on every vehicle',
              ],
            },
            {
              icon: Heart,
              title: 'Transparent Service',
              items: [
                'All-in GHS pricing — no hidden fees',
                'Instant booking confirmation',
                'Flexible cancellation (free 24h+ prior)',
                '24/7 human + AI support',
              ],
            },
            {
              icon: Award,
              title: 'Quality Assured',
              items: [
                'Modern fleet (avg. age < 3 years)',
                'Salon cars, SUVs, and 4x4 options',
                'Corporate accounts with credit terms',
                'Loyalty rewards (Bronze → Gold)',
              ],
            },
            {
              icon: Globe,
              title: 'Nationwide Reach',
              items: [
                '5 branches across Ghana',
                'One-way rentals between any locations',
                'Airport pickup available',
                'Cross-city delivery on request',
              ],
            },
          ].map((commitment, index) => {
            const Icon = commitment.icon;
            return (
              <div
                key={index}
                className="p-8 rounded-2xl border border-border bg-card shadow-sm hover:border-accent transition-colors"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent mb-5">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="font-display text-xl font-bold mb-4">
                  {commitment.title}
                </h3>
                <ul className="space-y-3">
                  {commitment.items.map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-muted-foreground text-sm">
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-accent/20 text-accent flex-shrink-0 mt-0.5">
                        ✓
                      </div>
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>

    {/* CTA Section */}
    <section className="py-20 bg-ink text-white relative overflow-hidden">
      <div className="absolute -right-20 -bottom-20 w-96 h-96 bg-accent/10 rounded-full blur-3xl pointer-events-none" />
      <div className="relative z-10 container mx-auto px-4 text-center max-w-3xl">
        <h2 className="font-display text-3xl md:text-4xl font-bold mb-4">
          Ready to Experience the Difference?
        </h2>
        <p className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto">
          Join 50,000+ customers who trust CIT Car Rentals for their journeys across Ghana.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/search">
            <Button size="lg" className="w-full sm:w-auto h-12 rounded-xl bg-accent text-accent-foreground hover:bg-accent/90 px-8 font-semibold gap-2 shadow-lg">
              Find a Car <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
          <Link href="/register">
            <Button size="lg" variant="outline" className="w-full sm:w-auto h-12 rounded-xl border-white/20 bg-white/10 text-white hover:bg-white/20 px-8 font-semibold backdrop-blur-md">
              Create Account
            </Button>
          </Link>
        </div>
      </div>
    </section>
  </main>
);

export default AboutPage;
