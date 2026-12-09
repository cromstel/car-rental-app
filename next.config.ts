import type { NextConfig } from 'next';

/**
 * Hardening headers — sent on every non-asset response. HSTS only applies
 * in production (browsers ignore it over plain http, so it is harmless in
 * dev but pointless noise). CSP is deliberately absent here: this app
 * ships a CSP through metadata per-route where needed instead of a
 * blunt site-wide policy (see src/app/layout.tsx if one is added).
 */
const SECURITY_HEADERS = [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'origin-when-cross-origin' },
  // `self` (not `()`) for camera and geolocation — both are load-bearing
  // features here, and `()` denies them to this origin too, not just to
  // third parties: camera drives the Smile ID KYC capture flow
  // (components/verification/smile-id-capture.tsx — selfie, liveness and
  // document capture), and geolocation drives the SOS panel's
  // `getCurrentPosition` call (components/safety/SosPanel.tsx). Microphone
  // stays fully denied — nothing in the app records audio.
  {
    key: 'Permissions-Policy',
    value: 'camera=(self), microphone=(), geolocation=(self)',
  },
];

const nextConfig: NextConfig = {
  // Don't advertise the server framework (x-powered-by).
  poweredByHeader: false,

  typescript: {
    ignoreBuildErrors: true,
  },

  // sharp is a native Node module used by the server-side image pipeline
  // (src/lib/image) — keep it out of the Server Components bundle and let
  // Next `require` it natively.
  serverExternalPackages: ['sharp'],

  images: {
    qualities: [75, 95, 100],
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '3030',
        pathname: '/assets/images/**',
      },
      {
        protocol: 'http',
        hostname: '192.168.*.*',
        port: '3030',
        pathname: '/assets/images/**',
      },
      {
        protocol: 'https',
        hostname: 'cit-carrentals.africa.storage.googleapis.com',
        pathname: '/**',
      },
    ],
  },

  allowedDevOrigins: [
    '192.168.*.*',
    '10.*.*.*',
    '172.16.*.*',
    '172.17.*.*',
    '172.18.*.*',
    '172.19.*.*',
    '172.20.*.*',
    '172.21.*.*',
    '172.22.*.*',
    '172.23.*.*',
    '172.24.*.*',
    '172.25.*.*',
    '172.26.*.*',
    '172.27.*.*',
    '172.28.*.*',
    '172.29.*.*',
    '172.30.*.*',
    '172.31.*.*',
  ],

  async headers() {
    const headers =
      process.env.NODE_ENV === 'production'
        ? [
            {
              key: 'Strict-Transport-Security',
              value: 'max-age=63072000; includeSubDomains; preload',
            },
            ...SECURITY_HEADERS,
          ]
        : SECURITY_HEADERS;

    return [{ source: '/:path*', headers }];
  },
};

export default nextConfig;
