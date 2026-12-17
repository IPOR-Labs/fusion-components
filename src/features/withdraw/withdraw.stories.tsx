import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { base } from 'viem/chains';
import { VaultProvider } from '../vault-input/vault-context';
import { WithdrawView } from './withdraw';
import {
  WithdrawContext,
  type WithdrawData,
  type WithdrawForm,
} from './withdraw-context';

const HASH =
  '0xabc0000000000000000000000000000000000000000000000000000000000001';

// A 1000 USDC position, all of it available now, 250 typed. No
// WithdrawManager, so instant only.
const FORM: WithdrawForm = {
  asset: { symbol: 'USDC', decimals: 6 },
  value: 1_000_000000n,
  maxInstant: 1_000_000000n,
  feeRate: 0n,
  instantFee: undefined,
  hasWithdrawManager: false,
  withdrawWindow: 0n,
  requestFeeRate: 0n,
  shareDecimals: 18,
  openRequest: null,
  amountText: '250',
  setAmountText: fn(),
  amount: 250_000000n,
  amountInvalid: false,
  wrongNetwork: false,
  gates: { withdraw: null, redeem: null, request: null },
  tx: { status: 'idle' },
  withdraw: fn(),
  redeem: fn(),
  request: fn(),
};

// A WithdrawManager with a 1% request fee, a 2-day window and 100 USDC
// payable now.
const SCHEDULED: Partial<WithdrawForm> = {
  hasWithdrawManager: true,
  withdrawWindow: 172_800n,
  requestFeeRate: 10n ** 16n,
  maxInstant: 100_000000n,
};

const ready = (form: Partial<WithdrawForm> = {}): WithdrawData => ({
  status: 'ready',
  ...FORM,
  ...form,
});

const meta = {
  title: 'Withdraw',
  component: WithdrawView,
  args: { data: ready() },
  decorators: [
    (Story) => (
      <VaultProvider
        vault={{
          chainId: base.id,
          address: '0x2222222222222222222222222222222222222222',
        }}
      >
        <Story />
      </VaultProvider>
    ),
  ],
  render: (args) => (
    <WithdrawContext value={args.data}>
      <WithdrawView />
    </WithdrawContext>
  ),
} satisfies Meta<{ data: WithdrawData }>;

export default meta;
type Story = StoryObj<typeof meta>;

const formOf = (data: WithdrawData) =>
  data as Extract<WithdrawData, { status: 'ready' }>;

export const NoWallet: Story = {
  args: { data: { status: 'no-wallet' } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('Connect a wallet to withdraw.'),
    ).toBeVisible();
  },
};

export const Loading: Story = {
  args: { data: { status: 'loading' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Loading your position',
    );
  },
};

export const ReadError: Story = {
  args: { data: { status: 'error', retry: fn() } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Retry' }));
    await expect(
      (args.data as Extract<WithdrawData, { status: 'error' }>).retry,
    ).toHaveBeenCalled();
  },
};

export const NoPosition: Story = {
  args: {
    data: ready({
      value: 0n,
      maxInstant: 0n,
      amountText: '',
      amount: undefined,
    }),
  },
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByText('You have no shares in this vault.'),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Withdraw' }));
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
  },
};

/** Submit stays enabled: with no amount it focuses the input and sends nothing. */
export const EnterAmount: Story = {
  args: { data: ready({ amountText: '', amount: undefined }) },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByText('Enter an amount to withdraw.'),
    ).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Withdraw' }),
    ).toBeEnabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Withdraw' }));
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
    await expect(formOf(args.data).withdraw).not.toHaveBeenCalled();
    await expect(formOf(args.data).redeem).not.toHaveBeenCalled();
  },
};

export const InvalidAmount: Story = {
  args: {
    data: ready({
      amountText: '0,5,5',
      amount: undefined,
      amountInvalid: true,
    }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByText(
        'Invalid amount: use digits with one decimal point or comma, up to 6 decimals.',
      ),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Withdraw' }));
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
    await expect(formOf(args.data).withdraw).not.toHaveBeenCalled();
    await expect(formOf(args.data).redeem).not.toHaveBeenCalled();
  },
};

export const CheckingLiquidity: Story = {
  args: { data: ready({ maxInstant: undefined }) },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText(/Available instantly/)).toHaveTextContent(
      'checking…',
    );
    await expect(canvas.getByRole('button', { name: 'Max' })).toBeDisabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Withdraw' }));
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
  },
};

export const InstantWithdraw: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('You receive')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Withdraw' }));
    await expect(formOf(args.data).withdraw).toHaveBeenCalled();
    await expect(formOf(args.data).redeem).not.toHaveBeenCalled();
  },
};

