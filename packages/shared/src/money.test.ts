import { describe, expect, it } from 'vitest';
import { formatMoney, moneyAmountSchema } from './money';

describe('money', () => {
  it('accepts numeric(14,2) strings only', () => {
    expect(moneyAmountSchema.safeParse('1234.50').success).toBe(true);
    expect(moneyAmountSchema.safeParse('1234.505').success).toBe(false);
    expect(moneyAmountSchema.safeParse('1e3').success).toBe(false);
  });

  it('formats HNL for Honduras', () => {
    expect(formatMoney({ amount: '1234.5', currency: 'HNL' })).toMatch(/1,234\.50/);
  });
});
