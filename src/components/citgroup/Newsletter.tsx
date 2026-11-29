'use client';

import { useState } from 'react';
import { Mail, Send, CheckCircle2, AlertCircle } from 'lucide-react';

/**
 * Section 8 – Newsletter.
 * Email capture with client-side validation and success/error feedback.
 * Posts to /api/newsletter/subscribe; the route is not yet provisioned, so
 * a failed request surfaces an honest error rather than a fake success.
 */
export const NewsletterSection = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus('error');
      setMessage('Please enter a valid email address.');
      return;
    }

    setStatus('loading');
    setMessage('');
    try {
      const response = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) throw new Error('subscribe failed');
      setStatus('success');
      setMessage('Thank you for subscribing!');
      setEmail('');
    } catch {
      setStatus('error');
      setMessage('Subscriptions are not available yet. Please try again later.');
    }
  };

  return (
    <section id="newsletter" className="relative overflow-hidden py-24">
      <div className="absolute inset-0 z-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/citgroup/09-blue-newsletter-background.png"
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover"
        />
      </div>
      <div className="absolute inset-0 z-10 bg-[#071D42]/70" />

      <div className="relative z-20 mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0866F5] text-white">
              <Mail className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-white md:text-4xl">
              Stay Updated
            </h2>
            <p className="max-w-md text-lg leading-relaxed text-[#D8E2F3]">
              Get the latest deals and travel tips.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                type="email"
                autoComplete="email"
                placeholder="Enter your email address"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={status === 'error'}
                aria-describedby={message ? 'newsletter-feedback' : undefined}
                className="h-14 w-full flex-1 rounded-full border-0 bg-white px-6 text-base text-[#172B4D] placeholder-[#667085] focus:outline-none focus:ring-2 focus:ring-[#00B9F2]"
              />
              <button
                type="submit"
                disabled={status === 'loading'}
                className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-[#0866F5] px-8 text-base font-semibold text-white transition-colors hover:bg-[#0866F5]/90 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {status === 'loading' ? 'Subscribing…' : 'Subscribe'}
                {status !== 'loading' && <Send className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>

            {message && (
              <p
                id="newsletter-feedback"
                role="status"
                aria-live="polite"
                className={`flex items-center gap-2 text-sm font-medium ${
                  status === 'success' ? 'text-[#7DF9C1]' : 'text-[#FFC9C9]'
                }`}
              >
                {status === 'success' ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                )}
                {message}
              </p>
            )}
          </form>
        </div>
      </div>
    </section>
  );
};
