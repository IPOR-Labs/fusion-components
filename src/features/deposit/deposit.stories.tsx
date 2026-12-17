import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';
import { base, mainnet } from 'viem/chains';
import { connect, disconnect } from 'wagmi/actions';
import { mock } from 'wagmi/connectors';
import { config } from '../../wagmi-config';
import { VaultProvider } from '../vault-input/vault-context';
import { DepositView } from './deposit';
import {
  DepositContext,
  type DepositData,
  type DepositForm,
} from './deposit-context';
import { USDT_MAINNET } from './deposit-step';

const HASH =
  '0xabc0000000000000000000000000000000000000000000000000000000000001';

const WALLET = '0x00000000000000000000000000000000000000a1';
const VAULT = '0x00000000000000000000000000000000000000b2';

// 1000 USDC balance, 250 typed, nothing approved yet.
const FORM: DepositForm = {
  chainId: base.id,
  asset: {
    address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    symbol: 'USDC',
    decimals: 6,
  },
  vaultSymbol: 'USDC',
  native: null,
  balance: 1_000_000000n,
  max: 1_000_000000n,
  allowance: 0n,
  maxDeposit: 50_000_000000n,
  feeRate: 0n,
  amountText: '250',
  setAmountText: fn(),
  amount: 250_000000n,
  amountInvalid: false,
  feeAssets: 0n,
  wrongNetwork: false,
  gate: null,
  tx: { status: 'idle' },
  revoke: fn(),
  approve: fn(),
  deposit: fn(),
};

const ready = (form: Partial<DepositForm> = {}): DepositData => ({
  status: 'ready',
  ...FORM,
  ...form,
});

const meta = {
  title: 'Deposit',
  component: DepositView,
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
    <DepositContext value={args.data}>
      <DepositView />
    </DepositContext>
  ),
} satisfies Meta<{ data: DepositData }>;

export default meta;
type Story = StoryObj<typeof meta>;

const formOf = (data: DepositData) =>
  data as Extract<DepositData, { status: 'ready' }>;

export const NoWallet: Story = {
  args: { data: { status: 'no-wallet' } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('Connect a wallet to deposit.'),
    ).toBeVisible();
    await expect(canvas.queryByLabelText(/Amount/)).toBeNull();
  },
};

export const Loading: Story = {
  args: { data: { status: 'loading' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Loading your balance',
    );
  },
};

export const ReadError: Story = {
  args: { data: { status: 'error', retry: fn() } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Retry' }));
    await expect(
      (args.data as Extract<DepositData, { status: 'error' }>).retry,
    ).toHaveBeenCalled();
  },
};

export const NoBalance: Story = {
  args: { data: ready({ balance: 0n, amountText: '', amount: undefined }) },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('Balance: 0 USDC')).toBeVisible();
    await expect(
      canvas.getByText('You have no USDC to deposit.'),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Deposit' }));
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
  },
};

/** Submit stays enabled: with no amount it focuses the input and sends nothing. */
export const EnterAmount: Story = {
  args: { data: ready({ amountText: '', amount: undefined }) },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('Enter an amount to deposit.')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Deposit' })).toBeEnabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Deposit' }));
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
    await expect(formOf(args.data).approve).not.toHaveBeenCalled();
    await expect(formOf(args.data).deposit).not.toHaveBeenCalled();
  },
};

export const InvalidAmount: Story = {
  args: {
    data: ready({
      amountText: '1.1234567',
      amount: undefined,
      amountInvalid: true,
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText(
        'Invalid amount: use digits with one decimal point or comma, up to 6 decimals.',
      ),
    ).toBeVisible();
  },
};

export const MaxFillsBalance: Story = {
  args: { data: ready({ amountText: '', amount: undefined }) },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Max' }));
    await expect(formOf(args.data).setAmountText).toHaveBeenCalledWith('1000');
  },
};

export const AboveBalance: Story = {
  args: { data: ready({ amountText: '1500', amount: 1_500_000000n }) },
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByText('The amount is above your USDC balance.'),
    ).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Deposit' })).toBeEnabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Deposit' }));
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
  },
};

export const NeedsApproval: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Approve USDC' }));
    await expect(formOf(args.data).approve).toHaveBeenCalled();
    await expect(formOf(args.data).deposit).not.toHaveBeenCalled();
  },
};

export const NeedsRevoke: Story = {
  args: {
    data: ready({
      chainId: mainnet.id,
      asset: { address: USDT_MAINNET, symbol: 'USDT', decimals: 6 },
      vaultSymbol: 'USDT',
      allowance: 100_000000n,
    }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByText(/USDT needs its allowance set to 0/),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Reset USDT allowance' }),
    );
    await expect(formOf(args.data).revoke).toHaveBeenCalled();
    await expect(formOf(args.data).approve).not.toHaveBeenCalled();
  },
};

