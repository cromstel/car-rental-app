'use client';

import Link from 'next/link';
import { LogoFull } from '@/components/ui/LogoFull';
import { useTheme } from '@/context/ThemeContext';
import { Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const Footer = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <footer className="w-full border-t border-border/40 bg-card text-foreground">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-border/40">
          <div className="md:col-span-1 space-y-4">
            <Link href="/" className="inline-block" aria-label="CIT Car Rentals home">
              <LogoFull width={130} />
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
                <Link href="/search" className="transition-colors hover:text-foreground">
                  Find a Car
                </Link>
              </li>
              <li>
                <Link href="/safety" className="transition-colors hover:text-foreground">
                  Safety & GPS Tracking
                </Link>
              </li>
              <li>
                <Link href="/support" className="transition-colors hover:text-foreground">
                  AI & Human Support
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display font-semibold text-foreground mb-4">Account & Services</h4>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li>
                <Link href="/auth/login" className="transition-colors hover:text-foreground">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/auth/register" className="transition-colors hover:text-foreground">
                  Create Account
                </Link>
              </li>
              <li>
                <Link href="/profile" className="transition-colors hover:text-foreground">
                  Customer Profile
                </Link>
              </li>
              <li>
                <Link href="/bookings" className="transition-colors hover:text-foreground">
                  My Bookings
                </Link>
              </li>
              <li>
                <Link href="/loyalty" className="transition-colors hover:text-foreground">
                  Loyalty Rewards
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display font-semibold text-foreground mb-4">
              Contact & Headquarters
            </h4>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li className="font-medium text-foreground">Accra Office</li>
              <li>Independence Avenue, Accra, Ghana</li>
              <li>support@citcarrentals.com</li>
              <li>+233 (0) 30 200 0000</li>
              <li className="pt-2">
                <span className="inline-flex items-center rounded-md bg-success/10 px-2.5 py-0.5 text-xs font-medium text-success">
                  24/7 Operations & GPS Tracking
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar with copyright and powered by */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div>&copy; {new Date().getFullYear()} CIT Car Rentals Africa. All rights reserved.</div>
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
            </Button>
            <div className="flex items-center gap-1.5">
              <span>Powered by</span>
              <a
                href="https://cromstelit.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-foreground hover:text-gold transition-colors"
              >
                CITGROUP
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};