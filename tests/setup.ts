/**
 * Global test setup — one file, applied to every test in the suite.
 *
 * **What this does.** It wraps `globalThis.fetch` so that a request to a
 * real third-party host never leaves the machine during a test run. The
 * request is rejected with a message naming the URL that was blocked.
 *
 * **Why.** The notification suite deliberately makes providers fail — a
 * push that is rejected, a device token Expo has never heard of, a
 * provider that is down. Those failures are the point of those tests,
 * and they used to be produced by pointing the code at the live Expo
 * push service, the live Resend endpoint, the live Africa's Talking
 * endpoint, or whatever the developer's `.env.local` happened to name.
 * That is a slow test (a real TLS handshake to a real data centre), a
 * flaky one (the network is not part of the test), and — the part that
 * actually matters — a **real outbound request carrying real
 * credentials**. `PUSH_NOTIFICATION_KEY`, `PAYSTACK_SECRET_KEY` and the
 * notification provider keys are all present in this repository's `.env`
 * files, so an unmocked provider call in a test sends them to a real
 * vendor endpoint with a real message body attached.
 *
 * **Why not simply mock the providers.** Because the mock would have to
 * be written for each one, and each provider's mock would live in the
 * test that needed it — which is exactly how the Expo push path ended
 * up making real network calls in the first place. Guarding `fetch`
 * once, at the boundary, covers every provider at once: Expo, Resend,
 * SendGrid, Africa's Talking, Arkesel, Paystack, Smile ID, Cartrack,
 * Tramigo, Stripe, Turnstile and the AI gateway. A new provider added
 * tomorrow is covered without anyone remembering to do anything.
 *
 * **What is still allowed.**
 *
 *  - **Relative URLs** (`/api/support/chat`) — these are the app's own
 *    routes, not a third party, and a test that renders a component
 *    which fetches one should get the same failure it would get in a
 *    browser with no server behind it.
 *  - **Loopback hosts** (`localhost`, `127.0.0.1`, `[::1]`) — a test
 *    that deliberately starts a local server and talks to it is doing
 *    something legitimate, and blocking it would be gratuitous.
 *  - **A fetch the test stubbed itself.** `vi.stubGlobal('fetch', …)`
 *    replaces this wrapper outright for the duration of the test, so an
 *    explicit mock always wins. `vi.unstubAllGlobals()` restores this
 *    wrapper, because this wrapper is what was in place when the stub
 *    was registered.
 *
 * **Why it rejects rather than returning a fake response.** A fake
 * `200 { status: 'ok' }` would let a test believe a push had been
 * delivered when no message had left the machine — a false pass, and
 * the most expensive kind of test bug. A rejection is loud and says
 * exactly what was wrong.
 */

/** Marker so a second install (setup files can run more than once) is a no-op. */
const GUARD_MARKER = Symbol.for('cit.car-rentals.test.fetch-guard');

type GuardedFetch = typeof globalThis.fetch;

const isLoopbackHost = (hostname: string): boolean =>
  hostname === 'localhost' ||
  hostname === '127.0.0.1' ||
  hostname === '::1' ||
  hostname === '[::1]';

/**
 * The URL a fetch was aimed at, as a string. `fetch` accepts a string,
 * a `URL`, or a `Request`; all three have to be read out before the
 * host can be checked.
 */
const readRequestUrl = (input: RequestInfo | URL): string => {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return (input as Request).url;
};

const installFetchGuard = (): void => {
  const globals = globalThis as typeof globalThis & { [GUARD_MARKER]?: boolean };
  if (globals[GUARD_MARKER]) return;

  const originalFetch: GuardedFetch | undefined = globalThis.fetch;

  const guardedFetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = readRequestUrl(input);

    let parsed: URL | null = null;
    try {
      parsed = new URL(url);
    } catch {
      // Not an absolute URL — a relative path against the app's own
      // routes. Not a third party; let `fetch` deal with it.
      parsed = null;
    }

    if (parsed === null || isLoopbackHost(parsed.hostname)) {
      if (!originalFetch) {
        throw new Error('fetch is not available in this test environment');
      }
      return originalFetch(input, init);
    }

    throw new Error(
      `Blocked an outbound network request to ${url} during a test run. ` +
        "Stub the call with `vi.stubGlobal('fetch', …)` if the test needs to " +
        'exercise a specific provider, or use a loopback URL if it needs a local server.',
    );
  }) as GuardedFetch;

  globalThis.fetch = guardedFetch;
  globals[GUARD_MARKER] = true;
};

installFetchGuard();

export {};
