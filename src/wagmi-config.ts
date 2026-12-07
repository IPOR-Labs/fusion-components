import { http } from "viem";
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
} from "viem/chains";
import { createConfig } from "wagmi";
import { injected, safe, walletConnect } from "wagmi/connectors";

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

export type SupportedChainId = (typeof SUPPORTED_CHAINS)[number]["id"];

export const RPC_ENV_KEYS = {
	[mainnet.id]: "VITE_RPC_URL_ETHEREUM_MAINNET",
	[arbitrum.id]: "VITE_RPC_URL_ARBITRUM_MAINNET",
	[base.id]: "VITE_RPC_URL_BASE_MAINNET",
	[unichain.id]: "VITE_RPC_URL_UNICHAIN",
	[ink.id]: "VITE_RPC_URL_INK",
	[plasma.id]: "VITE_RPC_URL_PLASMA",
	[avalanche.id]: "VITE_RPC_URL_AVALANCHE",
	[katana.id]: "VITE_RPC_URL_KATANA",
	[monad.id]: "VITE_RPC_URL_MONAD",
	[hyperEvm.id]: "VITE_RPC_URL_HYPEREVM",
	[robinhood.id]: "VITE_RPC_URL_ROBINHOOD",
} as const satisfies Record<SupportedChainId, string>;

// Literal names only: passing the whole env object makes Vite inline every
// exposed variable, STORYBOOK_TEST_PRIVATE_KEY included in Storybook.
export const RPC_ENV = {
	VITE_RPC_URL_ETHEREUM_MAINNET: import.meta.env.VITE_RPC_URL_ETHEREUM_MAINNET,
	VITE_RPC_URL_ARBITRUM_MAINNET: import.meta.env.VITE_RPC_URL_ARBITRUM_MAINNET,
	VITE_RPC_URL_BASE_MAINNET: import.meta.env.VITE_RPC_URL_BASE_MAINNET,
	VITE_RPC_URL_UNICHAIN: import.meta.env.VITE_RPC_URL_UNICHAIN,
	VITE_RPC_URL_INK: import.meta.env.VITE_RPC_URL_INK,
	VITE_RPC_URL_PLASMA: import.meta.env.VITE_RPC_URL_PLASMA,
	VITE_RPC_URL_AVALANCHE: import.meta.env.VITE_RPC_URL_AVALANCHE,
	VITE_RPC_URL_KATANA: import.meta.env.VITE_RPC_URL_KATANA,
	VITE_RPC_URL_MONAD: import.meta.env.VITE_RPC_URL_MONAD,
	VITE_RPC_URL_HYPEREVM: import.meta.env.VITE_RPC_URL_HYPEREVM,
	VITE_RPC_URL_ROBINHOOD: import.meta.env.VITE_RPC_URL_ROBINHOOD,
} satisfies Record<(typeof RPC_ENV_KEYS)[SupportedChainId], string | undefined>;

/** Each chain's RPC URL from `.env`. An empty value is undefined, and viem's
 *  `http()` then uses the chain's public RPC. */
export function rpcUrls(env: Record<string, string | undefined>) {
	return Object.fromEntries(
		SUPPORTED_CHAINS.map((chain) => [
			chain.id,
			env[RPC_ENV_KEYS[chain.id]] || undefined,
		]),
	) as Record<SupportedChainId, string | undefined>;
}

const urls = rpcUrls(RPC_ENV);

export const config = createConfig({
	chains: SUPPORTED_CHAINS,
	connectors: [
		injected(),
		walletConnect({
			projectId: import.meta.env.VITE_WALLETCONNECT_PROJECT_ID ?? "",
		}),
		safe(),
	],
	transports: Object.fromEntries(
		SUPPORTED_CHAINS.map((chain) => [chain.id, http(urls[chain.id])]),
	) as Record<SupportedChainId, ReturnType<typeof http>>,
	// Reads in one render go out as one multicall3 call per chain.
	batch: { multicall: true },
});

declare module "wagmi" {
	interface Register {
		config: typeof config;
	}
}
