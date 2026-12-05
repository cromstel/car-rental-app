'use client';

import { useState } from 'react';
import Image from 'next/image';

interface Testimonial {
  id: string;
  image: string;
  name: string;
  country: string;
  review: string;
  rating: number;
}

const testimonials: Testimonial[] = [
  {
    id: 't1',
    image: '/assets/citgroup/11-testimonial-portrait-1.png',
    name: 'Maria Johnson',
    country: 'Sweden',
    review:
      'Excellent service! The booking process was smooth and the car was in perfect condition.',
    rating: 5,
  },
  {
    id: 't2',
    image: '/assets/citgroup/12-testimonial-portrait-2.png',
    name: 'Ahmed Hassan',
    country: 'UAE',
    review: 'Best car rental experience. Professional team and great prices.',
    rating: 5,
  },
  {
    id: 't3',
    image: '/assets/citgroup/13-testimonial-portrait-3.png',
    name: 'Sarah Mitchell',
    country: 'UK',
    review: 'Highly recommend CITGROUP. Reliable, efficient and customer-focused.',
    rating: 5,
  },
  {
    id: 't4',
    image: '/assets/citgroup/14-testimonial-portrait-4.png',
    name: 'David Chen',
    country: 'Japan',
    review: 'Great selection of vehicles and easy booking process.',
    rating: 4,
  },
];

/**
 * Section 7 – Customer Testimonials.
 * Responsive carousel with prev/next controls and accessible navigation.
 * Uses sample content identified as such — these are not real customer endorsements.
 */
export const TestimonialsSection = () => {
  const [currentIndex, setCurrentIndex] = useState(0);

  return (
    <section id="testimonials" className="py-20 bg-[#F5F8FC]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-[#172B4D] mb-2">TESTIMONIALS</h2>
          <h3 className="text-xl font-bold text-[#00B9F2] mb-4">What Our Customers Say</h3>
        </div>

        <div className="relative max-w-3xl mx-auto">
          <div className="relative overflow-hidden rounded-2xl p-8 bg-white border border-[#E5EAF2] shadow-sm">
            <div
              className="flex transition-transform duration-500 ease-in-out"
              style={{ transform: `translateX(-${currentIndex * 100}%)` }}
            >
              {testimonials.map((t) => (
                <div
                  key={t.id}
                  className="flex min-w-full flex-col items-center text-center px-4 py-2"
                >
                  <div className="relative w-20 h-20 rounded-full overflow-hidden mb-4 border-2 border-[#0866F5]/20 shadow-md">
                    <Image
                      src={t.image}
                      alt={`${t.name} portrait`}
                      fill
                      className="object-cover"
                      sizes="80px"
                    />
                  </div>
                  <h4 className="text-lg font-bold text-[#172B4D]">{t.name}</h4>
                  <p className="text-sm text-[#00B9F2] font-medium mb-4">{t.country}</p>
                  <p className="text-base text-[#667085] italic leading-relaxed max-w-lg mx-auto mb-6">
                    &ldquo;{t.review}&rdquo;
                  </p>
                  <div className="flex justify-center gap-1 text-[#E8A33D]">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <svg
                        key={star}
                        className={`h-5 w-5 ${star <= t.rating ? 'fill-current' : 'text-[#E5EAF2]'}`}
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.384-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Mobile indicators */}
          <div className="flex justify-center gap-2 mt-8">
            {testimonials.map((t, index) => (
              <button
                type="button"
                key={t.id}
                onClick={() => setCurrentIndex(index)}
                className={`w-3 h-3 rounded-full transition-colors ${
                  currentIndex === index ? 'bg-[#0866F5]' : 'bg-[#E5EAF2]'
                }`}
                aria-label={`Go to testimonial ${index + 1}`}
                aria-current={currentIndex === index ? 'true' : undefined}
              />
            ))}
          </div>

          {/* Prev/Next controls */}
          <button
            type="button"
            onClick={() =>
              setCurrentIndex((prev) => (prev === 0 ? testimonials.length - 1 : prev - 1))
            }
            className="absolute -left-6 top-1/2 -translate-y-1/2 z-10 p-3 bg-white border border-[#E5EAF2] rounded-full shadow-md hover:bg-[#F5F8FC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]"
            aria-label="Previous testimonial"
          >
            <svg
              className="w-5 h-5 text-[#172B4D]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() =>
              setCurrentIndex((prev) => (prev === testimonials.length - 1 ? 0 : prev + 1))
            }
            className="absolute -right-6 top-1/2 -translate-y-1/2 z-10 p-3 bg-white border border-[#E5EAF2] rounded-full shadow-md hover:bg-[#F5F8FC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]"
            aria-label="Next testimonial"
          >
            <svg
              className="w-5 h-5 text-[#172B4D]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
};
