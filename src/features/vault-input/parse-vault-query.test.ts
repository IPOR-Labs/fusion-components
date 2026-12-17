import { describe, expect, it } from 'vitest';
import { parseVaultQuery } from './parse-vault-query';

const VAULT = '0x45aa96f0b3188D47a1DaFdbefCE1db6B37f58216';

describe('parseVaultQuery', () => {
  it('example: a supported chain and a valid address', () => {
    expect(parseVaultQuery(`?chain=8453&vault=${VAULT}`)).toEqual({
      status: 'ok',
      chainId: 8453,
      address: VAULT,
    });
  });

  it('checksums a lowercase address', () => {
    expect(
      parseVaultQuery(`?chain=1&vault=${VAULT.toLowerCase()}`),
    ).toMatchObject({ status: 'ok', address: VAULT });
  });

  it('is empty when neither parameter is set', () => {
    expect(parseVaultQuery('')).toEqual({ status: 'empty' });
  });

  it('rejects a bad address', () => {
    expect(parseVaultQuery('?chain=1&vault=0x1234')).toEqual({
      status: 'invalid',
      message: '0x1234 is not a valid address.',
    });
  });

  it('rejects a missing address', () => {
    expect(parseVaultQuery('?chain=1')).toEqual({
      status: 'invalid',
      message: 'Enter the vault address.',
    });
  });

  it('rejects an unsupported chain', () => {
    expect(parseVaultQuery(`?chain=56&vault=${VAULT}`)).toEqual({
      status: 'invalid',
      message: 'Chain 56 is not supported.',
    });
  });

  it('rejects a chain that is not a number', () => {
    expect(parseVaultQuery(`?chain=base&vault=${VAULT}`)).toEqual({
      status: 'invalid',
      message: 'Chain base is not supported.',
    });
  });
});
