import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { base } from 'viem/chains';
import { VaultInput } from './vault-input';

const meta = {
  title: 'Vault input',
  component: VaultInput,
} satisfies Meta<typeof VaultInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  args: { query: { status: 'empty' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Vault address')).toBeVisible();
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};

export const InvalidAddress: Story = {
  args: {
    query: { status: 'invalid', message: '0x1234 is not a valid address.' },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      '0x1234 is not a valid address.',
    );
  },
};

export const UnsupportedChain: Story = {
  args: { query: { status: 'invalid', message: 'Chain 56 is not supported.' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Chain 56 is not supported.',
    );
  },
};

export const Ok: Story = {
  args: {
    query: {
      status: 'ok',
      chainId: base.id,
      address: '0x00000000000000000000000000000000000000b2',
    },
  },
  // The form prefills from the page URL, which is where the query came from.
  beforeEach: () => {
    window.history.replaceState(
      null,
      '',
      '?chain=8453&vault=0x00000000000000000000000000000000000000b2',
    );
    return () => window.history.replaceState(null, '', '?');
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Chain')).toHaveValue(String(base.id));
    await expect(canvas.getByLabelText('Vault address')).toHaveValue(
      '0x00000000000000000000000000000000000000b2',
    );
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};

export const MissingAddress: Story = {
  args: { query: { status: 'invalid', message: 'Enter the vault address.' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Enter the vault address.',
    );
  },
};
