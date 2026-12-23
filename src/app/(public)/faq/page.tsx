import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  FileText,
  Navigation,
  CalendarX,
  Building2,
  CreditCard,
  Award,
  MapPin,
  Fuel,
  ShieldAlert,
  MessageSquare,
  UserCheck,
  Users,
} from 'lucide-react';
import { HeroSection } from '@/components/ui/HeroSection';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description:
    'Find answers to common questions about booking, payments, verification, GPS tracking, loyalty rewards, and corporate invoicing at CIT Car Rentals.',
};

const FAQS = [
  {
    question: 'What documents do I need to rent a car?',
    answer:
      "You need a valid Driver's Licence and a government-issued ID (Ghana Card or Passport). Our automated Smile ID KYC verification system will guide you through document upload and a quick selfie check during registration.",
    icon: FileText,
  },
  {
    question: 'How does GPS tracking and vehicle safety work?',
    answer:
      'Every vehicle in our fleet is equipped with dual Cartrack and Tramigo GPS telemetry devices. This allows 24/7 geofence monitoring, speed tracking, and rapid response in case of emergency or breakdown across Ghana.',
    icon: Navigation,
  },
  {
    question: 'What is your booking cancellation policy?',
    answer:
      'Cancellations made 24 hours or more before your scheduled pickup time are 100% free with full refunds issued. Late cancellations within 24 hours incur a modest 5% fee.',
    icon: CalendarX,
  },
  {
    question: 'How do corporate accounts and monthly invoicing work?',
    answer:
      'Corporate clients can apply for an enterprise profile with approved credit limits and tailored payment terms. Instead of one-off card payments, your corporate bookings generate consolidated monthly invoices.',
    icon: Building2,
  },
  {
    question: 'What payment methods do you accept?',
    answer:
      'We accept debit/credit cards (Visa/Mastercard), Mobile Money (MTN MoMo, Vodafone Cash, AirtelTigo Money) securely via Paystack, cash on pickup at our branches, and corporate invoice billing.',
    icon: CreditCard,
  },
  {
    question: 'How do loyalty rewards and points redemption work?',
    answer:
      'Earn loyalty points on every completed booking. You can redeem accumulated points during checkout for discounts up to 50% on your booking subtotal (1 point = GHS 0.05).',
    icon: Award,
  },
  {
    question: 'Can I pick up a vehicle at one branch and drop it off at another?',
    answer:
      'Yes! We support flexible one-way rentals between our branches across Ghana. A nominal one-way transfer fee may apply depending on the destination branch distance.',
    icon: MapPin,
  },
  {
    question: 'How does fuel tracking and handover inspection work?',
    answer:
      'Vehicle fuel levels and condition are inspected and recorded digitally at pickup and return. Our system compares fuel tiers against tank capacities to ensure fair and transparent measurement.',
    icon: Fuel,
  },
  {
    question: 'What happens if I encounter an emergency on the road?',
    answer:
      'You can instantly access our emergency SOS feature in the customer portal or call our 24/7 roadside assistance hotline. Our operations team uses real-time GPS telemetry to dispatch assistance immediately.',
    icon: ShieldAlert,
  },
  {
    question: 'How can I contact customer support or chat with the AI assistant?',
    answer:
      'You can chat instantly with our AI support agent 24/7 in the support hub, or escalate your conversation to our human support team anytime.',
    icon: MessageSquare,
  },
  {
    question: 'Are there age restrictions or driving experience requirements?',
    answer:
      'Drivers must be at least 20 years of age with a minimum of 1 year of verified driving experience holding a valid driver’s licence for standard vehicle categories.',
    icon: UserCheck,
  },
  {
    question: 'Can I add an additional driver to my rental contract?',
    answer:
      'Yes, you can add secondary drivers during the booking process or at branch pickup. Additional drivers must also present valid identification and a driver’s licence for verification.',
    icon: Users,
  },
];

function FAQPage() {
  return <main className="flex flex-col min-h-screen">
    <HeroSection
      backgroundImage="/assets/images/hero-banners/landing-hero-banner.webp"
      backgroundAlt="CIT Car Rentals fleet in Ghana"
      badge="Help & Support Center"
      title="Frequently Asked Questions"
      description="Everything you need to know about renting a vehicle with CIT Car Rentals, from KYC verification and loyalty rewards to GPS safety and corporate invoicing."
      overlayOpacity={0.15}
    />

    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-16 px-4 sm:px-6 lg:px-8 py-16">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {FAQS.map((faq) => {
          const Icon = faq.icon;
          return (
            <Card
              key={faq.question}
              className="group border-border/60 shadow-sm bg-card p-6 sm:p-8 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-xl hover:shadow-gold/10 focus-within:-translate-y-1 focus-within:border-gold/50"
            >
              <div className="mb-5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold transition-all duration-300 group-hover:scale-110 group-hover:bg-gold/20 group-hover:text-gold">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </div>
              <CardHeader className="p-0 pb-4">
                <CardTitle className="font-display text-xl text-foreground transition-colors duration-300 group-hover:text-gold">
                  {faq.question}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 text-muted-foreground leading-relaxed">
                {faq.answer}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="rounded-3xl bg-card border border-border/60 p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm transition-all duration-300 hover:border-gold/50 hover:shadow-xl hover:shadow-gold/10">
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
}

export default FAQPage;
