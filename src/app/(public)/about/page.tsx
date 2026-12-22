import type { Metadata } from 'next';
import Image from 'next/image';
import { Shield, Car, MapPin, Cpu, CheckCircle2 } from 'lucide-react';
import { HeroSection } from '@/components/ui/HeroSection';
import { prisma } from '@/lib/db/prisma';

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

const BRANCH_LOCATIONS = [
  {
    city: 'Accra — KIA',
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

const AboutPage = async () => {
  const settings = await prisma.siteSettings
    .findUnique({
      where: { id: 'default' },
    })
    .catch(() => null);

  const leadership = [
    {
      name: settings?.ceoName ?? 'Kwame Mensah',
      role: settings?.ceoRole ?? 'Chief Executive Officer',
      bio: 'Over 15 years of executive experience in West African logistics, fleet operations, and infrastructure mobility.',
      photo: settings?.ceoPhotoUrl ?? '/assets/teams/kwame-mensah.webp',
    },
    {
      name: settings?.ctoName ?? 'Dr. Abena Serwaa',
      role: settings?.ctoRole ?? 'Chief Technology Officer',
      bio: 'Former senior software architect specializing in secure real-time telemetry systems, Next.js architecture, and cloud resilience.',
      photo: settings?.ctoPhotoUrl ?? '/assets/teams/abena-serwaa.webp',
    },
    {
      name: settings?.fleetHeadName ?? 'Kofi Boateng',
      role: settings?.fleetHeadRole ?? 'Head of Fleet & Safety Operations',
      bio: 'Expert in automotive safety compliance, geofence boundary monitoring, and multi-vendor GPS failover protocols.',
      photo: settings?.fleetHeadPhotoUrl ?? '/assets/teams/kofi-boateng.webp',
    },
    {
      name: settings?.customerSuccessName ?? 'Ama Afriyie',
      role: settings?.customerSuccessRole ?? 'Head of Customer Success',
      bio: 'Dedicated leader in customer experience, satisfaction management, and seamless support operations across Ghana.',
      photo: settings?.customerSuccessPhotoUrl ?? '/assets/teams/ama-afriyie.webp',
    },
  ];

  return (
    <main className="flex flex-col min-h-screen">
      <HeroSection
        backgroundImage="/assets/images/hero-banners/about-hero-banner.webp"
        backgroundAlt="About CIT Car Rental Service headquarters and leadership in Ghana"
        badge="Ghana's Premier Mobility Platform"
        title="Driving Excellence & Trust Across West Africa"
        description="CIT Car Rentals combines state-of-the-art vehicle fleet management, dual-vendor GPS tracking, rigorous Smile ID KYC verification, and transparent GHS pricing to serve individuals, branches, and corporate clients nationwide."
        overlayOpacity={0.15}
      />

      <section className="bg-ink text-cloud border-y border-border/40 py-12">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div
              className="flex items-start gap-4 p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md group hover:bg-white/10 hover:border-gold/50 hover:-translate-y-1.5 transition-all duration-500 shadow-lg relative overflow-hidden"
              style={{ transitionDelay: '0ms' }}
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gold/5 rounded-bl-full group-hover:bg-gold/15 transition-colors pointer-events-none" />
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold text-ink font-bold shadow-md group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300">
                <Car className="h-6 w-6" />
              </div>
              <div className="relative z-10">
                <p className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight group-hover:text-gold transition-colors duration-300">
                  150+
                </p>
                <p className="text-sm font-semibold text-gold mt-0.5">Active Fleet Vehicles</p>
                <p className="text-xs text-gray-300 mt-1">Sedans, 4x4 SUVs &amp; Executive Vans</p>
              </div>
            </div>
            <div
              className="flex items-start gap-4 p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md group hover:bg-white/10 hover:border-gold/50 hover:-translate-y-1.5 transition-all duration-500 shadow-lg relative overflow-hidden"
              style={{ transitionDelay: '100ms' }}
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gold/5 rounded-bl-full group-hover:bg-gold/15 transition-colors pointer-events-none" />
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold text-ink font-bold shadow-md group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300">
                <MapPin className="h-6 w-6" />
              </div>
              <div className="relative z-10">
                <p className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight group-hover:text-gold transition-colors duration-300">
                  3 Major Hubs
                </p>
                <p className="text-sm font-semibold text-gold mt-0.5">Strategic Branches</p>
                <p className="text-xs text-gray-300 mt-1">
                  Kotoka Airport, Accra Ridge &amp; Kumasi
                </p>
              </div>
            </div>
            <div
              className="flex items-start gap-4 p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md group hover:bg-white/10 hover:border-gold/50 hover:-translate-y-1.5 transition-all duration-500 shadow-lg relative overflow-hidden"
              style={{ transitionDelay: '200ms' }}
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gold/5 rounded-bl-full group-hover:bg-gold/15 transition-colors pointer-events-none" />
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold text-ink font-bold shadow-md group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300">
                <Shield className="h-6 w-6" />
              </div>
              <div className="relative z-10">
                <p className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight group-hover:text-gold transition-colors duration-300">
                  10,000+
                </p>
                <p className="text-sm font-semibold text-gold mt-0.5">Verified Customers</p>
                <p className="text-xs text-gray-300 mt-1">Individual &amp; Corporate Travelers</p>
              </div>
            </div>
            <div
              className="flex items-start gap-4 p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md group hover:bg-white/10 hover:border-gold/50 hover:-translate-y-1.5 transition-all duration-500 shadow-lg relative overflow-hidden"
              style={{ transitionDelay: '300ms' }}
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gold/5 rounded-bl-full group-hover:bg-gold/15 transition-colors pointer-events-none" />
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold text-ink font-bold shadow-md group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300">
                <Cpu className="h-6 w-6" />
              </div>
              <div className="relative z-10">
                <p className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight group-hover:text-gold transition-colors duration-300">
                  99.9%
                </p>
                <p className="text-sm font-semibold text-gold mt-0.5">GPS Uptime Guarantee</p>
                <p className="text-xs text-gray-300 mt-1">Cartrack &amp; Tramigo Dual Failover</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Sections */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-24">
        {/* Mission & Vision */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gold/10 text-gold text-xs font-semibold uppercase tracking-wider border border-gold/20 shadow-sm animate-pulse">
              Our Vision & Mission
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
              Modernizing Mobility & Fleet Management in Africa
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Founded to eliminate the friction and uncertainty of traditional car rentals, CIT Car
              Rentals integrates instant verification, transparent GHS rate calculations, and live
              GPS telemetry into a seamless web and mobile experience.
            </p>
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-card/60 border border-border/40 hover:border-gold/30 transition-colors">
                <CheckCircle2 className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <p className="text-sm text-foreground">
                  <strong>Zero Hidden Fees:</strong> Every levy (VAT, NHIL, GETFund) and deposit is
                  transparently itemized upfront.
                </p>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-card/60 border border-border/40 hover:border-gold/30 transition-colors">
                <CheckCircle2 className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <p className="text-sm text-foreground">
                  <strong>Enterprise Fleet Safety:</strong> Real-time Cartrack and Tramigo GPS
                  failover with automated geofence breach alerts.
                </p>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-card/60 border border-border/40 hover:border-gold/30 transition-colors">
                <CheckCircle2 className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <p className="text-sm text-foreground">
                  <strong>Seamless Corporate Accounts:</strong> Flexible credit limits, approval
                  workflows, and corporate invoicing.
                </p>
              </div>
            </div>
          </div>
          <div className="relative h-[420px] overflow-hidden group">
            <Image
              src="/assets/citgroup/03-premium-suv.png"
              alt="CIT Car Rentals Premium SUV Fleet"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
            />
            {/* Pulsing Hazard Lights Effect Overlay */}
            <div className="absolute top-1/2 left-[28%] w-3 h-3 bg-amber-400 rounded-full shadow-[0_0_12px_4px_rgba(251,191,36,0.9)] animate-ping pointer-events-none" />
            <div
              className="absolute top-1/2 right-[28%] w-3 h-3 bg-amber-400 rounded-full shadow-[0_0_12px_4px_rgba(251,191,36,0.9)] animate-ping pointer-events-none"
              style={{ animationDelay: '200ms' }}
            />
          </div>
        </div>

        {/* Milestones Timeline */}
        <section className="space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gold/10 text-gold text-xs font-semibold uppercase tracking-wider border border-gold/20 shadow-sm">
              Our Growth Journey
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
              Key Milestones
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base">
              From our inception in Accra to becoming Ghana’s trusted multi-hub mobility platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {MILESTONES.map((m, idx) => (
              <div
                key={m.year}
                className="bg-card border border-border/60 rounded-3xl p-6 shadow-md space-y-4 relative overflow-hidden group hover:border-gold/60 hover:-translate-y-2 hover:shadow-xl transition-all duration-500"
              >
                <div className="absolute -top-10 -right-10 w-28 h-28 bg-gold/10 rounded-full blur-xl group-hover:bg-gold/20 group-hover:scale-125 transition-all duration-500 pointer-events-none" />
                <div className="absolute top-4 right-4 font-mono text-3xl font-extrabold text-gold/20 group-hover:text-gold/40 transition-colors">
                  0{idx + 1}
                </div>
                <span className="px-3.5 py-1 rounded-full bg-gold/15 text-gold text-xs font-bold font-mono inline-block shadow-sm group-hover:bg-gold group-hover:text-ink transition-colors">
                  {m.year}
                </span>
                <h3 className="font-display font-bold text-lg text-foreground group-hover:text-gold transition-colors">
                  {m.title}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{m.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Leadership Team */}
        <section className="space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gold/10 text-gold text-xs font-semibold uppercase tracking-wider border border-gold/20 shadow-sm">
              Executive Leadership
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
              Leadership Team
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base">
              Experienced professionals dedicated to safety, technology, and customer satisfaction.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {leadership.map((leader, index) => (
              <div
                key={leader.name}
                className="bg-gradient-to-b from-card via-card to-card/60 border border-gold/20 rounded-3xl p-8 shadow-lg shadow-black/5 space-y-5 text-center group hover:shadow-2xl hover:shadow-gold/10 hover:border-gold/60 hover:-translate-y-2 transition-all duration-500 ease-out relative overflow-hidden"
                style={{ animationDelay: `${index * 150}ms` }}
              >
                {/* Ambient floating glow effects */}
                <div className="absolute -top-16 -right-16 w-36 h-36 bg-gold/10 rounded-full blur-3xl group-hover:bg-gold/25 group-hover:scale-125 transition-all duration-700 pointer-events-none" />
                <div className="absolute -bottom-16 -left-16 w-36 h-36 bg-amber-500/10 rounded-full blur-3xl group-hover:bg-amber-500/20 group-hover:scale-125 transition-all duration-700 pointer-events-none" />

                {/* Photo container with dynamic glow and scaling */}
                <div className="relative w-[180px] h-[180px] rounded-full overflow-hidden mx-auto border-4 border-gold/60 shadow-xl bg-muted ring-4 ring-gold/20 group-hover:ring-gold/50 group-hover:shadow-gold/20 transition-all duration-500">
                  <Image
                    src={leader.photo}
                    alt={leader.name}
                    fill
                    sizes="180px"
                    className="object-cover object-center group-hover:scale-115 group-hover:rotate-1 transition-transform duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                </div>

                <div className="space-y-2 relative z-10">
                  <h3 className="font-display font-bold text-xl text-foreground tracking-tight group-hover:text-gold transition-colors duration-300">
                    {leader.name}
                  </h3>
                  <p className="text-xs font-bold uppercase tracking-wider text-gold bg-gold/15 py-1 px-3.5 rounded-full inline-block shadow-sm group-hover:bg-gold group-hover:text-ink transition-all duration-300">
                    {leader.role}
                  </p>
                </div>

                <p className="text-sm text-muted-foreground leading-relaxed px-2 relative z-10 group-hover:text-foreground/90 transition-colors duration-300">
                  {leader.bio}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Strategic Hubs / Branches */}
        <section className="space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gold/10 text-gold text-xs font-semibold uppercase tracking-wider border border-gold/20 shadow-sm">
              Nationwide Presence
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
              Our Strategic Branch Hubs
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base">
              Conveniently located across Ghana for seamless vehicle pickup, dropoff, and support.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {BRANCH_LOCATIONS.map((branch, idx) => (
              <div
                key={branch.city}
                className="bg-card border border-border/60 rounded-3xl p-8 shadow-md space-y-4 group hover:border-gold/60 hover:-translate-y-2 hover:shadow-2xl hover:shadow-gold/10 transition-all duration-500 relative overflow-hidden"
                style={{ transitionDelay: `${idx * 150}ms` }}
              >
                <div className="absolute -top-12 -right-12 w-32 h-32 bg-gold/5 rounded-full blur-2xl group-hover:bg-gold/15 transition-all duration-500 pointer-events-none" />
                <div className="flex items-center gap-2.5 text-gold font-bold text-sm tracking-wide">
                  <div className="p-2 rounded-xl bg-gold/15 group-hover:bg-gold group-hover:text-ink transition-colors duration-300">
                    <MapPin className="w-4 h-4" />
                  </div>
                  {branch.city}
                </div>
                <p className="text-sm font-medium text-foreground leading-snug">{branch.address}</p>
                <div className="pt-4 border-t border-border/60 text-xs text-muted-foreground space-y-2">
                  <p className="flex items-center gap-2">
                    <span>🕒</span> {branch.hours}
                  </p>
                  <p className="flex items-center gap-2">
                    <span>📞</span> {branch.contact}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};

export default AboutPage;
