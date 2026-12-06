'use client';

import Link from 'next/link';
import { LogoFull } from '@/components/ui/LogoFull';

export const Footer = () => (
  <footer className="w-full border-t border-border/40 bg-card text-foreground">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-6 border-b border-border/40">
        <div className="md:col-span-1 space-y-4">
          <Link
            href="/"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center"
            aria-label="CIT Car Rental Service home"
          >
            <LogoFull width={140} className="min-h-[44px] min-w-[44px]" />
          </Link>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Premium car rental and fleet management services across Ghana. Fully verified drivers,
            GPS-tracked vehicles, and transparent GHS pricing.
          </p>
        </div>

        <div>
          <h4 className="font-display font-semibold text-foreground mb-4">Navigation</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li>
              <Link
                href="/search"
                className="inline-flex min-h-[44px] items-center transition-colors hover:text-foreground"
              >
                Find a Car
              </Link>
            </li>
            <li>
              <Link
                href="/safety"
                className="inline-flex min-h-[44px] items-center transition-colors hover:text-foreground"
              >
                Safety & GPS Tracking
              </Link>
            </li>
            <li>
              <Link
                href="/support"
                className="inline-flex min-h-[44px] items-center transition-colors hover:text-foreground"
              >
                AI & Human Support
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-foreground mb-4">Account & Services</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li>
              <Link
                href="/auth/login"
                className="inline-flex min-h-[44px] items-center transition-colors hover:text-foreground"
              >
                Sign In
              </Link>
            </li>
            <li>
              <Link
                href="/auth/register"
                className="inline-flex min-h-[44px] items-center transition-colors hover:text-foreground"
              >
                Create Account
              </Link>
            </li>
            <li>
              <Link
                href="/profile"
                className="inline-flex min-h-[44px] items-center transition-colors hover:text-foreground"
              >
                Customer Profile
              </Link>
            </li>
            <li>
              <Link
                href="/bookings"
                className="inline-flex min-h-[44px] items-center transition-colors hover:text-foreground"
              >
                My Bookings
              </Link>
            </li>
            <li>
              <Link
                href="/loyalty"
                className="inline-flex min-h-[44px] items-center transition-colors hover:text-foreground"
              >
                Loyalty Rewards
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-foreground mb-4">Contact & Legal</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li className="font-medium text-foreground">Accra Office</li>
            <li>Independence Avenue, Accra, Ghana</li>
            <li>support@citcarrentals.com</li>
            <li>+233 (0) 30 200 0000</li>
            <li className="pt-2 flex flex-col gap-2">
              <Link
                href="/privacy"
                className="inline-flex min-h-[44px] items-center hover:text-foreground transition-colors"
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms"
                className="inline-flex min-h-[44px] items-center hover:text-foreground transition-colors"
              >
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom bar with copyright and powered by */}
      <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
        <div>
          &copy; {new Date().getFullYear()}{' '}
          <Link href="/" className="font-bold text-foreground hover:text-gold transition-colors">
            CIT Car Rental Service
          </Link>
          . All rights reserved.
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-4 text-xs">
            <Link
              href="/privacy"
              className="inline-flex min-h-[44px] items-center hover:text-foreground transition-colors"
            >
              Privacy
            </Link>
            <span>&bull;</span>
            <Link
              href="/terms"
              className="inline-flex min-h-[44px] items-center hover:text-foreground transition-colors"
            >
              Terms
            </Link>
          </div>
          <div className="flex items-center gap-1.5">
            <span>Powered by</span>
            <a
              href="https://cromstelit.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center font-semibold text-foreground hover:text-gold transition-colors"
            >
              CITGROUP
            </a>
          </div>
        </div>
      </div>
    </div>
  </footer>
);
