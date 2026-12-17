import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import {
  BaseError,
  ContractFunctionRevertedError,
  encodeErrorResult,
  type Hex,
  HttpRequestError,
  UserRejectedRequestError,
} from 'viem';
import { base } from 'viem/chains';
import { fusionErrorsAbi } from '../../abi/errors.abi';
import { decodeTxError } from '../errors/decode-tx-error';
import { VaultProvider } from '../vault-input/vault-context';
import { TransactionFeedback } from './transaction-feedback';

const HASH =
  '0xabc0000000000000000000000000000000000000000000000000000000000001';
const ACCOUNT_VAULT = '0x2222222222222222222222222222222222222222';
const UNITS = { assetDecimals: 6, assetSymbol: 'USDC', shareDecimals: 8 };

// Each error story runs a real viem error through the decoder.
const reverted = (data: Hex) => {
  return new BaseError('The contract function reverted.', {
    cause: new ContractFunctionRevertedError({
      abi: fusionErrorsAbi,
      data,
      functionName: 'redeem',
    }),
  });
};

const errorState = (error: unknown) => {
  return { status: 'error' as const, message: decodeTxError(error, UNITS) };
};

const VAULT = { chainId: base.id, address: ACCOUNT_VAULT } as const;

const meta = {
  title: 'Transactions/Feedback',
  component: TransactionFeedback,
  decorators: [
    (Story) => (
      <VaultProvider vault={VAULT}>
        <Story />
      </VaultProvider>
    ),
  ],
} satisfies Meta<typeof TransactionFeedback>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Simulating: Story = {
  args: { state: { status: 'pending', step: 'simulate' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Checking the transaction…',
    );
  },
};

export const InWallet: Story = {
  args: { state: { status: 'pending', step: 'wallet' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Confirm in your wallet…',
    );
  },
};

export const WaitingForReceipt: Story = {
  args: { state: { status: 'pending', step: 'receipt' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Waiting for confirmation…',
    );
  },
};

export const Confirmed: Story = {
  args: { state: { status: 'success', hash: HASH, safe: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      `Transaction confirmed. ${HASH}`,
    );
    const link = canvas.getByRole('link');
    await expect(link).toHaveAttribute(
      'href',
      `https://basescan.org/tx/${HASH}`,
    );
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  },
};

export const SubmittedToSafe: Story = {
  args: { state: { status: 'success', hash: HASH, safe: true } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Submitted to your Safe.',
    );
    await expect(canvas.queryByRole('link')).toBeNull();
  },
};

export const RejectedInWallet: Story = {
  args: {
    state: errorState(
      new BaseError('Request failed.', {
        cause: new UserRejectedRequestError(new Error('User denied')),
      }),
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Rejected in wallet',
    );
  },
};

export const NetworkProblem: Story = {
  args: {
    state: errorState(
      new BaseError('Request failed.', {
        cause: new HttpRequestError({
          url: 'https://rpc.example',
          status: 503,
        }),
      }),
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Network problem, retry',
    );
  },
};

/** Access group: lock, whitelist, closed, pause and pre-hook blocks. */
export const AccountLocked: Story = {
  args: {
    state: errorState(
      reverted(
        encodeErrorResult({
          abi: fusionErrorsAbi,
          errorName: 'AccountIsLocked',
          args: [1_767_225_600n],
        }),
      ),
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Your shares are locked until',
    );
  },
};

/** Limit group: supply cap, max deposit, max withdraw, zero amounts. */
export const SupplyCap: Story = {
  args: {
    state: errorState(
      reverted(
        encodeErrorResult({
          abi: fusionErrorsAbi,
          errorName: 'ERC20ExceededCap',
          args: [2n * 10n ** 8n, 10n ** 8n],
        }),
      ),
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      "This deposit would pass the vault's supply cap of 1 shares.",
    );
  },
};

/** Withdraw request group: claim, request cap and released request errors. */
export const ClaimNotReleased: Story = {
  args: {
    state: errorState(
      reverted(
        encodeErrorResult({
          abi: fusionErrorsAbi,
          errorName: 'WithdrawManagerInvalidSharesToRelease',
          args: [1n],
        }),
      ),
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'This request cannot be claimed now',
    );
  },
};

// One story per distinct message of ERROR_MESSAGES. The text asserted is the
// part of the message that tells the cases apart.
const ACCOUNT = '0x1111111111111111111111111111111111111111';

