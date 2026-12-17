import { describe, expect, it, vi } from 'vitest';
import { runTransaction } from './run-transaction';

const HASH =
  '0xabc0000000000000000000000000000000000000000000000000000000000001';

const steps = () => {
  return {
    simulate: vi.fn(async () => 'request'),
    write: vi.fn(async (_request: string) => HASH as `0x${string}`),
    waitForReceipt: vi.fn(async (_hash: `0x${string}`) => ({})),
    onStep: vi.fn(),
  };
};

describe('runTransaction', () => {
  it('simulates, writes and waits for the receipt', async () => {
    const s = steps();
    await expect(runTransaction({ ...s, isSafe: false })).resolves.toEqual({
      hash: HASH,
      safe: false,
    });
    expect(s.write).toHaveBeenCalledWith('request');
    expect(s.waitForReceipt).toHaveBeenCalledWith(HASH);
    expect(s.onStep.mock.calls.flat()).toEqual([
      'simulate',
      'wallet',
      'receipt',
    ]);
  });

  it('does not wait for the receipt with a Safe', async () => {
    const s = steps();
    await expect(runTransaction({ ...s, isSafe: true })).resolves.toEqual({
      hash: HASH,
      safe: true,
    });
    expect(s.waitForReceipt).not.toHaveBeenCalled();
    expect(s.onStep.mock.calls.flat()).toEqual(['simulate', 'wallet']);
  });

  it('runs onConfirmed after a confirmed receipt', async () => {
    const s = steps();
    const onConfirmed = vi.fn();
    await runTransaction({ ...s, isSafe: false, onConfirmed });
    expect(onConfirmed).toHaveBeenCalledOnce();
  });

  it('does not run onConfirmed for a Safe submission', async () => {
    const s = steps();
    const onConfirmed = vi.fn();
    await runTransaction({ ...s, isSafe: true, onConfirmed });
    expect(onConfirmed).not.toHaveBeenCalled();
  });

  it('passes on a failed receipt wait', async () => {
    const s = steps();
    s.waitForReceipt.mockRejectedValueOnce(new Error('unknown reason'));
    await expect(runTransaction({ ...s, isSafe: false })).rejects.toThrow(
      'unknown reason',
    );
  });

  it('stops before the write when the simulation fails', async () => {
    const s = steps();
    s.simulate.mockRejectedValueOnce(new Error('revert'));
    await expect(runTransaction({ ...s, isSafe: false })).rejects.toThrow(
      'revert',
    );
    expect(s.write).not.toHaveBeenCalled();
  });
});
