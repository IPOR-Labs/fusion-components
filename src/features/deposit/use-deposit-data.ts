import { useEffect, useState } from 'react';
import { erc20Abi, maxUint256, zeroAddress } from 'viem';
import {
  useBalance,
  useConfig,
  useConnection,
  useEstimateFeesPerGas,
  useReadContract,
  useReadContracts,
} from 'wagmi';
import { erc4626ZapInWithNativeTokenAbi } from '../../abi/erc4626-zap-in-with-native-token.abi';
import { feeManagerAbi } from '../../abi/fee-manager.abi';
import { plasmaVaultAbi } from '../../abi/plasma-vault.abi';
import { useGates } from '../gates/use-gates';
import { useOverviewData } from '../overview/use-overview-data';
import { useScopedRefetch } from '../reads/scoped-refetch';
import { parseAmount } from '../transactions/parse-amount';
import { useContractWrite } from '../transactions/use-contract-write';
import { useVault } from '../vault-input/vault-context';
import { useWalletChain } from '../wallet/use-wallet-chain';
import { approveAbi } from './approve.abi';
import type { DepositData } from './deposit-context';
import {
  buildZapIn,
  nativeMax,
  pickNativeZaps,
  ZAP_IN_NATIVE_TOKEN_ADDRESS,
  zapCanDeposit,
} from './native-zaps';

/** Reads what the deposit form needs and returns its actions. The overview
 *  reads are shared with the overview view (same query keys, one request). */
export const useDepositData = (): DepositData => {
  const { chainId, address: vault } = useVault();
  const { address: account } = useConnection();
  const { wrongNetwork } = useWalletChain();
  const overviewData = useOverviewData();
  const zapInAddress = ZAP_IN_NATIVE_TOKEN_ADDRESS[chainId];
  const gatesData = useGates(zapInAddress);
  const [amountText, setAmountText] = useState('');
  const [payNative, setPayNative] = useState(false);
  const nativeCurrency = useConfig().chains.find(
    (chain) => chain.id === chainId,
  )?.nativeCurrency;

  const overview =
    overviewData.status === 'ready' ? overviewData.overview : undefined;
  const zap = overview ? pickNativeZaps(chainId, overview.asset)[0] : undefined;
  const native =
    zap &&
    zapInAddress &&
    nativeCurrency &&
    gatesData.status === 'ready' &&
    zapCanDeposit(gatesData.depositRole, gatesData.zapHasRole)
      ? { symbol: nativeCurrency.symbol, decimals: nativeCurrency.decimals }
      : undefined;
  const useNative = payNative && native !== undefined;
  const parsed = overview
    ? parseAmount(
        amountText,
        useNative ? native.decimals : overview.assetDecimals,
      )
    : undefined;
  const amount = parsed === 'invalid' ? undefined : parsed;
  const user = account ?? zeroAddress;

  const accountReads = useReadContracts({
    allowFailure: false,
    contracts: [
      {
        chainId,
        address: overview?.asset,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [user],
      },
      {
        chainId,
        address: overview?.asset,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [user, vault],
      },
      {
        chainId,
        address: vault,
        abi: plasmaVaultAbi,
        functionName: 'maxDeposit',
        args: [user],
      },
    ],
    query: { enabled: overview !== undefined && account !== undefined },
  });

  const nativeBalance = useBalance({
    chainId,
    address: account,
    query: { enabled: native !== undefined && account !== undefined },
  });
  const fees = useEstimateFeesPerGas({
    chainId,
    query: { enabled: useNative },
  });

  // Onboarding contribution: amount → shares → fee shares → fee assets, as
  // the main app does. Skipped when the fee rate is 0.
  const hasFee =
    overview !== undefined &&
    overview.depositFee > 0n &&
    overview.feeManager !== null &&
    amount !== undefined &&
    amount > 0n;
  const shares = useReadContract({
    chainId,
    address: vault,
    abi: plasmaVaultAbi,
    functionName: 'convertToShares',
    args: [amount ?? 0n],
    query: { enabled: hasFee },
  });
  const feeShares = useReadContract({
    chainId,
    address: overview?.feeManager ?? undefined,
    abi: feeManagerAbi,
    functionName: 'calculateDepositFee',
    args: [shares.data ?? 0n],
    query: { enabled: hasFee && shares.data !== undefined },
  });
  const feeAssets = useReadContract({
    chainId,
    address: vault,
    abi: plasmaVaultAbi,
    functionName: 'convertToAssets',
    args: [feeShares.data ?? 0n],
    query: { enabled: hasFee && feeShares.data !== undefined },
  });

  const refetch = useScopedRefetch({ chainId, vault, account });
  const { state: tx, write } = useContractWrite({
    units: overview?.units,
    onConfirmed: refetch,
  });

  const queries = [
    accountReads,
    shares,
    feeShares,
    feeAssets,
    ...(native ? [nativeBalance] : []),
  ];
  const failed = queries.filter((query) => query.isError);
  const firstError = failed[0]?.error;

  // The raw error goes to the console only; the view shows plain text.
  useEffect(() => {
    if (firstError) console.error(firstError);
  }, [firstError]);

  if (!account) return { status: 'no-wallet' };
  if (overviewData.status === 'error') return overviewData;
  if (gatesData.status === 'error') return gatesData;
  if (failed.length > 0) {
    return {
      status: 'error',
      retry: () => {
        for (const query of failed) query.refetch();
      },
    };
  }
  if (
    !overview ||
    !accountReads.data ||
    gatesData.status === 'loading' ||
    (useNative && nativeBalance.data === undefined)
  )
    return { status: 'loading' };

  const [balance, allowance, maxDeposit] = accountReads.data;
  const asset = overview.asset;
  const approveCall = (value: bigint) =>
    write({
      chainId,
      address: asset,
      abi: approveAbi,
      functionName: 'approve',
      args: [vault, value],
    });

  return {
    status: 'ready',
    chainId,
    asset: useNative
      ? {
          address: zeroAddress,
          symbol: native.symbol,
          decimals: native.decimals,
        }
      : {
          address: asset,
          symbol: overview.assetSymbol,
          decimals: overview.assetDecimals,
        },
    vaultSymbol: overview.assetSymbol,
    native: native
      ? {
          symbol: native.symbol,
          selected: useNative,
          setSelected: setPayNative,
        }
      : null,
    balance: useNative ? (nativeBalance.data?.value ?? 0n) : balance,
    // Native token needs no approval.
    allowance: useNative ? maxUint256 : allowance,
    max: useNative
      ? fees.data &&
        nativeMax(nativeBalance.data?.value ?? 0n, fees.data.maxFeePerGas)
      : balance,
    maxDeposit,
    feeRate: overview.depositFee,
    amountText,
    setAmountText,
    amount,
    amountInvalid: parsed === 'invalid',
    feeAssets: hasFee ? feeAssets.data : 0n,
    wrongNetwork,
    gate: gatesData.gates.deposit,
    tx,
    revoke: () => approveCall(0n),
    approve: () => approveCall(amount ?? 0n),
    deposit: () =>
      useNative && zap && zapInAddress && amount !== undefined
        ? write({
            chainId,
            address: zapInAddress,
            abi: erc4626ZapInWithNativeTokenAbi,
            functionName: 'zapIn',
            args: [
              buildZapIn({
                zap,
                asset,
                vault,
                receiver: account,
                amount,
              }),
            ],
            value: amount,
          })
        : write({
            chainId,
            address: vault,
            abi: plasmaVaultAbi,
            functionName: 'deposit',
            args: [amount ?? 0n, account],
          }),
  };
};
