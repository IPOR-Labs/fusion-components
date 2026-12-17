import type { Hash } from 'viem';

export type TransactionStep = 'simulate' | 'wallet' | 'receipt';

/** Simulate, then write, then wait for the receipt. A Safe returns its
 *  transaction hash once the owners must still sign and execute it, so the
 *  receipt wait is skipped there (D27), and so is `onConfirmed`: nothing has
 *  executed yet. Throws the step's error as is; wagmi's
 *  `waitForTransactionReceipt` throws on a reverted receipt. */
export const runTransaction = async <Request>(steps: {
  simulate: () => Promise<Request>;
  write: (request: Request) => Promise<Hash>;
  waitForReceipt: (hash: Hash) => Promise<unknown>;
  isSafe: boolean;
  onStep: (step: TransactionStep) => void;
  onConfirmed?: () => void;
}): Promise<{ hash: Hash; safe: boolean }> => {
  steps.onStep('simulate');
  const request = await steps.simulate();
  steps.onStep('wallet');
  const hash = await steps.write(request);
  if (steps.isSafe) return { hash, safe: true };

  steps.onStep('receipt');
  await steps.waitForReceipt(hash);
  steps.onConfirmed?.();
  return { hash, safe: false };
};
