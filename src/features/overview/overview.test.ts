import { describe, expect, it } from 'vitest';
import { activeGates, formatAmount } from './overview';

describe('formatAmount', () => {
  it('adds thousands separators and caps an 18-decimal value at 6 fraction digits', () => {
    expect(formatAmount(1234567891234567890123n, 18)).toBe('1,234.567891');
  });

  it('drops trailing zeros', () => {
    expect(formatAmount(1_000_000_000_000n, 6)).toBe('1,000,000');
  });
});

describe('activeGates', () => {
  it('lists each closed reason once with the actions it blocks', () => {
    const locked = { kind: 'locked', unlockTime: 1_800_014_400n } as const;
    expect(
      activeGates({
        deposit: { kind: 'not-whitelisted' },
        withdraw: locked,
        redeem: locked,
        request: null,
        claim: null,
      }),
    ).toEqual([
      { reason: { kind: 'not-whitelisted' }, actions: ['deposit'] },
      { reason: locked, actions: ['withdraw', 'redeem'] },
    ]);
  });
});
