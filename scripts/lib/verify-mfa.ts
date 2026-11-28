import { createHmac } from 'node:crypto';
import type { HttpClient } from './verify-http';

export function createTotp(base32Secret: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = base32Secret
    .replace(/=+$/, '')
    .split('')
    .map((char) => alphabet.indexOf(char).toString(2).padStart(5, '0'))
    .join('');
  const bytes = (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2));

  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 0xf;
  const code =
    (((digest[offset] & 0x7f) << 24) |
      (digest[offset + 1] << 16) |
      (digest[offset + 2] << 8) |
      digest[offset + 3]) %
    1_000_000;
  return String(code).padStart(6, '0');
}

export async function enrollMfa(client: HttpClient, password: string) {
  const enable = await client.call('/api/auth/staff/two-factor/enable', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
  if (enable.status !== 200) throw new Error(`MFA enable failed: ${enable.status}`);
  const { totpURI } = (await enable.json()) as { totpURI: string };
  const secret = /secret=([A-Z2-7]+)/i.exec(totpURI)?.[1] ?? '';
  if (!secret) throw new Error('No TOTP secret in response');

  const verify = await client.call('/api/auth/staff/two-factor/verify-totp', {
    method: 'POST',
    body: JSON.stringify({ code: createTotp(secret) }),
  });
  if (verify.status !== 200) throw new Error(`TOTP verify failed: ${verify.status}`);
}
