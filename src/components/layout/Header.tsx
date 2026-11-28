'use client';

import Link from 'next/link';
import { LogoFull } from '@/components/ui/LogoFull';
import { Button } from '@/components/ui/button';

export const Header = () => (
  <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
    <div className="container mx-auto flex h-16 items-center justify-between px-4">
      <Link href="/" className="flex items-center space-x-2">
        <LogoFull width={140} />
      </Link>

      <nav className="hidden md:flex items-center space-x-6 text-sm font-medium text-muted-foreground">
        <Link href="/search" className="transition-colors hover:text-foreground">
          Find a Car
        </Link>
        <Link href="/safety" className="transition-colors hover:text-foreground">
          Safety & GPS
        </Link>
        <Link href="/support" className="transition-colors hover:text-foreground">
          Support
        </Link>
      </nav>

      <div className="flex items-center space-x-3">
        <Button variant="ghost" asChild className="hidden sm:inline-flex">
          <Link href="/auth/login">Sign in</Link>
        </Button>
        <Button asChild>
          <Link href="/auth/register">Get Started</Link>
        </Button>
      </div>
    </div>
  </header>
);
