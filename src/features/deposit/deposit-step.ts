import { type Address, isAddressEqual, parseUnits } from "viem";
import { mainnet } from "viem/chains";

export const USDT_MAINNET: Address =
	"0xdAC17F958D2ee523a2206206994597C13D831ec7";

/** Tokens whose `approve` reverts when it changes a non-zero allowance to
 *  another non-zero value. The app sets the allowance to 0 first. */
export const REVOKE_FIRST_TOKENS: Partial<Record<number, readonly Address[]>> =
	{
		[mainnet.id]: [USDT_MAINNET],
	};

export function needsRevoke(args: {
	chainId: number;
	token: Address;
	allowance: bigint;
}) {
	const listed = REVOKE_FIRST_TOKENS[args.chainId] ?? [];
	return (
		args.allowance > 0n &&
		listed.some((address) => isAddressEqual(address, args.token))
	);
}

export type DepositStep =
	| { kind: "enter-amount" }
	| { kind: "no-balance" }
	| { kind: "insufficient-balance" }
	| { kind: "above-cap"; maxDeposit: bigint }
	| { kind: "revoke" }
	| { kind: "approve" }
	| { kind: "deposit" };

/** The one action the deposit form offers, or why it offers none. */
export function getDepositStep(args: {
	chainId: number;
	token: Address;
	amount: bigint | undefined;
	balance: bigint;
	allowance: bigint;
	maxDeposit: bigint;
}): DepositStep {
	if (args.balance === 0n) return { kind: "no-balance" };
	if (args.amount === undefined || args.amount === 0n)
		return { kind: "enter-amount" };
	if (args.amount > args.balance) return { kind: "insufficient-balance" };
	if (args.amount > args.maxDeposit)
		return { kind: "above-cap", maxDeposit: args.maxDeposit };
	if (args.allowance < args.amount)
		return needsRevoke(args) ? { kind: "revoke" } : { kind: "approve" };
	return { kind: "deposit" };
}

/** Decimal text to token units; undefined when it is not a valid amount. */
export function parseAmount(text: string, decimals: number) {
	const match = /^(\d*)(?:\.(\d*))?$/.exec(text);
	if (!match || text === "" || text === ".") return undefined;
	if ((match[2] ?? "").length > decimals) return undefined;
	return parseUnits(text, decimals);
}

/** The onboarding contribution (null when 0, so the row hides) and what the
 *  user deposits after it, both in asset units. */
export function depositSummary(amount: bigint, feeAssets: bigint) {
	return {
		contribution: feeAssets > 0n ? feeAssets : null,
		net: amount - feeAssets,
	};
}
