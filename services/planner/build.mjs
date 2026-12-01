// Bundles the service with esbuild. Internal workspace packages (@li/*) ship as
// TypeScript source, so they — and the libraries they use — are bundled in. The
// service's own npm dependencies stay external and are installed as production
// node_modules in the image (`pnpm deploy`), which keeps Sentry/OpenTelemetry
// auto-instrumentation working.
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const external = Object.keys(pkg.dependencies ?? {}).filter((name) => !name.startsWith('@li/'));

await build({
  entryPoints: ['src/main.ts'],
  outfile: 'dist/main.js',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  legalComments: 'none',
  // Matches the package and its subpaths (e.g. "@sentry/node", "hono/logger").
  external: external.flatMap((name) => [name, `${name}/*`]),
});
console.warn(`planner: built dist/main.js (external: ${external.join(', ')})`);
