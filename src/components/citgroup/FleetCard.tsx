'use client';

import Image from 'next/image';
import Link from 'next/link';

interface FleetCardProps {
  image: string;
  alt: string;
  category: string;
  price?: string | null;
  href: string;
}

/**
 * Individual vehicle fleet card (Section 5 – Popular Cars / Our Fleet).
 * Shows vehicle image, category, price, and a View details button.
 */
export const FleetCard = ({ image, alt, category, price, href }: FleetCardProps) => (
  <Link
    href={href}
    className="group relative flex flex-col rounded-2xl overflow-hidden border border-border bg-card shadow-sm hover:shadow-xl transition-all duration-300"
  >
    <div className="relative h-48 lg:h-56 w-full overflow-hidden">
      <Image
        src={image}
        alt={alt}
        fill
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        className="object-contain p-2 object-center transition-transform duration-500 group-hover:scale-105"
        loading="lazy"
      />
      <div className="absolute top-3 left-3 z-10">
        <span className="inline-flex items-center px-3 py-1 rounded-md bg-[#0866F5] text-white text-xs font-bold uppercase tracking-wider shadow-md">
          {category}
        </span>
      </div>
    </div>

    <div className="p-4 flex flex-col justify-between h-full">
      <div className="space-y-1">
        {price ? (
          <span className="text-xl font-bold text-heading">From {price}/day</span>
        ) : (
          <span className="text-sm font-medium text-subtle">Price on request</span>
        )}
      </div>

      <div className="mt-4">
        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-brand text-brand text-xs font-semibold hover:bg-brand hover:text-brand-foreground transition-colors">
          View details →
        </span>
      </div>
    </div>
  </Link>
);
