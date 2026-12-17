import { describe, expect, it } from 'vitest';
import { isWrongNetwork } from './is-wrong-network';

describe('isWrongNetwork', () => {
  it('is false while disconnected', () => {
    expect(isWrongNetwork(false, undefined, 8453)).toBe(false);
  });

  it('is false when the wallet is on the vault chain', () => {
    expect(isWrongNetwork(true, 8453, 8453)).toBe(false);
  });

  it('is true when the wallet is on another chain', () => {
    expect(isWrongNetwork(true, 1, 8453)).toBe(true);
  });
});
