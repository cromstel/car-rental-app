import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { HeroSection } from '@/components/ui/HeroSection';
import { Card } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { prisma } from '@/lib/db/prisma';
import { cn } from '@/lib/utils';
import { Car, ShieldCheck, Navigation, ArrowRight, Sparkles, Star } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Our Fleet & Recommended Vehicles | CIT Car Rentals',
  description:
    'Explore our recommended fleet categories including Luxury Sedans, SUVs, Executive 4x4s, and Commercial Vans equipped with GPS tracking.',
};

// Availability and rates change with the fleet, so this page must never be
// served from a static cache.
export const dynamic = 'force-dynamic';

/**
 * Curated merchandising copy. Prices and deposits are NOT hardcoded here —
 * they are read from the VehicleType row at render time (see `vehicleTypeFor`)
 * so the advertised rates can never drift from the rates the booking engine
 * actually charges (lib/pricing/calculate.ts).
 *
 * `vehicleTypeName` is the canonical VehicleType.name seeded by
 * scripts/seed.ts ("Salon" | "SUV" | "VAN"). A curated entry whose type does
 * not exist in the database is dropped rather than shown with a fake price.
 *
 * `id` values are anchor targets linked from the header nav
 * (components/layout/Header.tsx) — keep them stable.
 */
const RECOMMENDED_FLEET = [
  {
    id: 'suv',
    vehicleTypeName: 'SUV',
    category: 'SUV & Crossovers',
    name: 'Toyota Land Cruiser Prado',
    tagline: 'Ultimate comfort & all-terrain capability for Ghanaian roads.',
    badge: 'Most Popular',
    features: ['7 Seater', '4x4 All-Terrain', 'Leather Interior', 'Cartrack GPS'],
    image: '/assets/citgroup/03-premium-suv.png',
    imageAlt: 'Premium SUV vehicle',
  },
  {
    id: 'sedan',
    vehicleTypeName: 'Salon',
    category: 'Luxury Sedans',
    name: 'Mercedes-Benz E-Class',
    tagline: 'Unmatched executive elegance for business trips and VIP arrivals.',
    badge: 'Executive Choice',
    features: ['5 Seater', 'Advanced Climate Control', 'Burmester Audio', 'Tramigo GPS'],
    image: '/assets/citgroup/04-luxury-sedan.png',
    imageAlt: 'Luxury sedan vehicle',
  },
  {
    id: '4x4',
    vehicleTypeName: 'SUV',
    category: 'Executive 4x4s',
    name: 'Toyota Land Cruiser',
    tagline: 'Rugged durability built for remote sites, convoy, and expeditions.',
    badge: 'Terrain Master',
    features: ['High Ground Clearance', 'Towing Package', 'Dual GPS', '7 Seater'],
    image: '/assets/citgroup/01-hero-african-estate.png',
    imageAlt: 'Executive 4x4 in front of a premium estate',
  },
  {
    id: 'commercial',
    vehicleTypeName: 'VAN',
    category: 'Vans & Commercial',
    name: 'Toyota HiAce Commuter',
    tagline: 'Spacious passenger transport for group tours and corporate retreats.',
    badge: 'Group Travel',
    features: ['15 Seater', 'Dual AC Zones', 'Ample Luggage Bay', 'Cartrack GPS'],
    image: '/assets/citgroup/05-passenger-van.png',
    imageAlt: 'Passenger van vehicle',
  },
] as const;

/** Fallback artwork per VehicleType for the "All Vehicle Categories" grid. */
const CATEGORY_IMAGES: Record<string, { src: string; alt: string }> = {
  Salon: { src: '/assets/citgroup/02-economy-sedan.png', alt: 'Economy sedan vehicle' },
  SUV: { src: '/assets/citgroup/03-premium-suv.png', alt: 'Premium SUV vehicle' },
  VAN: { src: '/assets/citgroup/05-passenger-van.png', alt: 'Passenger van vehicle' },
};

const DEFAULT_CATEGORY_IMAGE = {
  src: '/assets/citgroup/01-hero-african-estate.png',
  alt: 'CIT Car Rentals fleet vehicle',
};

const ghs = (amount: number) => `GH₵ ${amount.toLocaleString()}`;

