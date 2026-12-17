import {
  BaseError,
  ContractFunctionRevertedError,
  formatUnits,
  HttpRequestError,
  RpcRequestError,
  TimeoutError,
  UserRejectedRequestError,
  WebSocketRequestError,
} from 'viem';

/** Decimals and symbol to show amounts in an error message. Without them
 *  amounts show in base units. */
export interface ErrorUnits {
  assetDecimals: number;
  assetSymbol: string;
  shareDecimals: number;
}

interface Format {
  assets: (value: bigint) => string;
  shares: (value: bigint) => string;
}

type Message = (args: readonly unknown[], format: Format) => string;

const ZERO_AMOUNT: Message = () => 'Enter an amount above zero.';
const EXTERNAL_STATE: Message = () =>
  'The vault is blocked until its external balances are checked. Try again later.';
const NO_WITHDRAW_MANAGER: Message = () =>
  'Scheduled withdraws are not set up on this vault.';

const big = (args: readonly unknown[], index: number) => args[index] as bigint;

/** One plain message per error name of `fusionErrorsAbi` that a user can hit.
 *  Errors only an admin call reverts with are left out and get the generic
 *  message with their name. */
export const ERROR_MESSAGES: Record<string, Message> = {
  AccountIsLocked: (args) =>
    `Your shares are locked until ${new Date(Number(big(args, 0)) * 1000).toLocaleString()}.`,
  AccessManagedUnauthorized: () =>
    'This wallet may not do this on the vault: it is not whitelisted, or the vault is closed.',
  FunctionPaused: () => 'This action is paused on the vault.',
  ExchangeRateOutOfRange: () =>
    "The vault's share price is outside its allowed range. Try again later.",
  ExternalStatePreHookPaused: EXTERNAL_STATE,
  ExternalStatePreHookStale: EXTERNAL_STATE,
  ExternalStatePreHookBigChangeDetected: EXTERNAL_STATE,
  ExternalStatePreHookExecutorNotDeployed: EXTERNAL_STATE,
  ERC20ExceededCap: (args, f) =>
    `This deposit would pass the vault's supply cap of ${f.shares(big(args, 1))}.`,
  ERC4626ExceededMaxDeposit: (args, f) =>
    `The vault accepts at most ${f.assets(big(args, 2))} now.`,
  ERC4626ExceededMaxMint: (args, f) =>
    `The vault accepts at most ${f.shares(big(args, 2))} now.`,
  ERC4626ExceededMaxWithdraw: (args, f) =>
    `You can withdraw at most ${f.assets(big(args, 2))} now.`,
  ERC4626ExceededMaxRedeem: (args, f) =>
    `You can redeem at most ${f.shares(big(args, 2))} now.`,
  ERC20InsufficientBalance: () => 'Your balance is too low for this amount.',
  ERC20InsufficientAllowance: () =>
    'The approval is too low for this amount. Approve again.',
  NoSharesToRedeem: ZERO_AMOUNT,
  NoSharesToMint: ZERO_AMOUNT,
  NoAssetsToWithdraw: ZERO_AMOUNT,
  NoSharesToWithdraw: ZERO_AMOUNT,
  NoAssetsToDeposit: ZERO_AMOUNT,
  NoSharesToDeposit: ZERO_AMOUNT,
  WithdrawManagerZeroShares: ZERO_AMOUNT,
  // PlasmaVault.sol:237 has one argument (redeemFromRequest), WithdrawManager.sol:37 three (instant withdraw).
  WithdrawManagerInvalidSharesToRelease: (args) =>
    args.length === 1
      ? 'This request cannot be claimed now: its funds are not released yet, its window has passed, or the amount is above the request.'
      : "The vault's free balance is held for released withdraw requests. Withdraw less, or request a scheduled withdraw.",
  WithdrawManagerRequestNotBacked: (args, f) =>
    `You hold ${f.shares(big(args, 1))}, fewer than you request.`,
  WithdrawManagerRequestCapExceeded: (args, f) =>
    `You can claim at most ${f.shares(big(args, 1))}: the shares you held without a break since the request.`,
  WithdrawManagerReleasedRequestPending: () =>
    'Your current request is released and in its claim window. Claim it before you request again.',
  WithdrawManagerNotSet: NO_WITHDRAW_MANAGER,
  WithdrawManagerPlasmaVaultNotSet: NO_WITHDRAW_MANAGER,
  AssetPriceIsZero: () =>
    "The vault's asset price reads zero. Try again later.",
};

const formatFor = (units?: ErrorUnits): Format => {
  if (!units) {
    return {
      assets: (value) => `${value} asset base units`,
      shares: (value) => `${value} share base units`,
    };
  }
  return {
    assets: (value) =>
      `${formatUnits(value, units.assetDecimals)} ${units.assetSymbol}`,
    shares: (value) => `${formatUnits(value, units.shareDecimals)} shares`,
  };
};

const isNetworkError = (error: unknown) =>
  error instanceof HttpRequestError ||
  error instanceof RpcRequestError ||
  error instanceof TimeoutError ||
  error instanceof WebSocketRequestError;

/** True when a read reverted on chain, false when the request itself failed. */
export const isRevert = (error: unknown) =>
  error instanceof BaseError &&
  error.walk((e) => e instanceof ContractFunctionRevertedError) !== null;

/** Turns any error a simulate, write or receipt wait throws into one plain
 *  sentence. Render it as text; log the raw error to the console. */
export const decodeTxError = (error: unknown, units?: ErrorUnits): string => {
  if (!(error instanceof BaseError)) {
    return 'Transaction failed. See the console for details.';
  }
  if (error.walk((e) => e instanceof UserRejectedRequestError)) {
    return 'Rejected in wallet';
  }

  const reverted = error.walk(
    (e) => e instanceof ContractFunctionRevertedError,
  );
  if (reverted instanceof ContractFunctionRevertedError) {
    const selector = reverted.raw?.slice(0, 10);
    const decoded = reverted.data;
    const message = decoded && ERROR_MESSAGES[decoded.errorName];
    if (message) return message(decoded.args ?? [], formatFor(units));
    if (decoded) {
      return `Transaction would fail (${decoded.errorName}, error ${selector}).`;
    }
    if (selector) return `Transaction would fail (error ${selector}).`;
  }

  if (error.walk(isNetworkError)) return 'Network problem, retry';
  return 'Transaction failed. See the console for details.';
};
