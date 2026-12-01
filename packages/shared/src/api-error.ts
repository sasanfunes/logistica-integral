import { z } from './zod';

/**
 * Uniform error envelope for every public API (SPEC §8):
 * `{ "error": { "code", "message", "details" } }`.
 * `code` is a stable machine-readable identifier (English, snake_case);
 * `message` is human-readable Spanish for the user of the calling system.
 */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string().regex(/^[a-z][a-z0-9_]*$/),
    message: z.string().min(1),
    details: z.unknown().optional(),
  }),
});

export type ApiError = z.infer<typeof apiErrorSchema>;

export function apiError(code: string, message: string, details?: unknown): ApiError {
  return apiErrorSchema.parse({
    error: details === undefined ? { code, message } : { code, message, details },
  });
}
