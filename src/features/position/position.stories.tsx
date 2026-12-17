import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { PositionView } from './position';
import { PositionContext, type PositionData } from './position-context';

const meta = {
  title: 'Position',
  component: PositionView,
  args: { data: { status: 'loading' } as PositionData },
  render: (args) => (
    <PositionContext value={args.data}>
      <PositionView />
    </PositionContext>
  ),
} satisfies Meta<{ data: PositionData }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NoWallet: Story = {
  args: { data: { status: 'no-wallet' } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('Connect a wallet to see your position.'),
    ).toBeVisible();
  },
};

export const Loading: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Loading your position',
    );
  },
};

export const CurrentValueWithShares: Story = {
  args: {
    data: {
      status: 'ready',
      position: {
        shares: 1_000_00000000n,
        value: 1_052_300000n,
        assetSymbol: 'USDC',
        assetDecimals: 6,
        shareDecimals: 8,
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Current value')).toBeVisible();
    await expect(canvas.getByRole('definition')).toHaveTextContent(
      '1,052.3 USDC (1,000 shares)',
    );
  },
};

export const NoShares: Story = {
  args: {
    data: {
      status: 'ready',
      position: {
        shares: 0n,
        value: 0n,
        assetSymbol: 'USDC',
        assetDecimals: 6,
        shareDecimals: 8,
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('definition')).toHaveTextContent(
      '0 USDC (0 shares)',
    );
  },
};

export const ReadError: Story = {
  args: { data: { status: 'error', retry: fn() } },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Could not read your position.',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Retry' }));
    await expect(
      (args.data as Extract<PositionData, { status: 'error' }>).retry,
    ).toHaveBeenCalled();
  },
};
