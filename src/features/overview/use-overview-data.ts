import { useEffect } from 'react';
import {
  type Address,
  erc20Abi,
  getAddress,
  type Hex,
  isAddressEqual,
  maxUint256,
  slice,
  zeroAddress,
} from 'viem';
import { useReadContract, useReadContracts, useStorageAt } from 'wagmi';
import { feeAccountAbi } from '../../abi/fee-account.abi';
import { feeManagerAbi } from '../../abi/fee-manager.abi';
import { plasmaVaultAbi } from '../../abi/plasma-vault.abi';
import { withdrawManagerAbi } from '../../abi/withdraw-manager.abi';
import { isRevert } from '../errors/decode-tx-error';
import { useVault } from '../vault-input/vault-context';
import type { OverviewData } from './overview-context';

// PlasmaVaultStorageLib.WITHDRAW_MANAGER (fusion contracts/libraries/PlasmaVaultStorageLib.sol:722).
// The vault has no getter for its WithdrawManager, so the app reads the slot.
const WITHDRAW_MANAGER_SLOT =
  '0x465d2ff0062318fe6f4c7e9ac78cfcd70bc86a1d992722875ef83a9770513100';
// PlasmaVaultStorageLib.WITHDRAW_MANAGER_LEGACY_SLOT (:738), used by vaults deployed before the slot fix.
const WITHDRAW_MANAGER_LEGACY_SLOT =
  '0xb37e8684757599da669b8aea811ee2b3693b2582d2c730fab3f4965fa2ec3e11';

/** The WithdrawManager from the current slot, else the legacy one, as
 *  `getWithdrawManagerAddressWithLegacyFallback` does. `null` when both are
 *  zero, `undefined` while a slot is loading. */
export const withdrawManagerFromSlots = (
  current: Hex | undefined,
  legacy: Hex | undefined,
): Address | null | undefined => {
  if (current === undefined || legacy === undefined) return undefined;
  for (const value of [current, legacy]) {
    if (value === '0x') continue;
    const address = getAddress(slice(value, 12));
    if (!isAddressEqual(address, zeroAddress)) return address;
  }
  return null;
};

/** Reads the overview in three dependent rounds. The client's multicall
 *  batching sends each round's reads as one multicall3 call. */
export const useOverviewData = (): OverviewData => {
  const { chainId, address } = useVault();
  const vault = { chainId, address, abi: plasmaVaultAbi } as const;

  // Round 1: the vault itself, plus the WithdrawManager storage slot.
  const vaultReads = useReadContracts({
    allowFailure: false,
    contracts: [
      { ...vault, functionName: 'name' },
      { ...vault, functionName: 'decimals' },
      { ...vault, functionName: 'asset' },
      { ...vault, functionName: 'totalSupply' },
      { ...vault, functionName: 'cap' },
      { ...vault, functionName: 'getPerformanceFeeData' },
    ],
  });
  const slot = useStorageAt({ chainId, address, slot: WITHDRAW_MANAGER_SLOT });
  const legacySlot = useStorageAt({
    chainId,
    address,
    slot: WITHDRAW_MANAGER_LEGACY_SLOT,
  });

  const [name, decimals, asset, totalSupply, cap, feeData] =
    vaultReads.data ?? [];
  const withdrawManager = withdrawManagerFromSlots(slot.data, legacySlot.data);
  const feeAccount = feeData?.feeAccount;
  const hasCap = cap !== undefined && cap !== maxUint256;

  // Round 2: what round 1 points at.
  const assetReads = useReadContracts({
    allowFailure: false,
    contracts: [
      { chainId, address: asset, abi: erc20Abi, functionName: 'symbol' },
      { chainId, address: asset, abi: erc20Abi, functionName: 'decimals' },
      {
        ...vault,
        functionName: 'convertToAssets',
        args: [decimals === undefined ? 0n : 10n ** BigInt(decimals)],
      },
    ],
    query: { enabled: asset !== undefined && decimals !== undefined },
  });
  const capAssets = useReadContract({
    ...vault,
    functionName: 'convertToAssets',
    args: [cap ?? 0n],
    query: { enabled: hasCap },
  });
  const hasWithdrawManager = withdrawManager != null;
  const withdrawManagerReads = useReadContracts({
    allowFailure: false,
    contracts: [
      {
        chainId,
        address: withdrawManager ?? undefined,
        abi: withdrawManagerAbi,
        functionName: 'getWithdrawFee',
      },
      {
        chainId,
        address: withdrawManager ?? undefined,
        abi: withdrawManagerAbi,
        functionName: 'getRequestFee',
      },
    ],
    query: { enabled: hasWithdrawManager },
  });
  const hasFeeAccount =
    feeAccount !== undefined && !isAddressEqual(feeAccount, zeroAddress);
  const feeManager = useReadContract({
    chainId,
    address: feeAccount,
    abi: feeAccountAbi,
    functionName: 'FEE_MANAGER',
    query: { enabled: hasFeeAccount },
  });

  // Round 3: the deposit fee sits on the fee manager.
  const depositFee = useReadContract({
    chainId,
    address: feeManager.data,
    abi: feeManagerAbi,
    functionName: 'getDepositFee',
    query: { enabled: feeManager.data !== undefined },
  });
  // Older vaults predate the deposit fee: their fee account is a plain
  // account, so a revert in either read means no deposit fee.
  const noDepositFee = isRevert(feeManager.error) || isRevert(depositFee.error);

  const queries = [
    vaultReads,
    slot,
    legacySlot,
    assetReads,
    capAssets,
    withdrawManagerReads,
    ...(noDepositFee ? [] : [feeManager, depositFee]),
  ];
  const failed = queries.filter((query) => query.isError);
  const firstError = failed[0]?.error;

  // The raw error goes to the console only; the view shows plain text.
  useEffect(() => {
    if (firstError) console.error(firstError);
  }, [firstError]);

  if (failed.length > 0) {
    return {
      status: 'error',
      retry: () => {
        for (const query of failed) query.refetch();
      },
    };
  }

  if (
    name === undefined ||
    asset === undefined ||
    decimals === undefined ||
    totalSupply === undefined ||
    withdrawManager === undefined ||
    assetReads.data === undefined ||
    (hasCap && capAssets.data === undefined) ||
    (hasWithdrawManager && withdrawManagerReads.data === undefined) ||
    (hasFeeAccount &&
      !noDepositFee &&
      (feeManager.data === undefined || depositFee.data === undefined))
  ) {
    return { status: 'loading' };
  }

  const [assetSymbol, assetDecimals, sharePrice] = assetReads.data;
  return {
    status: 'ready',
    overview: {
      name,
      asset,
      assetSymbol,
      assetDecimals,
      shareDecimals: decimals,
      units: { assetDecimals, assetSymbol, shareDecimals: decimals },
      feeManager: noDepositFee ? null : (feeManager.data ?? null),
      sharePrice,
      totalSupply,
      cap:
        hasCap && cap !== undefined && capAssets.data !== undefined
          ? { shares: cap, assets: capAssets.data }
          : null,
      depositFee: noDepositFee ? 0n : (depositFee.data ?? 0n),
      withdrawManager,
      withdrawFee: withdrawManagerReads.data?.[0] ?? null,
      requestFee: withdrawManagerReads.data?.[1] ?? null,
    },
  };
};
