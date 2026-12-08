'use client';

import { useState, useEffect, startTransition } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Sun, Moon, ChevronDown, Globe, Check } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { LogoFull } from '@/components/ui/LogoFull';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

const LANGUAGES: Record<string, string> = {
  en: 'English',
  fr: 'Français',
  es: 'Español',
  ar: 'العربية',
};

const LANGUAGE_CODES: Record<string, string> = {
  en: 'EN',
  fr: 'FR',
  es: 'ES',
  ar: 'AR',
};

const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English (UK / Global)' },
  { code: 'fr', label: 'Français (West Africa)' },
  { code: 'es', label: 'Español' },
  { code: 'ar', label: 'العربية' },
];

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/fleet', label: 'Our Fleet' },
  { href: '/services', label: 'Services' },
  { href: '/about', label: 'About' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Contact' },
];

const FLEET_ITEMS = [
  { href: '/fleet?category=sedan', label: 'Economy & Luxury Sedans' },
  { href: '/fleet?category=suv', label: 'Premium SUVs & 4x4s' },
  { href: '/fleet?category=van', label: 'Passenger Vans & Minivans' },
  { href: '/fleet?category=corporate', label: 'Executive Fleet' },
];

const SERVICES_ITEMS = [
  { href: '/services#corporate', label: 'Corporate Invoicing & Credit' },
  { href: '/services#chauffeur', label: 'Chauffeur & Airport Transfer' },
  { href: '/services#gps', label: 'Real-Time GPS & Geofencing' },
  { href: '/services#longterm', label: 'Long-Term Fleet Leasing' },
];

/**
 * Scroll Progress Bar component that tracks page scroll percentage.
 */
const ScrollProgressBar = () => {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const totalScroll =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (totalScroll > 0) {
        const currentProgress = (window.scrollY / totalScroll) * 100;
        setScrollProgress(currentProgress);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="absolute top-0 left-0 w-full h-[3px] bg-transparent z-50">
      <div
        className="h-full bg-accent transition-all duration-75"
        style={{ width: `${scrollProgress}%` }}
      />
    </div>
  );
};

export const Header = () => {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [language, setLanguage] = useState<string>('en');
  const [mountedLang, setMountedLang] = useState(false);
  const { theme, toggleTheme, mounted } = useTheme();

  useEffect(() => {
    startTransition(() => {
      setMountedLang(true);
      const saved = window.localStorage.getItem('cit-language');
      if (saved && LANGUAGES[saved]) {
        setLanguage(saved);
      }
    });
  }, []);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  // Persist language and update document lang
  useEffect(() => {
    localStorage.setItem('cit-language', language);
    document.documentElement.lang = language;
  }, [language]);

  const renderThemeIcon = () => {
    if (!mounted) {
      return <span className="h-5 w-5" />;
    }
    return theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />;
  };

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
            aria-label="Toggle theme"
            suppressHydrationWarning
          >
            {renderThemeIcon()}
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex min-h-[44px] items-center gap-1.5 px-3 text-sm font-medium text-foreground transition-colors hover:text-accent cursor-pointer"
                aria-label="Select language"
                suppressHydrationWarning
              >
                <Globe className="h-[18px] w-[18px]" aria-hidden="true" />
                <span className="inline" suppressHydrationWarning>
                  {mountedLang ? (LANGUAGE_CODES[language] ?? 'EN') : 'EN'}
                </span>
                <ChevronDown className="inline h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="z-[100] bg-background border border-border shadow-xl"
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option.code}
                  onClick={(e) => {
                    e.preventDefault();
                    setLanguage(option.code);
                  }}
                  className="flex items-center justify-between gap-6 cursor-pointer"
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
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary hover:bg-[#d49232] px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-md transition-all hover:shadow-lg"
            >
              Get Started
            </Link>
          </div>

          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-foreground transition-colors hover:bg-accent/10 lg:hidden"
            aria-expanded={isMenuOpen}
            aria-label="Toggle navigation menu"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              {isMenuOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      {isMenuOpen && (
        <div className="border-t border-border bg-background px-4 py-6 shadow-xl lg:hidden">
          <nav className="flex flex-col gap-4">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMenuOpen(false)}
                className={`text-base font-semibold transition-colors hover:text-accent ${
                  isActive(link.href) ? 'text-accent' : 'text-foreground'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-4 flex flex-row items-center gap-3 border-t border-border pt-4">
              <Link
                href="/auth/login"
                onClick={() => setIsMenuOpen(false)}
                className="flex w-1/2 min-h-[44px] items-center justify-center rounded-md border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
              >
                Sign In
              </Link>
              <Link
                href="/auth/register"
                onClick={() => setIsMenuOpen(false)}
                className="flex w-1/2 min-h-[44px] items-center justify-center rounded-md bg-primary hover:bg-[#d49232] px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-md transition-all hover:shadow-lg"
              >
                Get Started
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};
