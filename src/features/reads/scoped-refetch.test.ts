import { describe, expect, it } from 'vitest';
import { isScopedQuery } from './scoped-refetch';

const VAULT = '0x45aa96f0b3188D47a1DaFdbefCE1db6B37f58216';
const ACCOUNT = '0x1111111111111111111111111111111111111111';
const OTHER = '0x2222222222222222222222222222222222222222';
const scope = { chainId: 8453, addresses: [VAULT, ACCOUNT] };

describe('isScopedQuery', () => {
  it('example: a readContracts batch on the vault', () => {
    const key = [
      'readContracts',
      {
        contracts: [
          { address: VAULT, functionName: 'totalAssets', chainId: 8453 },
        ],
      },
    ];
    expect(isScopedQuery(key, scope)).toBe(true);
  });

  it('matches the account in a call argument, any letter case', () => {
    const key = [
      'readContract',
      {
        address: OTHER,
        functionName: 'balanceOf',
        args: [ACCOUNT.toUpperCase().replace('0X', '0x')],
        chainId: 8453,
      },
    ];
    expect(isScopedQuery(key, scope)).toBe(true);
  });

  it('skips another vault on the same chain', () => {
    const key = ['readContract', { address: OTHER, chainId: 8453 }];
    expect(isScopedQuery(key, scope)).toBe(false);
  });

  it('skips the same vault address on another chain', () => {
    const key = ['readContract', { address: VAULT, chainId: 1 }];
    expect(isScopedQuery(key, scope)).toBe(false);
  });

  it('skips a key with no chain', () => {
    expect(isScopedQuery(['custom', VAULT], scope)).toBe(false);
  });
});
