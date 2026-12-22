/* eslint-disable no-underscore-dangle */

'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ShieldCheck, Navigation, ArrowRight, Sparkles, CheckCircle2, Eye, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

type RecommendedCar = {
  id: string;
  vehicleTypeName: string;
  category: string;
  name: string;
  tagline: string;
  badge: string;
  features: readonly string[];
  image: string;
  imageAlt: string;
  type: {
    id: string;
    name: string;
    baseDailyRateGhs: number | string | { toNumber?: () => number };
    depositGhs: number | string | { toNumber?: () => number };
  };
};

const ghs = (amount: number) => `GH₵ ${amount.toLocaleString()}`;

export const FleetClientView = ({
  recommended,
  vehicleTypes,
  categoryImages,
  defaultCategoryImage,
}: {
  recommended: RecommendedCar[];
  vehicleTypes: Array<{
    id: string;
    name: string;
    baseDailyRateGhs: number | string | { toNumber?: () => number };
    depositGhs: number | string | { toNumber?: () => number };
    _count: { vehicles: number };
  }>;
  categoryImages: Record<string, { src: string; alt: string }>;
  defaultCategoryImage: { src: string; alt: string };
}) => {
  const [previewCar, setPreviewCar] = useState<RecommendedCar | null>(null);

  return (
    <>
      <div className="mx-auto flex w-full max-w-full flex-col gap-16 px-4 sm:px-6 lg:px-12 py-16">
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
            <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center space-y-6">
              <p className="font-display text-lg font-semibold">
                Our recommended fleet is being updated.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Browse the full inventory below or check back shortly.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
              {recommended.map((car) => {
                const baseRate =
                  typeof car.type.baseDailyRateGhs === 'object' &&
                  car.type.baseDailyRateGhs !== null &&
                  'toNumber' in car.type.baseDailyRateGhs
                    ? (car.type.baseDailyRateGhs as { toNumber: () => number }).toNumber()
                    : Number(car.type.baseDailyRateGhs);
                const deposit =
                  typeof car.type.depositGhs === 'object' &&
                  car.type.depositGhs !== null &&
                  'toNumber' in car.type.depositGhs
                    ? (car.type.depositGhs as { toNumber: () => number }).toNumber()
                    : Number(car.type.depositGhs);

                return (
                  <Card
                    key={car.id}
                    id={car.id}
                    className="border-border/60 bg-card overflow-hidden flex flex-col justify-between hover:shadow-xl transition-shadow duration-300 p-0 gap-0 cursor-pointer group"
                    onClick={() => setPreviewCar(car)}
                  >
                    <div>
                      <div className="relative w-full h-52 sm:h-56 overflow-hidden bg-muted/20 m-0 p-0">
                        <div className="absolute top-0 left-0 z-10">
                          <span className="inline-flex items-center gap-1.5 bg-[#0866F5] text-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider shadow-sm rounded-none">
                            <Sparkles className="w-3 h-3" aria-hidden="true" /> {car.badge}
                          </span>
                        </div>
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity z-10 flex items-center justify-center">
                          <span className="inline-flex items-center gap-2 bg-background/90 text-foreground px-4 py-2 rounded-xl text-xs font-semibold shadow-lg">
                            <Eye className="w-4 h-4 text-primary" /> Quick Preview
                          </span>
                        </div>
                        <Image
                          src={car.image}
                          alt={car.imageAlt}
                          fill
                          sizes="(min-width: 1280px) 25vw, (min-width: 768px) 50vw, 100vw"
                          className="object-cover w-full h-full m-0 p-0 group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>

                      <div className="space-y-4 p-6 pb-0">
                        <div className="flex items-center justify-end">
                          <span className="text-xs text-muted-foreground uppercase font-medium">
                            {car.category}
                          </span>
                        </div>

                        <h3 className="font-display text-2xl font-semibold text-foreground group-hover:text-primary transition-colors">
                          {car.name}
                        </h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {car.tagline}
                        </p>

                        <div className="flex items-baseline gap-2 py-2">
                          <span className="font-display text-3xl font-bold text-foreground">
                            {ghs(baseRate)}
                          </span>
                          <span className="text-xs text-muted-foreground">/ day</span>
                        </div>
                        <p className="text-xs text-muted-foreground -mt-1">
                          Security deposit: {ghs(deposit)}
                        </p>

                        <div className="grid grid-cols-2 gap-2 pt-2 text-xs font-medium text-foreground">
                          {car.features.map((feat) => (
                            <div
                              key={feat}
                              className="flex items-center gap-1.5 p-1 text-foreground"
                            >
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-primary shrink-0"
                                aria-hidden="true"
                              />
                              <span>{feat}</span>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-1.5 pt-2 text-xs text-muted-foreground border-t border-border/60">
                          <div className="flex items-center gap-2">
                            <ShieldCheck
                              className="w-4 h-4 text-primary shrink-0"
                              aria-hidden="true"
                            />
                            <span>Fully insured with 24/7 roadside assistance</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Navigation
                              className="w-4 h-4 text-primary shrink-0"
                              aria-hidden="true"
                            />
                            <span>Live GPS Tracking & Geofence Protected</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="p-6 pt-6" onClick={(e) => e.stopPropagation()}>
                      <Link
                        href={`/search?vehicleTypeId=${car.type.id}`}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-4 py-3 text-sm font-semibold text-ink shadow-sm transition-colors hover:bg-gold/90"
                      >
                        Book This Vehicle
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </Card>
                );
              })}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
              {vehicleTypes.map((type) => {
                const image = categoryImages[type.name] ?? defaultCategoryImage;
                const available = type._count.vehicles;
                const statusBg =
                  available > 5 ? 'bg-[#10B981]' : available > 0 ? 'bg-[#F59E0B]' : 'bg-[#EF4444]';
                const statusLabel =
                  available > 5
                    ? `${available} Available`
                    : available > 0
                      ? `${available} Left`
                      : 'Fully Booked';

                const typeBaseRate =
                  typeof type.baseDailyRateGhs === 'object' &&
                  type.baseDailyRateGhs !== null &&
                  'toNumber' in type.baseDailyRateGhs
                    ? (type.baseDailyRateGhs as { toNumber: () => number }).toNumber()
                    : Number(type.baseDailyRateGhs);
                const typeDeposit =
                  typeof type.depositGhs === 'object' &&
                  type.depositGhs !== null &&
                  'toNumber' in type.depositGhs
                    ? (type.depositGhs as { toNumber: () => number }).toNumber()
                    : Number(type.depositGhs);

                return (
                  <Card
                    key={type.id}
                    className="border-border/60 bg-card overflow-hidden flex flex-col justify-between hover:shadow-xl transition-shadow duration-300"
                  >
                    <div className="space-y-4 p-8 pb-0">
                      <div className="relative -mx-8 -mt-8 mb-2 h-64 sm:h-72 w-full overflow-hidden bg-transparent">
                        <div className="absolute top-0 right-0 z-10">
                          <span
                            className={cn(
                              'inline-flex items-center px-4 py-2 text-xs font-bold uppercase tracking-wider shadow-md rounded-none text-white',
                              statusBg,
                            )}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <Image
                          src={image.src}
                          alt={image.alt}
                          fill
                          sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                          className="object-contain p-4 w-full h-full"
                        />
                      </div>

                      <h3 className="font-display text-2xl font-semibold text-foreground">
                        {type.name}
                      </h3>
                      <div className="flex items-baseline gap-1">
                        <span className="font-display text-3xl font-bold text-foreground">
                          {ghs(typeBaseRate)}
                        </span>
                        <span className="text-xs text-muted-foreground">/ day</span>
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        Required security deposit: {ghs(typeDeposit)}
                      </p>
                    </div>

                    <div className="p-8 pt-6 flex gap-3">
                      <Link
                        href={`/fleet/category/${type.id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-3 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                      >
                        Category Info
                      </Link>
                      <Link
                        href={`/search?vehicleTypeId=${type.id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gold px-3 py-3 text-xs font-semibold text-ink shadow-sm transition-colors hover:bg-gold/90"
                      >
                        Book Now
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

      {/* Fleet Preview Modal / Dialog */}
      <Dialog open={Boolean(previewCar)} onOpenChange={(open) => !open && setPreviewCar(null)}>
        <DialogContent className="sm:max-w-2xl overflow-hidden p-0 gap-0">
          {previewCar && (
            <div className="flex flex-col">
              <div className="relative w-full h-72 sm:h-80 bg-muted/30">
                <div className="absolute top-4 left-4 z-10">
                  <span className="inline-flex items-center gap-1.5 bg-[#0866F5] text-white px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider shadow-md">
                    <Sparkles className="w-3.5 h-3.5" /> {previewCar.badge}
                  </span>
                </div>
                <Image
                  src={previewCar.image}
                  alt={previewCar.imageAlt}
                  fill
                  sizes="100vw"
                  className="object-cover w-full h-full"
                />
              </div>

              <div className="p-8 space-y-6">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-semibold text-primary uppercase tracking-widest">
                      {previewCar.category}
                    </span>
                    <h2 className="font-display text-3xl font-bold text-foreground mt-1">
                      {previewCar.name}
                    </h2>
                  </div>
                  <div className="text-right">
                    <span className="font-display text-3xl font-bold text-foreground">
                      {ghs(Number(previewCar.type.baseDailyRateGhs))}
                    </span>
                    <span className="text-xs text-muted-foreground block">per day</span>
                  </div>
                </div>

                <p className="text-base text-muted-foreground leading-relaxed">
                  {previewCar.tagline}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  {previewCar.features.map((feat) => (
                    <div
                      key={feat}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-muted/50 border border-border/60 text-xs font-medium text-foreground"
                    >
                      <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 pt-2 border-t border-border/60 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                    <span>
                      Comprehensive insurance and 24/7 dedicated roadside support across Ghana
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-primary shrink-0" />
                    <span>
                      Real-time dual Cartrack & Tramigo GPS tracking and geofence monitoring
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary shrink-0" />
                    <span>
                      Refundable security deposit: {ghs(Number(previewCar.type.depositGhs))}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/60">
                  <Button variant="outline" onClick={() => setPreviewCar(null)}>
                    Close Preview
                  </Button>
                  <Link
                    href={`/search?vehicleTypeId=${previewCar.type.id}`}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-6 py-3 text-sm font-semibold text-ink shadow-sm transition-colors hover:bg-gold/90"
                  >
                    Proceed to Booking
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
