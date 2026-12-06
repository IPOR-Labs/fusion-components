// Source: IPOR-Labs/ipor-webapp packages/fusion-sdk/src/abi/universal-reader-prehooks-info.abi.ts at d6edd8f79 (2026-11-17), copied 2026-12-06.
import type { Abi } from "viem";

export const universalReaderPrehooksInfoAbi = [
	{
		type: "function",
		name: "getPreHooksInfo",
		inputs: [
			{
				name: "plasmaVault_",
				type: "address",
				internalType: "address",
			},
		],
		outputs: [
			{
				name: "preHooksInfo",
				type: "tuple[]",
				internalType: "struct PreHookInfo[]",
				components: [
					{
						name: "selector",
						type: "bytes4",
						internalType: "bytes4",
					},
					{
						name: "implementation",
						type: "address",
						internalType: "address",
					},
					{
						name: "substrates",
						type: "bytes32[]",
						internalType: "bytes32[]",
					},
				],
			},
		],
		stateMutability: "view",
	},
	{
		type: "function",
		name: "getPreHooksInfo",
		inputs: [],
		outputs: [
			{
				name: "preHooksInfo",
				type: "tuple[]",
				internalType: "struct PreHookInfo[]",
				components: [
					{
						name: "selector",
						type: "bytes4",
						internalType: "bytes4",
					},
					{
						name: "implementation",
						type: "address",
						internalType: "address",
					},
					{
						name: "substrates",
						type: "bytes32[]",
						internalType: "bytes32[]",
					},
				],
			},
		],
		stateMutability: "view",
	},
] as const satisfies Abi;
