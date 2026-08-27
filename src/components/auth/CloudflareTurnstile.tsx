'use client';

import Script from 'next/script';
import { useId, useRef } from 'react';

/**
 * Cloudflare Turnstile widget — IMPLEMENT.md §12. No official React
 * wrapper is bundled with the stack chosen in IMPLEMENT.md, so this loads
 * Cloudflare's own script directly (next/script) and renders into a
 * ref'd div, which is the pattern Cloudflare's own docs recommend for
 * frameworks without a dedicated SDK.
 */
declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          'error-callback'?: () => void;
        },
      ) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

export const CloudflareTurnstile = ({ onVerify }: { onVerify: (token: string) => void }) => {
  const containerId = useId();
  const widgetId = useRef<string | null>(null);

  const renderWidget = () => {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!siteKey || !window.turnstile) return;
    const container = document.getElementById(containerId);
    if (!container || widgetId.current) return;
    widgetId.current = window.turnstile.render(container, {
      sitekey: siteKey,
      callback: onVerify,
    });
  };

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div id={containerId} data-slot="turnstile-widget" />
    </>
  );
};