export const ReadyToDeposit: Story = {
  args: { data: ready({ allowance: 250_000000n }) },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('Net deposit')).toBeVisible();
    await expect(canvas.getByText('250 USDC')).toBeVisible();
    await expect(canvas.queryByText(/Onboarding contribution/)).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Deposit' }));
    await expect(formOf(args.data).deposit).toHaveBeenCalled();
  },
};

export const NotWhitelisted: Story = {
  args: {
    data: ready({ allowance: 250_000000n, gate: { kind: 'not-whitelisted' } }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(
      'not on its whitelist',
    );
    await expect(
      canvas.getByRole('button', { name: 'Deposit' }),
    ).toBeDisabled();
    await expect(canvas.getByLabelText(/Amount/)).toHaveAccessibleDescription(
      /not on its whitelist/,
    );
  },
};

const gated = (gate: DepositForm['gate'], note: string): Story => ({
  args: { data: ready({ allowance: 250_000000n, gate }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('note')).toHaveTextContent(note);
    await expect(
      canvas.getByRole('button', { name: 'Deposit' }),
    ).toBeDisabled();
  },
});

export const VaultClosed = gated({ kind: 'closed' }, 'The vault is closed');
export const Paused = gated({ kind: 'paused' }, 'has paused this action');
export const ExternalState = gated(
  { kind: 'external-state', status: { kind: 'not-deployed' } },
  'off-chain balance market is not active yet',
);

/** The fee read has not returned: the Net deposit block stays hidden. */
export const FeeLoading: Story = {
  args: {
    data: ready({ allowance: 250_000000n, feeAssets: undefined }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText('Net deposit')).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Deposit' })).toBeEnabled();
  },
};

/** The live flow in one story: approving raises the allowance (the scoped
 *  refetch does this in the app), and the button turns into Deposit. */
export const ApproveThenDeposit: Story = {
  render: (args) => {
    const [allowance, setAllowance] = useState(0n);
    const form = formOf(args.data);
    return (
      <DepositContext
        value={{
          ...form,
          allowance,
          approve: () => {
            form.approve();
            setAllowance(form.amount ?? 0n);
          },
        }}
      >
        <DepositView />
      </DepositContext>
    );
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Approve USDC' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Deposit' }));
    await expect(formOf(args.data).approve).toHaveBeenCalledTimes(1);
    await expect(formOf(args.data).deposit).toHaveBeenCalledTimes(1);
  },
};

/** Approve keeps the amount for the deposit; a confirmed deposit clears it
 *  and keeps "Transaction confirmed." until the user types. */
export const ClearsAmountAfterDeposit: Story = {
  render: (args) => {
    const form = formOf(args.data);
    const [allowance, setAllowance] = useState(0n);
    const [amountText, setAmountText] = useState('250');
    const [tx, setTx] = useState<DepositForm['tx']>({ status: 'idle' });
    const confirm = () => setTx({ status: 'success', hash: HASH, safe: false });
    return (
      <DepositContext
        value={{
          ...form,
          allowance,
          amountText,
          amount: amountText === '' ? undefined : form.amount,
          setAmountText,
          tx,
          approve: () => {
            setAllowance(form.amount ?? 0n);
            confirm();
          },
          deposit: confirm,
        }}
      >
        <DepositView />
      </DepositContext>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByLabelText(/Amount/);
    await userEvent.click(canvas.getByRole('button', { name: 'Approve USDC' }));
    await expect(canvas.getByText('Transaction confirmed.')).toBeVisible();
    await expect(input).toHaveValue('250');
    await userEvent.click(canvas.getByRole('button', { name: 'Deposit' }));
    await expect(input).toHaveValue('');
    await expect(canvas.getByText('Transaction confirmed.')).toBeVisible();
  },
};

export const FeeShown: Story = {
  args: {
    data: ready({
      allowance: 250_000000n,
      feeRate: 10n ** 15n, // 0.1%
      feeAssets: 250000n,
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('Onboarding contribution (0.1%)'),
    ).toBeVisible();
    await expect(canvas.getByText('0.25 USDC')).toBeVisible();
    await expect(canvas.getByText('249.75 USDC')).toBeVisible();
  },
};

export const AboveCap: Story = {
  args: { data: ready({ maxDeposit: 100_000000n }) },
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByText(
        "The amount is above the vault's supply cap. You can deposit up to 100 USDC.",
      ),
    ).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Deposit' })).toBeEnabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Deposit' }));
    await expect(canvas.getByLabelText(/Amount/)).toHaveFocus();
  },
};

