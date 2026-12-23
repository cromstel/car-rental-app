import type { Metadata } from 'next';
import Link from 'next/link';
import { HeroSection } from '@/components/ui/HeroSection';
import { Card } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'Terms of Service | CIT Car Rentals',
  description:
    'Read the terms and conditions governing vehicle rentals and fleet management with CIT Car Rentals.',
};

function TermsPage() {
  return <main className="flex flex-col min-h-screen">
    <HeroSection
      backgroundImage="/assets/images/hero-banner.webp"
      backgroundAlt="CIT Car Rentals fleet in Ghana"
      badge="Legal & Agreement"
      title="Terms of Service"
      description="Please read these terms and conditions carefully before booking or renting a vehicle with CIT Car Rentals."
    />

    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-8 px-4 sm:px-6 lg:px-8 py-16">
      <Card className="border-border/60 bg-card p-8 sm:p-12 space-y-8 text-muted-foreground leading-relaxed">
        <div>
          <p className="text-xs font-semibold text-primary uppercase tracking-widest mb-2">
            Last Updated: November 2026
          </p>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">
            1. Agreement to Terms
          </h2>
          <p>
            By accessing our platform, registering an account, or renting a vehicle from CIT Car
            Rentals (&ldquo;CIT&rdquo;), you agree to be bound by these Terms of Service and our
            Privacy Policy. If you do not agree to these terms, you may not use our services.
          </p>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">
            2. Driver Eligibility & KYC Requirements
          </h2>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              <strong className="text-foreground">Minimum Age:</strong> All drivers must be at least
              20 years of age (PRD §6.1).
            </li>
            <li>
              <strong className="text-foreground">Licensing:</strong> Drivers must possess a valid,
              unexpired driver&apos;s license issued in Ghana or an International Driving Permit
              (IDP) with verified credentials.
            </li>
            <li>
              <strong className="text-foreground">Identity Verification:</strong> Successful
              completion of Smile ID identity verification (Ghana Card, Passport, or Voter&apos;s
              ID) is mandatory prior to booking confirmation.
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">
            3. Bookings, Payments & Deposits
          </h2>
          <p>
            Bookings are confirmed upon successful payment processing via Paystack (Card/MoMo),
            approved corporate invoice billing, or corporate bank transfer. A refundable security
            deposit is required for all vehicle rentals and will be refunded upon inspection at
            return, subject to vehicle condition and fuel checks.
          </p>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">
            4. GPS Tracking & Geofencing
          </h2>
          <p>
            All CIT rental vehicles are equipped with active GPS telematics devices (Cartrack &
            Tramigo). By renting a vehicle, you consent to real-time location and speed tracking.
            Operating vehicles outside permitted territorial boundaries or breaching geofences will
            trigger automated alerts, security protocols, and potential contract termination.
          </p>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">
            5. Cancellations & Refunds
          </h2>
          <p>
            Cancellations made 24 hours or more before scheduled pickup are eligible for a full
            refund. Late cancellations within 24 hours incur a 5% administrative fee. No-shows
            forfeit the rental amount in accordance with our cancellation policy.
          </p>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">6. Governing Law</h2>
          <p>
            These Terms shall be governed by and construed in accordance with the laws of the
            Republic of Ghana, without regard to conflict of law principles.
          </p>
        </div>

        <div className="pt-6 border-t border-border/60 flex items-center justify-between text-sm">
          <Link href="/privacy" className="font-medium text-primary hover:underline">
            View Privacy Policy &rarr;
          </Link>
          <Link href="/" className="font-medium text-muted-foreground hover:text-foreground">
            &larr; Back to Home
          </Link>
        </div>
      </Card>
    </div>
  </main>
}

export default TermsPage;
