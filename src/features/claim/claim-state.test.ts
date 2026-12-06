import { describe, expect, it } from "vitest";
import { formatDuration, getClaimState } from "./claim-state";

// A request made at 1000 with a 100 s window: it ends at 1100, and the main
// app's estimate opens the claim at 1050 (end − window / 2).
const BASE = {
	shares: 500n,
	endWithdrawWindowTimestamp: 1_100n,
	withdrawWindow: 100n,
	lastReleaseTimestamp: 0n,
	sharesToRelease: 0n,
	balance: 1_000n,
	now: 1_010n,
	pending: false,
};
const RELEASED = { lastReleaseTimestamp: 1_001n, sharesToRelease: 10_000n };

describe("getClaimState", () => {
	it("has no request without shares", () => {
		expect(getClaimState({ ...BASE, shares: 0n })).toEqual({
			kind: "no-request",
		});
	});

	it("has no request when the account never requested (end < window)", () => {
		expect(getClaimState({ ...BASE, endWithdrawWindowTimestamp: 0n })).toEqual({
			kind: "no-request",
		});
	});

	it("waits for the window before the estimated opening", () => {
		expect(getClaimState(BASE)).toEqual({
			kind: "waiting-for-window",
			opensAt: 1_050n,
			endsAt: 1_100n,
		});
	});

	it("waits for release past the estimate while the funds are not released", () => {
		expect(getClaimState({ ...BASE, now: 1_050n })).toEqual({
			kind: "waiting-for-release",
			endsAt: 1_100n,
		});
	});

	it("is not released when the release equals the request time", () => {
		expect(
			getClaimState({
				...BASE,
				...RELEASED,
				lastReleaseTimestamp: 1_000n,
				now: 1_060n,
			}).kind,
		).toBe("waiting-for-release");
	});

	it("is claimable once released, up to the window's last second", () => {
		expect(getClaimState({ ...BASE, ...RELEASED, now: 1_100n })).toEqual({
			kind: "claimable",
			shares: 500n,
			endsAt: 1_100n,
		});
	});

	it("is claimable before the estimate when funds are released early", () => {
		expect(getClaimState({ ...BASE, ...RELEASED }).kind).toBe("claimable");
	});

	it("is partially claimable when fewer shares are released", () => {
		expect(
			getClaimState({ ...BASE, ...RELEASED, sharesToRelease: 200n }),
		).toEqual({
			kind: "partially-claimable",
			shares: 200n,
			requested: 500n,
			endsAt: 1_100n,
		});
	});

	it("caps the claim by the balance", () => {
		expect(getClaimState({ ...BASE, ...RELEASED, balance: 300n })).toEqual({
			kind: "partially-claimable",
			shares: 300n,
			requested: 500n,
			endsAt: 1_100n,
		});
	});

	it("waits for release when nothing is left to release", () => {
		expect(
			getClaimState({ ...BASE, ...RELEASED, sharesToRelease: 0n }).kind,
		).toBe("waiting-for-release");
	});

	it("is expired after the window", () => {
		expect(getClaimState({ ...BASE, ...RELEASED, now: 1_101n })).toEqual({
			kind: "expired",
		});
	});

	it("is pending while the claim transaction runs", () => {
		expect(getClaimState({ ...BASE, ...RELEASED, pending: true })).toEqual({
			kind: "pending",
		});
	});
});

describe("formatDuration", () => {
	it("formats days, hours and minutes", () => {
		expect(formatDuration(2n * 86_400n + 3n * 3_600n + 4n * 60n + 5n)).toBe(
			"2d 3h 4m",
		);
	});

	it("formats seconds under a minute", () => {
		expect(formatDuration(45n)).toBe("45s");
	});

	it("never goes below 0", () => {
		expect(formatDuration(-5n)).toBe("0s");
	});
});