const revertStory = (
  errorName: string,
  args: readonly unknown[],
  text: string,
): Story => {
  return {
    args: {
      state: errorState(
        reverted(
          encodeErrorResult({
            abi: fusionErrorsAbi,
            errorName,
            args,
          } as Parameters<typeof encodeErrorResult>[0]),
        ),
      ),
    },
    play: async ({ canvas }) => {
      await expect(canvas.getByRole('alert')).toHaveTextContent(text);
    },
  };
};

export const NotWhitelisted = revertStory(
  'AccessManagedUnauthorized',
  [ACCOUNT],
  'it is not whitelisted, or the vault is closed',
);
export const Paused = revertStory(
  'FunctionPaused',
  ['0x6e553f65'],
  'This action is paused on the vault.',
);
export const SharePriceOutOfRange = revertStory(
  'ExchangeRateOutOfRange',
  [1n, 2n, 3n],
  "The vault's share price is outside its allowed range.",
);
export const ExternalStateBlocked = revertStory(
  'ExternalStatePreHookPaused',
  [],
  'The vault is blocked until its external balances are checked.',
);
export const MaxDeposit = revertStory(
  'ERC4626ExceededMaxDeposit',
  [ACCOUNT, 2_000000n, 1_500000n],
  'The vault accepts at most 1.5 USDC now.',
);
export const MaxMint = revertStory(
  'ERC4626ExceededMaxMint',
  [ACCOUNT, 2n, 10n ** 8n],
  'The vault accepts at most 1 shares now.',
);
export const MaxWithdraw = revertStory(
  'ERC4626ExceededMaxWithdraw',
  [ACCOUNT, 2_000000n, 250000n],
  'You can withdraw at most 0.25 USDC now.',
);
export const MaxRedeem = revertStory(
  'ERC4626ExceededMaxRedeem',
  [ACCOUNT, 2n, 5n * 10n ** 7n],
  'You can redeem at most 0.5 shares now.',
);
export const BalanceTooLow = revertStory(
  'ERC20InsufficientBalance',
  [ACCOUNT, 1n, 2n],
  'Your balance is too low for this amount.',
);
export const ApprovalTooLow = revertStory(
  'ERC20InsufficientAllowance',
  [ACCOUNT, 1n, 2n],
  'The approval is too low for this amount. Approve again.',
);
export const ZeroAmount = revertStory(
  'NoSharesToRedeem',
  [],
  'Enter an amount above zero.',
);
export const RequestNotBacked = revertStory(
  'WithdrawManagerRequestNotBacked',
  [ACCOUNT, 10n ** 8n, 2n * 10n ** 8n],
  'You hold 1 shares, fewer than you request.',
);
export const RequestCapExceeded = revertStory(
  'WithdrawManagerRequestCapExceeded',
  [ACCOUNT, 10n ** 8n, 2n * 10n ** 8n],
  'You can claim at most 1 shares',
);
export const ReleasedRequestPending = revertStory(
  'WithdrawManagerReleasedRequestPending',
  [ACCOUNT, 1n],
  'Your current request is released and in its claim window. Claim it before you request again.',
);
export const NoWithdrawManager = revertStory(
  'WithdrawManagerNotSet',
  [],
  'Scheduled withdraws are not set up on this vault.',
);
export const AssetPriceZero = revertStory(
  'AssetPriceIsZero',
  [],
  "The vault's asset price reads zero.",
);
export const InstantWithdrawHeld = revertStory(
  'WithdrawManagerInvalidSharesToRelease',
  [1n, 2n, 3n],
  "The vault's free balance is held for released withdraw requests.",
);

/** A decoded error the table lacks: generic message with its name and selector. */
export const DecodedErrorNotInTable: Story = {
  ...revertStory(
    'UnsupportedFuse',
    [],
    'Transaction would fail (UnsupportedFuse, error 0x',
  ),
};

export const UnknownError: Story = {
  args: { state: errorState(reverted('0xdeadbeef')) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Transaction would fail (error 0xdeadbeef).',
    );
  },
};

/** An error that is not a viem error: the generic message. */
export const PlainError: Story = {
  args: { state: errorState(new Error('boom')) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Transaction failed. See the console for details.',
    );
  },
};

export const MarkupStaysText: Story = {
  args: {
    state: { status: 'error', message: '<img src=x onerror=alert(1)>' },
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      '<img src=x onerror=alert(1)>',
    );
    await expect(canvasElement.querySelector('img')).toBeNull();
  },
};
