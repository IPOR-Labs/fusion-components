// Source: IPOR-Labs/ipor-webapp src/fusion/prehooks/prehooks.addresses.ts and
// packages/fusion-sdk/src/markets/external-state/external-state.addresses.ts
// at d6edd8f79 (2026-11-17), copied 2026-12-06.
import type { Address } from "viem";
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
import type { SupportedChainId } from "../../wagmi-config";

/** UniversalReader that returns a vault's pre-hooks (`getPreHooksInfo`). */
export const PREHOOKS_READER_ADDRESSES: Record<SupportedChainId, Address> = {
	[mainnet.id]: "0x1Ecd96FD20f2c1a32e5906CCcAEc87e8aFe19821",
	[base.id]: "0x79D31b98382C5D325aB42353Ce1aE7081757C89A",
	[arbitrum.id]: "0x2774465A0BA2cf97F8b3624d59964FfC41b7ff0f",
	[unichain.id]: "0x0d828bb5bde258055674e55a343a18b0d756e5bf",
	[ink.id]: "0xF27f66525004481Ce2fC0dc7e2E3BA12Fe4B089C",
	[plasma.id]: "0x9C5D3Fe1567BF6E368EAAD02516e9C08397F9Bf1",
	[avalanche.id]: "0x96Aca24aC5A172C8e19Ea903C7A2585bFE189B25",
	[katana.id]: "0x3f568B50aEa03782d95e14a475e9A1E4371D71DA",
	[monad.id]: "0x9596953F45c6330D950D2c5F432FCF37Dd8f3e0B",
	[hyperEvm.id]: "0x294a1cD6AA30570202DE0D6f35f0511bFF383F81",
	[robinhood.id]: "0x39EDCfeE8e5325BC950aDC9B9f8fdD67EF06B193",
};

/** The pause-functions pre-hook: registered for a selector, it pauses that
 *  function. */
export const PAUSE_PREHOOK_ADDRESSES: Record<SupportedChainId, Address> = {
	[mainnet.id]: "0x7846BeD0b55048dB0e6A5388B89E92f091984D59",
	[base.id]: "0x10e64e5F2f2BD098F31849B48d0BA1B92331cE88",
	[arbitrum.id]: "0x2635f5AB58E64690974533F1903378a9B3cA1C9f",
	[unichain.id]: "0x76fA5832f36F488084E5889CAda081F9D34dF3Fc",
	[ink.id]: "0x7B9Ca73aC9afB4119D4823e9b0E906B1abe5d16C",
	[plasma.id]: "0x86162A4Ae8d831Cf0296C7d5E67510826da405F6",
	[avalanche.id]: "0x9f07A105cCbc9E65Aa0eA064E8cF765E5967B5dc",
	[katana.id]: "0x4fACfaEdb6632848150f7D057AdAcB63f08de9E6",
	[monad.id]: "0x2d5cFA588F6d14cB6DABAAE72B9AC39977ED8852",
	[hyperEvm.id]: "0x9f340D4165231A62081616F5F5Ee25d49eF42C07",
	[robinhood.id]: "0x5F30b26a041e44748078b6A20Bb142696e1236fc",
};

/** `ExternalStatePausePreHook`: registered for a selector, it blocks that
 *  function while the vault's External State market is not open. Deployed on
 *  these chains only. */
export const EXTERNAL_STATE_PREHOOK_ADDRESSES: Partial<
	Record<SupportedChainId, Address>
> = {
	[mainnet.id]: "0xBA4d84ef0A568001ED92C7B5C163b41236281e29",
	[base.id]: "0x3F0e3133791FD0424B490039Bb7aD7a16C699Ca8",
	[arbitrum.id]: "0x8EDc731d45C7188E612C1ffca11057fcf41C5d55",
	[hyperEvm.id]: "0xE948331A9A2d26E4092cA30849f983d3Af3abc06",
};
