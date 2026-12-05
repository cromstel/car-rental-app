'use client';

const faqs = [
  {
    id: 'booking-policy',
    question: 'What is your booking cancellation policy?',
    answer:
      'Bookings cancelled within 24 hours of pickup are free. Cancellations after 24 hours incur a 5% fee of the total booking amount. Refunds are processed within 3-5 business days for card payments and 1-2 days for cash payments.',
  },
  {
    id: 'pricing-policy',
    question: 'How is pricing calculated?',
    answer:
      'Pricing is calculated based on the base daily rate, vehicle type, weekend/holiday multipliers, and applicable taxes/fees. All prices are shown in Ghanaian Cedi (GHS) and include all mandatory fees. There are no hidden charges.',
  },
  {
    id: 'payment-methods',
    question: 'What payment methods do you accept?',
    answer:
      'We accept Card, Mobile Money (MoMo), Cash on pickup, and Invoice (corporate accounts only). All payments are processed securely through Paystack, which provides fraud protection and secure transaction handling.',
  },
  {
    id: 'gps-coverage',
    question: 'What GPS tracking do you offer?',
    answer:
      'We use a dual-vendor GPS system with Cartrack and Tramigo tracking. Vehicles are equipped with real-time tracking that allows you to monitor your vehicle’s location and receive geofence breach alerts for added safety.',
  },
  {
    id: 'kyc-process',
    question: 'How does the Smile ID KYC process work?',
    answer:
      'The Smile ID KYC process involves submitting a government-issued ID document and a selfie. Our system verifies the documents and matches the selfie to ensure authenticity. The process typically takes 24-48 hours for approval.',
  },
  {
    id: 'support-hours',
    question: 'What are your support hours?',
    answer:
      'Our AI support agent is available 24/7. For complex issues, our human support team is available Monday to Friday, 8:00 AM to 8:00 PM GMT.',
  },
  {
    id: 'booking-process',
    question: 'How do I book a car on CIT Car Rentals?',
    answer:
      'Search for an available vehicle by branch and dates, review the full price breakdown with no hidden fees, then complete payment via Paystack. Corporate customers on an approved account can select Invoice instead.',
  },
  {
    id: 'pickup-requirements',
    question: 'What requirements are needed for vehicle pickup?',
    answer:
      'A valid driver’s licence, a Ghana Card or Passport, and a completed KYC verification (document and selfie via Smile ID) are required before handover. Staff verify all documents and record vehicle condition at pickup.',
  },
  {
    id: 'corporate-invoicing',
    question: 'Do you offer corporate invoicing and fleet accounts?',
    answer:
      'Yes. Approved corporate accounts receive a credit limit, agreed payment terms, and consolidated monthly invoices instead of one-off payments. Approval is reviewed by our Finance team.',
  },
  {
    id: 'loyalty-points',
    question: 'How does the customer loyalty points system work?',
    answer:
      'You earn loyalty points on completed rentals and redeem them against future bookings. Points are credited once a booking is completed, and your current balance and tier are shown in your loyalty dashboard.',
  },
];

export const CITGroupFAQ = () => (
  <section id="faq" className="py-20 bg-white">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-16">
        <h2 className="text-3xl font-bold text-[#172B4D] mb-2">Frequently Asked Questions</h2>
        <p className="text-xl font-bold text-[#00B9F2] mb-4">
          We’re here to help you find the perfect vehicle rental experience.
        </p>
      </div>

      <div className="space-y-6">
        {faqs.map((faq) => (
          <div key={faq.id} className="border-b border-[#E5EAF2] py-4">
            <div className="flex justify-between items-center mb-4">
              <button
                type="button"
                className="flex items-center justify-between w-full text-left text-sm font-medium text-[#172B4D] hover:text-[#0866F5] transition-colors"
                aria-expanded="true"
                aria-controls="faq-answer"
              >
                <span className="text-sm text-[#667085]">Q:</span>
                <span className="text-lg font-bold">{faq.question}</span>
              </button>
              <div className="text-sm text-[#172B4D]" id="faq-answer" aria-hidden="true">
                {faq.answer}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);
