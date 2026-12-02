import type { z } from '@li/shared';

/** State returned by server actions to their forms (useActionState). */
export interface FormState {
  /** Message for the whole form (Spanish, says how to fix it). */
  error?: string;
  /** First message per field. */
  fieldErrors?: Partial<Record<string, string>>;
  /** Values to keep in the form after an error (never passwords). */
  values?: Record<string, string | string[]>;
  success?: string;
}

export const INITIAL_FORM_STATE: FormState = {};

/** First Zod issue per top-level field. */
export function fieldErrorsFrom(error: z.ZodError): Partial<Record<string, string>> {
  const out: Partial<Record<string, string>> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_form');
    out[key] ??= issue.message;
  }
  return out;
}

/** FormData → plain object of strings (files ignored). */
export function formValues(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string' && !key.startsWith('$ACTION')) out[key] = value;
  }
  return out;
}
