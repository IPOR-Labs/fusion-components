import { arbitrum, mainnet } from "viem/chains";
import { describe, expect, it } from "vitest";
import {
	depositSummary,
	getDepositStep,
	needsRevoke,
	parseAmount,
	USDT_MAINNET,
} from "./deposit-step";

const OTHER_TOKEN = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";

describe("needsRevoke", () => {
	it("revokes a listed token with a non-zero allowance", () => {
		expect(
			needsRevoke({ chainId: mainnet.id, token: USDT_MAINNET, allowance: 5n }),
		).toBe(true);
	});

	it("does not revoke a listed token with a zero allowance", () => {
		expect(
			needsRevoke({ chainId: mainnet.id, token: USDT_MAINNET, allowance: 0n }),
		).toBe(false);
	});

	it("does not revoke an unlisted token", () => {
		expect(
			needsRevoke({ chainId: mainnet.id, token: OTHER_TOKEN, allowance: 5n }),
		).toBe(false);
		// The list is per chain: the same address elsewhere is not listed.
		expect(
			needsRevoke({ chainId: arbitrum.id, token: USDT_MAINNET, allowance: 5n }),
		).toBe(false);
	});

	it("matches the address in any case", () => {
		expect(
			needsRevoke({
				chainId: mainnet.id,
				token: USDT_MAINNET.toLowerCase() as `0x${string}`,
				allowance: 5n,
			}),
		).toBe(true);
	});
});

describe("getDepositStep", () => {
	const base = {
		chainId: mainnet.id,
		token: OTHER_TOKEN,
		amount: 100n,
		balance: 1_000n,
		allowance: 0n,
		maxDeposit: 10_000n,
	} as const;

	it("asks for an amount when there is none", () => {
		expect(getDepositStep({ ...base, amount: undefined }).kind).toBe(
			"enter-amount",
		);
		expect(getDepositStep({ ...base, amount: 0n }).kind).toBe("enter-amount");
	});

	it("says there is no balance before anything else", () => {
		expect(getDepositStep({ ...base, balance: 0n }).kind).toBe("no-balance");
	});

	it("blocks an amount above the balance", () => {
		expect(getDepositStep({ ...base, amount: 1_001n }).kind).toBe(
			"insufficient-balance",
		);
	});

	it("blocks an amount above maxDeposit with the max", () => {
		expect(getDepositStep({ ...base, maxDeposit: 99n })).toEqual({
			kind: "above-cap",
			maxDeposit: 99n,
		});
	});

	it("allows an amount equal to maxDeposit", () => {
		expect(
			getDepositStep({
				...base,
				amount: 100n,
				maxDeposit: 100n,
				allowance: 100n,
			}).kind,
		).toBe("deposit");
	});

	it("allows an amount equal to the balance", () => {
		expect(
			getDepositStep({
				...base,
				amount: 1_000n,
				balance: 1_000n,
				allowance: 1_000n,
			}).kind,
		).toBe("deposit");
	});

	it("approves when the allowance is short", () => {
		expect(getDepositStep({ ...base, allowance: 99n }).kind).toBe("approve");
	});

	it("revokes first for a listed token with a short non-zero allowance", () => {
		expect(
			getDepositStep({ ...base, token: USDT_MAINNET, allowance: 99n }).kind,
		).toBe("revoke");
		expect(
			getDepositStep({ ...base, token: USDT_MAINNET, allowance: 0n }).kind,
		).toBe("approve");
	});

	it("deposits once the allowance covers the amount", () => {
		expect(getDepositStep({ ...base, allowance: 100n }).kind).toBe("deposit");
		expect(
			getDepositStep({ ...base, token: USDT_MAINNET, allowance: 500n }).kind,
		).toBe("deposit");
	});
});

describe("parseAmount", () => {
	it("parses decimal text in token units", () => {
		expect(parseAmount("1.5", 6)).toBe(1_500_000n);
		expect(parseAmount(".5", 6)).toBe(500_000n);
		expect(parseAmount("2.", 6)).toBe(2_000_000n);
	});

	it("returns undefined for empty or invalid text", () => {
		expect(parseAmount("", 6)).toBeUndefined();
		expect(parseAmount("abc", 6)).toBeUndefined();
		expect(parseAmount("1.2.3", 6)).toBeUndefined();
		expect(parseAmount("-1", 6)).toBeUndefined();
	});

	it("rejects more decimals than the token has", () => {
		expect(parseAmount("1.1234567", 6)).toBeUndefined();
	});
});

describe("depositSummary", () => {
	it("shows the contribution and subtracts it from the net deposit", () => {
		expect(depositSummary(1_000_000n, 1_000n)).toEqual({
			contribution: 1_000n,
			net: 999_000n,
		});
	});

	it("hides the contribution when the fee is zero", () => {
		expect(depositSummary(1_000_000n, 0n)).toEqual({
			contribution: null,
			net: 1_000_000n,
		});
	});
});
