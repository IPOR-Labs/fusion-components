import { useEffect } from 'react';
import { zeroAddress } from 'viem';
import { useConnection, useReadContract } from 'wagmi';
import { plasmaVaultAbi } from '../../abi/plasma-vault.abi';
import { useOverviewData } from '../overview/use-overview-data';
import { useVault } from '../vault-input/vault-context';
import type { PositionData } from './position-context';

/** The account's shares and their current value, in two rounds. Both keys
 *  name the vault (and the first the account), so the scoped refetch after
 *  a deposit updates them. */
export const usePositionData = (): PositionData => {
  const { chainId, address: vault } = useVault();
  const { address: account } = useConnection();
  const overviewData = useOverviewData();

  const shares = useReadContract({
    chainId,
    address: vault,
    abi: plasmaVaultAbi,
    functionName: 'balanceOf',
    args: [account ?? zeroAddress],
    query: { enabled: account !== undefined },
  });
  const value = useReadContract({
    chainId,
    address: vault,
    abi: plasmaVaultAbi,
    functionName: 'convertToAssets',
    args: [shares.data ?? 0n],
    query: { enabled: shares.data !== undefined },
  });

  const failed = [shares, value].filter((query) => query.isError);
  const firstError = failed[0]?.error;

  // The raw error goes to the console only; the view shows plain text.
  useEffect(() => {
    if (firstError) console.error(firstError);
  }, [firstError]);

  if (!account) return { status: 'no-wallet' };
  if (overviewData.status === 'error') return overviewData;
  if (failed.length > 0) {
    return {
      status: 'error',
      retry: () => {
        for (const query of failed) query.refetch();
      },
    };
  }
  if (
    overviewData.status !== 'ready' ||
    shares.data === undefined ||
    value.data === undefined
  ) {
    return { status: 'loading' };
  }

  const o = overviewData.overview;
  return {
    status: 'ready',
    position: {
      shares: shares.data,
      value: value.data,
      assetSymbol: o.assetSymbol,
      assetDecimals: o.assetDecimals,
      shareDecimals: o.shareDecimals,
    },
  };
};