export const MaxFillsPosition: Story = {
  args: { data: ready({ amountText: '', amount: undefined }) },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Max' }));
    await expect(formOf(args.data).setAmountText).toHaveBeenCalledWith('1000');
  },
};

/** The full position is a `redeem` of every share, not a `withdraw`. */
export const MaxRedeemsAll: Story = {
  args: { data: ready({ amountText: '1000', amount: 1_000_000000n }) },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByText('Redeems all your shares, so no dust is left.'),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Withdraw all' }));
    await expect(formOf(args.data).redeem).toHaveBeenCalled();
    await expect(formOf(args.data).withdraw).not.toHaveBeenCalled();
  },
};

/** Max `redeem` keeps amount − fee, unlike the instant payout (D48). */
export const MaxWithFee: Story = {
  // 1000 USDC at a 0.5% fee: a 5 USDC fee and a 995 USDC payout.
  args: {
    data: ready({
      amountText: '1000',
      amount: 1_000_000000n,
      feeRate: 5n * 10n ** 15n,
    }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Withdraw all' }));
    await expect(formOf(args.data).redeem).toHaveBeenCalled();
    await expect(canvas.getByText('Withdraw fee (0.5%)')).toBeVisible();
    await expect(canvas.getByText('5 USDC')).toBeVisible();
    await expect(
      canvas.getByText('You receive').nextElementSibling,
    ).toHaveTextContent('995 USDC');
  },
};

/** The full redeem reverts: Max fills what the search found, as a withdraw. */
export const MaxBelowPosition: Story = {
  args: {
    data: ready({ maxInstant: 600_000000n, amountText: '', amount: undefined }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText(/Available instantly/)).toHaveTextContent(
      '600 USDC',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Max' }));
    await expect(formOf(args.data).setAmountText).toHaveBeenCalledWith('600');
  },
};

export const AboveBalance: Story = {
  args: { data: ready({ amountText: '1500', amount: 1_500_000000n }) },
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByText('The amount is above your current value.'),
    ).toBeVisible();
    await expect(canvas.queryByText('You receive')).toBeNull();
    await expect(
      canvas.getByRole('button', { name: 'Withdraw' }),
    ).toBeEnabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Withdraw' }));
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
  },
};

