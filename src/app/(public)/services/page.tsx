import type { Metadata } from 'next';
import Link from 'next/link';
import { HeroSection } from '@/components/ui/HeroSection';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Car, Plane, Building2, UserCheck, Compass, ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Our Services | CIT Car Rentals',
  description:
    'Explore our comprehensive automotive services including Car Rental, Airport Transfer, Corporate Rental, Chauffeur Service, and Travel Solutions across Ghana.',
};

const SERVICES = [
  {
    id: 'car-rental',
    title: 'Car Rental',
    icon: Car,
    description:
      'Choose from our premium fleet of sedans, SUVs, and 4x4s. Meticulously maintained and equipped with advanced GPS tracking for your utmost safety and comfort across Ghana.',
    features: [
      'Flexible daily & weekly rates',
      'Unlimited mileage options',
      'Comprehensive insurance coverage',
      '24/7 roadside assistance',
    ],
  },
  {
    id: 'airport-transfer',
    title: 'Airport Transfer',
    icon: Plane,
    description:
      'Punctual, reliable airport pickup and drop-off services from Kotoka International Airport (ACC). Our professional chauffeurs track your flight status to ensure seamless arrivals.',
    features: [
      'Flight tracking & meet-and-greet',
      'Fixed transparent pricing',
      'Comfortable luxury vehicles',
      'Flight delay accommodations',
    ],
  },
  {
    id: 'corporate-rental',
    title: 'Corporate Rental',
    icon: Building2,
    description:
      'Tailored fleet solutions for businesses and organizations. Enjoy dedicated account managers, flexible payment terms, credit limits, and streamlined corporate invoicing.',
    features: [
      'Dedicated corporate profile & credit terms',
      'Volume discount tiers',
      'Monthly consolidated invoicing',
      'Priority vehicle allocation',
    ],
  },
  {
    id: 'chauffeur-service',
    title: 'Chauffeur Service',
    icon: UserCheck,
    description:
      'Sit back and relax with our elite, professionally trained chauffeurs. Perfect for executive meetings, VIP delegations, city tours, and special events.',
    features: [
      'Expert, defensive-driving certified chauffeurs',
      'Immaculately dressed & punctual',
      'Multilingual support',
      'Discreet & confidential service',
    ],
  },
  {
    id: 'travel-solutions',
    title: 'Travel Solutions',
    icon: Compass,
    description:
      'End-to-end itinerary planning, cross-country expeditions, and customized logistics management designed for tourists, film crews, and corporate retreats in Ghana.',
    features: [
      'Customized travel itineraries',
      'Convoy & security escort coordination',
      'Multi-destination logistics',
      '24/7 telemetry monitoring',
    ],
  },
];

function ServicesPage() {
  return <main className="flex flex-col min-h-screen">
    <HeroSection
      backgroundImage="/assets/images/hero-banners/services-hero-banner.webp"
      backgroundAlt="CIT Car Rentals fleet in Ghana"
      badge="What We Offer"
      title="Our Services"
      description="Discover our comprehensive suite of premier transportation and fleet management services tailored for individuals, executives, and corporate clients across Ghana."
    />

    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-16 px-4 sm:px-6 lg:px-8 py-16">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {SERVICES.map((service) => {
          const Icon = service.icon;
          return (
            <Card
              key={service.id}
              className="border-border/60 bg-card p-8 flex flex-col justify-between hover:shadow-xl transition-shadow duration-300"
            >
              <div className="space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-gold/10 text-gold flex items-center justify-center">
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="font-display text-2xl font-semibold text-foreground">
                  {service.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {service.description}
                </p>
                <ul className="space-y-2 pt-2 text-xs text-foreground font-medium">
                  {service.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="pt-8 mt-6 border-t border-border/60">
                <Link href="/search">
                  <Button className="w-full bg-gold text-ink hover:bg-gold/90 font-semibold gap-2">
                    Book Service <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </Card>
          );
        })}
      </div>

      {/* CTA Banner */}
      <div className="rounded-3xl bg-ink text-cloud p-10 sm:p-14 text-center space-y-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-gold/10 via-transparent to-emerald-500/10 pointer-events-none" />
        <h2 className="font-display text-3xl sm:text-4xl font-light text-white tracking-tight">
          Ready to experience premium travel?
        </h2>
        <p className="text-gold/90 max-w-xl mx-auto text-sm sm:text-base leading-relaxed">
          Book your vehicle online in seconds or speak with our support team for customized
          corporate arrangements.
        </p>
        <div className="flex flex-wrap justify-center gap-4 pt-4">
          <Link href="/search">
            <Button size="lg" className="bg-gold text-ink hover:bg-gold/90 font-semibold px-8 py-6">
              Explore Available Vehicles
            </Button>
          </Link>
          <Link href="/contact">
            <Button
              size="lg"
              variant="outline"
              className="text-white border-white/30 hover:bg-white/10 px-8 py-6"
            >
              Contact Our Team
            </Button>
          </Link>
        </div>
      </div>
    </div>
  </main>
}

export default ServicesPage;
