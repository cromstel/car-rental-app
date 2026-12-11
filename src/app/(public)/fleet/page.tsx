import type { Metadata } from 'next';
import { HeroSection } from '@/components/ui/HeroSection';
import { prisma } from '@/lib/db/prisma';
import { FleetClientView } from '@/components/fleet/FleetClientView';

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
    vehicleTypeName: 'Luxury SUV',
    category: 'SUV & Crossovers',
    name: 'Toyota Land Cruiser Prado',
    tagline: 'Ultimate comfort & all-terrain capability for Ghanaian roads.',
    badge: 'Most Popular',
    features: ['7 Seater', '4x4 All-Terrain', 'Leather Interior', 'Cartrack GPS'],
    image: '/assets/fleet/toyota-land-cruiser-prado.webp',
    imageAlt: 'Toyota Land Cruiser Prado SUV',
  },
  {
    id: 'sedan',
    vehicleTypeName: 'Executive Sedan',
    category: 'Luxury Sedans',
    name: 'Mercedes-Benz E-Class',
    tagline: 'Unmatched executive elegance for business trips and VIP arrivals.',
    badge: 'Executive Choice',
    features: ['5 Seater', 'Advanced Climate Control', 'Burmester Audio', 'Tramigo GPS'],
    image: '/assets/fleet/mercedes-benz-e-class.webp',
    imageAlt: 'Mercedes-Benz E-Class Luxury Sedan',
  },
  {
    id: '4x4',
    vehicleTypeName: '4x4 Off-Road Pickup',
    category: 'Executive 4x4s',
    name: 'Toyota Land Cruiser VX',
    tagline: 'Rugged durability built for remote sites, convoy, and expeditions.',
    badge: 'Terrain Master',
    features: ['High Ground Clearance', 'Towing Package', 'Dual GPS', '7 Seater'],
    image: '/assets/fleet/toyota-land-cruiser-vx.webp',
    imageAlt: 'Toyota Land Cruiser VX 4x4',
  },
  {
    id: 'commercial',
    vehicleTypeName: 'Economy Compact',
    category: 'Vans & Commercial',
    name: 'Toyota HiAce Commuter',
    tagline: 'Spacious passenger transport for group tours and corporate retreats.',
    badge: 'Group Travel',
    features: ['15 Seater', 'Dual AC Zones', 'Ample Luggage Bay', 'Cartrack GPS'],
    image: '/assets/fleet/toyota-hiace-commuter.webp',
    imageAlt: 'Toyota HiAce Commuter Van',
  },
] as const;

/** Fallback artwork per VehicleType for the "All Vehicle Categories" grid. */
const CATEGORY_IMAGES: Record<string, { src: string; alt: string }> = {
  Salon: { src: '/assets/citgroup/02-economy-sedan.png', alt: 'Economy sedan vehicle' },
  SUV: { src: '/assets/citgroup/03-premium-suv.png', alt: 'Premium SUV vehicle' },
  VAN: { src: '/assets/citgroup/05-passenger-van.png', alt: 'Passenger van vehicle' },
};

const DEFAULT_CATEGORY_IMAGE = {
  src: '/assets/citgroup/Toyota-Land-Cruiser-suv.png',
  alt: 'CIT Car Rentals fleet vehicle',
};

const FleetPage = async () => {
  // A database failure must not masquerade as an empty fleet — let it throw
  // so the error boundary reports it instead of rendering a blank grid.
  const rawVehicleTypes = await prisma.vehicleType.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      baseDailyRateGhs: true,
      depositGhs: true,
      _count: {
        select: { vehicles: { where: { status: 'AVAILABLE' } } },
      },
    },
  });

  const vehicleTypes = rawVehicleTypes.map((vt) => ({
    ...vt,
    baseDailyRateGhs: Number(vt.baseDailyRateGhs),
    depositGhs: Number(vt.depositGhs),
  }));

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
        backgroundImage="/assets/images/hero-banner.webp"
        backgroundAlt="CIT Car Rentals fleet in Ghana"
        badge="Our Fleet"
        title="Explore Our Fleet"
        description="Handpicked luxury sedans, rugged 4x4s, and spacious SUVs equipped with real-time Cartrack & Tramigo GPS tracking and comprehensive insurance."
      />

      <FleetClientView
        recommended={recommended}
        vehicleTypes={vehicleTypes}
        categoryImages={CATEGORY_IMAGES}
        defaultCategoryImage={DEFAULT_CATEGORY_IMAGE}
      />
    </main>
  );
};

export default FleetPage;
