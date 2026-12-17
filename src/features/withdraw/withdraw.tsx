import { type FormEvent, useEffect, useId, useState } from 'react';
import { formatUnits } from 'viem';
import { GateNotice } from '../gates/gate-notice';
import { formatDuration } from '../gates/gates';
import { formatAmount, formatFee } from '../overview/overview';
import { invalidAmountText } from '../transactions/parse-amount';
import { TransactionFeedback } from '../transactions/transaction-feedback';
import type { TransactionState } from '../transactions/use-contract-write';
import { SwitchChainButton } from '../wallet/switch-chain-button';
import { useWithdrawData } from './use-withdraw-data';
import {
  useWithdraw,
  WithdrawContext,
  type WithdrawForm,
} from './withdraw-context';
import {
  amountMinusFee,
  getWithdrawStep,
  instantWithdrawCap,
  type WithdrawStep,
} from './withdraw-step';

/** The instant withdraw form fed by live reads. Needs a VaultProvider above
 *  it. */
export const Withdraw = () => {
  return (
    <WithdrawContext value={useWithdrawData()}>
      <WithdrawView />
    </WithdrawContext>
  );
};

export const WithdrawView = () => {
  const data = useWithdraw();

  return (
    <section aria-labelledby="withdraw-heading" className="flex flex-col gap-4">
      <h2 id="withdraw-heading" className="text-xl font-semibold">
        Withdraw
      </h2>
      {data.status === 'no-wallet' && <p>Connect a wallet to withdraw.</p>}
      {data.status === 'loading' && <p role="status">Loading your position…</p>}
      {data.status === 'error' && (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-danger">Could not read your position.</p>
          <button
            type="button"
            onClick={data.retry}
            className="rounded border border-border px-3 py-1"
          >
            Retry
          </button>
        </div>
      )}
      {data.status === 'ready' && <WithdrawFormView form={data} />}
    </section>
  );
};

