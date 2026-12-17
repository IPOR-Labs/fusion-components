import { type FormEvent, useEffect, useId, useState } from 'react';
import { formatUnits } from 'viem';
import { GateNotice } from '../gates/gate-notice';
import { formatAmount, formatFee } from '../overview/overview';
import { invalidAmountText } from '../transactions/parse-amount';
import { TransactionFeedback } from '../transactions/transaction-feedback';
import type { TransactionState } from '../transactions/use-contract-write';
import { SwitchChainButton } from '../wallet/switch-chain-button';
import {
  DepositContext,
  type DepositForm,
  useDeposit,
} from './deposit-context';
import {
  type DepositStep,
  depositSummary,
  getDepositStep,
} from './deposit-step';
import { useDepositData } from './use-deposit-data';

/** The deposit form fed by live reads. Needs a VaultProvider above it. */
export const Deposit = () => {
  return (
    <DepositContext value={useDepositData()}>
      <DepositView />
    </DepositContext>
  );
};

export const DepositView = () => {
  const data = useDeposit();

  return (
    <section aria-labelledby="deposit-heading" className="flex flex-col gap-4">
      <h2 id="deposit-heading" className="text-xl font-semibold">
        Deposit
      </h2>
      {data.status === 'no-wallet' && <p>Connect a wallet to deposit.</p>}
      {data.status === 'loading' && <p role="status">Loading your balance…</p>}
      {data.status === 'error' && (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-danger">Could not read your balance.</p>
          <button
            type="button"
            onClick={data.retry}
            className="rounded border border-border px-3 py-1"
          >
            Retry
          </button>
        </div>
      )}
      {data.status === 'ready' && <DepositFormView form={data} />}
    </section>
  );
};

const DepositFormView = ({ form }: { form: DepositForm }) => {
  const inputId = useId();
  const reasonId = useId();
  const { asset } = form;
  const amount = (value: bigint) =>
    `${formatAmount(value, asset.decimals)} ${asset.symbol}`;
  // A native zap wraps 1:1, so the decimals match and only the symbol differs.
  const vaultAmount = (value: bigint) =>
    `${formatAmount(value, asset.decimals)} ${form.vaultSymbol}`;

  const step = getDepositStep({
    chainId: form.chainId,
    token: asset.address,
    amount: form.amount,
    balance: form.balance,
    allowance: form.allowance,
    maxDeposit: form.maxDeposit,
  });
  const pending = form.tx.status === 'pending';
  const gated = form.gate !== null;
  // The last result hides once the amount changes; the next write shows again.
  const [dismissed, setDismissed] = useState<TransactionState>();
  const setAmountText = (text: string) => {
    if (!pending) setDismissed(form.tx);
    form.setAmountText(text);
  };
  // A confirmed deposit clears the amount; approve and reset keep it for the
  // deposit that follows. A Safe proposal has not run yet, so it keeps it too.
  const [depositFrom, setDepositFrom] = useState<TransactionState>();
  const { tx, setAmountText: clearText } = form;
  useEffect(() => {
    if (!depositFrom || tx === depositFrom || tx.status === 'pending') return;
    setDepositFrom(undefined);
    if (tx.status === 'success' && !tx.safe) clearText('');
  }, [depositFrom, tx, clearText]);
  const reason = form.amountInvalid
    ? invalidAmountText(asset.decimals)
    : reasonText(step, asset.symbol, amount);
  const summary =
    form.amount !== undefined &&
    form.amount > 0n &&
    form.feeAssets !== undefined
      ? depositSummary(form.amount, form.feeAssets)
      : undefined;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (gated || form.wrongNetwork) return;
    if (step.kind === 'revoke') form.revoke();
    else if (step.kind === 'approve') form.approve();
    else if (step.kind === 'deposit') {
      setDepositFrom(form.tx);
      form.deposit();
    } else document.getElementById(inputId)?.focus();
  };

  return (
    <form
      aria-labelledby="deposit-heading"
      onSubmit={onSubmit}
      className="flex flex-col gap-4"
    >
      {form.native && (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.native.selected}
            onChange={(event) => form.native?.setSelected(event.target.checked)}
          />
          Pay with {form.native.symbol}
        </label>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor={inputId}>Amount ({asset.symbol})</label>
        <div className="flex gap-2">
          <input
            id={inputId}
            name="amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.0"
            value={form.amountText}
            onChange={(event) => setAmountText(event.target.value)}
            aria-describedby={gated || reason ? reasonId : undefined}
            className="min-h-12 flex-1 rounded border border-border bg-transparent px-3"
          />
          <button
            type="button"
            disabled={form.max === undefined}
            onClick={() =>
              setAmountText(formatUnits(form.max ?? 0n, asset.decimals))
            }
            className="rounded border border-border px-3 disabled:opacity-50"
          >
            Max
          </button>
        </div>
        <p className="text-sm text-text-muted">
          Balance: {amount(form.balance)}
        </p>
      </div>

      {summary && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
          {summary.contribution !== null && (
            <>
              <dt className="text-text-muted">
                Onboarding contribution ({formatFee(form.feeRate)})
              </dt>
              <dd className="text-right tabular-nums">
                {vaultAmount(summary.contribution)}
              </dd>
            </>
          )}
          <dt className="text-text-muted">Net deposit</dt>
          <dd className="text-right tabular-nums">
            {vaultAmount(summary.net)}
          </dd>
        </dl>
      )}

      {gated ? (
        <GateNotice id={reasonId} reason={form.gate} />
      ) : (
        reason && (
          <p id={reasonId} className="text-sm">
            {reason}
          </p>
        )
      )}

      {form.wrongNetwork ? (
        <SwitchChainButton />
      ) : (
        <button
          type="submit"
          disabled={gated || pending}
          className="min-h-12 rounded-md bg-accent px-4 font-medium text-accent-text disabled:opacity-50"
        >
          {buttonLabel(step, asset.symbol)}
        </button>
      )}

      {form.tx !== dismissed && <TransactionFeedback state={form.tx} />}
    </form>
  );
};

const buttonLabel = (step: DepositStep, symbol: string) => {
  if (step.kind === 'revoke') return `Reset ${symbol} allowance`;
  if (step.kind === 'approve') return `Approve ${symbol}`;
  return 'Deposit';
};

const reasonText = (
  step: DepositStep,
  symbol: string,
  amount: (value: bigint) => string,
) => {
  switch (step.kind) {
    case 'enter-amount':
      return 'Enter an amount to deposit.';
    case 'no-balance':
      return `You have no ${symbol} to deposit.`;
    case 'insufficient-balance':
      return `The amount is above your ${symbol} balance.`;
    case 'above-cap':
      return `The amount is above the vault's supply cap. You can deposit up to ${amount(step.maxDeposit)}.`;
    case 'revoke':
      return `${symbol} needs its allowance set to 0 before a new approval. Reset it, then approve.`;
    case 'approve':
      return `Approve the vault to spend your ${symbol}, then deposit.`;
    default:
      return undefined;
  }
};
