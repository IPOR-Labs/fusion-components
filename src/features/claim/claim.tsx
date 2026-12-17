import { useId } from 'react';
import { GateNotice } from '../gates/gate-notice';
import { formatDuration } from '../gates/gates';
import { formatAmount } from '../overview/overview';
import { TransactionFeedback } from '../transactions/transaction-feedback';
import { SwitchChainButton } from '../wallet/switch-chain-button';
import { ClaimContext, type ClaimForm, useClaim } from './claim-context';
import { useClaimData } from './use-claim-data';

/** The claim of a scheduled request, fed by live reads. Needs a
 *  VaultProvider above it. */
export const Claim = () => {
  return (
    <ClaimContext value={useClaimData()}>
      <ClaimView />
    </ClaimContext>
  );
};

export const ClaimView = () => {
  const data = useClaim();
  // Without a WithdrawManager there are no requests to claim.
  if (data.status === 'no-withdraw-manager') return null;

  return (
    <section aria-labelledby="claim-heading" className="flex flex-col gap-4">
      <h2 id="claim-heading" className="text-xl font-semibold">
        Claim a request
      </h2>
      {data.status === 'no-wallet' && (
        <p>Connect a wallet to see your request.</p>
      )}
      {data.status === 'loading' && <p role="status">Loading your request…</p>}
      {data.status === 'error' && (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-danger">Could not read your request.</p>
          <button
            type="button"
            onClick={data.retry}
            className="rounded border border-border px-3 py-1"
          >
            Retry
          </button>
        </div>
      )}
      {data.status === 'ready' && <ClaimFormView form={data} />}
    </section>
  );
};

const ClaimFormView = ({ form }: { form: ClaimForm }) => {
  const gateId = useId();
  const { state, gate } = form;
  if (state.kind === 'no-request')
    return <p>You have no withdraw request in this vault.</p>;

  const shares = (value: bigint) =>
    `${formatAmount(value, form.shareDecimals)} shares`;
  const left = (until: bigint) => formatDuration(until - form.now);
  const canClaim =
    state.kind === 'claimable' || state.kind === 'partially-claimable';

  return (
    <div className="flex flex-col gap-3">
      {state.kind === 'waiting-for-window' && (
        <p>
          The curator is preparing the funds. Claiming opens in about{' '}
          {left(state.opensAt)} (estimated), and the request expires in{' '}
          {left(state.endsAt)}.
        </p>
      )}
      {state.kind === 'waiting-for-release' && (
        <p>
          Waiting for release: the curator has not released the funds for your
          request yet. It expires in {left(state.endsAt)}.
        </p>
      )}
      {state.kind === 'claimable' && (
        <p>
          {shares(state.shares)} ready to claim. The request expires in{' '}
          {left(state.endsAt)}.
        </p>
      )}
      {state.kind === 'partially-claimable' && (
        <p>
          Only {shares(state.shares)} of your {shares(state.requested)} can be
          claimed now. The rest stays requested until more funds are released.
          The request expires in {left(state.endsAt)}.
        </p>
      )}
      {state.kind === 'expired' && (
        <p>
          Your request expired before it was claimed. Request a withdraw again
          to schedule a new one.
        </p>
      )}

      <GateNotice id={gateId} reason={canClaim ? gate : null} />

      {state.kind !== 'expired' &&
        (form.wrongNetwork ? (
          <SwitchChainButton />
        ) : (
          <button
            type="button"
            onClick={form.claim}
            disabled={!canClaim || gate !== null}
            aria-describedby={canClaim && gate ? gateId : undefined}
            className="min-h-12 rounded-md bg-accent px-4 font-medium text-accent-text disabled:opacity-50"
          >
            {state.kind === 'pending'
              ? 'Claiming…'
              : state.kind === 'partially-claimable'
                ? 'Claim released part'
                : 'Claim'}
          </button>
        ))}

      <TransactionFeedback state={form.tx} />
    </div>
  );
};
