import { describe, expect, it, vi } from "vitest";
import {
	amountMinusFee,
	findMaxInstantWithdraw,
	getWithdrawStep,
	hasOpenRequest,
	instantWithdrawSummary,
} from "./withdraw-step";

const fail = () => Promise.reject(new Error("reverted"));

describe("findMaxInstantWithdraw", () => {
	it("returns the full balance when the full redeem passes, in one call", async () => {
		const simulateRedeemAll = vi.fn(() => Promise.resolve());
		const simulateWithdraw = vi.fn(() => Promise.resolve());
		await expect(
			findMaxInstantWithdraw({
				balance: 1_000n,
				simulateRedeemAll,
				simulateWithdraw,
			}),
		).resolves.toBe(1_000n);
		expect(simulateRedeemAll).toHaveBeenCalledTimes(1);
		expect(simulateWithdraw).not.toHaveBeenCalled();
	});

	it("searches with withdraw when the full redeem reverts", async () => {
		const liquidity = 600n;
		const simulateWithdraw = vi.fn((assets: bigint) =>
			assets <= liquidity ? Promise.resolve() : fail(),
		);
		const max = await findMaxInstantWithdraw({
			balance: 1_000n,
			simulateRedeemAll: fail,
			simulateWithdraw,
		});
		expect(simulateWithdraw).toHaveBeenNthCalledWith(1, 1n);
		expect(max).toBeGreaterThan(0n);
		expect(max).toBeLessThanOrEqual(liquidity);
		// The answer is always an amount that passed.
		await expect(simulateWithdraw(max)).resolves.toBeUndefined();
	});

	it("never runs more simulations than maxSimulations, redeem included", async () => {
		const maxSimulations = 4;
		const simulateRedeemAll = vi.fn(fail);
		const simulateWithdraw = vi.fn((assets: bigint) =>
			assets <= 600n ? Promise.resolve() : fail(),
		);
		await findMaxInstantWithdraw({
			balance: 1_000_000n,
			simulateRedeemAll,
			simulateWithdraw,
			maxSimulations,
		});
		const total =
			simulateRedeemAll.mock.calls.length + simulateWithdraw.mock.calls.length;
		expect(total).toBeGreaterThan(0);
		expect(total).toBeLessThanOrEqual(maxSimulations);
	});

	it("returns 0 when there is no liquidity", async () => {
		const simulateWithdraw = vi.fn(fail);
		await expect(
			findMaxInstantWithdraw({
				balance: 1_000n,
				simulateRedeemAll: fail,
				simulateWithdraw,
			}),
		).resolves.toBe(0n);
		expect(simulateWithdraw).toHaveBeenCalledTimes(1);
	});

	it("returns 0 without a call when the balance is 0", async () => {
		const simulateRedeemAll = vi.fn(fail);
		await expect(
			findMaxInstantWithdraw({
				balance: 0n,
				simulateRedeemAll,
				simulateWithdraw: fail,
			}),
		).resolves.toBe(0n);
		expect(simulateRedeemAll).not.toHaveBeenCalled();
	});
});

