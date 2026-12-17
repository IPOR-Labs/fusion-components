import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import type { Gates } from '../gates/gates';
import { OverviewView } from './overview';
import {
  OverviewContext,
  type OverviewData,
  type VaultOverview,
} from './overview-context';

const LOADED: VaultOverview = {
  name: 'Example USDC Vault',
  asset: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
  assetSymbol: 'USDC',
  assetDecimals: 6,
  shareDecimals: 8,
  units: { assetDecimals: 6, assetSymbol: 'USDC', shareDecimals: 8 },
  feeManager: '0x0000000000000000000000000000000000000fee',
  sharePrice: 1_052_300n,
  totalSupply: 712_000_000000_00n,
  cap: { shares: 950_000_000000_00n, assets: 1_000_000_000000n },
  depositFee: 10n ** 15n, // 0.1%
  withdrawManager: '0x0000000000000000000000000000000000000a11',
  withdrawFee: 5n * 10n ** 14n, // 0.05%
  requestFee: 10n ** 16n, // 1%
};

const meta = {
  title: 'Overview',
  component: OverviewView,
  args: { data: { status: 'loading' } as OverviewData },
  render: (args) => (
    <OverviewContext value={args.data}>
      <OverviewView gates={args.gates} />
    </OverviewContext>
  ),
} satisfies Meta<{ data: OverviewData; gates?: Gates }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Loading vault');
  },
};

export const Loaded: Story = {
  args: { data: { status: 'ready', overview: LOADED } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { name: 'Example USDC Vault' }),
    ).toBeVisible();
    await expect(canvas.getByText('1.0523 USDC')).toBeVisible();
    await expect(canvas.getByText('1,000,000 USDC')).toBeVisible();
    await expect(canvas.getByLabelText('Capacity used')).toHaveAttribute(
      'value',
      String(LOADED.totalSupply),
    );
    // 712,000 shares at 1.0523 USDC.
    await expect(canvas.getByText('749,237.6 / 1,000,000 USDC')).toBeVisible();
    await expect(canvas.queryByRole('heading', { name: 'Gates' })).toBeNull();
    await expect(canvas.getByText('0.1%')).toBeVisible();
    await expect(canvas.getByText('0.05%')).toBeVisible();
    await expect(canvas.getByText('1%')).toBeVisible();
  },
};

// 2027-01-15 12:00 UTC.
const LOCKED = { kind: 'locked', unlockTime: 1_800_014_400n } as const;

export const Gated: Story = {
  args: {
    data: { status: 'ready', overview: LOADED },
    gates: {
      deposit: { kind: 'not-whitelisted' },
      withdraw: LOCKED,
      redeem: LOCKED,
      request: null,
      claim: null,
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Gates' })).toBeVisible();
    const notes = canvas.getAllByRole('note');
    await expect(notes).toHaveLength(2);
    await expect(notes[0]).toHaveTextContent('not on its whitelist');
    await expect(notes[1]).toHaveTextContent(
      /locked after your last deposit until .*2027/,
    );
    await expect(canvas.getByText('withdraw, redeem')).toBeVisible();
  },
};

export const NoWithdrawManager: Story = {
  args: {
    data: {
      status: 'ready',
      overview: {
        ...LOADED,
        withdrawManager: null,
        withdrawFee: null,
        requestFee: null,
      },
    },
  },
  play: async ({ canvas }) => {
    for (const label of ['Withdraw fee', 'Request fee']) {
      await expect(
        canvas.getByText(label).nextElementSibling,
      ).toHaveTextContent('No WithdrawManager');
    }
  },
};

export const NoCap: Story = {
  args: { data: { status: 'ready', overview: { ...LOADED, cap: null } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('No cap')).toBeVisible();
    await expect(canvas.queryByLabelText('Capacity used')).toBeNull();
  },
};

export const ReadError: Story = {
  args: { data: { status: 'error', retry: fn() } },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Could not read this vault',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Retry' }));
    await expect(
      (args.data as Extract<OverviewData, { status: 'error' }>).retry,
    ).toHaveBeenCalled();
  },
};