export const Pending: Story = {
  args: {
    data: ready({
      allowance: 250_000000n,
      tx: { status: 'pending', step: 'wallet' },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Confirm in your wallet…',
    );
    await expect(
      canvas.getByRole('button', { name: 'Deposit' }),
    ).toBeDisabled();
  },
};

export const Success: Story = {
  args: {
    data: ready({
      allowance: 0n,
      balance: 750_000000n,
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
    data: ready({
      allowance: 250_000000n,
      tx: { status: 'error', message: 'Rejected in wallet' },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Rejected in wallet',
    );
    await expect(canvas.getByRole('button', { name: 'Deposit' })).toBeEnabled();
  },
};

// 2 WETH vault asset, paying with 1.5 ETH. No allowance step for ETH.
const WETH_FORM: Partial<DepositForm> = {
  chainId: mainnet.id,
  asset: {
    address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
    symbol: 'WETH',
    decimals: 18,
  },
  vaultSymbol: 'WETH',
  balance: 2n * 10n ** 18n,
  max: 2n * 10n ** 18n,
  maxDeposit: 100n * 10n ** 18n,
  amountText: '1',
  amount: 10n ** 18n,
  allowance: 10n ** 18n,
};
const NATIVE = { symbol: 'ETH', selected: false, setSelected: fn() };
const ETH_FORM: Partial<DepositForm> = {
  ...WETH_FORM,
  asset: {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    decimals: 18,
  },
  native: { ...NATIVE, selected: true },
  // 2 ETH minus a 0.01 ETH gas reserve.
  max: 199n * 10n ** 16n,
};

export const NativeZapOffered: Story = {
  args: { data: ready({ ...WETH_FORM, native: NATIVE }) },
  play: async ({ args, canvas, userEvent }) => {
    const toggle = canvas.getByRole('checkbox', { name: 'Pay with ETH' });
    await expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await expect(formOf(args.data).native?.setSelected).toHaveBeenCalledWith(
      true,
    );
  },
};

export const NativeZapNotOffered: Story = {
  args: { data: ready(WETH_FORM) },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('checkbox')).toBeNull();
  },
};

/** A private WETH vault whose zap contract lacks the deposit role: `zapIn`
 *  would revert, so `useDepositData` sets no native option. */
export const NativeZapNotOfferedOnPrivateVault: Story = {
  args: { data: ready(WETH_FORM) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Amount (WETH)')).toBeVisible();
    await expect(
      canvas.queryByRole('checkbox', { name: 'Pay with ETH' }),
    ).toBeNull();
  },
};

// 1 ETH at a 0.1% fee: the zap wraps it, so the fee and net deposit are WETH.
export const NativeZapSelected: Story = {
  args: {
    data: ready({ ...ETH_FORM, feeRate: 10n ** 15n, feeAssets: 10n ** 15n }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByRole('checkbox', { name: 'Pay with ETH' }),
    ).toBeChecked();
    await expect(canvas.getByText('Amount (ETH)')).toBeVisible();
    await expect(canvas.getByText('0.001 WETH')).toBeVisible();
    await expect(canvas.getByText('0.999 WETH')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Deposit' }));
    await expect(formOf(args.data).deposit).toHaveBeenCalled();
  },
};

export const NativeMaxKeepsGas: Story = {
  args: { data: ready({ ...ETH_FORM, amountText: '', amount: undefined }) },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Max' }));
    await expect(formOf(args.data).setAmountText).toHaveBeenCalledWith('1.99');
  },
};

export const NativeMaxWaitsForFees: Story = {
  args: { data: ready({ ...ETH_FORM, max: undefined }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Max' })).toBeDisabled();
  },
};

export const NativeZapPending: Story = {
  args: {
    data: ready({ ...ETH_FORM, tx: { status: 'pending', step: 'wallet' } }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Confirm in your wallet…',
    );
    await expect(
      canvas.getByRole('button', { name: 'Deposit' }),
    ).toBeDisabled();
  },
};

export const NativeZapError: Story = {
  args: {
    data: ready({
      ...ETH_FORM,
      tx: { status: 'error', message: 'Rejected in wallet' },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Rejected in wallet',
    );
  },
};

// A mock wallet on mainnet while the vault is on Base: the real
// SwitchChainButton renders from wagmi state.
export const WrongNetwork: Story = {
  args: { data: ready({ wrongNetwork: true }) },
  decorators: [
    (Story) => (
      <VaultProvider vault={{ chainId: base.id, address: VAULT }}>
        <Story />
      </VaultProvider>
    ),
  ],
  beforeEach: () => () => disconnect(config),
  play: async ({ args, canvas, userEvent }) => {
    await connect(config, {
      connector: mock({ accounts: [WALLET] }),
      chainId: mainnet.id,
    });
    await expect(
      await canvas.findByRole('button', { name: 'Switch to Base' }),
    ).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Deposit' })).toBeNull();
    // Enter in the amount field still submits the form: it must send nothing.
    await userEvent.type(canvas.getByLabelText(/Amount/), '{Enter}');
    await expect(formOf(args.data).approve).not.toHaveBeenCalled();
  },
};
