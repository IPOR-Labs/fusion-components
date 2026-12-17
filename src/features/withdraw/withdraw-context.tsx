import { createContext, useContext } from 'react';
import type { GateReason } from '../gates/gates';
import type { TransactionState } from '../transactions/use-contract-write';

export interface WithdrawForm {
  asset: { symbol: string; decimals: number };
  /** The account's current value, in asset units. */
  value: bigint;
  /** What the vault can pay now, in asset units; undefined while it loads. */
  maxInstant: bigint | undefined;
  /** Withdraw fee rate, 1e18 = 100%; 0 without a WithdrawManager. */
  feeRate: bigint;
  /** The extra shares an instant `withdraw(amount)` burns as the fee, and
   *  their value in asset units (D48); undefined when 0 or still loading. */
  instantFee: { shares: bigint; value: bigint } | undefined;
  /** A non-zero WithdrawManager offers the scheduled request (U7). */
  hasWithdrawManager: boolean;
  /** `requestInfo(account).withdrawWindowInSeconds`: a request is released
   *  within half of it and must be claimed before it ends. 0 without a
   *  WithdrawManager. */
  withdrawWindow: bigint;
  /** Request fee rate, 1e18 = 100%; 0 without a WithdrawManager. */
  requestFeeRate: bigint;
  shareDecimals: number;
  /** Shares of the account's open request; null when none is open. */
  openRequest: bigint | null;
  amountText: string;
  setAmountText: (text: string) => void;
  /** `amountText` in asset units; undefined when empty or invalid. */
  amount: bigint | undefined;
  /** `amountText` is not an amount or has more decimals than the asset. */
  amountInvalid: boolean;
  wrongNetwork: boolean;
  /** Why `withdraw`, `redeem` or `requestShares` would revert; null when
   *  open. */
  gates: {
    withdraw: GateReason | null;
    redeem: GateReason | null;
    request: GateReason | null;
  };
  tx: TransactionState;
  withdraw: () => void;
  /** Redeems every share. */
  redeem: () => void;
  /** `requestShares` for the typed amount, or every share for the full
   *  position; undefined while the amount's shares load. */
  request: (() => void) | undefined;
}

export type WithdrawData =
  | { status: 'no-wallet' }
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | ({ status: 'ready' } & WithdrawForm);

/** Feeds the withdraw view. The app fills it from `useWithdrawData`, stories
 *  with a fixed value per state. */
export const WithdrawContext = createContext<WithdrawData | undefined>(
  undefined,
);

export const useWithdraw = () => {
  const data = useContext(WithdrawContext);
  if (!data) throw new Error('useWithdraw needs a WithdrawContext value');
  return data;
};
