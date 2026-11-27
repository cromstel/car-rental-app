'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp, HelpCircle, Search, Shield, MessageSquare, Headphones, Mail, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';

const faqCategories = [
  {
    category: 'Booking & Reservations',
    icon: Search,
    questions: [
      {
        question: 'How do I book a vehicle?',
        answer:
          "Create an account, verify your email and phone, then search for available vehicles by date and location. Pick your preferred vehicle, review the transparent GHS pricing, and confirm your booking. You'll receive instant confirmation via email and SMS.",
      },
      {
        question: 'Can I book for someone else?',
        answer:
          "Yes, but the primary driver must be present at pickup with their own valid driver's licence and ID. The booking account holder is responsible for the rental agreement terms.",
      },
      {
        question: "What's the minimum rental period?",
        answer:
          'Minimum rental is 1 day (24 hours). Hourly rentals are not available. For rentals under 24 hours, a full day rate applies.',
      },
      {
        question: 'Can I extend my rental while on trip?',
        answer:
          'Yes, if the vehicle is available. Use the "Extend" button in your bookings dashboard or contact support. Extensions are charged at the same daily rate and require payment confirmation.',
      },
      {
        question: 'What happens if I return the vehicle early?',
        answer:
          "Early returns don't qualify for partial refunds. The full booked period is charged. However, the vehicle becomes available for other customers sooner.",
      },
    ],
  },
  {
    category: 'Pricing & Payments',
    icon: HelpCircle,
    questions: [
      {
        question: 'Are there any hidden fees?',
        answer:
          'No. Our pricing is fully transparent — the amount you see at booking is what you pay. The breakdown shows base rate, any discounts, deposit, one-way fees (if applicable), and taxes. No surprise charges at pickup.',
      },
      {
        question: 'What payment methods do you accept?',
        answer:
          'Card (Visa, Mastercard, Verve via Paystack), Mobile Money (MTN MoMo, AirtelTigo Money, Telecel Cash), Cash on Pickup, and Corporate Invoice (approved corporate accounts only).',
      },
      {
        question: 'Is the deposit refundable?',
        answer:
          'Yes. The deposit is held on your payment method and released within 5–7 business days after the vehicle is returned in good condition, with no new damage, excessive mileage, or late return.',
      },
      {
        question: 'Do you charge for fuel?',
        answer:
          'Vehicles are provided with a full tank (or at least 80%). Return with the same fuel level to avoid refuelling charges (GHS 15/litre + GHS 120 service fee).',
      },
      {
        question: 'Are there extra charges for additional drivers?',
        answer:
          'Additional drivers can be added at booking or pickup for GHS 50/day per driver (max 2 additional). Each must meet the same licence/age requirements.',
      },
    ],
  },
  {
    category: 'Documents & Requirements',
    icon: HelpCircle,
    questions: [
      {
        question: 'What documents do I need to rent a car?',
        answer:
          "A valid Ghanaian driver's licence, government-issued photo ID (Ghana Card, Passport, or Voter's ID), and proof of address. Corporate customers also need company registration details and authorization letter.",
      },
      {
        question: "What's the minimum age to rent?",
        answer:
          'Minimum age is 20 years. Drivers aged 20–24 pay a young driver surcharge of GHS 50/day. Maximum age is 75 (medical certificate required above 70).',
      },
      {
        question: 'Do you accept international driving licences?',
        answer:
          'Yes, for tourists and visitors. An International Driving Permit (IDP) plus the original home country licence is required. The IDP must be in English or accompanied by a certified translation.',
      },
      {
        question: 'How does KYC verification work?',
        answer:
          "After registration, you'll be prompted to upload a photo of your ID document and a selfie. Our partner Smile ID verifies these automatically. Most verifications complete in minutes; some require manual review (up to 24 hours).",
      },
    ],
  },
  {
    category: 'Cancellations & Changes',
    icon: HelpCircle,
    questions: [
      {
        question: 'Can I cancel or modify my booking?',
        answer:
          'Cancellations made more than 24 hours before pickup are free. Within 24 hours a 5% fee applies. Modifications are subject to vehicle availability and may incur a GHS 50 change fee.',
      },
      {
        question: 'What if CIT cancels my booking?',
        answer:
          "If we cancel (e.g., vehicle unavailable), you get a full refund or free rebooking to an equivalent or better vehicle at the same rate. We'll notify you at least 2 hours before pickup.",
      },
      {
        question: 'What is a "no-show"?',
        answer:
          'If you haven\'t arrived or contacted the branch within 2 hours after your scheduled pickup time, the booking is marked "No-show". A 5% fee applies and the vehicle is released. The remainder is refunded/credited.',
      },
    ],
  },
  {
    category: 'Insurance & Coverage',
    icon: Shield,
    questions: [
      {
        question: 'Is insurance included?',
        answer:
          'Yes, every rental includes comprehensive insurance (third-party, collision damage waiver, theft protection). The deposit covers the excess/deductible amount. No additional insurance purchase is required.',
      },
      {
        question: "What's the excess/deductible amount?",
        answer:
          "Salon cars: GHS 1,000. SUVs: GHS 2,000. This is the deposit amount held on your card. It's refunded in full if the vehicle is returned undamaged.",
      },
      {
        question: 'What if I damage the vehicle?',
        answer:
          'Report any damage immediately via the app or to the branch. The deposit covers repair costs up to the excess amount. For damage exceeding the excess, insurance covers the remainder. Never admit liability to third parties.',
      },
      {
        question: 'Are personal belongings covered?',
        answer:
          "No. Our insurance covers the vehicle only. Personal items are your responsibility. Don't leave valuables in the car. Consider travel insurance for personal effects.",
      },
    ],
  },
  {
    category: 'Safety & GPS Tracking',
    icon: HelpCircle,
    questions: [
      {
        question: 'Is GPS tracking included?',
        answer:
          'All vehicles are GPS-tracked via our dual-vendor system (Cartrack + Tramigo) for your safety and for geofencing. You can view real-time location in your bookings dashboard. Tracking is disclosed in the rental agreement.',
      },
      {
        question: 'What happens if the vehicle breaks down?',
        answer:
          'Roadside assistance is included with every booking. Our 24/7 support team dispatches a replacement vehicle or arranges recovery. Call the support number in your booking confirmation or use the SOS button in the app.',
      },
      {
        question: 'What is geofencing?',
        answer:
          'Geofences are virtual boundaries (e.g., Ghana borders, restricted zones). If a vehicle crosses a boundary, our team is alerted. This protects against theft and unauthorized cross-border travel.',
      },
      {
        question: 'How does the SOS button work?',
        answer:
          "In the app, tap the SOS button during an active rental. It sends your GPS location to our support team and initiates a call to Ghana's emergency number (112). Use for accidents, medical emergencies, or safety threats only.",
      },
    ],
  },
  {
    category: 'Corporate & Loyalty',
    icon: HelpCircle,
    questions: [
      {
        question: 'How do corporate accounts work?',
        answer:
          'Companies can apply for a corporate account with credit terms (net 5–30 days), volume discounts, and centralized billing. Applications are reviewed by our Finance team. Approved accounts get a dedicated account manager.',
      },
      {
        question: 'What are the loyalty tiers?',
        answer:
          'Bronze (0–4 rentals): 5% off future bookings. Silver (5–9 rentals): 10% off + priority support. Gold (10+ rentals): 15% off + free additional driver + free one-way transfers. Points earned per completed rental.',
      },
      {
        question: 'Can I use loyalty points with corporate rates?',
        answer:
          'No. Corporate accounts use negotiated rates and credit terms instead of the individual loyalty program. Points are for Individual accounts only.',
      },
    ],
  },
  {
    category: 'One-Way & Cross-Border',
    icon: HelpCircle,
    questions: [
      {
        question: 'Do you offer one-way rentals?',
        answer:
          'Yes, between any of our 5 branches (Accra Airport, Accra City Centre, Kumasi, Takoradi, Tamale). A one-way fee applies (GHS 250 base, varies by distance). Select different pickup/drop-off branches when booking.',
      },
      {
        question: 'Can I drive to neighboring countries?',
        answer:
          "Cross-border travel requires prior written approval (at least 48 hours notice) and additional insurance. Allowed countries: Togo, Benin, Burkina Faso, Côte d'Ivoire. Unauthorized cross-border travel voids insurance and triggers geofence alerts.",
      },
    ],
  },
];

