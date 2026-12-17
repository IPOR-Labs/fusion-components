import {
  BaseError,
  ContractFunctionRevertedError,
  encodeErrorResult,
  type Hex,
  HttpRequestError,
  RpcRequestError,
  TimeoutError,
  UserRejectedRequestError,
  WebSocketRequestError,
} from 'viem';
import { describe, expect, it } from 'vitest';
import { fusionErrorsAbi } from '../../abi/errors.abi';
import { decodeTxError, ERROR_MESSAGES, isRevert } from './decode-tx-error';

const ACCOUNT = '0x1111111111111111111111111111111111111111';
const UNITS = { assetDecimals: 6, assetSymbol: 'USDC', shareDecimals: 8 };

/** A revert as wagmi's simulateContract throws it: the decoded error under a
 *  wrapping error. */
const revert = (data: Hex) => {
  return new BaseError('The contract function reverted.', {
    cause: new ContractFunctionRevertedError({
      abi: fusionErrorsAbi,
      data,
      functionName: 'redeem',
    }),
  });
};

const revertWith = (errorName: string, args: readonly unknown[] = []) => {
  return revert(
    encodeErrorResult({
      abi: fusionErrorsAbi,
      errorName,
      args,
    } as Parameters<typeof encodeErrorResult>[0]),
  );
};

const UNLOCK = 1_767_225_600n;

const CASES: [name: string, args: unknown[], message: string][] = [
  [
    'AccountIsLocked',
    [UNLOCK],
    `Your shares are locked until ${new Date(Number(UNLOCK) * 1000).toLocaleString()}.`,
  ],
  [
    'AccessManagedUnauthorized',
    [ACCOUNT],
    'This wallet may not do this on the vault: it is not whitelisted, or the vault is closed.',
  ],
  ['FunctionPaused', ['0x6e553f65'], 'This action is paused on the vault.'],
  [
    'ExchangeRateOutOfRange',
    [1n, 2n, 3n],
    "The vault's share price is outside its allowed range. Try again later.",
  ],
  [
    'ExternalStatePreHookPaused',
    [],
    'The vault is blocked until its external balances are checked. Try again later.',
  ],
  [
    'ExternalStatePreHookStale',
    [1n, 2n, 3n],
    'The vault is blocked until its external balances are checked. Try again later.',
  ],
  [
    'ExternalStatePreHookBigChangeDetected',
    [1n, 2n, 3n],
    'The vault is blocked until its external balances are checked. Try again later.',
  ],
  [
    'ExternalStatePreHookExecutorNotDeployed',
    [],
    'The vault is blocked until its external balances are checked. Try again later.',
  ],
  [
    'ERC20ExceededCap',
    [2n * 10n ** 8n, 10n ** 8n],
    "This deposit would pass the vault's supply cap of 1 shares.",
  ],
  [
    'ERC4626ExceededMaxDeposit',
    [ACCOUNT, 2_000000n, 1_500000n],
    'The vault accepts at most 1.5 USDC now.',
  ],
  [
    'ERC4626ExceededMaxMint',
    [ACCOUNT, 2n, 10n ** 8n],
    'The vault accepts at most 1 shares now.',
  ],
  [
    'ERC4626ExceededMaxWithdraw',
    [ACCOUNT, 2_000000n, 250000n],
    'You can withdraw at most 0.25 USDC now.',
  ],
  [
    'ERC4626ExceededMaxRedeem',
    [ACCOUNT, 2n, 5n * 10n ** 7n],
    'You can redeem at most 0.5 shares now.',
  ],
  [
    'ERC20InsufficientBalance',
    [ACCOUNT, 1n, 2n],
    'Your balance is too low for this amount.',
  ],
  [
    'ERC20InsufficientAllowance',
    [ACCOUNT, 1n, 2n],
    'The approval is too low for this amount. Approve again.',
  ],
  ['NoSharesToRedeem', [], 'Enter an amount above zero.'],
  ['NoSharesToMint', [], 'Enter an amount above zero.'],
  ['NoAssetsToWithdraw', [], 'Enter an amount above zero.'],
  ['NoSharesToWithdraw', [], 'Enter an amount above zero.'],
  ['NoAssetsToDeposit', [], 'Enter an amount above zero.'],
  ['NoSharesToDeposit', [], 'Enter an amount above zero.'],
  ['WithdrawManagerZeroShares', [], 'Enter an amount above zero.'],
  [
    'WithdrawManagerRequestNotBacked',
    [ACCOUNT, 10n ** 8n, 2n * 10n ** 8n],
    'You hold 1 shares, fewer than you request.',
  ],
  [
    'WithdrawManagerRequestCapExceeded',
    [ACCOUNT, 10n ** 8n, 2n * 10n ** 8n],
    'You can claim at most 1 shares: the shares you held without a break since the request.',
  ],
  [
    'WithdrawManagerReleasedRequestPending',
    [ACCOUNT, 1n],
    'Your current request is released and in its claim window. Claim it before you request again.',
  ],
  [
    'WithdrawManagerNotSet',
    [],
    'Scheduled withdraws are not set up on this vault.',
  ],
  [
    'WithdrawManagerPlasmaVaultNotSet',
    [],
    'Scheduled withdraws are not set up on this vault.',
  ],
  [
    'AssetPriceIsZero',
    [],
    "The vault's asset price reads zero. Try again later.",
  ],
];

