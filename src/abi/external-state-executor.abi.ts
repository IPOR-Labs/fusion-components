// Source: IPOR-Labs/ipor-webapp packages/fusion-sdk/src/markets/external-state/abi/external-state-executor.abi.ts at d6edd8f79 (2026-11-17), copied 2026-12-06.
import type { Abi } from "viem";

/**
 * `ExternalStateExecutor` views used to read a market's report freshness and big-change state.
 *
 * Mirrors `contracts/fuses/external_state/IExternalStateExecutor.sol` in ipor-fusion. `confirmCount()`
 * is deliberately absent: executors deployed before it existed (e.g. Sentinel's HYPE Basis USDC)
 * revert on it. The third value of `getBalanceFuseSnapshot()` is the big-change watermark on every
 * build (a confirm counter or a confirm timestamp).
 */
export const externalStateExecutorAbi = [
	{
		type: "function",
		name: "getOldestUpdateTimestamp",
		inputs: [],
		outputs: [{ name: "oldest", type: "uint256" }],
		stateMutability: "view",
	},
	{
		type: "function",
		name: "stalenessMax",
		inputs: [],
		outputs: [{ name: "value", type: "uint256" }],
		stateMutability: "view",
	},
	{
		type: "function",
		name: "getBalanceFuseSnapshot",
		inputs: [],
		outputs: [
			{ name: "totalBalance", type: "uint256" },
			{ name: "bigChangeBps", type: "uint256" },
			{ name: "watermark", type: "uint256" },
		],
		stateMutability: "view",
	},
] as const satisfies Abi;
