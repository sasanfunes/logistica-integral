/** Text of a database value that may be a string or a number; anything else is ''. */
export function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  return '';
}

export function isBlank(value: unknown): value is null | undefined | '' {
  return value === null || value === undefined || value === '';
}
