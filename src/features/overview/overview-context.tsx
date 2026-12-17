import { createContext, useContext } from 'react';
import type { Address } from 'viem';
import type { ErrorUnits } from '../errors/decode-tx-error';

export interface VaultOverview {
  name: string;
  asset: Address;
  assetSymbol: string;
  assetDecimals: number;
  shareDecimals: number;
  /** What error messages need to show amounts in tokens. */
  units: ErrorUnits;
  /** Null when the vault has no fee account. */
  feeManager: Address | null;
  /** Assets for one whole share, in asset units. */
  sharePrice: bigint;
  /** Shares. */
  totalSupply: bigint;
  /** Supply cap in shares and in assets; null when the vault has no cap. */
  cap: { shares: bigint; assets: bigint } | null;
  /** Fee rates, 1e18 = 100%. */
  depositFee: bigint;
  /** Null when the vault has no WithdrawManager (the slot holds zero). */
  withdrawManager: Address | null;
  /** Null when the vault has no WithdrawManager. */
  withdrawFee: bigint | null;
  requestFee: bigint | null;
}

export type OverviewData =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; overview: VaultOverview };

/** Feeds the overview view. The app fills it from `useOverviewData`, stories
 *  with a fixed value per state. */
export const OverviewContext = createContext<OverviewData | undefined>(
  undefined,
);

export const useOverview = () => {
  const data = useContext(OverviewContext);
  if (!data) throw new Error('useOverview needs an OverviewContext value');
  return data;
};
