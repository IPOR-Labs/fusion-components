import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { GateNotice } from './gate-notice';

const meta = {
  title: 'Gates',
  component: GateNotice,
} satisfies Meta<typeof GateNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {
  args: { reason: null },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('note')).toBeNull();
  },
};

export const NotWhitelisted: Story = {
  args: { reason: { kind: 'not-whitelisted' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(
      'not on its whitelist',
    );
  },
};

export const Locked: Story = {
  // 2027-01-15 12:00 UTC.
  args: { reason: { kind: 'locked', unlockTime: 1_800_014_400n } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(
      /locked after your last deposit until .*2027/,
    );
  },
};

export const Closed: Story = {
  args: { reason: { kind: 'closed' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(
      'The vault is closed',
    );
  },
};

export const Paused: Story = {
  args: { reason: { kind: 'paused' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(
      'paused this action',
    );
  },
};

export const ExternalStatePaused: Story = {
  args: {
    reason: { kind: 'external-state', status: { kind: 'paused' } },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(
      're-confirms the balance',
    );
  },
};

export const ExternalStateBigChange: Story = {
  args: {
    reason: {
      kind: 'external-state',
      status: { kind: 'big-change-pending', bigChangeBps: 500n },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent('by more than 5%');
  },
};

export const ExternalStateStale: Story = {
  args: {
    reason: {
      kind: 'external-state',
      status: {
        kind: 'stale',
        lastReportAt: 1_800_000_000n,
        stalenessMax: 86_400n,
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent('older than 1d');
  },
};

export const ExternalStateNotDeployed: Story = {
  args: {
    reason: { kind: 'external-state', status: { kind: 'not-deployed' } },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent('not active yet');
  },
};
