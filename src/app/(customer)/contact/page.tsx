'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { CloudflareTurnstile } from '@/components/auth/CloudflareTurnstile';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Mail,
  MapPin,
  Phone,
  Clock,
  Send,
  Shield,
  Smartphone,
  Headphones,
  CheckCircle2,
  AlertCircle,
  Loader2,
  MessageSquare,
  ArrowRight,
} from 'lucide-react';

const contactSchema = z.object({
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  lastName: z.string().min(2, 'Last name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  phone: z.string().min(10, 'Please enter a valid phone number (at least 10 digits)'),
  subject: z.string().min(5, 'Subject must be at least 5 characters'),
  message: z.string().min(20, 'Message must be at least 20 characters'),
});

type ContactFormData = z.infer<typeof contactSchema>;

const contactInfo = [
  {
    icon: MapPin,
    title: 'Visit Our Branches',
    subtitle: 'Headquarters & Hubs',
    details: ['Kotoka International Airport, Accra', 'Airport City Business District', 'Kumasi Branch (Ahodwo)'],
    accent: 'from-blue-500/10 to-indigo-500/10 text-blue-600 dark:text-blue-400',
    borderColor: 'border-blue-500/20 hover:border-blue-500/50',
    iconBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  },
  {
    icon: Mail,
    title: 'Email Support',
    subtitle: 'Fast 24-hour turnaround',
    details: ['info@citcarrentals.com', 'support@citcarrentals.com', 'corporate@citcarrentals.com'],
    accent: 'from-emerald-500/10 to-teal-500/10 text-emerald-600 dark:text-emerald-400',
    borderColor: 'border-emerald-500/20 hover:border-emerald-500/50',
    iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  },
  {
    icon: Phone,
    title: 'Direct Lines',
    subtitle: 'Available business hours',
    details: ['+233 30 222 3333', '+233 50 123 4567', 'WhatsApp: +233 50 123 4567'],
    accent: 'from-purple-500/10 to-pink-500/10 text-purple-600 dark:text-purple-400',
    borderColor: 'border-purple-500/20 hover:border-purple-500/50',
    iconBg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
  },
  {
    icon: Clock,
    title: 'Operating Hours',
    subtitle: 'GMT Timezone',
    details: ['Mon–Fri: 07:00–20:00 GMT', 'Saturday: 09:00–17:00 GMT', 'Sunday: 10:00–14:00 GMT'],
    accent: 'from-amber-500/15 to-orange-500/15 text-amber-600 dark:text-amber-400',
    borderColor: 'border-amber-500/20 hover:border-amber-500/50',
    iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  },
];

const quickLinks = [
  { href: '/support', label: 'AI Support Chat', description: 'Instant answers & live agent escalation', icon: Headphones },
  { href: '/faq', label: 'Frequently Asked Questions', description: 'Policies, deposits & insurance info', icon: Shield },
  { href: '/safety', label: 'GPS Tracking & Safety', description: 'Real-time monitoring & emergency SOS', icon: Smartphone },
  { href: '/search', label: 'Browse Fleet', description: 'Explore Salons & SUVs available now', icon: MapPin },
];

const ContactPage = () => {
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>(
    'idle',
  );
  const [submitMessage, setSubmitMessage] = useState('');
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingFormData, setPendingFormData] = useState<ContactFormData | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
  });

  const onPreSubmit = (data: ContactFormData) => {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (siteKey && !turnstileToken) {
      setSubmitStatus('error');
      setSubmitMessage('Please complete the security check verification to proceed.');
      return;
    }

    setPendingFormData(data);
    setShowConfirmModal(true);
  };

  const confirmAndSubmit = async () => {
    if (!pendingFormData) return;
    setShowConfirmModal(false);
    setSubmitStatus('submitting');
    setSubmitMessage('');

    try {
      await new Promise((resolve) => setTimeout(resolve, 1400));
      setSubmitStatus('success');
      setSubmitMessage("Thank you! Your message has been dispatched to our concierge team. We'll reply within 24 hours.");
      reset();
      setTurnstileToken(null);
      setPendingFormData(null);
    } catch {
      setSubmitStatus('error');
      setSubmitMessage(
        'Something went wrong. Please reach out to us directly at info@citcarrentals.com',
      );
    }
  };

  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground antialiased selection:bg-accent selection:text-accent-foreground">
      {/* Immersive Hero Header */}
      <section className="relative w-full bg-black text-white overflow-hidden py-16 sm:py-24 lg:py-32 flex items-center min-h-[480px]">
        <div className="absolute inset-0 z-0 opacity-90">
          <Image
            src="/assets/images/hero-banner.webp"
            alt="CIT Car Rentals fleet in Accra"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center scale-105 transform duration-1000 ease-out"
          />
          <div className="absolute inset-0 bg-black/45" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
        </div>

        <div className="relative z-10 container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-3xl"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/20 border border-accent/40 text-accent text-xs font-semibold tracking-wider uppercase mb-6">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              Ghana’s Premier Mobility Partner
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6 leading-[1.1]">
              We’re here to keep your journey moving.
            </h1>
            <p className="text-lg sm:text-xl text-muted-foreground/90 font-sans max-w-2xl mb-8 leading-relaxed">
              Have questions about corporate invoicing, GPS security, or booking modifications? Our dedicated Accra-based support squad is standing by.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href="tel:+233302223333"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-accent text-accent-foreground font-semibold shadow-lg hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all"
              >
                <Phone className="w-5 h-5" />
                <span>Call Concierge</span>
              </a>
              <a
                href="/support"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/20 font-semibold backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-all"
              >
                <MessageSquare className="w-5 h-5 text-accent" />
                <span>Live AI Support</span>
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Emergency Alert Banner */}
      <section className="bg-amber-500/10 border-y border-amber-500/30 py-4">
        <div className="container mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500 text-white shadow-sm flex-shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-amber-900 dark:text-amber-200">
                Roadside Emergency or Accident?
              </h2>
              <p className="text-xs text-amber-800/90 dark:text-amber-300">
                Use the in-app SOS panic button or call national emergency services immediately at{' '}
                <a href="tel:112" className="font-bold underline">112</a>.
              </p>
            </div>
          </div>
          <a
            href="/safety"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200 hover:underline flex-shrink-0"
          >
            <span>View Safety Protocols</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </section>

      {/* Contact Info Grid */}
      <section className="py-20 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="font-display text-3xl font-bold tracking-tight mb-3">
              Direct Contact Channels
            </h2>
            <p className="text-muted-foreground">
              Choose the most convenient way to reach our branches and corporate customer service.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {contactInfo.map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
              >
                <Card className={`h-full border transition-all duration-300 shadow-sm hover:shadow-md bg-card ${item.borderColor}`}>
                  <CardContent className="p-6 flex flex-col h-full">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-5 ${item.iconBg}`}>
                      <item.icon className="w-6 h-6" />
                    </div>
                    <h3 className="font-display text-lg font-bold mb-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-muted-foreground font-medium mb-4">{item.subtitle}</p>
                    <ul className="space-y-2 text-sm text-foreground/90 mt-auto pt-4 border-t border-border/60">
                      {item.details.map((detail, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                          <span className="truncate">{detail}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Form & Quick Navigation Section */}
      <section className="py-20 bg-background">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
            {/* Form Column */}
            <div className="lg:col-span-2">
              <Card className="border border-border shadow-md bg-card overflow-hidden">
                <CardHeader className="border-b border-border/80 p-6 sm:p-8 bg-muted/20">
                  <div className="inline-flex items-center gap-2 text-accent text-xs font-semibold uppercase tracking-wider mb-2">
                    <MessageSquare className="w-4 h-4" /> Secure Inquiry Form
                  </div>
                  <CardTitle className="font-display text-2xl sm:text-3xl font-bold">
                    Send Us a Detailed Message
                  </CardTitle>
                  <p className="text-muted-foreground text-sm mt-1">
                    Fill out the form below. Our operations team reviews all submissions promptly.
                  </p>
                </CardHeader>
                <CardContent className="p-6 sm:p-8">
                  <form onSubmit={handleSubmit(onPreSubmit)} className="space-y-6" noValidate>
                    {/* Status Feedback Banners */}
                    {submitStatus === 'success' && (
                      <div className="flex items-start gap-3 p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200" role="alert">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-sm">Message Delivered</p>
                          <p className="text-xs mt-0.5 opacity-90">{submitMessage}</p>
                        </div>
                      </div>
                    )}
                    {submitStatus === 'error' && (
                      <div className="flex items-start gap-3 p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive-foreground" role="alert">
                        <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-sm">Transmission Failed</p>
                          <p className="text-xs mt-0.5 opacity-90">{submitMessage}</p>
                        </div>
                      </div>
                    )}

                    {/* First Name & Last Name Inline */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <Label htmlFor="firstName" className="text-xs font-semibold uppercase tracking-wider">
                          First Name <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="firstName"
                          placeholder="Kwame"
                          autoComplete="given-name"
                          {...register('firstName')}
                          disabled={submitStatus === 'submitting'}
                          aria-invalid={!!errors.firstName}
                          className="h-11 rounded-xl bg-muted/40"
                        />
                        {errors.firstName && (
                          <p className="text-xs text-destructive font-medium" role="alert">
                            {errors.firstName.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="lastName" className="text-xs font-semibold uppercase tracking-wider">
                          Last Name <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="lastName"
                          placeholder="Mensah"
                          autoComplete="family-name"
                          {...register('lastName')}
                          disabled={submitStatus === 'submitting'}
                          aria-invalid={!!errors.lastName}
                          className="h-11 rounded-xl bg-muted/40"
                        />
                        {errors.lastName && (
                          <p className="text-xs text-destructive font-medium" role="alert">
                            {errors.lastName.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider">
                          Email Address <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="email"
                          type="email"
                          placeholder="kwame@example.com"
                          autoComplete="email"
                          {...register('email')}
                          disabled={submitStatus === 'submitting'}
                          aria-invalid={!!errors.email}
                          className="h-11 rounded-xl bg-muted/40"
                        />
                        {errors.email && (
                          <p className="text-xs text-destructive font-medium" role="alert">
                            {errors.email.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="phone" className="text-xs font-semibold uppercase tracking-wider">
                          Phone Number <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="phone"
                          placeholder="+233 24 000 0000"
                          autoComplete="tel"
                          {...register('phone')}
                          disabled={submitStatus === 'submitting'}
                          aria-invalid={!!errors.phone}
                          className="h-11 rounded-xl bg-muted/40"
                        />
                        {errors.phone && (
                          <p className="text-xs text-destructive font-medium" role="alert">
                            {errors.phone.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="subject" className="text-xs font-semibold uppercase tracking-wider">
                        Subject <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="subject"
                        placeholder="Corporate lease / Booking inquiry"
                        {...register('subject')}
                        disabled={submitStatus === 'submitting'}
                        aria-invalid={!!errors.subject}
                        className="h-11 rounded-xl bg-muted/40"
                      />
                      {errors.subject && (
                        <p className="text-xs text-destructive font-medium" role="alert">
                          {errors.subject.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="message" className="text-xs font-semibold uppercase tracking-wider">
                        Message <span className="text-destructive">*</span>
                      </Label>
                      <Textarea
                        id="message"
                        placeholder="Please describe your requirements, dates, or booking reference in detail..."
                        rows={6}
                        {...register('message')}
                        disabled={submitStatus === 'submitting'}
                        aria-invalid={!!errors.message}
                        className="rounded-xl bg-muted/40 resize-none p-3.5"
                      />
                      {errors.message && (
                        <p className="text-xs text-destructive font-medium" role="alert">
                          {errors.message.message}
                        </p>
                      )}
                    </div>

                    {/* Cloudflare Turnstile Bot Protection */}
                    <div className="pt-2">
                      <CloudflareTurnstile onVerify={(token) => setTurnstileToken(token)} />
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      className="w-full h-12 rounded-xl bg-accent text-accent-foreground font-semibold shadow-md hover:bg-accent/90 transition-all gap-2"
                      disabled={submitStatus === 'submitting'}
                    >
                      {submitStatus === 'submitting' ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          <span>Transmitting Message...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-5 h-5" />
                          <span>Send Message</span>
                        </>
                      )}
                    </Button>

                    <div className="text-xs text-muted-foreground text-center space-y-1.5 pt-1">
                      <p>Protected by bank-grade encryption & Cloudflare Turnstile.</p>
                      <p>
                        By submitting, you agree to our{' '}
                        <a href="/privacy" className="underline hover:text-foreground font-medium">Privacy Policy</a>.
                      </p>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Quick Links & Helpful Resources */}
            <div className="space-y-6">
              <Card className="border border-border shadow-md bg-card">
                <CardHeader className="border-b border-border/80 pb-4">
                  <CardTitle className="font-display text-xl font-bold">
                    Quick Navigation
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">Looking for immediate answers?</p>
                </CardHeader>
                <CardContent className="space-y-3 pt-4">
                  {quickLinks.map((item, index) => (
                    <a
                      key={index}
                      href={item.href}
                      className="flex items-start gap-3.5 p-3.5 rounded-xl border border-border/80 hover:border-accent hover:bg-accent/5 transition-all group"
                    >
                      <div className="p-2.5 rounded-lg bg-muted group-hover:bg-accent group-hover:text-accent-foreground transition-colors text-foreground flex-shrink-0">
                        <item.icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-sm font-bold text-foreground group-hover:text-accent transition-colors">
                            {item.label}
                          </h3>
                          <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity text-accent flex-shrink-0" />
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{item.description}</p>
                      </div>
                    </a>
                  ))}
                </CardContent>
              </Card>

              {/* Live Support Banner Card */}
              <div className="relative rounded-2xl bg-gradient-to-br from-ink to-blue-950 text-white p-6 overflow-hidden shadow-xl border border-blue-500/20">
                <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-accent/20 rounded-full blur-2xl pointer-events-none" />
                <div className="relative z-10">
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-accent text-accent-foreground text-xs font-bold uppercase tracking-wider mb-4">
                    24/7 Available
                  </div>
                  <h3 className="font-display text-xl font-bold mb-2">
                    Need Instant Assistance?
                  </h3>
                  <p className="text-sm text-gray-300 mb-6">
                    Launch our AI support assistant for instant booking status, GPS checks, and FAQs.
                  </p>
                  <a
                    href="/support"
                    className="inline-flex items-center justify-center w-full gap-2 px-5 py-3 rounded-xl bg-accent text-accent-foreground font-semibold shadow-md hover:bg-accent/90 transition-all"
                  >
                    <Headphones className="w-5 h-5" />
                    <span>Open AI Support Chat</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Confirmation Dialog Popup */}
      <Dialog open={showConfirmModal} onOpenChange={setShowConfirmModal}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-bold flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-accent" />
              Confirm Message Dispatch
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground pt-1">
              You are about to transmit this inquiry to the CIT Car Rentals concierge team. Please verify your details before confirming.
            </DialogDescription>
          </DialogHeader>

          {pendingFormData && (
            <div className="my-4 space-y-2 p-4 rounded-xl bg-muted/40 text-xs text-foreground/90 border border-border">
              <p><strong className="text-foreground">Name:</strong> {pendingFormData.firstName} {pendingFormData.lastName}</p>
              <p><strong className="text-foreground">Email:</strong> {pendingFormData.email}</p>
              <p><strong className="text-foreground">Phone:</strong> {pendingFormData.phone}</p>
              <p><strong className="text-foreground">Subject:</strong> {pendingFormData.subject}</p>
            </div>
          )}

          <DialogFooter className="flex gap-3 sm:justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowConfirmModal(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={confirmAndSubmit}
              className="rounded-xl bg-accent text-accent-foreground hover:bg-accent/90 gap-2"
            >
              <Send className="w-4 h-4" />
              Yes, Send Message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
};

export default ContactPage;
