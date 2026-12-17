import { describe, expect, it } from 'vitest';
import { parseAmount } from './parse-amount';

describe('parseAmount', () => {
  it('parses decimal text in token units', () => {
    expect(parseAmount('1.5', 6)).toBe(1_500_000n);
    expect(parseAmount('.5', 6)).toBe(500_000n);
    expect(parseAmount('2.', 6)).toBe(2_000_000n);
  });

  it('accepts a decimal comma and ignores spaces', () => {
    expect(parseAmount('0,5', 6)).toBe(parseAmount('0.5', 6));
    expect(parseAmount(' 1 000,25 ', 6)).toBe(1_000_250_000n);
  });

  it('returns undefined for empty text', () => {
    expect(parseAmount('', 6)).toBeUndefined();
    expect(parseAmount('  ', 6)).toBeUndefined();
  });

  it('reports invalid text', () => {
    expect(parseAmount('abc', 6)).toBe('invalid');
    expect(parseAmount('.', 6)).toBe('invalid');
    expect(parseAmount('1.2.3', 6)).toBe('invalid');
    expect(parseAmount('1,000.5', 6)).toBe('invalid');
    expect(parseAmount('-1', 6)).toBe('invalid');
  });

  it('reports more decimals than the token has as invalid', () => {
    expect(parseAmount('1.1234567', 6)).toBe('invalid');
  });
});
