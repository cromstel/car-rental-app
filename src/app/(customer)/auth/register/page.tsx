import type { Metadata } from 'next';

import { Info } from 'lucide-react';
import { RegistrationForm } from '@/components/forms/RegistrationForm';
import { AuthLayout } from '@/components/auth/AuthLayout';

export const metadata: Metadata = { title: 'Create your account' };
export const dynamic = 'force-dynamic';

function AgeRequirementBanner() {
  return <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/80 p-4 text-xs text-foreground shadow-sm mb-4">
    <Info className="w-5 h-5 text-accent shrink-0 mt-0.5" />
    <div>
      <p className="font-display font-semibold text-sm text-foreground">
        Driver Age Requirement & Identity Verification
      </p>
      <p className="text-muted-foreground mt-0.5 leading-relaxed">
        All drivers must be at least 20 years of age (PRD §6.1) and provide valid official
        identification.
      </p>
    </div>
  </div>
}

function AuthRegisterPage() {
  return <AuthLayout
    formCardClassName="max-w-2xl"
    brandPanel={
      <div className="space-y-8">
        <div className="space-y-12 my-auto">
          <div className="space-y-8">
            <div className="space-y-8">
              <div className="flex flex-col gap-4">
                <div className="font-display text-3xl sm:text-4xl font-light text-cloud tracking-tight leading-tight">
                  Start your journey across Africa
                </div>
                <div className="text-foreground dark:text-gold/90 text-base sm:text-lg leading-relaxed max-w-md p-4 rounded-xl bg-card/90 dark:bg-ink/70 border border-border dark:border-gold/20 shadow-lg backdrop-blur-sm transition-colors duration-200">
                  Verified drivers. GPS-tracked fleet. Transparent pricing in GHS. 24/7 support —
                  every kilometre of the way.
                </div>
                <div className="flex flex-wrap gap-3 pt-2" role="list" aria-label="Trust signals">
                  <span className="trust-chip" role="listitem">
                    <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gold/10 text-gold">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      </svg>
                    </span>
                    <span className="font-medium text-sm text-cloud">Verified drivers</span>
                  </span>
                  <span className="trust-chip" role="listitem">
                    <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gold/10 text-gold">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                      </svg>
                    </span>
                    <span className="font-medium text-sm text-cloud">GPS-tracked fleet</span>
                  </span>
                  <span className="trust-chip" role="listitem">
                    <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gold/10 text-gold">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M21 12c0 1.25-1.13 2.27-2.5 2.27" />
                        <path d="M3 12c0 1.25 1.13 2.27 2.5 2.27" />
                        <path d="M7 12h10" />
                        <path d="M12 2a10 10 0 0 0-10 10c0 2.76 1.12 5.26 2.9 7.1" />
                      </svg>
                    </span>
                    <span className="font-medium text-sm text-cloud">24/7 support</span>
                  </span>
                </div>
              </div>
              <AgeRequirementBanner />
            </div>
          </div>
        </div>
      </div>
    }
  >
    <h1 className="font-display mb-3 text-2xl font-semibold text-foreground">
      Create your account
    </h1>
    <p className="mb-8 max-w-md text-sm text-muted-foreground">
      We verify every driver&apos;s identity before a booking is confirmed — it only takes a moment
      and keeps everyone on the road safer.
    </p>
    <RegistrationForm />
  </AuthLayout>
}

export default AuthRegisterPage;
