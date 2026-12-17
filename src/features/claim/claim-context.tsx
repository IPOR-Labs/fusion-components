import { createContext, useContext } from 'react';
import type { GateReason } from '../gates/gates';
import type { TransactionState } from '../transactions/use-contract-write';
import type { ClaimState } from './claim-state';

export interface ClaimForm {
  state: ClaimState;
  /** Unix seconds; ticks every second for the countdowns. */
  now: bigint;
  shareDecimals: number;
  wrongNetwork: boolean;
  /** Why `redeemFromRequest` would revert (vault closed, paused); null when
   *  open. */
  gate: GateReason | null;
  tx: TransactionState;
  /** `redeemFromRequest` of the claimable shares. */
  claim: () => void;
}

export type ClaimData =
  | { status: 'no-wallet' }
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  /** The vault has no WithdrawManager, so there is nothing to claim (U7). */
  | { status: 'no-withdraw-manager' }
  | ({ status: 'ready' } & ClaimForm);

/** Feeds the claim view. The app fills it from `useClaimData`, stories with
 *  a fixed value per state. */
export const ClaimContext = createContext<ClaimData | undefined>(undefined);

export const useClaim = () => {
  const data = useContext(ClaimContext);
  if (!data) throw new Error('useClaim needs a ClaimContext value');
  return data;
};
