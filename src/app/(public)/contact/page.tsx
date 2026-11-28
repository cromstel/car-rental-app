'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MapPin, Mail, Phone, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { HeroSection } from '@/components/ui/HeroSection';

const ContactPage = () => {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    toast.success('Message sent successfully! Our team will contact you shortly.');
  };

  return (
    <main className="flex flex-col min-h-screen">
      <HeroSection
        backgroundImage="/assets/images/about-banner.webp"
        backgroundAlt="CIT Car Rentals fleet in Ghana"
        badge="Get in Touch"
        title="Contact CIT Car Rentals"
        description="Whether you have questions about our vehicle fleet, corporate accounts, or need roadside assistance, our team in Accra is ready to assist you 24/7."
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
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label htmlFor="name" className="text-sm font-medium text-foreground">
                        Your Name
                      </label>
                      <input
                        id="name"
                        type="text"
                        required
                        placeholder="Kwame Mensah"
                        className="mt-1 w-full h-12 rounded-lg border border-border bg-background px-4 text-foreground focus:outline-none focus:ring-2 focus:ring-gold"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="email" className="text-sm font-medium text-foreground">
                        Email Address
                      </label>
                      <input
                        id="email"
                        type="email"
                        required
                        placeholder="kwame@example.com"
                        className="mt-1 w-full h-12 rounded-lg border border-border bg-background px-4 text-foreground focus:outline-none focus:ring-2 focus:ring-gold"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="subject" className="text-sm font-medium text-foreground">
                      Subject
                    </label>
                    <input
                      id="subject"
                      type="text"
                      required
                      placeholder="Corporate Fleet Inquiry / Booking Assistance"
                      className="mt-1 w-full h-12 rounded-lg border border-border bg-background px-4 text-foreground focus:outline-none focus:ring-2 focus:ring-gold"
                    />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="message" className="text-sm font-medium text-foreground">
                      Message
                    </label>
                    <textarea
                      id="message"
                      rows={5}
                      required
                      placeholder="Tell us how we can help you..."
                      className="mt-1 w-full rounded-lg border border-border bg-background p-4 text-foreground focus:outline-none focus:ring-2 focus:ring-gold resize-none"
                    />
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
    </main>
  );
};

export default ContactPage;
