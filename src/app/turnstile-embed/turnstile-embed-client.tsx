'use client';

import Script from 'next/script';
import { useId, useRef } from 'react';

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
    // Injected by react-native-webview at runtime; absent in a normal browser.
    ReactNativeWebView?: {
      postMessage: (message: string) => void;
    };
  }
}

/**
 * Same render pattern as CloudflareTurnstile.tsx (src/components/auth), but
 * posts the token back to the RN WebView host instead of an onVerify prop —
 * this page has no React tree above it to lift a callback through.
 */
export const TurnstileEmbedClient = () => {
  const containerId = useId();
  const widgetId = useRef<string | null>(null);

  const renderWidget = () => {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!siteKey || !window.turnstile) return;
    const container = document.getElementById(containerId);
    if (!container || widgetId.current) return;
    widgetId.current = window.turnstile.render(container, {
      sitekey: siteKey,
      callback: (token) => {
        window.ReactNativeWebView?.postMessage(JSON.stringify({ turnstileToken: token }));
      },
      'error-callback': () => {
        window.ReactNativeWebView?.postMessage(JSON.stringify({ error: 'Verification failed' }));
      },
    });
  };

  return (
    <div
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}
    >
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div id={containerId} data-slot="turnstile-widget" />
    </div>
  );
};
