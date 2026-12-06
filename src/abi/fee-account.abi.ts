// Source: IPOR-Labs/ipor-webapp packages/fusion-sdk/src/abi/fee-account.abi.ts at d6edd8f79 (2026-11-17), copied 2026-12-06.
import type { Abi } from "viem";

export const feeAccountAbi = [
	{
		type: "constructor",
		inputs: [{ name: "feeManager_", type: "address", internalType: "address" }],
		stateMutability: "nonpayable",
	},
	{
		type: "function",
		name: "FEE_MANAGER",
		inputs: [],
		outputs: [{ name: "", type: "address", internalType: "address" }],
		stateMutability: "view",
	},
	{
		type: "function",
		name: "approveMaxForFeeManager",
		inputs: [
			{ name: "plasmaVault_", type: "address", internalType: "address" },
		],
		outputs: [],
		stateMutability: "nonpayable",
	},
	{
		type: "error",
		name: "AddressEmptyCode",
		inputs: [{ name: "target", type: "address", internalType: "address" }],
	},
	{
		type: "error",
		name: "AddressInsufficientBalance",
		inputs: [{ name: "account", type: "address", internalType: "address" }],
	},
	{ type: "error", name: "FailedInnerCall", inputs: [] },
	{ type: "error", name: "OnlyFeeManagerCanApprove", inputs: [] },
	{
		type: "error",
		name: "SafeERC20FailedOperation",
		inputs: [{ name: "token", type: "address", internalType: "address" }],
	},
] as const satisfies Abi;
