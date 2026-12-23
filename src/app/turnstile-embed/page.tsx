import { TurnstileEmbedClient } from './turnstile-embed-client';

export const metadata = { title: 'Verifying…' };

/**
 * Standalone Turnstile page for the mobile app's registration WebView.
 * Cloudflare Turnstile has no React Native SDK and validates the
 * requesting page's *origin* against the site key's configured hostnames
 * — an inline/local WebView HTML string (origin `about:blank`) can never
 * pass, so this is a real page on this app's own verified domain, opened
 * inside a `react-native-webview` <WebView>. The token is handed back to
 * the app via `window.ReactNativeWebView.postMessage`, never touching this
 * app's own backend — `POST /api/customers/register` verifies it exactly
 * as it already does for the web registration form.
 */
function TurnstileEmbedPage() {
  return <TurnstileEmbedClient />
}

export default TurnstileEmbedPage;
