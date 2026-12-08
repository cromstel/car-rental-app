'use client';

import { useRouter } from 'next/navigation';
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
export const LandingPage = () => {
  const router = useRouter();

  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground transition-colors duration-300">
      {/* Section 1 – Hero Banner */}
      <CITGroupHeroBanner />

      {/* Section 2 – Booking Search Engine (floats over the hero base) */}
      <section id="booking" className="relative z-20 -mt-19 scroll-mt-19 pb-24">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-border/80 bg-card/95 backdrop-blur-xl text-card-foreground p-6 shadow-2xl shadow-black/25 ring-1 ring-white/10 dark:ring-white/5 sm:p-10">
            <CITGroupSearchForm
              onSearch={(search) => {
                const params = new URLSearchParams();
                params.set('branchId', search.branchId);
                if (search.vehicleTypeId) params.set('vehicleTypeId', search.vehicleTypeId);
                params.set('startDate', search.startDate);
                params.set('endDate', search.endDate);
                params.set('serviceType', search.serviceType);
                if (search.flightNumber) params.set('flightNumber', search.flightNumber);
                if (search.companyName) params.set('companyName', search.companyName);
                if (search.employeeCount) params.set('employeeCount', search.employeeCount);
                router.push(`/search?${params.toString()}`);
              }}
            />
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