describe('decodeTxError', () => {
  it.each(CASES)('maps %s', (name, args, message) => {
    expect(decodeTxError(revertWith(name, args), UNITS)).toBe(message);
  });

  it('has a test case for every table entry', () => {
    // The two WithdrawManagerInvalidSharesToRelease variants have their own tests below.
    const tested = new Set([
      ...CASES.map(([name]) => name),
      'WithdrawManagerInvalidSharesToRelease',
    ]);
    for (const name of Object.keys(ERROR_MESSAGES)) {
      expect(tested, name).toContain(name);
    }
  });

  it('tells the PlasmaVault claim error (one argument) apart', () => {
    expect(
      decodeTxError(revertWith('WithdrawManagerInvalidSharesToRelease', [1n])),
    ).toBe(
      'This request cannot be claimed now: its funds are not released yet, its window has passed, or the amount is above the request.',
    );
  });

  it('tells the WithdrawManager instant withdraw error (three arguments) apart', () => {
    expect(
      decodeTxError(
        revertWith('WithdrawManagerInvalidSharesToRelease', [1n, 2n, 3n]),
      ),
    ).toBe(
      "The vault's free balance is held for released withdraw requests. Withdraw less, or request a scheduled withdraw.",
    );
  });

  it('shows amounts in base units without units', () => {
    expect(
      decodeTxError(
        revertWith('ERC4626ExceededMaxWithdraw', [ACCOUNT, 2n, 250000n]),
      ),
    ).toBe('You can withdraw at most 250000 asset base units now.');
  });

  it('reads a wallet rejection as Rejected in wallet', () => {
    const error = new BaseError('Request failed.', {
      cause: new UserRejectedRequestError(new Error('User denied')),
    });
    expect(decodeTxError(error)).toBe('Rejected in wallet');
  });

  it.each([
    [
      'HttpRequestError',
      new HttpRequestError({ url: 'https://rpc.example', status: 503 }),
    ],
    [
      'RpcRequestError',
      new RpcRequestError({
        body: {},
        error: { code: -32000, message: 'boom' },
        url: 'https://rpc.example',
      }),
    ],
    [
      'TimeoutError',
      new TimeoutError({ body: {}, url: 'https://rpc.example' }),
    ],
    [
      'WebSocketRequestError',
      new WebSocketRequestError({ url: 'wss://rpc.example' }),
    ],
  ])('reads %s as a network problem', (_name, cause) => {
    const error = new BaseError('Request failed.', { cause });
    expect(decodeTxError(error)).toBe('Network problem, retry');
  });
  it('names a decoded error the table lacks, with its selector', () => {
    expect(decodeTxError(revertWith('UnsupportedFuse'))).toMatch(
      /^Transaction would fail \(UnsupportedFuse, error 0x[0-9a-f]{8}\)\.$/,
    );
  });

  it('shows the selector of an unknown error', () => {
    expect(decodeTxError(revert('0xdeadbeef0000'))).toBe(
      'Transaction would fail (error 0xdeadbeef).',
    );
  });

  it('gives a generic message for anything else', () => {
    expect(decodeTxError(new Error('boom'))).toBe(
      'Transaction failed. See the console for details.',
    );
  });
});

describe('isRevert', () => {
  // Shapes seen on Ethereum for the older vault 0xabab…3e3e (issue 50).
  it("is true for a fee account's FEE_MANAGER revert without data", () => {
    expect(isRevert(revert('0x'))).toBe(true);
  });

  it('is true for a prehooks reader revert with an unknown selector', () => {
    expect(isRevert(revert('0x1425ea42'))).toBe(true);
  });

  it('is false for a network error, a plain error and no error', () => {
    expect(isRevert(new HttpRequestError({ url: 'https://rpc.example' }))).toBe(
      false,
    );
    expect(isRevert(new Error('boom'))).toBe(false);
    expect(isRevert(null)).toBe(false);
  });
});
