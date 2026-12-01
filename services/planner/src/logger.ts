import { pino, type Logger } from 'pino';
import type { Env } from './env';

/** Structured JSON logs on stdout (Cloud Logging parses them). */
export function createLogger(env: Pick<Env, 'LOG_LEVEL' | 'APP_ENV'>): Logger {
  return pino({
    level: env.LOG_LEVEL,
    base: { service: 'planner', env: env.APP_ENV },
    messageKey: 'message',
    formatters: { level: (label) => ({ severity: label.toUpperCase() }) },
  });
}