const WithdrawFormView = ({ form }: { form: WithdrawForm }) => {
  const inputId = useId();
  const reasonId = useId();
  const [requestChosen, setRequestChosen] = useState(false);
  const { asset } = form;
  const amount = (value: bigint) =>
    `${formatAmount(value, asset.decimals)} ${asset.symbol}`;

  // The full position runs as `redeem`, any other amount as `withdraw`.
  const instantGate =
    form.amount === form.value ? form.gates.redeem : form.gates.withdraw;
  const step = getWithdrawStep({
    amount: form.amount,
    value: form.value,
    maxInstant: form.maxInstant,
    hasWithdrawManager: form.hasWithdrawManager,
    hasOpenRequest: form.openRequest !== null,
    instantGated: instantGate !== null,
    requestChosen,
    feeRate: form.feeRate,
  });
  const requesting = step.kind === 'request';
  const pending = form.tx.status === 'pending';
  const gate = requesting ? form.gates.request : instantGate;
  const gated = gate !== null;
  const reason = form.amountInvalid
    ? invalidAmountText(asset.decimals)
    : reasonText(step, amount, form.withdrawWindow);
  const feeRate = requesting ? form.requestFeeRate : form.feeRate;
  // A request and `redeem` take the fee out of the amount; an instant
  // `withdraw` pays the amount and burns the fee as extra shares (D48).
  const feeFromAmount = requesting || step.kind === 'redeem';
  // No payout next to a reason that blocks the amount (F4).
  const blocked =
    form.amountInvalid ||
    !['redeem', 'withdraw', 'request', 'instant-gated'].includes(step.kind);
  const summary =
    !blocked && form.amount !== undefined && form.amount > 0n
      ? feeFromAmount
        ? amountMinusFee(form.amount, feeRate)
        : { fee: null, payout: form.amount }
      : undefined;
  const instantFee = feeFromAmount ? undefined : form.instantFee;
  // With a WithdrawManager, Max is the whole position: what the vault cannot
  // pay now goes to a request of every share.
  const max =
    !form.hasWithdrawManager &&
    form.maxInstant !== undefined &&
    form.maxInstant < form.value
      ? form.maxInstant
      : form.value;
  const maxText = formatUnits(max, asset.decimals);

  // The last result hides once the amount changes; the next write shows again.
  const [dismissed, setDismissed] = useState<TransactionState>();
  // The text Max wrote; it follows Max while the user has not edited it.
  const [filledMax, setFilledMax] = useState<string>();
  const setAmountText = (text: string) => {
    if (!pending) setDismissed(form.tx);
    form.setAmountText(text);
  };
  const { amountText, setAmountText: setText } = form;
  useEffect(() => {
    if (filledMax === undefined || amountText !== filledMax) return;
    if (maxText === filledMax) return;
    setFilledMax(maxText);
    setText(maxText);
  }, [amountText, filledMax, maxText, setText]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (gated || form.wrongNetwork) return;
    if (step.kind === 'redeem') form.redeem();
    else if (step.kind === 'withdraw') form.withdraw();
    else if (requesting && form.request) form.request();
    else document.getElementById(inputId)?.focus();
  };

  return (
    <form
      aria-labelledby="withdraw-heading"
      onSubmit={onSubmit}
      className="flex flex-col gap-4"
    >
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
            disabled={form.maxInstant === undefined}
            onClick={() => {
              setFilledMax(maxText);
              setAmountText(maxText);
            }}
            className="rounded border border-border px-3 disabled:opacity-50"
          >
            Max
          </button>
        </div>
        <p className="text-sm text-text-muted">
          Current value: {amount(form.value)}
        </p>
        <p className="text-sm text-text-muted">
          Available instantly:{' '}
          {form.maxInstant === undefined
            ? 'checking…'
            : amount(
                instantWithdrawCap(form.maxInstant, form.value, form.feeRate),
              )}
        </p>
        {form.openRequest !== null && (
          <p className="text-sm text-text-muted">
            Open request: {formatAmount(form.openRequest, form.shareDecimals)}{' '}
            shares
          </p>
        )}
      </div>

      {summary && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
          {summary.fee !== null && (
            <>
              <dt className="text-text-muted">
                {`${requesting ? 'Request fee' : 'Withdraw fee'} (${formatFee(feeRate)})`}
              </dt>
              <dd className="text-right tabular-nums">{amount(summary.fee)}</dd>
            </>
          )}
          {instantFee && (
            <>
              <dt className="text-text-muted">
                {`Withdraw fee (${formatFee(feeRate)})`}
              </dt>
              <dd className="text-right tabular-nums">
                {formatAmount(instantFee.shares, form.shareDecimals)} shares (
                {amount(instantFee.value)})
              </dd>
            </>
          )}
          <dt className="text-text-muted">You receive</dt>
          <dd className="text-right tabular-nums">{amount(summary.payout)}</dd>
        </dl>
      )}

      {gated ? (
        <GateNotice id={reasonId} reason={gate} />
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
          {buttonLabel(step)}
        </button>
      )}

      {/* The request is not gated (only withdraw and redeem check the lock),
         so it stays available, but only as an explicit choice. */}
      {step.kind === 'instant-gated' && (
        <button
          type="button"
          onClick={() => setRequestChosen(true)}
          className="min-h-12 rounded-md border border-border px-4 font-medium"
        >
          Request withdrawal instead
        </button>
      )}

      {form.tx !== dismissed && <TransactionFeedback state={form.tx} />}
    </form>
  );
};

// The main app's estimate: the curator releases within half the window, and
// the claim deadline is the window from now (U2).
const requestTiming = (withdrawWindow: bigint) => {
  const deadline = new Date(
    Date.now() + Number(withdrawWindow) * 1000,
  ).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  return `The curator releases the funds within ${formatDuration(withdrawWindow / 2n)}. Claim them by ${deadline}, or the request expires.`;
};

const reasonText = (
  step: WithdrawStep,
  amount: (value: bigint) => string,
  withdrawWindow: bigint,
) => {
  switch (step.kind) {
    case 'no-position':
      return 'You have no shares in this vault.';
    case 'enter-amount':
      return 'Enter an amount to withdraw.';
    case 'above-balance':
      return 'The amount is above your current value.';
    case 'checking':
      return 'Checking how much the vault can pay now…';
    case 'above-instant':
      return `The vault can pay up to ${amount(step.maxInstant)} now.`;
    case 'request':
      return `Above what the vault can pay now, so this schedules a request${step.all ? ' for all your shares' : ''}. ${requestTiming(withdrawWindow)}${step.replaces ? " It replaces your open request, and that request's fee is not refunded." : ''}`;
    case 'redeem':
      return 'Redeems all your shares, so no dust is left.';
    default:
      return undefined;
  }
};

// The button names the path that runs (K16).
const buttonLabel = (step: WithdrawStep) => {
  if (step.kind === 'redeem') return 'Withdraw all';
  if (step.kind !== 'request') return 'Withdraw';
  if (step.replaces) return 'Replace request';
  return step.all ? 'Request all' : 'Request withdrawal';
};
