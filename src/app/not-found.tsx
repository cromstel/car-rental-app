'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Home, Search, Car, HelpCircle, PhoneCall, ShieldAlert } from 'lucide-react';
import { LogoIcon } from '@/components/ui/LogoIcon';

export default function NotFound() {
  return (
    <div className="h-screen w-screen flex flex-col justify-between overflow-hidden bg-background rounded-none">
      <div className="flex flex-col items-center justify-center px-4 py-4 sm:py-6 text-center flex-1">
        <div className="relative mb-3 sm:mb-4 flex flex-col items-center">
          <div className="flex items-center justify-center animate-bounce p-1 sm:p-2">
            <div className="w-35 h-35 sm:w-49 sm:h-49 flex items-center justify-center">
              <LogoIcon size={192} className="w-full h-full object-contain rounded-none" />
            </div>
          </div>
          <span className="mt-2 inline-flex items-center px-4 py-1.5 rounded-none bg-amber-500/15 text-amber-600 dark:text-amber-400 font-extrabold text-sm sm:text-base tracking-widest uppercase shadow-sm border border-amber-500/30">
            Error 404
          </span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-black tracking-tight font-display bg-gradient-to-r from-black via-zinc-800 to-amber-600 dark:from-white dark:via-zinc-200 dark:to-amber-400 bg-clip-text text-transparent drop-shadow-sm">
          Page Not Found
        </h1>

        <p className="mt-2 text-xs sm:text-sm text-muted-foreground max-w-md mx-auto font-medium">
          Oops! It looks like you've taken a detour off the map. The page you are looking for might
          have been moved, deleted, or never existed.
        </p>

        <div className="mt-4 sm:mt-6 flex flex-wrap justify-center gap-2.5 sm:gap-3">
          <Button
            asChild
            size="default"
            className="gap-2 shadow-md hover:shadow-lg transition-all text-xs sm:text-sm font-semibold bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 rounded-none"
          >
            <Link href="/">
              <Home className="h-4 w-4 text-amber-500" />
              Back to Home
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="default"
            className="gap-2 text-xs sm:text-sm font-semibold border-zinc-300 dark:border-zinc-700 hover:border-amber-500 rounded-none"
          >
            <Link href="/fleet">
              <Car className="h-4 w-4 text-amber-500" />
              Browse Fleet
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            size="default"
            className="gap-2 text-xs sm:text-sm font-semibold hover:text-amber-600 rounded-none"
          >
            <Link href="/contact">
              <PhoneCall className="h-4 w-4 text-amber-500" />
              Contact Support
            </Link>
          </Button>
        </div>

        <div className="mt-6 sm:mt-8 border-t border-border/60 pt-4 sm:pt-6 w-full max-w-md">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2.5 sm:mb-3">
            Quick Links to Get Back on Track
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 text-xs">
            <Link
              href="/services"
              className="p-2 sm:p-2.5 rounded-none bg-muted/40 hover:bg-amber-500/10 hover:border-amber-500/55 transition-all text-foreground font-semibold flex flex-col items-center gap-1 border border-border/60"
            >
              <Car className="h-4 w-4 text-amber-500" />
              <span>Services</span>
            </Link>
            <Link
              href="/faq"
              className="p-2 sm:p-2.5 rounded-none bg-muted/40 hover:bg-amber-500/10 hover:border-amber-500/55 transition-all text-foreground font-semibold flex flex-col items-center gap-1 border border-border/60"
            >
              <HelpCircle className="h-4 w-4 text-amber-500" />
              <span>FAQ</span>
            </Link>
            <Link
              href="/about"
              className="p-2 sm:p-2.5 rounded-none bg-muted/40 hover:bg-amber-500/10 hover:border-amber-500/55 transition-all text-foreground font-semibold flex flex-col items-center gap-1 border border-border/60"
            >
              <Search className="h-4 w-4 text-amber-500" />
              <span>About Us</span>
            </Link>
            <Link
              href="/safety"
              className="p-2 sm:p-2.5 rounded-none bg-muted/40 hover:bg-amber-500/10 hover:border-amber-500/55 transition-all text-foreground font-semibold flex flex-col items-center gap-1 border border-border/60"
            >
              <ShieldAlert className="h-4 w-4 text-amber-500" />
              <span>Safety</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Global section copyright and powered by footer pinned at the absolute bottom with gold background */}
      <footer className="w-full border-t border-amber-600/40 bg-amber-500 text-zinc-950 shrink-0 rounded-none">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold">
          <div>
            &copy; {new Date().getFullYear()}{' '}
            <Link href="/" className="font-bold text-zinc-950 hover:text-white transition-colors">
              CIT Car Rental Service
            </Link>
            . All rights reserved.
          </div>
          <div className="flex items-center gap-1.5">
            <span>Powered by</span>
            <a
              href="https://cromstelit.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center font-bold text-zinc-950 hover:text-white transition-colors"
            >
              CITGROUP
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
