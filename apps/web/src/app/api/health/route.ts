export const dynamic = 'force-dynamic';

/** Liveness probe used by deploy checks and the Playwright web server. */
export function GET(): Response {
  return Response.json({ status: 'ok', service: 'web', time: new Date().toISOString() });
}
