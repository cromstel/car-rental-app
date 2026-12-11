'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Sun, Moon, Sparkles } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { motion } from 'motion/react';

interface AuthLayoutProps {
  children: ReactNode;
  brandPanel?: ReactNode;
  noBrandPanel?: boolean;
  className?: string;
  formCardClassName?: string;
  footer?: ReactNode;
}

const TrustChip = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => (
  <span className="trust-chip" role="listitem">
    <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gold/10 text-gold">
      {icon}
    </span>
    <span className="font-medium text-sm text-cloud">{children}</span>
  </span>
);

const ThemeToggle = () => {
  const { theme, toggleTheme, mounted } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle theme"
      className="fixed top-6 right-6 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-background/90 backdrop-blur-md border border-border shadow-2xl hover:bg-muted transition-all duration-200 text-foreground hover:scale-110"
      suppressHydrationWarning
    >
      {!mounted || theme === 'light' ? (
        <Moon className="h-5 w-5 text-ink" />
      ) : (
        <Sun className="h-5 w-5 text-gold" />
      )}
    </button>
  );
};

const AuthLogo = () => {
  const { theme, mounted } = useTheme();

  const logoSrc =
    !mounted || theme === 'light'
      ? '/assets/logo/citg-light-theme-app-logo.webp'
      : '/assets/logo/citg-dark-theme-app-logo.webp';
  return (
    <Link href="/" className="flex flex-col items-center gap-1 group">
      <Image
        src={logoSrc}
        alt="CIT Car Rentals"
        width={140}
        height={40}
        priority
        style={{ width: 'auto', height: 'auto' }}
        className="w-auto h-[32px] sm:h-[40px]"
        suppressHydrationWarning
      />
    </Link>
  );
};

/**
 * Asymmetric split layout for customer auth pages.
 * Desktop: sticky brand panel (45%) + form panel (55%) with diagonal motion line.
 * Mobile: stacked — brand content above form card.
 * Logo and app name on form card responsive across all screen sizes and theme-aware.
 */
export const AuthLayout = ({
  children,
  brandPanel,
  noBrandPanel = false,
  className,
  formCardClassName = 'max-w-md',
  footer,
}: AuthLayoutProps) => {
  const containerClass = `h-screen w-full overflow-hidden flex flex-col lg:flex-row relative text-foreground ${className ?? ''}`;
  const formPanelClass = `flex-1 flex w-full h-screen px-4 py-0 relative z-20 items-center justify-center overflow-hidden ${noBrandPanel ? 'flex-col justify-between' : ''}`;
  const wrapperClass = `w-full max-w-2xl flex flex-col items-center mx-auto px-4 py-2`;

  return (
    <div className={containerClass}>
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <Image
          src="/assets/images/hero-banners/citgroup-authen-bg.webp"
          alt="Authentication background"
          fill
          priority
          quality={100}
          sizes="100vw"
          className="object-cover object-center w-full h-full"
        />
      </div>
      <ThemeToggle />
      {!noBrandPanel && (
        <aside className="hidden lg:flex w-[45%] px-12 py-16 text-cloud sticky top-0 h-screen flex-col justify-between overflow-hidden z-10" aria-hidden="true" suppressHydrationWarning>
          <div className="w-full max-w-md space-y-12 my-auto">
            {brandPanel ?? (
              <div className="space-y-8">
                <motion.h2
                  initial={{ opacity: 0, x: -30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                  className="font-display text-3xl sm:text-4xl font-light text-cloud tracking-tight leading-tight"
                >
                  Start your journey across Africa
                </motion.h2>
                <motion.p
                  initial={{ opacity: 0, x: -30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="text-foreground dark:text-gold/90 text-base sm:text-lg leading-relaxed max-w-md p-4 rounded-xl bg-card/90 dark:bg-ink/70 border border-border dark:border-gold/20 shadow-lg backdrop-blur-sm transition-colors duration-200"
                >
                  Verified drivers. GPS-tracked fleet. Transparent pricing in GHS. 24/7 support —
                  every kilometre of the way.
                </motion.p>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-wrap gap-3 pt-2"
                  role="list"
                  aria-label="Trust signals"
                >
                  <TrustChip
                    icon={
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      </svg>
                    }
                  >
                    Verified drivers
                  </TrustChip>
                  <TrustChip
                    icon={
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                      </svg>
                    }
                  >
                    GPS-tracked fleet
                  </TrustChip>
                  <TrustChip
                    icon={
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M21 12c0 1.25-1.13 2.27-2.5 2.27" />
                        <path d="M3 12c0 1.25 1.13 2.27 2.5 2.27" />
                        <path d="M7 12h10" />
                        <path d="M12 2a10 10 0 0 0-10 10c0 2.76 1.12 5.26 2.9 7.1" />
                      </svg>
                    }
                  >
                    24/7 support
                  </TrustChip>
                </motion.div>
              </div>
            )}
          </div>
          <div className="text-xs text-muted-foreground pt-8 border-t border-white/10">
            &copy; {new Date().getFullYear()} CIT Car Rental Service. All rights reserved.
          </div>
        </aside>
      )}
      <main className={formPanelClass} role="main">
        <div className={wrapperClass}>
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className={`auth-form-card ${formCardClassName} w-full relative overflow-hidden my-auto`}
          >
            <div className="absolute top-0 right-0 z-40 hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-l-xl bg-gold dark:bg-gold text-ink font-semibold shadow-md border-l border-b border-gold-light/40">
              <Sparkles className="w-3 h-3 text-ink shrink-0" />
              <span className="font-display text-[10px] sm:text-xs uppercase tracking-wider text-ink whitespace-nowrap">
                CIT Car Rental Service
              </span>
            </div>
            <div className="relative mb-6 pb-4 border-b border-border/60 flex items-center justify-center pt-2 lg:sticky lg:top-0 lg:bg-card/95 lg:backdrop-blur-md lg:z-20">
              <AuthLogo />
            </div>
            {children}
          </motion.div>
        </div>
        {footer && (
          <div className="w-full p-6 sm:p-8 flex justify-end sticky bottom-0 z-20 bg-background/80 backdrop-blur-md border-t border-border/40">
            <div className="max-w-md w-full flex justify-end">{footer}</div>
          </div>
        )}
      </main>
    </div>
  );
};
