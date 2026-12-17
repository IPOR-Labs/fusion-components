import { createContext, useContext } from 'react';
import type { Address } from 'viem';
import type { GateReason } from '../gates/gates';
import type { TransactionState } from '../transactions/use-contract-write';

export interface DepositForm {
  chainId: number;
  /** The token the user pays with: the vault asset, or the native token when `native.selected`. */
  asset: { address: Address; symbol: string; decimals: number };
  /** The vault asset's symbol: the fee and net deposit are in it, also when
   *  paying with the native token. */
  vaultSymbol: string;
  /** The native token option; null when no zap turns it into the vault asset. */
  native: {
    symbol: string;
    selected: boolean;
    setSelected: (on: boolean) => void;
  } | null;
  /** Asset units. */
  balance: bigint;
  allowance: bigint;
  /** What Max fills: the balance, minus a gas reserve for the native token.
   *  Undefined while the gas fee estimate loads. */
  max: bigint | undefined;
  /** `maxDeposit(account)`: the room left under the supply cap. */
  maxDeposit: bigint;
  /** Deposit fee rate, 1e18 = 100%. */
  feeRate: bigint;
  amountText: string;
  setAmountText: (text: string) => void;
  /** `amountText` in asset units; undefined when empty or invalid. */
  amount: bigint | undefined;
  /** `amountText` is not an amount or has more decimals than the token. */
  amountInvalid: boolean;
  /** The onboarding contribution in asset units; undefined while it loads. */
  feeAssets: bigint | undefined;
  wrongNetwork: boolean;
  /** Why deposit would revert (closed, paused, not whitelisted); null when open. */
  gate: GateReason | null;
  tx: TransactionState;
  revoke: () => void;
  approve: () => void;
  deposit: () => void;
}

export type DepositData =
  | { status: 'no-wallet' }
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | ({ status: 'ready' } & DepositForm);

/** Feeds the deposit view. The app fills it from `useDepositData`, stories
 *  with a fixed value per state. */
export const DepositContext = createContext<DepositData | undefined>(undefined);

export const useDeposit = () => {
  const data = useContext(DepositContext);
  if (!data) throw new Error('useDeposit needs a DepositContext value');
  return data;
};
