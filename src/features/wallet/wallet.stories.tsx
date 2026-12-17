import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { SwitchChainView } from './switch-chain-view';
import { WalletView } from './wallet-view';

const meta = {
  title: 'Wallet',
  component: WalletView,
} satisfies Meta<typeof WalletView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Disconnected: Story = {
  args: {
    status: 'disconnected',
    connectors: [
      { id: 'injected', name: 'Injected' },
      { id: 'walletConnect', name: 'WalletConnect' },
      { id: 'safe', name: 'Safe' },
    ],
    onConnect: fn(),
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'WalletConnect' }),
    );
    await expect(
      (args as { onConnect: (id: string) => void }).onConnect,
    ).toHaveBeenCalledWith('walletConnect');
  },
};

export const Connecting: Story = {
  args: { status: 'connecting' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Connecting…')).toBeVisible();
  },
};

export const Connected: Story = {
  args: {
    status: 'connected',
    address: '0x1111111111111111111111111111111111111111',
    onDisconnect: fn(),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('0x1111111111111111111111111111111111111111'),
    ).toBeVisible();
  },
};

export const Switching: StoryObj<typeof SwitchChainView> = {
  render: () => <SwitchChainView chainName="Base" switching onSwitch={fn()} />,
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Switching…' }),
    ).toBeDisabled();
  },
};

export const WrongNetwork: StoryObj<typeof SwitchChainView> = {
  render: () => (
    <SwitchChainView chainName="Base" switching={false} onSwitch={fn()} />
  ),
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Switch to Base' }),
    ).toBeVisible();
  },
};
