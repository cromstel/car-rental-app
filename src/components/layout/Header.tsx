'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserRound, Menu, X, Globe, ChevronDown, Check } from 'lucide-react';
import { useEffect, useState } from 'react';

import { LogoFull } from '@/components/ui/LogoFull';
import { ScrollProgressBar } from './ScrollProgressBar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/fleet', label: 'Our Fleet', dropdown: true },
  { href: '/services', label: 'Services', dropdown: true },
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact' },
] as const;

const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'sv', label: 'Svenska' },
  { code: 'da', label: 'Dansk' },
  { code: 'es', label: 'Español' },
] as const;

const LANGUAGES: Record<string, { short: string; label: string }> = {
  en: { short: 'EN', label: 'English' },
  fr: { short: 'FR', label: 'Français' },
  de: { short: 'DE', label: 'Deutsch' },
  sv: { short: 'SV', label: 'Svenska' },
  da: { short: 'DA', label: 'Dansk' },
  es: { short: 'ES', label: 'Español' },
};

export const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [language, setLanguage] = useState<string>('en');
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  // Load language from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('cit-language');
    if (saved && LANGUAGES[saved]) {
      setLanguage(saved);
    }
  }, []);

  // Persist language and update document lang
  useEffect(() => {
    localStorage.setItem('cit-language', language);
    document.documentElement.lang = language;
  }, [language]);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background">
      <ScrollProgressBar />
      <div className="mx-auto flex h-[60px] max-w-[1400px] items-center justify-between gap-3 px-2 sm:px-4 lg:px-4">
        <Link href="/" className="flex shrink-0 items-center" aria-label="CITGROUP home">
          <LogoFull width={140} className="sm:w-[150px] md:w-[160px]" />
        </Link>

        <nav className="hidden items-center gap-10 text-[15px] font-semibold text-foreground lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`relative flex items-center gap-1 pb-1 transition-colors hover:text-accent ${
                isActive(link.href) ? 'text-accent' : ''
              }`}
            >
              {link.label}
              {'dropdown' in link && link.dropdown && (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
              {isActive(link.href) && (
                <span className="absolute -bottom-1 left-0 h-[3px] w-full rounded-full bg-accent" />
              )}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-foreground transition-colors hover:text-accent"
                aria-label="Select language"
              >
                <Globe className="h-[18px] w-[18px]" aria-hidden="true" />
                <span className="hidden sm:inline">{language === 'en' ? 'EN' : language === 'fr' ? 'FR' : language === 'de' ? 'DE' : language === 'sv' ? 'SV' : language === 'da' ? 'DA' : 'ES'}</span>
                <ChevronDown className="hidden h-3.5 w-3.5 sm:inline-block" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {LANGUAGE_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option.code}
                  onSelect={() => setLanguage(option.code)}
                  className="flex items-center justify-between gap-6"
                >
                  <span>{option.label}</span>
                  {language === option.code && (
                    <Check className="h-4 w-4 text-accent" aria-hidden="true" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <span className="hidden h-7 w-px border-border lg:block" aria-hidden="true" />

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-accent/10 lg:hidden"
            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div
        id="mobile-menu"
        className={`overflow-hidden border-t border-border bg-background transition-[max-height,opacity] duration-300 ease-in-out lg:hidden ${
          isMenuOpen ? 'max-h-[calc(100dvh-4.75rem)] opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <nav className="mx-auto flex max-w-[1400px] flex-col gap-1 px-4 py-4 sm:px-6">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`flex items-center justify-between rounded-lg px-3 py-3 text-base font-medium transition-colors hover:bg-accent/10 hover:text-accent ${
                isActive(link.href) ? 'text-accent' : 'text-foreground'
              }`}
              onClick={() => setIsMenuOpen(false)}
            >
              {link.label}
              {'dropdown' in link && link.dropdown && (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </Link>
          ))}
          <Link
            href="/auth/login"
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-base font-semibold text-primary-foreground"
            onClick={() => setIsMenuOpen(false)}
          >
            <UserRound className="h-[18px] w-[18px]" aria-hidden="true" />
            Login / Register
          </Link>
        </nav>
      </div>
    </header>
  );
};
