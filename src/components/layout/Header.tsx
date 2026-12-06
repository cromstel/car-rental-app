'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Globe, ChevronDown, Check, Sun, Moon } from 'lucide-react';
import { useEffect, useState } from 'react';

import { LogoFull } from '@/components/ui/LogoFull';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTheme } from '@/context/ThemeContext';
import { ScrollProgressBar } from './ScrollProgressBar';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/fleet', label: 'Our Fleet', dropdown: true },
  { href: '/services', label: 'Services', dropdown: true },
  { href: '/safety', label: 'Safety' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Contact' },
] as const;

const FLEET_ITEMS = [
  { href: '/fleet#suv', label: 'SUV & Crossovers' },
  { href: '/fleet#sedan', label: 'Luxury Sedans' },
  { href: '/fleet#4x4', label: 'Executive 4x4s' },
  { href: '/fleet#commercial', label: 'Vans & Commercial' },
] as const;

const SERVICES_ITEMS = [
  { href: '/services#car-rental', label: 'Car Rental' },
  { href: '/services#airport-transfer', label: 'Airport Transfer' },
  { href: '/services#corporate-rental', label: 'Corporate Rental' },
  { href: '/services#chauffeur-service', label: 'Chauffeur Service' },
  { href: '/services#travel-solutions', label: 'Travel Solutions' },
] as const;

const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'sv', label: 'Svenska' },
  { code: 'da', label: 'Dansk' },
  { code: 'es', label: 'Español' },
] as const;

const LANGUAGES: Record<string, string> = {
  en: 'English',
  fr: 'Français',
  de: 'Deutsch',
  sv: 'Svenska',
  da: 'Dansk',
  es: 'Español',
};

/** Short code shown next to the globe icon. */
const LANGUAGE_CODES: Record<string, string> = {
  en: 'EN',
  fr: 'FR',
  de: 'DE',
  sv: 'SV',
  da: 'DA',
  es: 'ES',
};

