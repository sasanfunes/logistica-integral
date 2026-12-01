#!/usr/bin/env node
// Fails if any client app (web or driver) references a privileged Supabase key.
// Security rule (SPEC §11.2): the secret/service_role key lives only in Edge Functions
// and server-side services, never in apps/web or apps/driver.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOTS = ['apps/web', 'apps/driver'];
const SKIP_DIRS = new Set([
  'node_modules',
  '.next',
  '.expo',
  '.turbo',
  'dist',
  'coverage',
  'android',
  'ios',
]);
const EXTENSIONS = /\.(ts|tsx|js|jsx|mjs|cjs|json|env|example)$/;
const FORBIDDEN = /(service_role|SERVICE_ROLE|SUPABASE_SECRET_KEY|sb_secret_)/;

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  let out = [];
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out = out.concat(walk(full));
    else if (EXTENSIONS.test(name) || name.startsWith('.env')) out.push(full);
  }
  return out;
}

const violations = [];
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (FORBIDDEN.test(line)) violations.push(`${relative('.', file)}:${i + 1}: ${line.trim()}`);
    });
  }
}

if (violations.length > 0) {
  console.error('Privileged Supabase key referenced in a client app (forbidden by SPEC §11.2):');
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}
console.warn(`check-client-secrets: OK (${ROOTS.join(', ')})`);
