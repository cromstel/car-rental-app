import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { LogoFull } from '@/components/ui/LogoFull';
import { HeroReveal } from '@/components/layout/HeroReveal';
import { HeroBanner } from '@/components/landing/HeroBanner';
import { TrustIndicators } from '@/components/landing/TrustIndicators';
import { Features } from '@/components/landing/Features';
import { Testimonials } from '@/components/landing/Testimonials';
import { FinalCTA } from '@/components/landing/FinalCTA';

/**
 * Professional landing page — Complete implementation following Landing
 * Page Review, Refactoring & Visual Enhancement requirements. Includes
 * global header, hero banner, features, testimonials, and final CTA sections.
 */
const HomePage = () => (
  <main className="flex min-h-screen flex-col">
    {/* Hero Section */}
    <HeroBanner />

    {/* Trust Indicators */}
    <TrustIndicators />

    {/* Features Section */}
    <Features />

    {/* Testimonials */}
    <Testimonials />

    {/* Final CTA Section */}
    <FinalCTA />
  </main>
);

export default HomePage;
