import type { Metadata } from 'next';
import {
  ShieldCheck,
  MapPin,
  Radio,
  Cpu,
  Lock,
  PhoneCall,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

import { SosPanel } from '@/components/safety/SosPanel';
import { HeroSection } from '@/components/ui/HeroSection';

export const metadata: Metadata = {
  title: 'Safety & GPS Telemetry · CIT Car Rental Service',
  description:
    'Military-grade dual-vendor GPS tracking, geofencing, real-time telemetry, and 24/7 emergency dispatch across Ghana.',
};

const SAFETY_PILLARS = [
  {
    icon: Radio,
    title: 'Dual-Vendor GPS Tracking',
    description:
      'Every vehicle in our fleet is monitored in real-time via dual Cartrack and Tramigo satellite transponders, ensuring 99.99% uptime and zero blind spots.',
  },
  {
    icon: Cpu,
    title: 'Automated Geofencing',
    description:
      'Instant breach detection alerts our operations center if a vehicle crosses pre-set regional or international boundaries without prior authorization.',
  },
  {
    icon: Lock,
    title: 'Encrypted Telemetry & KYC',
    description:
      'All driver telematics and Smile ID biometric verification records are encrypted end-to-end to protect customer privacy and prevent unauthorized access.',
  },
  {
    icon: ShieldCheck,
    title: '24/7 Fleet Command Center',
    description:
      'Our dedicated response teams monitor road safety conditions across Accra, Kumasi, Tamale, and all major trunk highways around the clock.',
  },
];

const ROAD_TIPS = [
  {
    title: 'Accra to Kumasi Highway (N6)',
    status: 'Optimal Conditions',
    detail: 'Fully paved dual carriageway. Regular CIT GPS checkpoint patrols active.',
  },
  {
    title: 'Accra to Cape Coast (N1)',
    status: 'Smooth Transit',
    detail: 'Coastal highway clear. Speed limit enforcement monitored via telemetry.',
  },
  {
    title: 'Tamale Trunk Route (N10)',
    status: 'Normal Advisory',
    detail: 'Good visibility. Recommended daytime driving for optimal travel speed.',
  },
];

const SafetyPage = () => (
  <main className="flex flex-col min-h-screen bg-background">
    <HeroSection
      backgroundImage="/assets/images/hero-banners/safety-hero-banner.webp"
      backgroundAlt="CIT Car Rental safety command center and GPS telemetry"
      title="Uncompromising Safety on Every Journey"
      description="Combining dual-vendor satellite GPS tracking, automated geofencing, instant SOS dispatch, and round-the-clock command center monitoring across Ghana."
      minHeight="py-20 md:py-32"
    />

    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-12 px-4 sm:px-6 lg:px-12 py-16">
      {/* Top emergency & SOS section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          <SosPanel />
        </div>

        <section className="lg:col-span-5 flex flex-col gap-6 rounded-none border border-border/80 bg-card p-6 sm:p-8 shadow-md">
          <div className="flex items-center gap-3 border-b border-border/60 pb-4">
            <div className="w-10 h-10 rounded-none bg-accent/10 text-accent flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5 text-accent" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold">Protocol for Breakdown & Incidents</h2>
              <p className="text-xs text-muted-foreground">Standard Operating Procedure</p>
            </div>
          </div>
          <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-none bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                1
              </div>
              <p>
                <strong>Secure the Vehicle:</strong> Move off the carriageway onto the hard shoulder
                or a safe clearing. Switch on hazard warning lights immediately.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-none bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                2
              </div>
              <p>
                <strong>Trigger SOS or Call 112:</strong> Use our instant SOS panel to transmit
                exact GPS coordinates to our command center, or dial 112 for police/ambulance.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-none bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                3
              </div>
              <p>
                <strong>Await Dispatch:</strong> Stay inside or near the vehicle. Our nearest branch
                support unit or recovery vehicle will be dispatched instantly.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* 4 Pillars of Safety & GPS */}
      <div className="space-y-6 pt-8 border-t border-border">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold font-display">
            Advanced Protection Technology
          </h2>
          <p className="text-sm text-muted-foreground">
            Engineered from the ground up for absolute peace of mind across urban centers and
            regional highways in Ghana.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-4">
          {SAFETY_PILLARS.map((pillar, i) => {
            const Icon = pillar.icon;
            return (
              <div
                key={i}
                className="bg-card border border-border/80 p-6 rounded-none shadow-sm flex flex-col justify-between hover:border-accent transition-all duration-300 group"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 bg-accent/10 text-accent flex items-center justify-center rounded-none group-hover:bg-accent group-hover:text-black transition-colors">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-foreground">{pillar.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
                <div className="pt-4 mt-4 border-t border-border/40 flex items-center gap-1.5 text-xs font-semibold text-accent">
                  <CheckCircle2 className="w-4 h-4" /> Active on All Fleet
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Road Network Advisory */}
      <div className="bg-muted/30 border border-border/80 p-8 rounded-none space-y-6">
        <div>
          <h2 className="text-xl font-bold font-display flex items-center gap-2">
            <MapPin className="w-5 h-5 text-accent" /> Ghana Highway Telemetry & Live Status
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time telemetry feeds from active vehicle transponders across major arterial routes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ROAD_TIPS.map((road, idx) => (
            <div
              key={idx}
              className="bg-card border border-border p-5 rounded-none space-y-2 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground">{road.title}</h3>
                <span className="text-[10px] bg-accent/10 text-accent px-2 py-0.5 font-mono font-bold">
                  {road.status}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{road.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  </main>
);

export default SafetyPage;
