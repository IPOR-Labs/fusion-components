import { useEffect, useState } from 'react';
import { useConnection, useReadContracts } from 'wagmi';
import { plasmaVaultAbi } from '../../abi/plasma-vault.abi';
import { withdrawManagerAbi } from '../../abi/withdraw-manager.abi';
import { useGates } from '../gates/use-gates';
import { useOverviewData } from '../overview/use-overview-data';
import { usePositionData } from '../position/use-position-data';
import { useScopedRefetch } from '../reads/scoped-refetch';
import { useContractWrite } from '../transactions/use-contract-write';
import { useVault } from '../vault-input/vault-context';
import { useWalletChain } from '../wallet/use-wallet-chain';
import type { ClaimData } from './claim-context';
import { getClaimState } from './claim-state';

// The claim timer reads are the only polled reads (D28): the curator's
// release can land any time.
const POLL_MS = 30_000;

const nowSeconds = () => BigInt(Math.floor(Date.now() / 1000));

/** Reads the account's request and the manager's release, and returns the
 *  claim state and action. Position, overview and gate reads are shared with
 *  their views (same query keys). */
export const useClaimData = (): ClaimData => {
  const { chainId, address: vault } = useVault();
  const { address: account } = useConnection();
  const { wrongNetwork } = useWalletChain();
  const overviewData = useOverviewData();
  const positionData = usePositionData();
  const gatesData = useGates();
  const [now, setNow] = useState(nowSeconds);

  useEffect(() => {
    const timer = setInterval(() => setNow(nowSeconds()), 1000);
    return () => clearInterval(timer);
  }, []);

  const overview =
    overviewData.status === 'ready' ? overviewData.overview : undefined;
  const withdrawManager = overview?.withdrawManager ?? undefined;
  const manager = {
    chainId,
    address: withdrawManager,
    abi: withdrawManagerAbi,
  } as const;
  // One multicall. Its key names the account, so the scoped refetch after a
  // claim (or a request) rereads all three.
  const reads = useReadContracts({
    allowFailure: false,
    contracts: [
      { ...manager, functionName: 'requestInfo', args: account && [account] },
      { ...manager, functionName: 'getLastReleaseFundsTimestamp' },
      { ...manager, functionName: 'getSharesToRelease' },
    ],
    query: {
      enabled: withdrawManager !== undefined && !!account,
      refetchInterval: POLL_MS,
    },
  });

  const refetch = useScopedRefetch({ chainId, vault, account });
  const { state: tx, write } = useContractWrite({
    units: overview?.units,
    onConfirmed: refetch,
  });

  // The raw error goes to the console only; the view shows plain text.
  useEffect(() => {
    if (reads.error) console.error(reads.error);
  }, [reads.error]);

  if (!account) return { status: 'no-wallet' };
  if (overviewData.status === 'error') return overviewData;
  if (overview && withdrawManager === undefined)
    return { status: 'no-withdraw-manager' };
  if (positionData.status === 'error') return positionData;
  if (gatesData.status === 'error') return gatesData;
  if (reads.isError) return { status: 'error', retry: () => reads.refetch() };
  if (
    !overview ||
    positionData.status !== 'ready' ||
    gatesData.status !== 'ready' ||
    !reads.data
  )
    return { status: 'loading' };

  const [info, lastReleaseTimestamp, sharesToRelease] = reads.data;
  const state = getClaimState({
    shares: info.shares,
    endWithdrawWindowTimestamp: info.endWithdrawWindowTimestamp,
    withdrawWindow: info.withdrawWindowInSeconds,
    lastReleaseTimestamp,
    sharesToRelease,
    balance: positionData.position.shares,
    now,
    pending: tx.status === 'pending',
  });

  return {
    status: 'ready',
    state,
    now,
    shareDecimals: overview.shareDecimals,
    wrongNetwork,
    gate: gatesData.gates.claim,
    tx,
    claim: () => {
      if (state.kind !== 'claimable' && state.kind !== 'partially-claimable')
        return;
      write({
        chainId,
        address: vault,
        abi: plasmaVaultAbi,
        functionName: 'redeemFromRequest',
        args: [state.shares, account, account],
      });
    },
  };
};
