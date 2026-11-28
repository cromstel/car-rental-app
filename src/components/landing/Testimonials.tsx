'use client';

const testimonials = [
  {
    id: 'kwame-a',
    quote:
      'CIT Car Rentals made my trip to Ghana seamless. The car was clean, reliable, and the GPS tracking gave me peace of mind.',
    author: 'Kwame A.',
    role: 'Business Traveler',
  },
  {
    id: 'abena-m',
    quote:
      'Transparent pricing with no hidden fees. I could easily book online and pick up at the branch without any hassle.',
    author: 'Abena M.',
    role: 'Tourist',
  },
];

export const Testimonials = () => (
  <section className="py-16 bg-white">
    <div className="container mx-auto px-4">
      <div className="text-center mb-12">
        <h2 className="font-display text-3xl md:text-4xl font-bold text-gray-900 mb-4">
          What Our Customers Say
        </h2>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Hear from people who have used our services across Ghana.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
        {testimonials.map((testimonial) => (
          <div
            key={testimonial.id}
            className="bg-gray-50 rounded-lg p-6 shadow-sm border border-gray-100 flex flex-col justify-between"
          >
            <p className="text-gray-700 italic mb-6">&ldquo;{testimonial.quote}&rdquo;</p>
            <div>
              <div className="font-semibold text-gray-900">{testimonial.author}</div>
              <div className="text-sm text-gray-600">{testimonial.role}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);