describe("getWithdrawStep", () => {
	const base = {
		amount: 100n,
		value: 1_000n,
		maxInstant: 1_000n as bigint | undefined,
		hasWithdrawManager: false,
		hasOpenRequest: false,
	};

	it("says there is no position before anything else", () => {
		expect(getWithdrawStep({ ...base, value: 0n }).kind).toBe("no-position");
	});

	it("asks for an amount when there is none", () => {
		expect(getWithdrawStep({ ...base, amount: undefined }).kind).toBe(
			"enter-amount",
		);
		expect(getWithdrawStep({ ...base, amount: 0n }).kind).toBe("enter-amount");
	});

	it("blocks an amount above the position", () => {
		expect(getWithdrawStep({ ...base, amount: 1_001n }).kind).toBe(
			"above-balance",
		);
	});

	it("waits while the max instant amount loads", () => {
		expect(getWithdrawStep({ ...base, maxInstant: undefined }).kind).toBe(
			"checking",
		);
	});

	it("blocks an amount above the max instant with the max", () => {
		expect(getWithdrawStep({ ...base, maxInstant: 50n })).toEqual({
			kind: "above-instant",
			maxInstant: 50n,
		});
	});

	describe("path choice", () => {
		const scheduled = { ...base, maxInstant: 500n, hasWithdrawManager: true };

		it("withdraws instantly below the max instant", () => {
			expect(getWithdrawStep({ ...scheduled, amount: 400n }).kind).toBe(
				"withdraw",
			);
		});

		it("withdraws an amount equal to the max instant, not a request", () => {
			expect(getWithdrawStep({ ...scheduled, amount: 500n }).kind).toBe(
				"withdraw",
			);
		});

		it("routes an amount above the max instant to a request", () => {
			expect(getWithdrawStep({ ...scheduled, amount: 600n })).toEqual({
				kind: "request",
				all: false,
				replaces: false,
			});
		});

		it("requests all shares for the full position above the max instant", () => {
			expect(getWithdrawStep({ ...scheduled, amount: 1_000n })).toEqual({
				kind: "request",
				all: true,
				replaces: false,
			});
		});

		it("says a request replaces the open one", () => {
			expect(
				getWithdrawStep({ ...scheduled, amount: 600n, hasOpenRequest: true }),
			).toEqual({ kind: "request", all: false, replaces: true });
		});

		it("offers instant only without a WithdrawManager", () => {
			expect(
				getWithdrawStep({
					...scheduled,
					hasWithdrawManager: false,
					amount: 600n,
				}),
			).toEqual({
				kind: "above-instant",
				maxInstant: 500n,
			});
		});
	});

	it("redeems all shares for the full position", () => {
		expect(getWithdrawStep({ ...base, amount: 1_000n }).kind).toBe("redeem");
	});

	it("withdraws a part", () => {
		expect(getWithdrawStep(base).kind).toBe("withdraw");
	});

	it("withdraws an amount equal to the max instant, not a request", () => {
		expect(
			getWithdrawStep({ ...base, amount: 100n, maxInstant: 100n }).kind,
		).toBe("withdraw");
	});
});

describe("amountMinusFee", () => {
	it("subtracts the redeem fee from the payout", () => {
		// 0.5% of 1000 USDC.
		expect(amountMinusFee(1_000_000000n, 5n * 10n ** 15n)).toEqual({
			fee: 5_000000n,
			payout: 995_000000n,
		});
	});

	it("subtracts the request fee from a request's payout", () => {
		// requestShares keeps shares − shares × fee (WithdrawManager.sol:80-84).
		expect(amountMinusFee(1_000_000000n, 10n ** 16n)).toEqual({
			fee: 10_000000n,
			payout: 990_000000n,
		});
	});

	it("hides the fee when the rate is 0", () => {
		expect(amountMinusFee(1_000n, 0n)).toEqual({ fee: null, payout: 1_000n });
	});
});

describe("instantWithdrawSummary", () => {
	it("pays the whole amount and burns the fee as extra shares", () => {
		// 1% fee at a 1:1 price: previewWithdraw(100) = 100 / 0.99, rounded up.
		expect(
			instantWithdrawSummary({
				amount: 100n,
				grossShares: 102n,
				netShares: 100n,
			}),
		).toEqual({ payout: 100n, feeShares: 2n });
	});

	it("hides the fee when no extra shares are burned", () => {
		expect(
			instantWithdrawSummary({
				amount: 100n,
				grossShares: 100n,
				netShares: 100n,
			}),
		).toEqual({ payout: 100n, feeShares: null });
	});
});

describe("hasOpenRequest", () => {
	const now = 1_000n;

	it("is open while the window has not ended and shares remain", () => {
		expect(
			hasOpenRequest({ shares: 5n, endWithdrawWindowTimestamp: 1_001n }, now),
		).toBe(true);
	});

	it("is closed after the window", () => {
		expect(
			hasOpenRequest({ shares: 5n, endWithdrawWindowTimestamp: 1_000n }, now),
		).toBe(false);
	});

	it("is closed once every share is claimed", () => {
		expect(
			hasOpenRequest({ shares: 0n, endWithdrawWindowTimestamp: 2_000n }, now),
		).toBe(false);
	});
});
