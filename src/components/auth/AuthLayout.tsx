'use client';

import type { ReactNode } from 'react';
import { LogoIcon } from '@/components/ui/LogoIcon';
import { motion } from 'motion/react';

interface AuthLayoutProps {
  children: ReactNode;
  brandPanel?: ReactNode;
  noBrandPanel?: boolean;
  className?: string;
}

const TrustChip = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => (
  <span className="trust-chip" role="listitem">
    <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gold/10 text-gold">
      {icon}
    </span>
    <span className="font-medium text-sm text-ink">{children}</span>
  </span>
);

/**
 * Asymmetric split layout for customer auth pages.
 * Desktop: brand panel (45%) + form panel (55%) with diagonal motion line.
 * Mobile: stacked — brand content above form card.
 */
export const AuthLayout = ({
  children,
  brandPanel,
  noBrandPanel = false,
  className,
}: AuthLayoutProps) => (
  <div className={`auth-split ${className ?? ''}`}>
    {!noBrandPanel && (
      <aside className="auth-brand-panel" aria-hidden="true">
        <div className="w-full max-w-xs">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <LogoIcon size={56} className="mb-8" />
          </motion.div>
          {brandPanel ?? (
            <>
              <motion.h2
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="font-display text-3xl sm:text-4xl font-light text-cloud mb-4 tracking-tight leading-tight"
              >
                Start your journey
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="text-gold/90 text-lg mb-10 max-w-xs leading-relaxed"
              >
                Verified drivers. GPS-tracked fleet. Transparent pricing in GHS. 24/7 support —
                every kilometre.
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap gap-3"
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
            </>
          )}
        </div>
      </aside>
    )}
    <div className="auth-diagonal" aria-hidden="true">
      <svg className="auth-diagonal-line" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line x1="0" y1="0" x2="100" y2="100" />
      </svg>
    </div>
    <main className="auth-form-panel" role="main">
      <motion.div
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        className="auth-form-card"
      >
        {children}
      </motion.div>
    </main>
  </div>
);
