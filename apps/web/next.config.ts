import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Internal workspace packages are shipped as TypeScript source.
  transpilePackages: ['@li/shared'],
  // Always inlined (empty when unset) so code behind `if (process.env.NEXT_PUBLIC_SENTRY_DSN)`
  // is removed at build time and Sentry never reaches the bundles without a DSN.
  env: { NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN ?? '' },
  // Screens moved into the administration panel (old links keep working).
  redirects() {
    return Promise.resolve([
      { source: '/catalogos/:path*', destination: '/administracion/:path*', permanent: false },
      { source: '/configuracion/:path*', destination: '/administracion/:path*', permanent: false },
    ]);
  },
  headers() {
    return Promise.resolve([{ source: '/:path*', headers: securityHeaders }]);
  },
};

// Sentry is wired in only when a DSN exists at build time (D-003: no account yet). Without
// it the build skips the SDK entirely, which keeps functions small and cold starts short.
const sentryEnabled = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);

export default sentryEnabled
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: !process.env.CI,
      telemetry: false,
      // No tunnel endpoint (less public surface).
      tunnelRoute: false,
      sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
    })
  : nextConfig;