const FleetPage = async () => {
  // A database failure must not masquerade as an empty fleet — let it throw
  // so the error boundary reports it instead of rendering a blank grid.
  const vehicleTypes = await prisma.vehicleType.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      baseDailyRateGhs: true,
      depositGhs: true,
      // Prisma's aggregate-count selection is spelled `_count`; the
      // underscore is Prisma's API, not a naming slip. Prisma's `select`
      // does not allow renaming a relation count, so the rule is disabled
      // where the value is read instead.
      _count: {
        select: { vehicles: { where: { status: 'AVAILABLE' } } },
      },
    },
  });

  const typeByName = new Map(vehicleTypes.map((type) => [type.name, type]));

  // Bind curated copy to live rates; drop entries with no matching type.
  const recommended = RECOMMENDED_FLEET.flatMap((entry) => {
    const type = typeByName.get(entry.vehicleTypeName);
    if (!type) return [];
    return [{ ...entry, type }];
  });

  return (
    <main className="flex flex-col min-h-screen">
      <HeroSection
        backgroundImage="/assets/images/about-banner.webp"
        backgroundAlt="CIT Car Rentals fleet in Ghana"
        badge="Recommended Fleet"
        title="Explore Our Recommended Fleet"
        description="Handpicked luxury sedans, rugged 4x4s, and spacious SUVs equipped with real-time Cartrack & Tramigo GPS tracking and comprehensive insurance."
      />

      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-16 px-4 sm:px-6 lg:px-8 py-16">
        {/* Recommended Fleet Grid */}
        <div className="space-y-8">
          <div className="flex items-center justify-between border-b border-border/60 pb-4">
            <div>
              <p className="text-xs font-semibold text-primary uppercase tracking-widest">
                Curated Selection
              </p>
              <h2 className="font-display text-3xl font-bold text-foreground">
                Featured Recommendations
              </h2>
            </div>
          </div>

          {recommended.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
              <p className="font-display text-lg font-semibold">
                Our recommended fleet is being updated.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Browse the full inventory below or check back shortly.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-8">
              {recommended.map((car) => (
                <Card
                  key={car.id}
                  id={car.id}
                  className="border-border/60 bg-card overflow-hidden flex flex-col justify-between hover:shadow-xl transition-shadow duration-300"
                >
                  <div className="space-y-4 p-8 pb-0">
                    <div className="relative -mx-8 -mt-8 mb-4 h-48 w-full overflow-hidden bg-muted/40">
                      <Image
                        src={car.image}
                        alt={car.imageAlt}
                        fill
                        sizes="(min-width: 768px) 50vw, 100vw"
                        className="object-contain p-6"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/10 px-3 py-1 text-xs font-semibold text-gold">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> {car.badge}
                      </span>
                      <span className="text-xs text-muted-foreground uppercase font-medium">
                        {car.category}
                      </span>
                    </div>

                    <h3 className="font-display text-2xl font-semibold text-foreground">
                      {car.name}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{car.tagline}</p>

                    <div className="flex items-baseline gap-2 py-2">
                      <span className="font-display text-3xl font-bold text-foreground">
                        {ghs(Number(car.type.baseDailyRateGhs))}
                      </span>
                      <span className="text-xs text-muted-foreground">/ day</span>
                    </div>
                    <p className="text-xs text-muted-foreground -mt-1">
                      Security deposit: {ghs(Number(car.type.depositGhs))}
                    </p>

                    <div className="grid grid-cols-2 gap-2 pt-2 text-xs font-medium text-foreground">
                      {car.features.map((feat) => (
                        <div
                          key={feat}
                          className="flex items-center gap-1.5 bg-muted/50 p-2 rounded-lg"
                        >
                          <Star className="w-3.5 h-3.5 text-gold shrink-0" aria-hidden="true" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1.5 pt-2 text-xs text-muted-foreground border-t border-border/60">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                        <span>Fully insured with 24/7 roadside assistance</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Navigation className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                        <span>Live GPS Tracking & Geofence Protected</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-8 pt-6">
                    <Link
                      href={`/search?vehicleTypeId=${car.type.id}`}
                      className={cn(
                        buttonVariants({
                          className: 'w-full bg-gold text-ink hover:bg-gold/90 font-semibold gap-2',
                        }),
                      )}
                    >
                      Book This Vehicle
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* All Categories Grid */}
        <div className="space-y-8 pt-8">
          <div>
            <p className="text-xs font-semibold text-primary uppercase tracking-widest">
              Inventory Classes
            </p>
            <h2 className="font-display text-3xl font-bold text-foreground">
              All Vehicle Categories
            </h2>
          </div>

          {vehicleTypes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
              <p className="font-display text-lg font-semibold">
                No vehicle categories are published yet.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Our team is preparing the fleet — please check back shortly.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {vehicleTypes.map((type) => {
                const image = CATEGORY_IMAGES[type.name] ?? DEFAULT_CATEGORY_IMAGE;
                // eslint-disable-next-line no-underscore-dangle
                const available = type._count.vehicles;
                return (
                  <Card
                    key={type.id}
                    className="border-border/60 bg-card overflow-hidden flex flex-col justify-between hover:shadow-xl transition-shadow duration-300"
                  >
                    <div className="space-y-4 p-8 pb-0">
                      <div className="relative -mx-8 -mt-8 mb-2 h-40 w-full overflow-hidden bg-muted/40">
                        <Image
                          src={image.src}
                          alt={image.alt}
                          fill
                          sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                          className="object-contain p-6"
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="w-12 h-12 rounded-xl bg-gold/10 text-gold flex items-center justify-center">
                          <Car className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold',
                            available > 0
                              ? 'bg-success/10 text-success'
                              : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {available > 0 ? `${available} Available` : 'Available to Book'}
                        </span>
                      </div>

                      <h3 className="font-display text-2xl font-semibold text-foreground">
                        {type.name}
                      </h3>
                      <div className="flex items-baseline gap-1">
                        <span className="font-display text-3xl font-bold text-foreground">
                          {ghs(Number(type.baseDailyRateGhs))}
                        </span>
                        <span className="text-xs text-muted-foreground">/ day</span>
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        Required security deposit: {ghs(Number(type.depositGhs))}
                      </p>
                    </div>

                    <div className="p-8 pt-6">
                      <Link
                        href={`/search?vehicleTypeId=${type.id}`}
                        className={cn(
                          buttonVariants({
                            className:
                              'w-full bg-gold text-ink hover:bg-gold/90 font-semibold gap-2',
                          }),
                        )}
                      >
                        Explore Category
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};

export default FleetPage;
