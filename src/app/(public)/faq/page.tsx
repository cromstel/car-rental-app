import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { HelpCircle } from 'lucide-react';
import { HeroSection } from '@/components/ui/HeroSection';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description:
    'Find answers to common questions about booking, payments, verification, GPS tracking, and cancellations at CIT Car Rentals.',
};

const FAQPage = () => (
  <main className="flex flex-col min-h-screen">
    <HeroSection
      backgroundImage="/assets/images/hero-banner.webp"
      backgroundAlt="CIT Car Rentals fleet in Ghana"
      badge="Help & Support Center"
      title="Frequently Asked Questions"
      description="Everything you need to know about renting a vehicle with CIT Car Rentals, from KYC verification to GPS safety and corporate invoicing."
      overlayOpacity={0.15}
    />

    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-16 px-4 sm:px-6 lg:px-8 py-16">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card className="border-border/60 shadow-sm bg-card">
          <CardHeader>
            <CardTitle className="font-display text-xl text-foreground flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-gold" />
              What documents do I need to rent a car?
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground leading-relaxed">
            You need a valid Driver&apos;s Licence and a government-issued ID (Ghana Card or
            Passport). Our automated Smile ID KYC verification system will guide you through
            document upload and a quick selfie check during registration.
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm bg-card">
          <CardHeader>
            <CardTitle className="font-display text-xl text-foreground flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-gold" />
              How does GPS tracking and safety work?
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground leading-relaxed">
            Every vehicle in our fleet is equipped with dual Cartrack and Tramigo GPS trackers. This
            allows 24/7 geofence monitoring and rapid response in case of emergency or breakdown.
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm bg-card">
          <CardHeader>
            <CardTitle className="font-display text-xl text-foreground flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-gold" />
              What is your cancellation policy?
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground leading-relaxed">
            Cancellations made 24 hours or more before your scheduled pickup time are 100% free with
            full refunds issued. Late cancellations within 24 hours incur a modest 5% fee.
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm bg-card">
          <CardHeader>
            <CardTitle className="font-display text-xl text-foreground flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-gold" />
              How do corporate accounts and invoicing work?
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground leading-relaxed">
            Corporate clients can apply for an enterprise profile with approved credit limits and
            tailored payment terms. Instead of one-off card payments, your bookings generate monthly
            corporate invoices.
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm bg-card">
          <CardHeader>
            <CardTitle className="font-display text-xl text-foreground flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-gold" />
              What payment methods do you accept?
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground leading-relaxed">
            We accept debit/credit cards (Visa/Mastercard), Mobile Money (MTN, Vodafone, AirtelTigo)
            via Paystack, cash on pickup at our branches, and corporate invoice billing.
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm bg-card">
          <CardHeader>
            <CardTitle className="font-display text-xl text-foreground flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-gold" />
              How can I contact customer support?
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground leading-relaxed">
            You can chat instantly with our AI support agent 24/7 or escalate to our human support
            team through the Support portal. For emergencies, use the in-app SOS panel or call 112.
          </CardContent>
        </Card>
      </div>

      <div className="rounded-3xl bg-card border border-border/60 p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
        <div className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-foreground">Still have questions?</h2>
          <p className="text-muted-foreground">
            Our AI support agent and customer service team are available around the clock.
          </p>
        </div>
        <div className="flex gap-4">
          <Button asChild className="bg-gold text-ink hover:bg-gold/90 font-semibold">
            <Link href="/support">Visit Support Hub</Link>
          </Button>
          <Button variant="outline" asChild className="border-border">
            <Link href="/contact">Contact Us</Link>
          </Button>
        </div>
      </div>
    </div>
  </main>
);

export default FAQPage;
