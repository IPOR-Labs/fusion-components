import { http } from 'viem';
import { base, katana, mainnet } from 'viem/chains';
import { describe, expect, it } from 'vitest';
import { createConfig } from 'wagmi';
import { connectors, rpcUrls, SUPPORTED_CHAINS } from './wagmi-config';

// A connector's type is set when createConfig sets it up, not on the factory.
const connectorTypes = (projectId: string | undefined) => {
  return createConfig({
    chains: [mainnet],
    connectors: connectors(projectId),
    transports: { [mainnet.id]: http() },
  }).connectors.map((c) => c.type);
};

describe('connectors', () => {
  it('adds WalletConnect when the project id is set', () => {
    expect(connectorTypes('abc')).toEqual([
      'injected',
      'walletConnect',
      'safe',
    ]);
  });

  it('leaves WalletConnect out without a project id', () => {
    expect(connectorTypes('')).toEqual(['injected', 'safe']);
    expect(connectorTypes(undefined)).toEqual(['injected', 'safe']);
  });
});

describe('rpcUrls', () => {
  it('example: one entry per supported chain, Alchemy URL from the key', () => {
    const urls = rpcUrls('key123');

    // Integer object keys come back sorted, so compare sorted ids.
    expect(Object.keys(urls).map(Number)).toEqual(
      SUPPORTED_CHAINS.map((chain) => chain.id).sort((a, b) => a - b),
    );
    expect(urls[base.id]).toBe('https://base-mainnet.g.alchemy.com/v2/key123');
  });

  it('leaves every chain undefined without a key, so viem uses its public RPC', () => {
    expect(rpcUrls('')[mainnet.id]).toBe(undefined);
    expect(rpcUrls(undefined)[base.id]).toBe(undefined);
  });

  it('leaves Katana on its public RPC, Alchemy has no endpoint for it', () => {
    expect(rpcUrls('key123')[katana.id]).toBe(undefined);
  });
});
