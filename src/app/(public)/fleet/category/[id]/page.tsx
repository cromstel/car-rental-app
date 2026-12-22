import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { HeroSection } from '@/components/ui/HeroSection';
import { Card } from '@/components/ui/card';
import { prisma } from '@/lib/db/prisma';
import { ShieldCheck, Navigation, ArrowRight, Car, MapPin } from 'lucide-react';

export const dynamic = 'force-dynamic';

const ghs = (amount: number) => `GH₵ ${amount.toLocaleString()}`;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const vehicleType = await prisma.vehicleType.findUnique({
    where: { id },
  });

  if (!vehicleType) {
    return {
      title: 'Vehicle Category Not Found | CIT Car Rentals',
    };
  }

  return {
    title: `${vehicleType.name} Rental & Fleet Category | CIT Car Rentals`,
    description: `Explore available ${vehicleType.name} vehicles for rent in Ghana. Transparent pricing at ${ghs(Number(vehicleType.baseDailyRateGhs))}/day with dual GPS tracking and comprehensive insurance.`,
  };
}

const CategoryDetailPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;

  const vehicleType = await prisma.vehicleType.findUnique({
    where: { id },
    include: {
      discountTiers: true,
      vehicles: {
        where: { status: 'AVAILABLE' },
        include: { branch: true },
      },
    },
  });

  if (!vehicleType) {
    notFound();
  }

  return (
    <main className="flex flex-col min-h-screen bg-background">
      <HeroSection
        backgroundImage="/assets/images/hero-banner.webp"
        backgroundAlt={`${vehicleType.name} category fleet in Ghana`}
        badge={`${vehicleType.name} Category`}
        title={`Explore ${vehicleType.name} Fleet & Rates`}
        description={`Daily rate starting from ${ghs(Number(vehicleType.baseDailyRateGhs))}. Fully insured vehicles equipped with live Cartrack & Tramigo GPS tracking across Ghana.`}
      />

      <div className="mx-auto flex w-full max-w-full flex-col gap-16 px-4 sm:px-6 lg:px-12 py-16">
        {/* Category Overview & Pricing */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div>
              <p className="text-xs font-semibold text-primary uppercase tracking-widest">
                Category Specification
              </p>
              <h2 className="font-display text-3xl font-bold text-foreground mt-1">
                {vehicleType.name} Class Overview
              </h2>
            </div>
            <p className="text-muted-foreground leading-relaxed text-base">
              Our {vehicleType.name} category is meticulously maintained for executive travel,
              family getaways, and long-distance cross-country trips across Ghana. Every vehicle
              comes equipped with dual-vendor GPS tracking, 24/7 roadside assistance, and
              comprehensive insurance.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
              <div className="bg-card border border-border/80 p-5 rounded-xl shadow-xs space-y-2">
                <div className="flex items-center gap-2 text-primary">
                  <ShieldCheck className="w-5 h-5" />
                  <h3 className="font-semibold text-foreground">Safety & Protection</h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  Real-time geofencing breach alerts, panic button integration, and verified
                  maintenance logs.
                </p>
              </div>

              <div className="bg-card border border-border/80 p-5 rounded-xl shadow-xs space-y-2">
                <div className="flex items-center gap-2 text-primary">
                  <Navigation className="w-5 h-5" />
                  <h3 className="font-semibold text-foreground">Dual GPS Tracking</h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  Simultaneously monitored via Cartrack and Tramigo transponders for 99.99% network
                  uptime.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-card border border-border/80 p-6 sm:p-8 rounded-2xl shadow-md space-y-6 flex flex-col justify-between">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-bold uppercase tracking-wider">
                Published Tariff
              </span>
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-4xl font-bold text-foreground">
                    {ghs(Number(vehicleType.baseDailyRateGhs))}
                  </span>
                  <span className="text-sm text-muted-foreground">/ day</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Required security deposit: {ghs(Number(vehicleType.depositGhs))}
                </p>
              </div>

              {vehicleType.discountTiers.length > 0 && (
                <div className="space-y-2 pt-4 border-t border-border/60">
                  <p className="text-xs font-semibold text-foreground uppercase tracking-wider">
                    Long-Term Discounts
                  </p>
                  <div className="space-y-1.5">
                    {vehicleType.discountTiers.map((tier) => (
                      <div
                        key={tier.id}
                        className="flex justify-between text-xs text-muted-foreground"
                      >
                        <span>{tier.minDays}+ rental days</span>
                        <span className="font-semibold text-primary">
                          {Number(tier.discountPct)}% OFF
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              href={`/search?vehicleTypeId=${vehicleType.id}`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-4 py-3.5 text-sm font-semibold text-ink shadow-md transition-colors hover:bg-gold/90"
            >
              Book This Category Now
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Available Vehicles in Category */}
        <div className="space-y-8 pt-8 border-t border-border/60">
          <div>
            <p className="text-xs font-semibold text-primary uppercase tracking-widest">
              Live Fleet Inventory
            </p>
            <h2 className="font-display text-3xl font-bold text-foreground">
              Available {vehicleType.name} Vehicles ({vehicleType.vehicles.length})
            </h2>
          </div>

          {vehicleType.vehicles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center space-y-3">
              <Car className="w-12 h-12 text-muted-foreground mx-auto opacity-50" />
              <p className="font-display text-lg font-semibold">
                All vehicles in this category are currently booked out.
              </p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                You can still place a booking for this category and our dispatch team will assign an
                available vehicle from our primary hubs.
              </p>
              <div className="pt-2">
                <Link
                  href={`/search?vehicleTypeId=${vehicleType.id}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm"
                >
                  Proceed to Booking
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
              {vehicleType.vehicles.map((car) => {
                let photoUrl = '/assets/citgroup/Toyota-Land-Cruiser-suv.png';
                try {
                  const parsed = JSON.parse(car.photos as string);
                  if (Array.isArray(parsed) && parsed.length > 0) {
                    photoUrl = parsed[0];
                  }
                } catch {
                  // fallback
                }

                return (
                  <Card
                    key={car.id}
                    className="border-border/60 bg-card overflow-hidden flex flex-col justify-between hover:shadow-xl transition-shadow duration-300"
                  >
                    <div className="space-y-4 p-6 pb-0">
                      <div className="relative -mx-6 -mt-6 mb-3 h-52 w-full overflow-hidden bg-muted/20">
                        <div className="absolute top-0 right-0 z-10">
                          <span className="inline-flex items-center bg-[#10B981] text-white px-3 py-1 text-[10px] font-bold uppercase tracking-wider shadow-sm rounded-none">
                            Ready
                          </span>
                        </div>
                        <Image
                          src={photoUrl}
                          alt={`${car.make} ${car.model}`}
                          fill
                          sizes="(min-width: 1024px) 25vw, 50vw"
                          className="object-cover p-2 w-full h-full"
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground font-mono font-medium">
                          {car.year} · {car.plateNumber}
                        </span>
                        <span className="text-xs font-semibold text-primary flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {car.branch.name}
                        </span>
                      </div>

                      <h3 className="font-display text-xl font-semibold text-foreground">
                        {car.make} {car.model}
                      </h3>

                      <div className="grid grid-cols-2 gap-2 pt-1 text-xs text-muted-foreground border-t border-border/60">
                        <div>
                          Transmission:{' '}
                          <strong className="text-foreground">
                            {car.transmission ?? 'Automatic'}
                          </strong>
                        </div>
                        <div>
                          Fuel:{' '}
                          <strong className="text-foreground">{car.fuelType ?? 'Petrol'}</strong>
                        </div>
                        <div>
                          Seating:{' '}
                          <strong className="text-foreground">
                            {car.seatingCapacity ?? 5} Seater
                          </strong>
                        </div>
                        <div>
                          GPS: <strong className="text-foreground">{car.gpsProvider}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="p-6 pt-4">
                      <Link
                        href={`/search?vehicleId=${car.id}&vehicleTypeId=${vehicleType.id}&branchId=${car.branchId}`}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-xs font-semibold text-ink shadow-sm transition-colors hover:bg-gold/90"
                      >
                        Book This Vehicle
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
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

export default CategoryDetailPage;
