export type ClaimState =
	| { kind: "no-request" }
	| { kind: "pending" }
	| { kind: "expired" }
	/** Not released yet; `opensAt` is the main app's estimate, not a contract
	 *  rule: funds released earlier are claimable earlier. */
	| { kind: "waiting-for-window"; opensAt: bigint; endsAt: bigint }
	| { kind: "waiting-for-release"; endsAt: bigint }
	| { kind: "claimable"; shares: bigint; endsAt: bigint }
	| {
			kind: "partially-claimable";
			shares: bigint;
			requested: bigint;
			endsAt: bigint;
	  };

/** The account's request state at `now` (unix seconds). The contract lets a
 *  request be claimed while `end − window ≤ now ≤ end` and the curator
 *  released funds after the request (`getLastReleaseFundsTimestamp() >
 *  end − window`, WithdrawManager `_canWithdrawFromRequest`). The claim is
 *  capped at min(requested, balance, `getSharesToRelease()`); below the
 *  request it is partial. Before release, the main app estimates the claim
 *  window opens at end − window / 2. */
export function getClaimState(args: {
	/** `requestInfo(account).shares`. */
	shares: bigint;
	endWithdrawWindowTimestamp: bigint;
	/** `requestInfo(account).withdrawWindowInSeconds`. */
	withdrawWindow: bigint;
	lastReleaseTimestamp: bigint;
	sharesToRelease: bigint;
	/** The account's vault shares. */
	balance: bigint;
	now: bigint;
	/** A claim transaction is running. */
	pending: boolean;
}): ClaimState {
	const end = args.endWithdrawWindowTimestamp;
	// end < window: the account never requested.
	if (args.shares === 0n || end < args.withdrawWindow)
		return { kind: "no-request" };
	if (args.pending) return { kind: "pending" };
	if (args.now > end) return { kind: "expired" };

	const requestedAt = end - args.withdrawWindow;
	if (requestedAt < args.lastReleaseTimestamp) {
		// Math.min takes no bigint.
		let shares = args.shares;
		if (args.balance < shares) shares = args.balance;
		if (args.sharesToRelease < shares) shares = args.sharesToRelease;
		if (shares === 0n) return { kind: "waiting-for-release", endsAt: end };
		if (shares < args.shares)
			return {
				kind: "partially-claimable",
				shares,
				requested: args.shares,
				endsAt: end,
			};
		return { kind: "claimable", shares, endsAt: end };
	}

	const opensAt = end - args.withdrawWindow / 2n;
	return args.now < opensAt
		? { kind: "waiting-for-window", opensAt, endsAt: end }
		: { kind: "waiting-for-release", endsAt: end };
}

/** "2d 3h 4m" down to minutes, or "45s" under a minute. */
export function formatDuration(seconds: bigint) {
	if (seconds < 60n) return `${seconds > 0n ? seconds : 0n}s`;
	const parts = [
		[seconds / 86_400n, "d"],
		[(seconds % 86_400n) / 3_600n, "h"],
		[(seconds % 3_600n) / 60n, "m"],
	] as const;
	return parts
		.filter(([value]) => value > 0n)
		.map(([value, unit]) => `${value}${unit}`)
		.join(" ");
}
