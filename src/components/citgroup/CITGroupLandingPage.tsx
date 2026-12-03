'use client';

import { CITGroupHeroBanner } from './HeroBanner';
import { CITGroupSearchForm } from './SearchForm';
import { TrustBenefits } from './TrustBenefits';
import { FleetSection } from './FleetSection';
import { HowItWorks } from './HowItWorks';
import { WhyChooseUs } from './WhyChooseUs';
import { Showcase } from './Showcase';
import { TestimonialsSection } from './Testimonials';
import { CITGroupFAQ } from './FAQ';
import { NewsletterSection } from './Newsletter';

/**
 * CITGROUP Landing Page — full assembly of all sections per the spec.
 * Sections are ordered: Hero → Booking Widget → Trust → Fleet → How It
 * Works → Why Choose → Showcase → Testimonials → FAQ → Newsletter.
 */
export const CITGroupLandingPage = () => {
  return (
    <main className="flex min-h-screen flex-col bg-[#F5F8FC]">
      {/* Section 1 – Hero Banner */}
      <CITGroupHeroBanner />

      {/* Section 2 – Booking Search Engine (floats over the hero base) */}
      <section id="booking" className="relative z-20 -mt-24 scroll-mt-24 pb-24">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#E5EAF2] bg-white p-6 shadow-xl sm:p-8">
            <CITGroupSearchForm onSearch={() => {}} />
          </div>
        </div>
      </section>

      {/* Section 3 – Trust / Service Benefits */}
      <TrustBenefits />

      {/* Section 4 – Popular Cars / Our Fleet */}
      <FleetSection />

      {/* Section 5 – How It Works */}
      <HowItWorks />

      {/* Section 6 – Why Choose CITGROUP */}
      <WhyChooseUs />

      {/* Section 7 – Fleet Showcase */}
      <Showcase />

      {/* Section 8 – Customer Testimonials */}
      <TestimonialsSection />

      {/* Section 9 – FAQ */}
      <CITGroupFAQ />

      {/* Section 10 – Newsletter */}
      <NewsletterSection />
    </main>
  );
};
