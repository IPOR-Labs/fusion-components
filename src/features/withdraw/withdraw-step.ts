const passes = (simulate: () => Promise<unknown>) =>
  simulate().then(
    () => true,
    () => false,
  );

/** Simulations per max-instant search, redeem included, as the main app (D24). */
export const MAX_SIMULATIONS = 6;

/** The most the account can withdraw now, in asset units (D24). A full
 *  `redeem` simulation first: when it passes, the whole position. Otherwise a
 *  1 wei `withdraw` check (0 when it reverts), then a bisection with simulated
 *  `withdraw` calls, as the main app does, `MAX_SIMULATIONS` calls in all. The
 *  result is always an amount whose simulation passed. */
export const findMaxInstantWithdraw = async (args: {
  /** The position's current value, in asset units. */
  balance: bigint;
  simulateRedeemAll: () => Promise<unknown>;
  simulateWithdraw: (assets: bigint) => Promise<unknown>;
}): Promise<bigint> => {
  const { balance, simulateWithdraw } = args;
  if (balance === 0n) return 0n;
  if (await passes(args.simulateRedeemAll)) return balance;
  if (!(await passes(() => simulateWithdraw(1n)))) return 0n;

  let low = 1n; // passed
  let high = balance; // reverted (the full redeem did)
  for (let count = 2; count < MAX_SIMULATIONS && high - low > 1n; count++) {
    const mid = (low + high) / 2n;
    if (await passes(() => simulateWithdraw(mid))) low = mid;
    else high = mid;
  }
  return low;
};

export type WithdrawStep =
  | { kind: 'no-position' }
  | { kind: 'enter-amount' }
  | { kind: 'above-balance' }
  | { kind: 'checking' }
  | { kind: 'above-instant'; maxInstant: bigint }
  /** The instant path is gated (lock, pause): its notice first, a request
   *  only once the user chooses it. */
  | { kind: 'instant-gated' }
  /** `all` requests every share; `replaces` overwrites the open request. */
  | { kind: 'request'; all: boolean; replaces: boolean }
  | { kind: 'redeem' }
  | { kind: 'withdraw' };

/** The one action the withdraw form offers, or why it offers none (U7, K16).
 *  Instant always; an amount above the max instant becomes a scheduled
 *  request when the vault has a WithdrawManager. The full position is a
 *  `redeem` (or a request) of every share, so no dust is left. */
export const getWithdrawStep = (args: {
  amount: bigint | undefined;
  /** The position's current value, in asset units. */
  value: bigint;
  /** Undefined while the search runs. */
  maxInstant: bigint | undefined;
  hasWithdrawManager: boolean;
  hasOpenRequest: boolean;
  /** The gate of the instant action for this amount (`redeem` or
   *  `withdraw`) is closed. */
  instantGated: boolean;
  /** The user chose a request over the gated instant path. */
  requestChosen: boolean;
  /** The instant withdraw fee, 1e18 for 100%. */
  feeRate: bigint;
}): WithdrawStep => {
  if (args.value === 0n) return { kind: 'no-position' };
  if (args.amount === undefined || args.amount === 0n)
    return { kind: 'enter-amount' };
  if (args.amount > args.value) return { kind: 'above-balance' };
  if (args.maxInstant === undefined) return { kind: 'checking' };
  const all = args.amount === args.value;
  const cap = instantWithdrawCap(args.maxInstant, args.value, args.feeRate);
  // The full position is a `redeem`, instant when the search's redeem passed.
  if (args.amount > (all ? args.maxInstant : cap)) {
    if (!args.hasWithdrawManager)
      return { kind: 'above-instant', maxInstant: cap };
    if (args.instantGated && !args.requestChosen)
      return { kind: 'instant-gated' };
    return { kind: 'request', all, replaces: args.hasOpenRequest };
  }
  return all ? { kind: 'redeem' } : { kind: 'withdraw' };
};

/** An account has one request at a time; it is open while shares remain and
 *  its window has not ended (WithdrawManager `requestInfo`). */
export const hasOpenRequest = (
  info: { shares: bigint; endWithdrawWindowTimestamp: bigint },
  nowSeconds: bigint,
) => {
  return info.shares > 0n && info.endWithdrawWindowTimestamp > nowSeconds;
};

/** The fee (null when 0, so the row hides) and the payout, in asset units,
 *  when the fee comes out of the amount: a scheduled request (the shares
 *  kept are `shares − shares × fee`) and `redeem` of every share. `feeRate`
 *  is 1e18 for 100%. */
export const amountMinusFee = (amount: bigint, feeRate: bigint) => {
  const fee = (amount * feeRate) / 10n ** 18n;
  return { fee: fee > 0n ? fee : null, payout: amount - fee };
};

/** The most a partial `withdraw` pays now: the search result capped at
 *  `maxWithdraw`, value × (1 − fee) (`PlasmaVault.sol:1028-1041`). A passing
 *  full redeem makes the search return the whole value, above that cap. */
export const instantWithdrawCap = (
  maxInstant: bigint,
  value: bigint,
  feeRate: bigint,
) => {
  const net = amountMinusFee(value, feeRate).payout;
  return maxInstant < net ? maxInstant : net;
};

/** An instant `withdraw(amount)` pays exactly `amount` (D48). The fee is
 *  extra shares burned: `previewWithdraw(amount)` (`grossShares`) minus
 *  `convertToShares(amount)` (`netShares`), null when 0, so the row hides. */
export const instantFeeShares = (args: {
  grossShares: bigint;
  netShares: bigint;
}) => {
  const feeShares = args.grossShares - args.netShares;
  return feeShares > 0n ? feeShares : null;
};
