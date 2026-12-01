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
  headers() {
    return Promise.resolve([{ source: '/:path*', headers: securityHeaders }]);
  },
};

// Sentry stays inert without a DSN; source maps upload only when SENTRY_AUTH_TOKEN is set.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  // No tunnel endpoint until Sentry is configured (less public surface).
  tunnelRoute: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});
