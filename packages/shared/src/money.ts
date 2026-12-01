import { z } from './zod';

/** ISO 4217 currency code; the currency comes from the country (HNL for Honduras). */
export const currencyCodeSchema = z
  .string()
  .regex(/^[A-Z]{3}$/, { message: 'Código de moneda inválido (ISO 4217, ej. HNL).' });

/**
 * Monetary amount as a decimal string matching Postgres numeric(14,2).
 * Strings avoid binary floating-point errors when moving money across boundaries.
 */
export const moneyAmountSchema = z.string().regex(/^-?\d{1,12}(\.\d{1,2})?$/, {
  message: 'Monto inválido: máximo 12 dígitos enteros y 2 decimales.',
});

export const moneySchema = z.object({
  amount: moneyAmountSchema,
  currency: currencyCodeSchema,
});

export type Money = z.infer<typeof moneySchema>;

/**
 * Display only (never for arithmetic). Design system format: symbol, thousands with comma,
 * decimals with point and the ISO code — "L 24,580.00 HNL".
 */
export function formatMoney(money: Money, locale = 'es-HN'): string {
  const { amount, currency } = moneySchema.parse(money);
  const formatted = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
  return `${formatted}\u00a0${currency}`; // non-breaking: never split amount and code
}
