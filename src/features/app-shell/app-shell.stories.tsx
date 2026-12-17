import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { AppShell } from './app-shell';

const meta = {
  title: 'App shell',
  component: AppShell,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

// The shell reads the vault from the page URL.
const withQuery = (search: string) => () => {
  window.history.replaceState(null, '', search);
  return () => window.history.replaceState(null, '', '?');
};

export const VaultOpen: Story = {
  beforeEach: withQuery(
    '?chain=8453&vault=0x00000000000000000000000000000000000000b2',
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Vault address')).toHaveValue(
      '0x00000000000000000000000000000000000000b2',
    );
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};

export const InvalidQuery: Story = {
  beforeEach: withQuery('?chain=8453&vault=0x1234'),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      '0x1234 is not a valid address.',
    );
  },
};

export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { name: 'Fusion vault' }),
    ).toBeVisible();
  },
};
