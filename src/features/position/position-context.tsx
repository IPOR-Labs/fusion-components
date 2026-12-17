import { createContext, useContext } from 'react';

export interface Position {
  shares: bigint;
  /** `convertToAssets(shares)`: moves with the share price, so it is the
   *  current value, not the amount deposited. */
  value: bigint;
  assetSymbol: string;
  assetDecimals: number;
  shareDecimals: number;
}

export type PositionData =
  | { status: 'no-wallet' }
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; position: Position };

/** Feeds the position view. The app fills it from `usePositionData`, stories
 *  with a fixed value per state. */
export const PositionContext = createContext<PositionData | undefined>(
  undefined,
);

export const usePosition = () => {
  const data = useContext(PositionContext);
  if (!data) throw new Error('usePosition needs a PositionContext value');
  return data;
};
