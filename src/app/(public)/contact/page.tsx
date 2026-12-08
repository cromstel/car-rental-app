'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MapPin, Mail, Phone, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { HeroSection } from '@/components/ui/HeroSection';
import { CloudflareTurnstile } from '@/components/auth/CloudflareTurnstile';

const ContactPage = () => {
  const [submitted, setSubmitted] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleInitialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnstileToken) {
      toast.error('Please complete the verification challenge');
      return;
    }
    setShowConfirmModal(true);
  };

  const confirmAndSend = () => {
    setShowConfirmModal(false);
    setSubmitted(true);
    toast.success('Message sent successfully! Our team will contact you shortly.');
  };

  return (
    <main className="flex flex-col min-h-screen">
      <HeroSection
        backgroundImage="/assets/images/hero-banners/contact-hero-banner.webp"
        backgroundAlt="Contact CIT Car Rentals"
        badge="Get in Touch"
        title="Contact CIT Car Rentals"
        description="Whether you have questions about our vehicle fleet, corporate accounts, or need roadside assistance, our team in Accra is ready to assist you 24/7."
        overlayOpacity={0.08}
        imageFit="cover"
      />

      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-16 px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Contact Info Cards */}
          <div className="space-y-6">
            <Card className="border-border/60 shadow-sm bg-card p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold">
                  <MapPin className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    Headquarters
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                    Independence Avenue, Ridge
                    <br />
                    Accra, Ghana
                  </p>
                </div>
              </div>
            </Card>

            <Card className="border-border/60 shadow-sm bg-card p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold">
                  <Phone className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    Phone & Support
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                    +233 (0) 30 200 0000
                    <br />
                    Emergency SOS: 112
                  </p>
                </div>
              </div>
            </Card>

            <Card className="border-border/60 shadow-sm bg-card p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold">
                  <Mail className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    Email Address
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                    support@citcarrentals.com
                    <br />
                    corporate@citcarrentals.com
                  </p>
                </div>
              </div>
            </Card>

            <Card className="border-border/60 shadow-sm bg-card p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold">
                  <Clock className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    Operating Hours
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                    Branch Pickup: Mon–Sat (8am – 6pm)
                    <br />
                    GPS & Support Operations: 24/7
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-2">
            <Card className="border-border/60 shadow-sm bg-card p-8 sm:p-10">
              <h2 className="font-display text-2xl font-semibold text-foreground mb-2">
                Send us a message
              </h2>
              <p className="text-sm text-muted-foreground mb-8">
                Fill out the form below and our team will get back to you within 2-4 business hours.
              </p>

              {submitted ? (
                <div className="rounded-2xl border border-route bg-success/10 p-8 text-center text-success space-y-3">
                  <h3 className="font-display text-xl font-semibold">Message sent successfully!</h3>
                  <p className="text-sm text-muted-foreground">
                    Thank you for reaching out. Our support team will get back to you shortly.
                  </p>
                  <Button variant="outline" onClick={() => setSubmitted(false)} className="mt-4">
                    Send another message
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleInitialSubmit} className="space-y-6">
                  {/* First & Last Name side-by-side */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label htmlFor="firstName" className="text-sm font-medium text-foreground">
                        First Name *
                      </label>
                      <input
                        id="firstName"
                        name="firstName"
                        type="text"
                        autoComplete="given-name"
                        required
                        value={formData.firstName}
                        onChange={handleInputChange}
                        placeholder="Kwame"
                        className="mt-1 w-full h-12 rounded-lg border border-border bg-background px-4 text-foreground focus:outline-none focus:ring-2 focus:ring-gold"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="lastName" className="text-sm font-medium text-foreground">
                        Last Name *
                      </label>
                      <input
                        id="lastName"
                        name="lastName"
                        type="text"
                        autoComplete="family-name"
                        required
                        value={formData.lastName}
                        onChange={handleInputChange}
                        placeholder="Mensah"
                        className="mt-1 w-full h-12 rounded-lg border border-border bg-background px-4 text-foreground focus:outline-none focus:ring-2 focus:ring-gold"
                      />
                    </div>
                  </div>

                  {/* Email & Phone Number side-by-side */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label htmlFor="email" className="text-sm font-medium text-foreground">
                        Email Address *
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={formData.email}
                        onChange={handleInputChange}
                        placeholder="kwame@example.com"
                        className="mt-1 w-full h-12 rounded-lg border border-border bg-background px-4 text-foreground focus:outline-none focus:ring-2 focus:ring-gold"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="phone" className="text-sm font-medium text-foreground">
                        Contact Number *
                      </label>
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        required
                        value={formData.phone}
                        onChange={handleInputChange}
                        placeholder="024XXXXXXX"
                        className="mt-1 w-full h-12 rounded-lg border border-border bg-background px-4 text-foreground focus:outline-none focus:ring-2 focus:ring-gold"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="subject" className="text-sm font-medium text-foreground">
                      Subject *
                    </label>
                    <input
                      id="subject"
                      name="subject"
                      type="text"
                      required
                      value={formData.subject}
                      onChange={handleInputChange}
                      placeholder="Corporate Fleet Inquiry / Booking Assistance"
                      className="mt-1 w-full h-12 rounded-lg border border-border bg-background px-4 text-foreground focus:outline-none focus:ring-2 focus:ring-gold"
                    />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="message" className="text-sm font-medium text-foreground">
                      Message *
                    </label>
                    <textarea
                      id="message"
                      name="message"
                      rows={5}
                      required
                      value={formData.message}
                      onChange={handleInputChange}
                      placeholder="Tell us how we can help you..."
                      className="mt-1 w-full rounded-lg border border-border bg-background p-4 text-foreground focus:outline-none focus:ring-2 focus:ring-gold resize-none"
                    />
                  </div>

                  {/* Cloudflare Turnstile */}
                  <div>
                    <CloudflareTurnstile onVerify={(token) => setTurnstileToken(token)} />
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full bg-gold text-ink hover:bg-gold/90 font-semibold py-6"
                  >
                    Send Message
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-card border border-border/80 rounded-2xl shadow-2xl p-6 sm:p-8 max-w-md w-full space-y-4 animate-in fade-in zoom-in-95">
            <h3 className="font-display text-xl font-semibold text-foreground">
              Confirm Submission
            </h3>
            <p className="text-sm text-muted-foreground">
              Are you sure you want to send this message to CIT Car Rentals? Our team will review
              your inquiry and reach out via your provided contact details.
            </p>
            <div className="bg-muted/40 p-4 rounded-xl text-xs space-y-1 text-muted-foreground">
              <p>
                <strong className="text-foreground">Name:</strong> {formData.firstName}{' '}
                {formData.lastName}
              </p>
              <p>
                <strong className="text-foreground">Email:</strong> {formData.email}
              </p>
              <p>
                <strong className="text-foreground">Phone:</strong> {formData.phone}
              </p>
              <p>
                <strong className="text-foreground">Subject:</strong> {formData.subject}
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowConfirmModal(false)}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-gold text-ink hover:bg-gold/90 font-semibold"
                onClick={confirmAndSend}
              >
                Confirm & Send
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export default ContactPage;
