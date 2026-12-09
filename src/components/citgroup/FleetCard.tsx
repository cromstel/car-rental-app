'use client';

import Image from 'next/image';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';

interface FleetCardProps {
  image: string;
  alt: string;
  category: string;
  price?: string | null;
  href: string;
  description?: string;
  features?: readonly string[];
}

/**
 * Individual vehicle fleet card (Section 5 – Popular Cars / Our Fleet).
 * Shows vehicle image, category, price, description, feature highlights, and a View details button.
 */
export const FleetCard = ({
  image,
  alt,
  category,
  price,
  href,
  description,
  features = ['Live GPS Tracking', 'Comprehensive Insurance', 'AC & Premium Audio'],
}: FleetCardProps) => (
  <Link
    href={href}
    className="group relative flex flex-col rounded-2xl overflow-hidden border border-border bg-card shadow-sm hover:shadow-xl transition-all duration-300"
  >
    <div className="relative h-72 sm:h-80 lg:h-96 w-full overflow-hidden">
      <Image
        src={image}
        alt={alt}
        fill
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        className="object-cover w-full h-full object-center transition-transform duration-500 group-hover:scale-105"
        priority="true"
      />
      <div className="absolute top-0 left-0 z-10">
        <span className="inline-flex items-center px-4 py-2 bg-[#0866F5] text-white text-xs font-bold uppercase tracking-wider shadow-md rounded-none">
          {category}
        </span>
      </div>
    </div>

    <div className="p-3.5 flex flex-col justify-between h-full space-y-1">
      <div className="space-y-0.5">
        {price ? (
          <span className="text-lg font-bold text-heading">From {price}/day</span>
        ) : (
          <span className="text-sm font-medium text-subtle">Price on request</span>
        )}
        <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
          {description ??
            `Meticulously maintained ${alt} equipped with live GPS tracking and comprehensive insurance.`}
        </p>
      </div>

      <div className="space-y-1 border-t border-border/60 pt-1 pb-1">
        {features.slice(0, 3).map((feat) => (
          <div key={feat} className="flex items-center gap-2 text-sm font-medium text-foreground">
            <CheckCircle2 className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span>{feat}</span>
          </div>
        ))}
      </div>

      <div className="pt-0">
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-brand text-brand text-xs font-semibold hover:bg-brand hover:text-brand-foreground transition-colors">
          View details →
        </span>
      </div>
    </div>
  </Link>
);
