'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Quote, Star, ChevronLeft, ChevronRight } from 'lucide-react';

interface Testimonial {
  id: string;
  image: string;
  name: string;
  country: string;
  review: string;
  rating: number;
  role?: string;
}

const testimonials: Testimonial[] = [
  {
    id: 't1',
    image: '/assets/citgroup/11-testimonial-portrait-1.png',
    name: 'Maria Johnson',
    country: 'Sweden',
    role: 'Corporate Traveler',
    review:
      'Excellent service! The booking process was smooth and the car was in perfect condition.',
    rating: 5,
  },
  {
    id: 't2',
    image: '/assets/citgroup/12-testimonial-portrait-2.png',
    name: 'Ahmed Hassan',
    country: 'UAE',
    role: 'Business Executive',
    review:
      'Best car rental experience in Ghana. Professional team, pristine SUVs, and great transparent prices.',
    rating: 5,
  },
  {
    id: 't3',
    image: '/assets/citgroup/13-testimonial-portrait-3.png',
    name: 'Sarah Mitchell',
    country: 'UK',
    role: 'Tourist & Explorer',
    review:
      'Highly recommend CITGROUP. Reliable, efficient with dual GPS tracking that gave us peace of mind.',
    rating: 5,
  },
  {
    id: 't4',
    image: '/assets/citgroup/14-testimonial-portrait-4.png',
    name: 'David Chen',
    country: 'Japan',
    role: 'Frequent Renter',
    review:
      'Great selection of vehicles and extremely easy booking process with seamless Mobile Money payment.',
    rating: 5,
  },
];

/**
 * Section 7 – Customer Testimonials (Enhanced Creative Version).
 * Displays 3 testimonies simultaneously on desktop (1 on mobile), with infinite auto-slide every 10s,
 * gorgeous glowing glassmorphism cards, quotation badges, and interactive controls.
 */
export const TestimonialsSection = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const itemsPerPage = 3;
  const maxIndex = Math.max(0, testimonials.length - itemsPerPage);

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev === 0 ? maxIndex : prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  };

  // Auto-slide every 10 seconds infinitely
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
    }, 10000);
    return () => clearInterval(timer);
  }, [maxIndex]);

  return (
    <section
      id="testimonials"
      className="py-24 bg-gradient-to-b from-background via-muted/20 to-background transition-colors duration-300 relative overflow-hidden"
    >
      {/* Decorative background glow accents */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-accent/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16 space-y-3">
          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-accent/10 text-accent text-xs font-bold uppercase tracking-wider shadow-sm">
            Client Success Stories
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            What Our Customers Say
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Trusted by international travelers, corporate executives, and local explorers across
            Ghana and beyond.
          </p>
        </div>

        <div className="relative max-w-7xl mx-auto px-8 sm:px-14">
          {/* Slider Container */}
          <div className="overflow-hidden py-4">
            <div
              className="flex transition-transform duration-700 ease-in-out -mx-4"
              style={{
                transform: `translateX(-${currentIndex * (100 / Math.min(testimonials.length, itemsPerPage))}%)`,
              }}
            >
              {testimonials.map((t) => (
                <div key={t.id} className="w-full md:w-1/3 flex-shrink-0 px-4">
                  <div className="h-full rounded-3xl p-8 bg-card/90 dark:bg-card/70 backdrop-blur-xl border border-border/80 shadow-xl hover:shadow-2xl hover:border-primary/40 transition-all duration-300 flex flex-col justify-between group relative overflow-hidden">
                    {/* Top quote icon watermark */}
                    <div className="absolute top-4 right-6 text-primary/10 dark:text-primary/15 group-hover:text-primary/25 transition-colors">
                      <Quote className="w-16 h-16 rotate-180" />
                    </div>

                    <div>
                      <div className="flex items-center gap-4 mb-6">
                        <div className="relative w-16 h-16 rounded-2xl overflow-hidden border-2 border-primary/30 shadow-md group-hover:scale-105 transition-transform">
                          <Image
                            src={t.image}
                            alt={`${t.name} portrait`}
                            fill
                            className="object-cover"
                            sizes="64px"
                          />
                        </div>
                        <div>
                          <h4 className="text-lg font-bold text-foreground">{t.name}</h4>
                          <p className="text-xs font-semibold text-accent tracking-wide uppercase">
                            {t.country} {t.role ? `• ${t.role}` : ''}
                          </p>
                        </div>
                      </div>

                      <p className="text-sm sm:text-base text-muted-foreground italic leading-relaxed mb-6 relative z-10">
                        &ldquo;{t.review}&rdquo;
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-border/40">
                      <div className="flex gap-1 text-amber-400 dark:text-amber-300">
                        {[1, 2, 3, 4, 5].map((starIdx) => (
                          <Star
                            key={`star-${t.id}-${starIdx}`}
                            className={`w-4 h-4 ${
                              starIdx <= t.rating ? 'fill-current' : 'text-muted/40'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-bold text-muted-foreground/60 uppercase tracking-widest">
                        Verified Rental
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dots Indicators */}
          <div className="flex justify-center gap-3 mt-10">
            {Array.from({ length: maxIndex + 1 }).map((_, index) => {
              const dotKey = `testimonial-dot-${index}`;
              return (
                <button
                  type="button"
                  key={dotKey}
                  onClick={() => setCurrentIndex(index)}
                  className={`h-2.5 rounded-full transition-all duration-300 ${
                    currentIndex === index
                      ? 'w-8 bg-primary shadow-md'
                      : 'w-2.5 bg-muted hover:bg-muted-foreground/40'
                  }`}
                  aria-label={`Go to slide ${index + 1}`}
                  aria-current={currentIndex === index ? 'true' : undefined}
                />
              );
            })}
          </div>

          {/* Prev/Next controls */}
          <button
            type="button"
            onClick={handlePrev}
            className="absolute -left-2 sm:left-0 top-1/2 -translate-y-1/2 z-10 p-3.5 bg-card/90 dark:bg-card border border-border rounded-full shadow-lg hover:bg-primary hover:text-white hover:border-primary transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring text-foreground group"
            aria-label="Previous testimonial"
          >
            <ChevronLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="absolute -right-2 sm:right-0 top-1/2 -translate-y-1/2 z-10 p-3.5 bg-card/90 dark:bg-card border border-border rounded-full shadow-lg hover:bg-primary hover:text-white hover:border-primary transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring text-foreground group"
            aria-label="Next testimonial"
          >
            <ChevronRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </div>
    </section>
  );
};
