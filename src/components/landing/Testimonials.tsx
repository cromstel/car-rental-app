'use client';

import { Star } from 'lucide-react';

const testimonials = [
  {
    id: 'kwame-a',
    quote:
      'CIT Car Rentals made my business trip across Accra and Kumasi completely seamless. The SUV was spotless, reliable, and the GPS tracking gave my family total peace of mind.',
    author: 'Kwame Mensah',
    role: 'Corporate Executive',
    rating: 5,
  },
  {
    id: 'abena-m',
    quote:
      'Transparent pricing with zero surprises at the counter. Booking online took less than two minutes, and branch pickup was prompt and professional.',
    author: 'Abena Osei',
    role: 'Frequent Traveler',
    rating: 5,
  },
];

export const Testimonials = () => (
  <section className="py-24 bg-card border-t border-b border-border/40">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
        <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground">
          What Our Customers Say
        </h2>
        <p className="text-lg text-muted-foreground">
          Real feedback from travelers and corporate partners across Ghana.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
        {testimonials.map((testimonial) => (
          <div
            key={testimonial.id}
            className="bg-background rounded-2xl p-8 border border-border/60 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex gap-1 mb-6 text-gold">
                {Array.from({ length: testimonial.rating }).map((_, i) => (
                  <Star key={i} className="h-5 w-5 fill-current" />
                ))}
              </div>
              <p className="text-foreground text-lg italic leading-relaxed mb-8">
                &ldquo;{testimonial.quote}&rdquo;
              </p>
            </div>
            <div className="border-t border-border/40 pt-4">
              <div className="font-display font-semibold text-foreground text-base">
                {testimonial.author}
              </div>
              <div className="text-sm text-muted-foreground">{testimonial.role}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);