export const FeeAndPayout: Story = {
  // 250 USDC at a 0.5% fee: the payout is the whole 250, and the fee is the
  // extra shares burned, 1.25 shares worth 1.25 USDC (D48).
  args: {
    data: ready({
      feeRate: 5n * 10n ** 15n,
      instantFee: { shares: 1_250000000000000000n, value: 1_250000n },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Withdraw fee (0.5%)')).toBeVisible();
    await expect(
      canvas.getByText('1.25 shares (1.25 USDC)', { exact: false }),
    ).toBeVisible();
    await expect(canvas.getByText('250 USDC')).toBeVisible();
  },
};

export const Locked: Story = {
  args: {
    data: ready({
      gates: {
        withdraw: { kind: 'locked', unlockTime: 1_900_000_000n },
        redeem: { kind: 'locked', unlockTime: 1_900_000_000n },
        request: null,
      },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(/locked/);
    await expect(
      canvas.getByRole('button', { name: 'Withdraw' }),
    ).toBeDisabled();
  },
};

export const RedeemPaused: Story = {
  args: {
    data: ready({
      amountText: '1000',
      amount: 1_000_000000n,
      gates: { withdraw: null, redeem: { kind: 'paused' }, request: null },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(/paused/);
    await expect(
      canvas.getByRole('button', { name: 'Withdraw all' }),
    ).toBeDisabled();
  },
};

/** A lock or pause makes every simulation revert, so the max instant is 0.
 *  With a WithdrawManager the instant gate shows first; the request runs only
 *  once the user chooses it. */
const gatedWithWithdrawManager = (
  form: Partial<WithdrawForm>,
  note: RegExp,
  requestLabel: string,
): Story => ({
  args: { data: ready({ ...SCHEDULED, maxInstant: 0n, ...form }) },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(note);
    await expect(
      canvas.getByRole('button', { name: 'Withdraw' }),
    ).toBeDisabled();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Request withdrawal instead' }),
    );
    await userEvent.click(canvas.getByRole('button', { name: requestLabel }));
    await expect(formOf(args.data).request).toHaveBeenCalled();
  },
});

export const LockedWithWithdrawManager = gatedWithWithdrawManager(
  {
    gates: {
      withdraw: { kind: 'locked', unlockTime: 1_900_000_000n },
      redeem: { kind: 'locked', unlockTime: 1_900_000_000n },
      request: null,
    },
  },
  /locked/,
  'Request withdrawal',
);

export const RedeemPausedWithWithdrawManager = gatedWithWithdrawManager(
  {
    amountText: '1000',
    amount: 1_000_000000n,
    gates: { withdraw: null, redeem: { kind: 'paused' }, request: null },
  },
  /paused/,
  'Request all',
);

const gatedBoth = (
  reason: NonNullable<WithdrawForm['gates']['withdraw']>,
  note: string,
): Story => ({
  args: {
    data: ready({ gates: { withdraw: reason, redeem: reason, request: null } }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(note);
    await expect(
      canvas.getByRole('button', { name: 'Withdraw' }),
    ).toBeDisabled();
  },
});

export const VaultClosed = gatedBoth({ kind: 'closed' }, 'The vault is closed');
export const ExternalState = gatedBoth(
  { kind: 'external-state', status: { kind: 'not-deployed' } },
  'off-chain balance market is not active yet',
);

export const Pending: Story = {
  args: { data: ready({ tx: { status: 'pending', step: 'wallet' } }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Confirm in your wallet…',
    );
    await expect(
      canvas.getByRole('button', { name: 'Withdraw' }),
    ).toBeDisabled();
  },
};

export const Success: Story = {
  args: {
    data: ready({
      amountText: '',
      amount: undefined,
      tx: { status: 'success', hash: HASH, safe: false },
    }),
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Transaction confirmed.',
    );
    // A new amount hides the old result.
    await userEvent.type(canvas.getByLabelText(/Amount/), '1');
    await expect(canvas.queryByText('Transaction confirmed.')).toBeNull();
  },
};

export const TransactionError: Story = {
  args: {
    data: ready({ tx: { status: 'error', message: 'Rejected in wallet' } }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Rejected in wallet',
    );
    await expect(
      canvas.getByRole('button', { name: 'Withdraw' }),
    ).toBeEnabled();
  },
};

/** Without a WithdrawManager an amount above the max instant is blocked:
 *  instant is the only path (U7). */
export const NoWithdrawManager: Story = {
  args: { data: ready({ maxInstant: 100_000000n }) },
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByText('The vault can pay up to 100 USDC now.'),
    ).toBeVisible();
    await expect(
      canvas.queryByRole('button', { name: /Request/ }),
    ).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Withdraw' }));
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
  },
};

/** With a WithdrawManager, Max fills the whole position, not the max instant. */
export const MaxWithWithdrawManager: Story = {
  args: { data: ready({ ...SCHEDULED, amountText: '', amount: undefined }) },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Max' }));
    await expect(formOf(args.data).setAmountText).toHaveBeenCalledWith('1000');
  },
};

/** Above the max instant: a scheduled request with the request fee and its
 *  payout (K13, K15, K16). */
export const Request: Story = {
  args: {
    data: ready({ ...SCHEDULED, amountText: '500', amount: 500_000000n }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText(/schedules a request/)).toHaveTextContent(
      /releases the funds within 1d\. Claim them by .+, or the request expires\./,
    );
    await expect(canvas.getByText('Request fee (1%)')).toBeVisible();
    await expect(canvas.getByText('5 USDC')).toBeVisible();
    await expect(canvas.getByText('495 USDC')).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Request withdrawal' }),
    );
    await expect(formOf(args.data).request).toHaveBeenCalled();
    await expect(formOf(args.data).withdraw).not.toHaveBeenCalled();
  },
};

/** The full position above the max instant requests every share. */
export const RequestAll: Story = {
  args: {
    data: ready({ ...SCHEDULED, amountText: '1000', amount: 1_000_000000n }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText(/for all your shares/)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Request all' }));
    await expect(formOf(args.data).request).toHaveBeenCalled();
    await expect(formOf(args.data).redeem).not.toHaveBeenCalled();
  },
};

/** An open request is shown; a new one says it replaces it. */
export const ReplaceRequest: Story = {
  args: {
    data: ready({
      ...SCHEDULED,
      openRequest: 200_000000000000000000n,
      amountText: '500',
      amount: 500_000000n,
    }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('Open request: 200 shares')).toBeVisible();
    await expect(canvas.getByText(/replaces your open request/)).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Replace request' }),
    );
    await expect(formOf(args.data).request).toHaveBeenCalled();
  },
};

/** An open request below the max instant: the instant path runs as usual. */
export const OpenRequestInstant: Story = {
  args: {
    data: ready({
      ...SCHEDULED,
      openRequest: 200_000000000000000000n,
      amountText: '50',
      amount: 50_000000n,
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Open request: 200 shares')).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Withdraw' }),
    ).toBeEnabled();
  },
};

/** The amount's shares are still loading: the request waits for them. */
export const RequestLoadingShares: Story = {
  args: {
    data: ready({
      ...SCHEDULED,
      amountText: '500',
      amount: 500_000000n,
      request: undefined,
    }),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Request withdrawal' }),
    );
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
  },
};
