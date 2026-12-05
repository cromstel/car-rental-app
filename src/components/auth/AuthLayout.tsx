'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { motion } from 'motion/react';

interface AuthLayoutProps {
  children: ReactNode;
  brandPanel?: ReactNode;
  noBrandPanel?: boolean;
  className?: string;
  formCardClassName?: string;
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
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle theme"
      className="fixed top-6 right-6 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-background/90 backdrop-blur-md border border-border shadow-2xl hover:bg-muted transition-all duration-200 text-foreground hover:scale-110"
    >
      {theme === 'dark' ? (
        <Sun className="h-5 w-5 text-gold" />
      ) : (
        <Moon className="h-5 w-5 text-ink" />
      )}
    </button>
  );
};

const AuthLogo = () => {
  const { theme } = useTheme();
  const logoSrc =
    theme === 'dark' ? '/assets/logo/app_logo_dark.avif' : '/assets/logo/app_logo_light.avif';
  return (
    <Link href="/" className="flex flex-col items-center gap-1 group">
      <Image
        src={logoSrc}
        alt="CIT Car Rentals"
        width={120}
        height={32}
        priority
        className="w-auto h-[32px] sm:h-[40px]"
      />
      <span className="font-display text-[10px] sm:text-xs font-semibold uppercase tracking-widest text-muted-foreground group-hover:text-foreground transition-colors">
        CIT Car Rentals Africa
      </span>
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
}: AuthLayoutProps) => (
  <div className={`auth-split ${className ?? ''}`}>
    <ThemeToggle />
    {!noBrandPanel && (
      <aside className="auth-brand-panel" aria-hidden="true">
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
                className="text-gold/90 text-base sm:text-lg leading-relaxed max-w-md"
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
          &copy; {new Date().getFullYear()} CIT Car Rentals. All rights reserved.
        </div>
      </aside>
    )}
    <div className="auth-diagonal" aria-hidden="true">
      <svg className="auth-diagonal-line" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line x1="0" y1="0" x2="100" y2="100" />
      </svg>
    </div>
    <main className={`auth-form-panel ${noBrandPanel ? '!w-full' : ''}`} role="main">
      <motion.div
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        className={`auth-form-card ${formCardClassName}`}
      >
        <div className="sticky top-0 bg-card/95 backdrop-blur-md z-20 mb-6 pb-4 border-b border-border/60 flex items-center justify-center pt-2">
          <AuthLogo />
        </div>
        {children}
      </motion.div>
    </main>
  </div>
);
