import { Search, CalendarCheck, ShieldCheck, CreditCard, KeyRound, Smile } from 'lucide-react';

const steps = [
  {
    step: '01',
    icon: Search,
    title: 'Choose Your Vehicle',
    description: 'Browse our wide selection of economy, SUV, luxury, and van rentals across Ghana.',
  },
  {
    step: '02',
    icon: CalendarCheck,
    title: 'Select Dates & Branch',
    description: 'Pick your preferred pick-up and drop-off dates and strategic branch locations.',
  },
  {
    step: '03',
    icon: ShieldCheck,
    title: 'Instant KYC Verification',
    description: 'Quick document and selfie verification powered securely by Smile ID.',
  },
  {
    step: '04',
    icon: CreditCard,
    title: 'Secure Payment',
    description: 'Pay securely via Paystack using credit card, debit card, or Mobile Money (MoMo).',
  },
  {
    step: '05',
    icon: KeyRound,
    title: 'Key Handover & Inspection',
    description: 'Inspect your vehicle condition with branch staff and receive your keys smoothly.',
  },
  {
    step: '06',
    icon: Smile,
    title: 'Enjoy Your Journey',
    description: 'Drive safely with real-time GPS tracking, geofence alerts, and 24/7 support.',
  },
];

export function HowItWorks() {
  return <section className="py-24 bg-background">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
        <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground">
          How It Works
        </h2>
        <p className="text-lg text-muted-foreground">
          Rent a premium vehicle in 6 simple, transparent, and secure steps.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {steps.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.step}
              className="relative bg-card rounded-2xl p-8 border border-border/60 shadow-sm hover:shadow-lg transition-all hover:border-gold/50 group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center justify-center w-14 h-14 rounded-xl bg-ink text-gold group-hover:scale-105 transition-transform">
                    <Icon className="h-7 w-7" />
                  </div>
                  <span className="font-display text-4xl font-extrabold text-muted/40 group-hover:text-gold/60 transition-colors">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-semibold text-foreground mb-3">
                  {item.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed">{item.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </section>
}
