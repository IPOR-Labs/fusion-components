import type { ReactNode } from 'react';
import { formatUnits } from 'viem';
import { GateNotice } from '../gates/gate-notice';
import type { GateAction, GateReason, Gates } from '../gates/gates';
import { useGates } from '../gates/use-gates';
import { OverviewContext, useOverview } from './overview-context';
import { useOverviewData } from './use-overview-data';

/** The overview fed by live reads. Needs a VaultProvider above it. */
export const Overview = () => {
  // Same query keys as the withdraw section's useGates, so no new reads.
  const gates = useGates();
  return (
    <OverviewContext value={useOverviewData()}>
      <OverviewView
        gates={gates.status === 'ready' ? gates.gates : undefined}
      />
    </OverviewContext>
  );
};

/** Each distinct closed reason once, with the actions it blocks. Within one
 *  vault and account a reason kind carries the same data on every action. */
export const activeGates = (gates: Gates) => {
  const groups: { reason: GateReason; actions: GateAction[] }[] = [];
  for (const [action, reason] of Object.entries(gates) as [
    GateAction,
    GateReason | null,
  ][]) {
    if (!reason) continue;
    const group = groups.find((g) => g.reason.kind === reason.kind);
    if (group) group.actions.push(action);
    else groups.push({ reason, actions: [action] });
  }
  return groups;
};

// A fee rate is 1e18 for 100%, so 16 decimals give percent.
export const formatFee = (fee: bigint) => `${formatUnits(fee, 16)}%`;

const amountFormat = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 6,
});

// A string input keeps every digit; a Number would round above 2^53.
export const formatAmount = (value: bigint, decimals: number) =>
  amountFormat.format(
    formatUnits(value, decimals) as Intl.StringNumericLiteral,
  );

/** `gates` is undefined while they load or when their read fails; the deposit
 *  and withdraw sections show that state. */
export const OverviewView = ({ gates }: { gates?: Gates }) => {
  const data = useOverview();

  if (data.status === 'loading') {
    return <p role="status">Loading vault…</p>;
  }
  if (data.status === 'error') {
    return (
      <div role="alert" className="flex flex-col items-start gap-2">
        <p className="text-danger">
          Could not read this vault. Check the chain and the address.
        </p>
        <button
          type="button"
          onClick={data.retry}
          className="rounded border border-border px-3 py-1"
        >
          Retry
        </button>
      </div>
    );
  }

  const o = data.overview;
  const amount = (value: bigint) =>
    `${formatAmount(value, o.assetDecimals)} ${o.assetSymbol}`;

  return (
    <section aria-labelledby="overview-heading" className="flex flex-col gap-6">
      <h2 id="overview-heading" className="text-xl font-semibold">
        {o.name}
      </h2>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
        <Row label="Asset">{o.assetSymbol}</Row>
        <Row label="Share price">{amount(o.sharePrice)}</Row>
        <Row label="Supply cap">{o.cap ? amount(o.cap.assets) : 'No cap'}</Row>
        <Row label="Deposit fee">{formatFee(o.depositFee)}</Row>
        <Row label="Withdraw fee">
          {o.withdrawFee === null
            ? 'No WithdrawManager'
            : formatFee(o.withdrawFee)}
        </Row>
        <Row label="Request fee">
          {o.requestFee === null
            ? 'No WithdrawManager'
            : formatFee(o.requestFee)}
        </Row>
      </dl>
      {o.cap && (
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-sm text-text-muted">
            <label htmlFor="vault-capacity">Capacity used</label>
            <span className="tabular-nums">
              {/* Supply in the asset at the share price. */}
              {formatAmount(
                (o.totalSupply * o.sharePrice) / 10n ** BigInt(o.shareDecimals),
                o.assetDecimals,
              )}{' '}
              / {amount(o.cap.assets)}
            </span>
          </div>
          {/* Cap and supply are both in shares, so the ratio is exact. */}
          <progress
            id="vault-capacity"
            max={Number(o.cap.shares)}
            value={Number(o.totalSupply)}
            className="w-full accent-accent"
          />
        </div>
      )}
      {gates && activeGates(gates).length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">Gates</h3>
          <ul className="flex flex-col gap-2">
            {activeGates(gates).map(({ reason, actions }) => (
              <li key={reason.kind}>
                <span className="text-sm capitalize">{actions.join(', ')}</span>
                <GateNotice reason={reason} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

const Row = (props: { label: string; children: ReactNode }) => {
  return (
    <>
      <dt className="text-text-muted">{props.label}</dt>
      <dd className="text-right tabular-nums">{props.children}</dd>
    </>
  );
};
