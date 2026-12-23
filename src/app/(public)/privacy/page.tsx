import type { Metadata } from 'next';
import Link from 'next/link';
import { HeroSection } from '@/components/ui/HeroSection';
import { Card } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'Privacy Policy | CIT Car Rentals',
  description:
    'Learn how CIT Car Rentals collects, uses, and protects your personal data and GPS telemetry.',
};

function PrivacyPage() {
  return <main className="flex flex-col min-h-screen">
    <HeroSection
      backgroundImage="/assets/images/hero-banner.webp"
      backgroundAlt="CIT Car Rentals fleet in Ghana"
      badge="Legal & Compliance"
      title="Privacy Policy"
      description="Your privacy is critically important to us. This policy outlines how we handle your personal data with transparency and strict security."
    />

    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-8 px-4 sm:px-6 lg:px-8 py-16">
      <Card className="border-border/60 bg-card p-8 sm:p-12 space-y-8 text-muted-foreground leading-relaxed">
        <div>
          <p className="text-xs font-semibold text-primary uppercase tracking-widest mb-2">
            Effective Date: November 2026
          </p>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">1. Introduction</h2>
          <p>
            CIT Car Rentals (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) operates a
            car rental and fleet management platform across Ghana. We are committed to protecting
            the privacy and security of our customers&apos; personal information in compliance with
            the Data Protection Act of Ghana and applicable international privacy standards.
          </p>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">
            2. Information We Collect
          </h2>
          <ul className="list-disc pl-6 space-y-2">
            <p className="mb-2">
              To provide secure rentals and verify driver eligibility, we collect:
            </p>
            <li>
              <strong className="text-foreground">Identity & KYC Data:</strong> Full legal name,
              date of birth, nationality, Ghana Card/Passport/Voter&apos;s ID details, and
              driver&apos;s license information.
            </li>
            <li>
              <strong className="text-foreground">Contact Details:</strong> Email address, phone
              number, residential address, and Ghana Post GPS digital address code.
            </li>
            <li>
              <strong className="text-foreground">Emergency Contacts:</strong> Name, phone number,
              and relationship of your designated emergency contact.
            </li>
            <li>
              <strong className="text-foreground">Telemetry & GPS Data:</strong> Real-time vehicle
              location, speed, and geofence boundary states transmitted by GPS telematics devices
              (Cartrack and Tramigo) during active rentals.
            </li>
            <li>
              <strong className="text-foreground">Payment Data:</strong> Transaction references and
              payment verification logs processed securely via Paystack or bank transfer.
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">
            3. How We Use Your Information
          </h2>
          <p className="mb-2">
            We use collected data strictly for operational and safety purposes:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              Verifying driver age (minimum 20 years) and identity via Smile ID KYC integration.
            </li>
            <li>Processing vehicle bookings, payments, refunds, and corporate invoicing.</li>
            <li>
              Monitoring vehicle safety, detecting geofence breaches, and providing 24/7 roadside or
              emergency assistance (SOS).
            </li>
            <li>
              Communicating booking confirmations, updates, and customer support via our AI support
              agent or staff.
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">
            4. Data Security & Retention
          </h2>
          <p>
            All personal information and telemetry logs are encrypted in transit and at rest. We
            retain customer data only as long as necessary to fulfill legal, tax, and operational
            obligations. You have the right to request access, correction, or deletion of your
            personal data by contacting our compliance team.
          </p>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4">5. Contact Us</h2>
          <p>
            If you have questions regarding this Privacy Policy, please contact our data protection
            officer at{' '}
            <a
              href="mailto:privacy@citcarrentals.com"
              className="text-primary font-medium hover:underline"
            >
              privacy@citcarrentals.com
            </a>{' '}
            or call +233 (0) 30 200 0000.
          </p>
        </div>

        <div className="pt-6 border-t border-border/60 flex items-center justify-between text-sm">
          <Link href="/terms" className="font-medium text-primary hover:underline">
            View Terms of Service &rarr;
          </Link>
          <Link href="/" className="font-medium text-muted-foreground hover:text-foreground">
            &larr; Back to Home
          </Link>
        </div>
      </Card>
    </div>
  </main>
}

export default PrivacyPage;
