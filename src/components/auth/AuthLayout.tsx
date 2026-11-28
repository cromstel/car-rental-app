'use client';

import type { ReactNode } from 'react';
import { LogoIcon } from '@/components/ui/LogoIcon';

interface AuthLayoutProps {
  children: ReactNode;
  brandPanel?: ReactNode;
  noBrandPanel?: boolean;
  className?: string;
}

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
}: AuthLayoutProps) => {
  return (
    <div className={`auth-split ${className ?? ''}`}>
      {!noBrandPanel && (
        <aside className="auth-brand-panel" aria-hidden="true">
          <div className="w-full max-w-xs">
            <LogoIcon size={48} className="mb-6" />
            {brandPanel ?? (
              <>
                <h2 className="font-display text-3xl font-light text-cloud mb-4 tracking-tight">
                  Start your journey
                </h2>
                <p className="text-gold/80 text-lg mb-8 max-w-xs leading-relaxed">
                  Verified drivers. GPS-tracked fleet. Transparent pricing in GHS.
                  24/7 support — every kilometre.
                </p>
                <div className="flex flex-wrap gap-3" role="list" aria-label="Trust signals">
                  <span className="trust-chip" role="listitem">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    Verified drivers
                  </span>
                  <span className="trust-chip" role="listitem">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                    </svg>
                    GPS-tracked fleet
                  </span>
                  <span className="trust-chip" role="listitem">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M21 12c0 1.25-1.13 2.27-2.5 2.27" />
                      <path d="M3 12c0 1.25 1.13 2.27 2.5 2.27" />
                      <path d="M7 12h10" />
                      <path d="M12 2a10 10 0 0 0-10 10c0 2.76 1.12 5.26 2.9 7.1" />
                    </svg>
                    24/7 support
                  </span>
                </div>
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
        <div className="auth-form-card">{children}</div>
      </main>
    </div>
  );
};