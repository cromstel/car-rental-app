import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The network guard — `tests/setup.ts`.
 *
 * A test must never send a real request to a third party. The
 * notification suite deliberately makes providers fail, and the
 * providers in question are real: this repository's `.env` files carry
 * live-shaped credentials for Expo, Paystack, Resend, Africa's Talking
 * and the GPS vendors, and a provider call that is not mocked sends
 * those credentials — with a real message body attached — to a real
 * endpoint.
 *
 * The guard lives at the `fetch` boundary rather than in each provider,
 * so it covers every provider at once: Expo, Resend, SendGrid, Africa's
 * Talking, Arkesel, Paystack, Smile ID, Cartrack, Tramigo, Stripe,
 * Turnstile and the AI gateway. A provider added tomorrow is covered
 * without anyone remembering to do anything.
 */

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the test network guard', () => {
  it('blocks a request to a third-party host', async () => {
    await expect(globalThis.fetch('https://exp.host/--/api/v2/push/send')).rejects.toThrow(
      /Blocked an outbound network request/,
    );
  });

  it('names the URL it blocked, so the failure says what to mock', async () => {
    await expect(
      globalThis.fetch('https://api.paystack.co/transaction/initialize'),
    ).rejects.toThrow(/api\.paystack\.co/);
  });

  it('blocks the push endpoint specifically — the one this suite reaches for', async () => {
    // The Expo push service is the endpoint the notification tests
    // would otherwise hit while "testing" a failing provider.
    await expect(
      globalThis.fetch('https://exp.host/--/api/v2/push/send', { method: 'POST' }),
    ).rejects.toThrow(/Blocked an outbound network request/);
  });

  it('lets a fetch the test stubbed itself win', async () => {
    // An explicit mock is always the more specific intent, so it must
    // take precedence over the blanket guard.
    const stub = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [{ status: 'ok', id: 'tkt_1' }] }),
    });
    vi.stubGlobal('fetch', stub);

    await globalThis.fetch('https://exp.host/--/api/v2/push/send', { method: 'POST' });

    expect(stub).toHaveBeenCalledTimes(1);
  });

  it('restores the guard once the test un-stubs its own mock', async () => {
    // `vi.unstubAllGlobals()` puts back whatever was in place when the
    // stub was registered — which is the guard, not the original
    // network-fetching implementation.
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
    vi.unstubAllGlobals();

    await expect(globalThis.fetch('https://exp.host/--/api/v2/push/send')).rejects.toThrow(
      /Blocked an outbound network request/,
    );
  });

  it('does not block a loopback address', async () => {
    // A test that deliberately starts a local server and talks to it is
    // doing something legitimate. No server is listening here, so the
    // request fails at the connection — but it must fail on the
    // connection, not on the guard.
    let message = '';
    try {
      await globalThis.fetch('http://127.0.0.1:1/nothing-here');
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).not.toMatch(/Blocked an outbound network request/);
  });

  it('does not block a relative URL', async () => {
    // A relative URL is the app's own route, not a third party.
    let message = '';
    try {
      await globalThis.fetch('/api/support/chat');
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).not.toMatch(/Blocked an outbound network request/);
  });
});
