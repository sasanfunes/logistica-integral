/**
 * Privacy-first data collection for Sentry v11 `init({ dataCollection })` (SPEC §11.12).
 * Sentry's defaults collect headers, cookies, bodies, user info and stack variables;
 * receivers' and drivers' personal data must never be sent to a third party, so
 * every app (web, planner, driver) disables all of it. Plain object: no Sentry types here.
 */
export const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [] as never[],
  urlQueryParams: false,
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
};