export const FAQClient = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<string>('All');
  const tabsContainerRef = useRef<HTMLDivElement>(null);

  const categoriesList = ['All', ...faqCategories.map((c) => c.category)];

  const scrollTabs = (direction: 'left' | 'right') => {
    if (tabsContainerRef.current) {
      const scrollAmount = direction === 'left' ? -200 : 200;
      tabsContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const filteredCategories = faqCategories
    .filter((cat) => activeTab === 'All' || cat.category === activeTab)
    .map((cat) => ({
      ...cat,
      questions: cat.questions.filter(
        (q) =>
          q.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
          q.answer.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    }))
    .filter((cat) => cat.questions.length > 0);

  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground antialiased selection:bg-accent selection:text-accent-foreground overflow-x-hidden">
      {/* Immersive Hero Header */}
      <section className="relative w-full bg-black text-white overflow-hidden py-16 sm:py-24 lg:py-32 flex items-center min-h-[480px]">
        <div className="absolute inset-0 z-0 opacity-90">
          <Image
            src="/assets/images/hero-banner.webp"
            alt="CIT Car Rentals support"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center scale-105 transform duration-1000 ease-out"
          />
          <div className="absolute inset-0 bg-black/45" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
        </div>

        <div className="relative z-10 container mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-3xl mx-auto"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/20 border border-accent/40 text-accent text-xs font-semibold tracking-wider uppercase mb-6">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              Knowledge Hub & Help Center
            </div>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-4 sm:mb-6 leading-[1.1]">
              Frequently Asked Questions
            </h1>
            <p className="text-base sm:text-xl text-muted-foreground/90 font-sans mb-6 sm:mb-8 leading-relaxed px-2">
              Find instant answers regarding bookings, transparent GHS pricing, KYC, and GPS safety protocols across Ghana.
            </p>

            {/* Search Bar inside Hero */}
            <div className="relative max-w-2xl mx-auto px-2">
              <Search className="absolute left-6 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <input
                type="search"
                placeholder="Search any question or keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 sm:py-4 text-sm sm:text-base bg-card/90 text-foreground border border-border rounded-2xl shadow-xl focus:border-accent focus:ring-2 focus:ring-accent/20 outline-none backdrop-blur-md transition-all"
                aria-label="Search FAQ"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Category Tabs with Always Visible Scroll Arrows on Mobile & Desktop */}
      <section className="sticky top-16 z-40 bg-background/95 backdrop-blur border-b border-border py-3 sm:py-4 shadow-sm">
        <div className="container mx-auto px-2 sm:px-4 flex items-center gap-1.5 sm:gap-2">
          {/* Left Scroll Arrow */}
          <button
            onClick={() => scrollTabs('left')}
            className="flex-shrink-0 p-2 rounded-xl bg-card border border-border hover:bg-muted text-foreground transition-colors shadow-sm flex items-center justify-center cursor-pointer"
            aria-label="Scroll categories left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Scrollable Container */}
          <div
            ref={tabsContainerRef}
            className="flex items-center gap-2 overflow-x-auto scrollbar-none flex-1 scroll-smooth py-1 px-1"
          >
            {categoriesList.map((cat, index) => (
              <button
                key={index}
                onClick={() => setActiveTab(cat)}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer flex-shrink-0 ${
                  activeTab === cat
                    ? 'bg-accent text-accent-foreground shadow-md'
                    : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Right Scroll Arrow */}
          <button
            onClick={() => scrollTabs('right')}
            className="flex-shrink-0 p-2 rounded-xl bg-card border border-border hover:bg-muted text-foreground transition-colors shadow-sm flex items-center justify-center cursor-pointer"
            aria-label="Scroll categories right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* FAQ Categories & Accordions */}
      <section className="py-12 sm:py-20 bg-muted/20 flex-1">
        <div className="container mx-auto px-4 max-w-4xl">
          {filteredCategories.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20 sm:py-24 bg-card rounded-3xl border border-border shadow-sm p-6 sm:p-8"
            >
              <HelpCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4 opacity-50" />
              <h2 className="font-display text-2xl font-bold mb-2">
                No matching answers found
              </h2>
              <p className="text-muted-foreground text-sm max-w-md mx-auto mb-6">
                We couldn't find any questions matching "{searchQuery}". Try a different keyword or reach out to our 24/7 support team.
              </p>
              <Link href="/support">
                <Button className="rounded-xl bg-accent text-accent-foreground font-semibold gap-2">
                  <Headphones className="w-4 h-4" />
                  Chat with Support
                </Button>
              </Link>
            </motion.div>
          ) : (
            filteredCategories.map((category, catIndex) => (
              <motion.div
                key={catIndex}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: catIndex * 0.05 }}
                className="mb-10 sm:mb-12 last:mb-0"
              >
                <div className="flex items-center gap-3 mb-5 sm:mb-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent font-bold flex-shrink-0">
                    <category.icon className="h-5 w-5" />
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-foreground">
                    {category.category}
                  </h2>
                </div>

                <div className="space-y-3 sm:space-y-4">
                  {category.questions.map((faq, qIndex) => {
                    const uniqueKey = qIndex + catIndex * 100;
                    const isOpen = openIndex === uniqueKey;

                    return (
                      <div
                        key={qIndex}
                        className={`border rounded-2xl overflow-hidden bg-card transition-all duration-300 shadow-sm ${
                          isOpen ? 'border-accent ring-1 ring-accent/30 shadow-md' : 'border-border hover:border-border/80'
                        }`}
                      >
                        <button
                          className="w-full flex items-center justify-between p-4 sm:p-6 text-left bg-card hover:bg-muted/30 transition-colors cursor-pointer group"
                          onClick={() => setOpenIndex(isOpen ? null : uniqueKey)}
                        >
                          <span className="font-display text-sm sm:text-base font-semibold text-foreground group-hover:text-accent transition-colors pr-4">
                            {faq.question}
                          </span>
                          <div className={`p-2 rounded-xl transition-colors flex-shrink-0 ${isOpen ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground group-hover:text-foreground'}`}>
                            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </div>
                        </button>

                        <AnimatePresence>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                            >
                              <div className="px-4 sm:px-6 pb-5 sm:pb-6 pt-1 text-muted-foreground text-xs sm:text-sm leading-relaxed border-t border-border/40">
                                {faq.answer}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            ))
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 sm:py-20 bg-ink text-white relative overflow-hidden">
        <div className="absolute -right-20 -bottom-20 w-96 h-96 bg-accent/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 container mx-auto px-4 text-center max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/25 border border-accent/40 text-accent text-xs font-semibold tracking-wider uppercase mb-6">
            <MessageSquare className="w-3.5 h-3.5" /> Always Here For You
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold mb-4">
            Still have questions?
          </h2>
          <p className="text-muted-foreground text-sm sm:text-lg mb-8 max-w-xl mx-auto px-2">
            Our support squad and AI assistant are available 24/7 to help you with bookings, roadside assistance, and corporate accounts.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/support">
              <Button
                size="lg"
                className="w-full sm:w-auto h-12 rounded-xl bg-accent text-accent-foreground hover:bg-accent/90 px-8 font-semibold gap-2 shadow-lg"
              >
                <Headphones className="w-5 h-5" />
                Open AI Support Chat
              </Button>
            </Link>
            <Link href="/contact">
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto h-12 rounded-xl border-white/20 bg-white/10 text-white hover:bg-white/20 px-8 font-semibold gap-2 backdrop-blur-md"
              >
                <Mail className="w-5 h-5" />
                Contact Concierge
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
};
