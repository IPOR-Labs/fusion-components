import { useConfig } from 'wagmi';
import { useVault } from '../vault-input/vault-context';
import type { TransactionStep } from './run-transaction';
import type { TransactionState } from './use-contract-write';

const STEP_TEXT: Record<TransactionStep, string> = {
  simulate: 'Checking the transaction…',
  wallet: 'Confirm in your wallet…',
  receipt: 'Waiting for confirmation…',
};

/** The hash as text, linked to the vault chain's block explorer when it has
 *  one. A Safe hash is not a chain transaction, so it stays plain. */
const Hash = ({ hash, linked }: { hash: string; linked: boolean }) => {
  const vault = useVault();
  const config = useConfig();
  const explorer = config.chains.find((c) => c.id === vault.chainId)
    ?.blockExplorers?.default.url;
  const text = <span className="font-mono break-all">{hash}</span>;
  if (!linked || !explorer) return text;
  return (
    <a
      href={`${explorer}/tx/${hash}`}
      target="_blank"
      rel="noopener noreferrer"
      className="underline"
    >
      {text}
    </a>
  );
};

/** Pending, success and failure text for one transaction. Wallet and RPC
 *  text only ever renders as a text node. */
export const TransactionFeedback = ({ state }: { state: TransactionState }) => {
  if (state.status === 'idle') return null;
  if (state.status === 'pending') {
    return (
      <p role="status" className="text-sm">
        {STEP_TEXT[state.step]}
      </p>
    );
  }
  if (state.status === 'success') {
    return (
      <p role="status" className="text-sm">
        {state.safe
          ? 'Submitted to your Safe. It runs once the owners sign and execute it.'
          : 'Transaction confirmed.'}{' '}
        <Hash hash={state.hash} linked={!state.safe} />
      </p>
    );
  }
  return (
    <p role="alert" className="text-sm text-danger">
      {state.message}
    </p>
  );
};
