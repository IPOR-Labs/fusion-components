import { formatAmount } from '../overview/overview';
import { PositionContext, usePosition } from './position-context';
import { usePositionData } from './use-position-data';

/** The position fed by live reads. Needs a VaultProvider above it. */
export const Position = () => {
  return (
    <PositionContext value={usePositionData()}>
      <PositionView />
    </PositionContext>
  );
};

export const PositionView = () => {
  const data = usePosition();

  return (
    <section aria-labelledby="position-heading" className="flex flex-col gap-3">
      <h2 id="position-heading" className="text-xl font-semibold">
        Your position
      </h2>
      {data.status === 'no-wallet' && (
        <p>Connect a wallet to see your position.</p>
      )}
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
      {data.status === 'ready' && (
        <dl className="grid grid-cols-2 gap-x-6">
          {/* "Current value", not "Deposited": it moves with the share price. */}
          <dt className="text-text-muted">Current value</dt>
          <dd className="text-right tabular-nums">
            {formatAmount(data.position.value, data.position.assetDecimals)}{' '}
            {data.position.assetSymbol}{' '}
            <span className="text-text-muted">
              ({formatAmount(data.position.shares, data.position.shareDecimals)}{' '}
              shares)
            </span>
          </dd>
        </dl>
      )}
    </section>
  );
};
