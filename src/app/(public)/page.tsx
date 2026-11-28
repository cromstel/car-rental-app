import { HeroBanner } from '@/components/landing/HeroBanner';
import { TrustIndicators } from '@/components/landing/TrustIndicators';
import { Features } from '@/components/landing/Features';
import { HowItWorks } from '@/components/landing/HowItWorks';
import { Showcase } from '@/components/landing/Showcase';
import { Testimonials } from '@/components/landing/Testimonials';
import { FAQ } from '@/components/landing/FAQ';
import { FinalCTA } from '@/components/landing/FinalCTA';

/**
 * Professional landing page — Complete implementation following Landing
 * Page Review, Refactoring & Visual Enhancement requirements. Includes
 * global header, hero banner, trust indicators, features, how it works,
 * showcase, testimonials, FAQ, and final CTA sections.
 */
const HomePage = () => (
  <main className="flex min-h-screen flex-col">
    {/* Hero Section */}
    <HeroBanner />

    {/* Trust Indicators */}
    <TrustIndicators />

    {/* Features Section */}
    <Features />

    {/* How It Works */}
    <HowItWorks />

    {/* Showcase */}
    <Showcase />

    {/* Testimonials */}
    <Testimonials />

    {/* FAQ Section */}
    <FAQ />

    {/* Final CTA Section */}
    <FinalCTA />
  </main>
);

export default HomePage;
