/** Where signed-in users land. */
export const HOME_PATH = '/inicio';
export const SIGN_IN_PATH = '/acceso';
export const NEW_PASSWORD_PATH = '/acceso/nueva-contrasena';

// Pages reachable without a session. Anything else requires one (fail closed).
const PUBLIC_PATHS = new Set([
  '/',
  SIGN_IN_PATH,
  '/acceso/recuperar',
  '/auth/confirm',
  '/diseno',
  '/api/health',
  '/manifest.webmanifest',
  '/robots.txt',
]);
const PUBLIC_PREFIXES = ['/pwa-icon/'];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

const ORIGIN = 'http://li.invalid';

/**
 * Validates a post-login destination: only same-site paths (no `//host`, no `\`, no
 * schemes). Sign-in pages fall back to the home page to avoid loops.
 */
export function safeNextPath(raw: string | null | undefined, fallback: string = HOME_PATH): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback;
  let url: URL;
  try {
    url = new URL(raw, ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== ORIGIN) return fallback;
  if (url.pathname === SIGN_IN_PATH || url.pathname === '/acceso/recuperar') return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Sign-in URL that returns to `next` afterwards. */
export function signInPathFor(next: string): string {
  const target = safeNextPath(next, '');
  if (!target || target === HOME_PATH) return SIGN_IN_PATH;
  return `${SIGN_IN_PATH}?siguiente=${encodeURIComponent(target)}`;
}
