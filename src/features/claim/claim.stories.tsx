import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { ClaimView } from './claim';
import type { ClaimData, ClaimForm } from './claim-context';
import { ClaimContext } from './claim-context';

// Request windows end one day and one hour after NOW.
const NOW = 1_800_000_000n;
const ENDS_AT = NOW + 90_000n;

const FORM: ClaimForm = {
  state: { kind: 'claimable', shares: 500n * 10n ** 18n, endsAt: ENDS_AT },
  now: NOW,
  shareDecimals: 18,
  wrongNetwork: false,
  gate: null,
  tx: { status: 'idle' },
  claim: fn(),
};

const ready = (form: Partial<ClaimForm> = {}): ClaimData => ({
  status: 'ready',
  ...FORM,
  ...form,
});

const meta = {
  title: 'Claim',
  component: ClaimView,
  args: { data: ready() },
  render: (args) => (
    <ClaimContext value={args.data}>
      <ClaimView />
    </ClaimContext>
  ),
} satisfies Meta<{ data: ClaimData }>;

export default meta;
type Story = StoryObj<typeof meta>;

const formOf = (data: ClaimData) =>
  data as Extract<ClaimData, { status: 'ready' }>;

export const NoWallet: Story = {
  args: { data: { status: 'no-wallet' } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('Connect a wallet to see your request.'),
    ).toBeVisible();
  },
};

export const Loading: Story = {
  args: { data: { status: 'loading' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Loading your request',
    );
  },
};

export const ReadError: Story = {
  args: { data: { status: 'error', retry: fn() } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Retry' }));
    await expect(
      (args.data as Extract<ClaimData, { status: 'error' }>).retry,
    ).toHaveBeenCalled();
  },
};

/** No WithdrawManager: the vault offers instant withdraw only (U7). */
export const NoWithdrawManager: Story = {
  args: { data: { status: 'no-withdraw-manager' } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('heading')).toBeNull();
  },
};

export const NoRequest: Story = {
  args: { data: ready({ state: { kind: 'no-request' } }) },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('You have no withdraw request in this vault.'),
    ).toBeVisible();
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

export const WaitingForWindow: Story = {
  args: {
    data: ready({
      state: {
        kind: 'waiting-for-window',
        opensAt: NOW + 3_600n + 120n,
        endsAt: ENDS_AT,
      },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/preparing the funds/)).toHaveTextContent(
      'Claiming opens in about 1h 2m (estimated), and the request expires in 1d 1h.',
    );
    await expect(canvas.getByRole('button', { name: 'Claim' })).toBeDisabled();
  },
};

/** D25: past the estimate, the funds are not released yet, so a claim would
 *  revert. */
export const WaitingForRelease: Story = {
  args: {
    data: ready({ state: { kind: 'waiting-for-release', endsAt: ENDS_AT } }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Waiting for release/)).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Claim' })).toBeDisabled();
  },
};

export const Claimable: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByText('500 shares ready to claim.', { exact: false }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Claim' }));
    await expect(formOf(args.data).claim).toHaveBeenCalled();
  },
};

/** Fewer shares are released than requested: the claim takes what is
 *  released, and the rest stays requested. */
export const PartiallyClaimable: Story = {
  args: {
    data: ready({
      state: {
        kind: 'partially-claimable',
        shares: 200n * 10n ** 18n,
        requested: 500n * 10n ** 18n,
        endsAt: ENDS_AT,
      },
    }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByText(/Only 200 shares of your 500 shares can be claimed now/),
    ).toBeVisible();
    await expect(canvas.getByText(/The rest stays requested/)).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Claim released part' }),
    );
    await expect(formOf(args.data).claim).toHaveBeenCalled();
  },
};

export const Expired: Story = {
  args: { data: ready({ state: { kind: 'expired' } }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Your request expired/)).toBeVisible();
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

export const Pending: Story = {
  args: {
    data: ready({
      state: { kind: 'pending' },
      tx: { status: 'pending', step: 'wallet' },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Confirm in your wallet…',
    );
    await expect(
      canvas.getByRole('button', { name: 'Claiming…' }),
    ).toBeDisabled();
  },
};

export const VaultClosed: Story = {
  args: { data: ready({ gate: { kind: 'closed' } }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(
      'The vault is closed',
    );
    await expect(canvas.getByRole('button', { name: 'Claim' })).toBeDisabled();
  },
};

export const Paused: Story = {
  args: { data: ready({ gate: { kind: 'paused' } }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(/paused/);
    await expect(canvas.getByRole('button', { name: 'Claim' })).toBeDisabled();
  },
};

export const ExternalState: Story = {
  args: {
    data: ready({
      gate: { kind: 'external-state', status: { kind: 'not-deployed' } },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(
      'off-chain balance market is not active yet',
    );
    await expect(canvas.getByRole('button', { name: 'Claim' })).toBeDisabled();
  },
};

/** `redeemFromRequest` reverted `WithdrawManagerInvalidSharesToRelease(shares)`
 *  (PlasmaVault.sol:237), decoded by the errors feature. */
export const ClaimReverted: Story = {
  args: {
    data: ready({
      tx: {
        status: 'error',
        message:
          'This request cannot be claimed now: its funds are not released yet, its window has passed, or the amount is above the request.',
      },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'This request cannot be claimed now',
    );
    await expect(canvas.getByRole('button', { name: 'Claim' })).toBeEnabled();
  },
};
