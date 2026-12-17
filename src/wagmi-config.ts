import { http } from 'viem';
import {
  arbitrum,
  avalanche,
  base,
  hyperEvm,
  ink,
  katana,
  mainnet,
  monad,
  plasma,
  robinhood,
  unichain,
} from 'viem/chains';
import { createConfig } from 'wagmi';
import { injected, safe, walletConnect } from 'wagmi/connectors';

// The chains the IPOR Fusion app supports for Plasma Vaults.
export const SUPPORTED_CHAINS = [
  mainnet,
  arbitrum,
  base,
  unichain,
  ink,
  plasma,
  avalanche,
  katana,
  monad,
  hyperEvm,
  robinhood,
] as const;

export type SupportedChainId = (typeof SUPPORTED_CHAINS)[number]['id'];

// Alchemy network subdomains. Katana has no Alchemy endpoint, so it uses
// viem's public RPC.
export const ALCHEMY_NETWORKS = {
  [mainnet.id]: 'eth-mainnet',
  [arbitrum.id]: 'arb-mainnet',
  [base.id]: 'base-mainnet',
  [unichain.id]: 'unichain-mainnet',
  [ink.id]: 'ink-mainnet',
  [plasma.id]: 'plasma-mainnet',
  [avalanche.id]: 'avax-mainnet',
  [katana.id]: undefined,
  [monad.id]: 'monad-mainnet',
  [hyperEvm.id]: 'hyperliquid-mainnet',
  [robinhood.id]: 'robinhood-mainnet',
} as const satisfies Record<SupportedChainId, string | undefined>;

/** Each chain's Alchemy URL for one API key. No key, or a chain Alchemy does
 *  not serve, is undefined, and viem's `http()` then uses the chain's public RPC. */
export const rpcUrls = (alchemyKey: string | undefined) => {
  return Object.fromEntries(
    SUPPORTED_CHAINS.map((chain) => {
      const network = ALCHEMY_NETWORKS[chain.id];
      return [
        chain.id,
        alchemyKey && network
          ? `https://${network}.g.alchemy.com/v2/${alchemyKey}`
          : undefined,
      ];
    }),
  ) as Record<SupportedChainId, string | undefined>;
};

/** WalletConnect only with a project id: without one it calls
 *  web3modal and walletconnect.org on every load and gets 4xx back. */
export const connectors = (walletConnectProjectId: string | undefined) => {
  return [
    injected(),
    ...(walletConnectProjectId
      ? [walletConnect({ projectId: walletConnectProjectId })]
      : []),
    safe(),
  ];
};

const urls = rpcUrls(import.meta.env.VITE_ALCHEMY_API_KEY);

export const config = createConfig({
  chains: SUPPORTED_CHAINS,
  connectors: connectors(import.meta.env.VITE_WALLETCONNECT_PROJECT_ID),
  transports: Object.fromEntries(
    SUPPORTED_CHAINS.map((chain) => [chain.id, http(urls[chain.id])]),
  ) as Record<SupportedChainId, ReturnType<typeof http>>,
  // Reads in one render go out as one multicall3 call per chain.
  batch: { multicall: true },
});

declare module 'wagmi' {
  interface Register {
    config: typeof config;
  }
}
