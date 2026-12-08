'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  Quote,
  Star,
  ChevronLeft,
  ChevronRight,
  MessageSquarePlus,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface Testimonial {
  id: string;
  image?: string;
  name: string;
  country: string;
  review: string;
  rating: number;
  role?: string;
}

const defaultTestimonials: Testimonial[] = [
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

export const TestimonialsSection = () => {
  const [testimonials, setTestimonials] = useState<Testimonial[]>(defaultTestimonials);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form state for submitting a review
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('Ghana');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [num1] = useState(() => Math.floor(Math.random() * 8) + 2);
  const [num2] = useState(() => Math.floor(Math.random() * 8) + 2);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  // Fetch reviews from API on mount
  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const res = await fetch('/api/reviews');
        const data = await res.json();
        if (data.reviews && data.reviews.length > 0) {
          const formatted: Testimonial[] = data.reviews.map(
            (r: {
              id: string;
              name: string;
              country: string;
              role?: string;
              comment: string;
              rating: number;
            }) => ({
              id: r.id,
              name: r.name,
              country: r.country,
              role: r.role ?? 'Customer',
              review: r.comment,
              rating: r.rating,
              image: '/assets/citgroup/11-testimonial-portrait-1.png', // default fallback avatar
            }),
          );
          setTestimonials([...formatted, ...defaultTestimonials]);
        }
      } catch {
        // Fallback to default testimonials if API fails
      }
    };
    fetchReviews();
  }, []);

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

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName || !lastName || !email || !comment || !country || !captchaAnswer) {
      setStatus('error');
      setErrorMessage('Please fill in all required fields and the security math challenge.');
      return;
    }

    if (parseInt(captchaAnswer.trim(), 10) !== num1 + num2) {
      setStatus('error');
      setErrorMessage('Incorrect security verification answer. Please try again.');
      return;
    }

    setStatus('loading');
    setErrorMessage('');

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          country,
          role: 'Customer',
          rating,
          comment,
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error?.formErrors?.[0] ?? data.error ?? 'Failed to submit review');

      setStatus('success');
      // Prepend newly submitted review
      const newTestimonial: Testimonial = {
        id: data.review.id,
        name: data.review.name,
        country: data.review.country,
        role: data.review.role,
        review: data.review.comment,
        rating: data.review.rating,
        image: '/assets/citgroup/11-testimonial-portrait-1.png',
      };
      setTestimonials([newTestimonial, ...testimonials]);
      setFirstName('');
      setLastName('');
      setEmail('');
      setComment('');
      setCaptchaAnswer('');
      setTimeout(() => {
        setIsModalOpen(false);
        setStatus('idle');
      }, 2000);
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.');
    }
  };

  return (
    <section
      id="testimonials"
      className="py-24 bg-gradient-to-b from-background via-muted/20 to-background transition-colors duration-300 relative overflow-hidden"
    >
      {/* Decorative background glow accents */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-accent/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12 space-y-3">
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

          <div className="pt-4">
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-semibold px-6 py-3 rounded-full hover:bg-primary/90 transition-all shadow-md text-sm"
            >
              <MessageSquarePlus className="h-4 w-4" /> Share Your Experience
            </button>
          </div>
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
                  <div className="h-full rounded-3xl p-8 bg-card/90 dark:bg-card/70 backdrop-blur-xl border border-border/80 shadow-xl hover:shadow-2xl hover:border-primary/45 transition-all duration-300 flex flex-col justify-between group relative overflow-hidden">
                    {/* Top quote icon watermark */}
                    <div className="absolute top-4 right-6 text-primary/10 dark:text-primary/15 group-hover:text-primary/25 transition-colors">
                      <Quote className="w-16 h-16 rotate-180" />
                    </div>

                    <div>
                      <div className="flex items-center gap-4 mb-6">
                        <div className="relative w-16 h-16 rounded-2xl overflow-hidden border-2 border-primary/30 shadow-md group-hover:scale-105 transition-transform shrink-0">
                          <Image
                            src={t.image ?? '/assets/citgroup/11-testimonial-portrait-1.png'}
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
                        Verified Review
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

      {/* Review Submission Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-card text-card-foreground rounded-3xl border border-border p-6 sm:p-8 max-w-lg w-full shadow-2xl relative">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="absolute top-5 right-5 text-muted-foreground hover:text-foreground text-xl font-bold w-8 h-8 rounded-full bg-muted/60 flex items-center justify-center"
            >
              ✕
            </button>

            <div className="mb-6 space-y-1">
              <h3 className="font-display text-2xl font-bold">Share Your Review</h3>
              <p className="text-sm text-muted-foreground">
                We value your feedback! Tell us about your rental experience with CIT Car Rentals.
              </p>
            </div>

            {status === 'success' ? (
              <div className="py-12 text-center space-y-4">
                <div className="w-16 h-16 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="text-xl font-bold">Thank You!</h4>
                <p className="text-sm text-muted-foreground">
                  Your review has been successfully submitted and added to our success stories.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="review-first-name"
                      className="text-xs font-semibold text-foreground"
                    >
                      First Name *
                    </label>
                    <input
                      id="review-first-name"
                      type="text"
                      required
                      placeholder="e.g. Kofi"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-none border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="review-last-name"
                      className="text-xs font-semibold text-foreground"
                    >
                      Last Name *
                    </label>
                    <input
                      id="review-last-name"
                      type="text"
                      required
                      placeholder="e.g. Mensah"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-none border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="review-email" className="text-xs font-semibold text-foreground">
                      Email Address *
                    </label>
                    <input
                      id="review-email"
                      type="email"
                      required
                      placeholder="kofi@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-none border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="review-country"
                      className="text-xs font-semibold text-foreground"
                    >
                      Country / Location *
                    </label>
                    <input
                      id="review-country"
                      type="text"
                      required
                      placeholder="e.g. Ghana, UK, USA"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-none border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-foreground block">
                    Rating (1 to 5 Stars)
                  </span>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setRating(star)}
                        className={`p-1 transition-transform hover:scale-110 ${
                          star <= rating ? 'text-amber-400 fill-current' : 'text-muted/40'
                        }`}
                      >
                        <Star className="w-7 h-7 fill-current" />
                      </button>
                    ))}
                    <span className="ml-2 font-bold text-sm">{rating} / 5</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="review-comment" className="text-xs font-semibold text-foreground">
                    Your Review *
                  </label>
                  <textarea
                    id="review-comment"
                    required
                    rows={4}
                    placeholder="Tell us about your rental experience, vehicle condition, and support..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-none border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                </div>

                <div className="space-y-1.5 pt-2">
                  <label
                    htmlFor="review-captcha"
                    className="text-xs font-semibold text-foreground flex items-center justify-between"
                  >
                    <span>
                      Security Check: Type the sum of {num1} + {num2} *
                    </span>
                  </label>
                  <input
                    id="review-captcha"
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="Type answer here..."
                    value={captchaAnswer}
                    onChange={(e) => setCaptchaAnswer(e.target.value)}
                    className="w-full px-4 py-2 rounded-none border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                {status === 'error' && (
                  <p className="flex items-center gap-2 text-xs font-medium text-rose-500">
                    <AlertCircle className="w-4 h-4 shrink-0" /> {errorMessage}
                  </p>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 rounded-none border border-border text-sm font-semibold hover:bg-muted transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="px-6 py-2.5 rounded-none bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors shadow-md disabled:opacity-70"
                  >
                    {status === 'loading' ? 'Submitting...' : 'Submit Review'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
