'use client';

import { useState, useEffect, startTransition } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Sun,
  Moon,
  ChevronDown,
  Globe,
  Check,
  User,
  Calendar,
  Shield,
  Award,
  FileText,
  CreditCard,
  MessageSquare,
  LogOut,
  LayoutDashboard,
} from 'lucide-react';
import { customerAuthClient } from '@/lib/auth/client';
import { useTheme } from '@/context/ThemeContext';
import { useTranslation } from '@/context/LanguageContext';
import { LogoFull } from '@/components/ui/LogoFull';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

const LANGUAGE_CODES: Record<string, string> = {
  en: 'EN',
  fr: 'FR',
  es: 'ES',
  sv: 'SV',
  da: 'DA',
};

const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English (UK / Global)' },
  { code: 'fr', label: 'Français (West Africa)' },
  { code: 'es', label: 'Español' },
  { code: 'sv', label: 'Svenska' },
  { code: 'da', label: 'Dansk' },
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
  const [mountedLang, setMountedLang] = useState(false);
  const { theme, toggleTheme, mounted } = useTheme();
  const { language, setLanguage, t } = useTranslation();
  const sessionResult = customerAuthClient.useSession() as {
    data?: { user?: { name?: string; email?: string; image?: string } };
  };
  const user = sessionResult?.data?.user;

  useEffect(() => {
    startTransition(() => {
      setMountedLang(true);
    });
  }, []);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  const renderThemeIcon = () => {
    if (!mounted) {
      return <span className="h-5 w-5" />;
    }
    return theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />;
  };

  const navLinks = [
    { href: '/', label: t('nav.home') },
    { href: '/fleet', label: t('nav.fleet') },
    { href: '/services', label: t('nav.services') },
    { href: '/safety', label: 'Safety' },
    { href: '/about', label: t('nav.about') },
    { href: '/faq', label: t('nav.faq') },
    { href: '/contact', label: t('nav.contact') },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background">
      <ScrollProgressBar />
      <div className="mx-auto flex h-[60px] w-full max-w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center" aria-label="CITGROUP home">
          <LogoFull width={110} className="w-[110px] sm:w-[125px] md:w-[140px]" />
        </Link>

        <nav className="hidden items-center gap-10 text-[15px] font-semibold text-foreground lg:flex">
          {navLinks.map((link) => {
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
                  {mountedLang && mounted ? (LANGUAGE_CODES[language] ?? 'EN') : 'EN'}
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
                    setLanguage(option.code as any);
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

          {/* Desktop Auth / User Menu */}
          <div className="hidden md:flex items-center gap-2">
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted cursor-pointer"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                      {user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || 'U'}
                    </div>
                    <span className="max-w-[120px] truncate">{user.name || user.email}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-56 z-[100] bg-background border border-border shadow-xl"
                >
                  <div className="px-3 py-2 border-b border-border">
                    <p className="text-xs font-medium text-muted-foreground">Signed in as</p>
                    <p className="text-sm font-semibold truncate">{user.email}</p>
                  </div>
                  <DropdownMenuItem asChild>
                    <Link
                      href="/bookings"
                      className="flex items-center gap-2 cursor-pointer font-medium"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      Dashboard & Bookings
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link
                      href="/profile"
                      className="flex items-center gap-2 cursor-pointer font-medium"
                    >
                      <User className="h-4 w-4" />
                      Profile & Settings
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link
                      href="/verify"
                      className="flex items-center gap-2 cursor-pointer font-medium"
                    >
                      <Shield className="h-4 w-4" />
                      KYC Verification
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link
                      href="/loyalty"
                      className="flex items-center gap-2 cursor-pointer font-medium"
                    >
                      <Award className="h-4 w-4" />
                      Loyalty Rewards
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={async () => {
                      try {
                        await customerAuthClient.signOut({});
                        window.location.href = '/';
                      } catch {
                        // ignore error
                      }
                    }}
                    className="flex items-center gap-2 cursor-pointer text-destructive focus:text-destructive font-medium"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="inline-flex min-h-[44px] items-center justify-center px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:text-accent"
                >
                  {t('nav.signin')}
                </Link>
                <Link
                  href="/auth/register"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary hover:bg-[#d49232] px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-md transition-all hover:shadow-lg"
                >
                  {t('nav.getStarted')}
                </Link>
              </>
            )}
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
            {navLinks.map((link) => (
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
            <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
              {user ? (
                <>
                  <div className="px-2 py-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Signed in as {user.name || user.email}
                  </div>
                  <Link
                    href="/bookings"
                    onClick={() => setIsMenuOpen(false)}
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Dashboard & Bookings
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setIsMenuOpen(false)}
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted"
                  >
                    <User className="h-4 w-4" />
                    Profile & Settings
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      setIsMenuOpen(false);
                      try {
                        await customerAuthClient.signOut({});
                        window.location.href = '/';
                      } catch {
                        // ignore
                      }
                    }}
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-destructive hover:bg-destructive/10 text-left w-full"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="flex flex-row items-center gap-3">
                  <Link
                    href="/auth/login"
                    onClick={() => setIsMenuOpen(false)}
                    className="flex w-1/2 min-h-[44px] items-center justify-center rounded-md border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                  >
                    {t('nav.signin')}
                  </Link>
                  <Link
                    href="/auth/register"
                    onClick={() => setIsMenuOpen(false)}
                    className="flex w-1/2 min-h-[44px] items-center justify-center rounded-md bg-primary hover:bg-[#d49232] px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-md transition-all hover:shadow-lg"
                  >
                    {t('nav.getStarted')}
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};