export const Header = () => {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // The saved language is read lazily as the initial state rather than in an
  // effect — reading it during the first render avoids a cascading
  // re-render, and `localStorage` is unavailable during SSR, so the
  // fallback to 'en' is what the server renders.
  const [language, setLanguage] = useState<string>(() => {
    if (typeof window === 'undefined') return 'en';
    const saved = window.localStorage.getItem('cit-language');
    return saved && LANGUAGES[saved] ? saved : 'en';
  });
  const { theme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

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
          <LogoFull width={110} className="w-[110px] sm:w-[125px] md:w-[140px]" />
        </Link>

        <nav className="hidden items-center gap-10 text-[15px] font-semibold text-foreground lg:flex">
          {NAV_LINKS.map((link) => {
            if (link.href === '/fleet') {
              return (
                <DropdownMenu key={link.href}>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className={`relative flex min-h-[44px] items-center gap-1 transition-colors hover:text-accent font-semibold ${
                        isActive(link.href) ? 'text-accent' : 'text-foreground'
                      }`}
                    >
                      {link.label}
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      {isActive(link.href) && (
                        <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-accent" />
                      )}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-52">
                    <DropdownMenuItem asChild>
                      <Link href="/fleet" className="w-full font-semibold">
                        All Fleet Categories
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {FLEET_ITEMS.map((item) => (
                      <DropdownMenuItem key={item.href} asChild>
                        <Link href={item.href} className="w-full">
                          {item.label}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            }

            if (link.href === '/services') {
              return (
                <DropdownMenu key={link.href}>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className={`relative flex min-h-[44px] items-center gap-1 transition-colors hover:text-accent font-semibold ${
                        isActive(link.href) ? 'text-accent' : 'text-foreground'
                      }`}
                    >
                      {link.label}
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      {isActive(link.href) && (
                        <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-accent" />
                      )}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-52">
                    <DropdownMenuItem asChild>
                      <Link href="/services" className="w-full font-semibold">
                        All Services
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {SERVICES_ITEMS.map((item) => (
                      <DropdownMenuItem key={item.href} asChild>
                        <Link href={item.href} className="w-full">
                          {item.label}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            }

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative flex min-h-[44px] items-center gap-1 transition-colors hover:text-accent ${
                  isActive(link.href) ? 'text-accent' : ''
                }`}
              >
                {link.label}
                {'dropdown' in link && link.dropdown && (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
                {isActive(link.href) && (
                  <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-accent" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-foreground transition-colors hover:bg-accent/10"
            aria-label={!mounted ? 'Toggle theme' : theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {!mounted ? (
              <span className="h-5 w-5 block" />
            ) : theme === 'light' ? (
              <Moon className="h-5 w-5" />
            ) : (
              <Sun className="h-5 w-5" />
            )}
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex min-h-[44px] items-center gap-1.5 px-3 text-sm font-medium text-foreground transition-colors hover:text-accent"
                aria-label="Select language"
              >
                <Globe className="h-[18px] w-[18px]" aria-hidden="true" />
                <span className="hidden sm:inline">{LANGUAGE_CODES[language] ?? 'EN'}</span>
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

          {/* Desktop Auth Buttons */}
          <div className="hidden md:flex items-center gap-2">
            <Link
              href="/auth/login"
              className="inline-flex min-h-[44px] items-center justify-center px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:text-accent"
            >
              Sign In
            </Link>
            <Link
              href="/auth/register"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#0866F5] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0B57D0]"
            >
              Get Started
            </Link>
          </div>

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
        className={`border-b border-border bg-background transition-all duration-300 overflow-hidden lg:hidden ${
          isMenuOpen ? 'max-h-[80vh] overflow-y-auto py-4' : 'max-h-0 py-0 border-b-0'
        }`}
      >
        <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-4">
          {NAV_LINKS.map((link) => (
            <div key={link.href} className="flex flex-col">
              <Link
                href={link.href}
                onClick={() => setIsMenuOpen(false)}
                className={`py-2 text-base font-medium transition-colors hover:text-accent ${
                  isActive(link.href) ? 'text-accent font-semibold' : 'text-foreground'
                }`}
              >
                {link.label}
              </Link>
              {link.href === '/fleet' && (
                <div className="pl-4 flex flex-col gap-2 py-1 border-l-2 border-accent/30 my-1">
                  <Link
                    href="/fleet"
                    onClick={() => setIsMenuOpen(false)}
                    className="flex items-center gap-2 text-sm font-semibold text-foreground py-1"
                  >
                    <span className="h-1 w-1 rounded-full bg-accent" aria-hidden="true" />
                    All Fleet Categories
                  </Link>
                  {FLEET_ITEMS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
                    >
                      <span className="h-1 w-1 rounded-full bg-border" aria-hidden="true" />
                      {item.label}
                    </Link>
                  ))}
                </div>
              )}
              {link.href === '/services' && (
                <div className="pl-4 flex flex-col gap-2 py-1 border-l-2 border-accent/30 my-1">
                  <Link
                    href="/services"
                    onClick={() => setIsMenuOpen(false)}
                    className="flex items-center gap-2 text-sm font-semibold text-foreground py-1"
                  >
                    <span className="h-1 w-1 rounded-full bg-accent" aria-hidden="true" />
                    All Services
                  </Link>
                  {SERVICES_ITEMS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
                    >
                      <span className="h-1 w-1 rounded-full bg-border" aria-hidden="true" />
                      {item.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}

          <div className="flex items-center gap-3 pt-4 mt-2 border-t border-border">
            <Link
              href="/auth/login"
              onClick={() => setIsMenuOpen(false)}
              className="flex-1 inline-flex h-11 items-center justify-center rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              Sign In
            </Link>
            <Link
              href="/auth/register"
              onClick={() => setIsMenuOpen(false)}
              className="flex-1 inline-flex h-11 items-center justify-center rounded-xl bg-[#0866F5] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0B57D0]"
            >
              Get Started
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
};
