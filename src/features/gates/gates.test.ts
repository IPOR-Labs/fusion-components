import { base } from 'viem/chains';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getExternalStateStatus } from './external-state';
import {
  ACTION_SELECTORS,
  formatDuration,
  type GateInputs,
  gateMessage,
  getGates,
  onUnlock,
  PUBLIC_ROLE,
  UNLOCK_MARGIN_SECONDS,
  WHITELIST_ROLE,
} from './gates';
import {
  EXTERNAL_STATE_PREHOOK_ADDRESSES,
  PAUSE_PREHOOK_ADDRESSES,
} from './gates.addresses';

const NOW = 1_800_000_000n;

const OPEN: GateInputs = {
  chainId: base.id,
  depositRole: PUBLIC_ROLE,
  whitelisted: false,
  lockTime: 0n,
  now: NOW,
  closed: false,
  prehooks: [],
  externalState: undefined,
};

const prehook = (selector: `0x${string}`, implementation: `0x${string}`) => ({
  selector,
  implementation,
});

describe('getGates', () => {
  it('lets every action through on an open public vault', () => {
    expect(getGates(OPEN)).toEqual({
      deposit: null,
      withdraw: null,
      redeem: null,
      request: null,
      claim: null,
    });
  });

  describe('whitelist', () => {
    it('public vault: deposit open whatever the role', () => {
      expect(getGates({ ...OPEN, whitelisted: false }).deposit).toBeNull();
    });

    it('private vault, whitelisted account: deposit open', () => {
      expect(
        getGates({ ...OPEN, depositRole: WHITELIST_ROLE, whitelisted: true })
          .deposit,
      ).toBeNull();
    });

    it('private vault, not whitelisted: only deposit blocked', () => {
      const gates = getGates({
        ...OPEN,
        depositRole: WHITELIST_ROLE,
        whitelisted: false,
      });
      expect(gates.deposit).toEqual({ kind: 'not-whitelisted' });
      expect(gates.withdraw).toBeNull();
    });
  });

  describe('redemption lock', () => {
    it('locked before the unlock time: withdraw and redeem blocked, claim open', () => {
      const gates = getGates({ ...OPEN, lockTime: NOW + 60n });
      expect(gates.withdraw).toEqual({ kind: 'locked', unlockTime: NOW + 60n });
      expect(gates.redeem).toEqual({ kind: 'locked', unlockTime: NOW + 60n });
      expect(gates.claim).toBeNull();
      expect(gates.deposit).toBeNull();
    });

    it('still locked at the unlock time, unlocked one margin after it', () => {
      expect(getGates({ ...OPEN, lockTime: NOW }).withdraw).toEqual({
        kind: 'locked',
        unlockTime: NOW,
      });
      const unlocked = NOW - UNLOCK_MARGIN_SECONDS;
      expect(getGates({ ...OPEN, lockTime: unlocked }).withdraw).toBeNull();
      expect(getGates({ ...OPEN, lockTime: unlocked - 1n }).redeem).toBeNull();
    });

    it('never deposited (lock time 0): unlocked', () => {
      expect(getGates({ ...OPEN, lockTime: 0n }).withdraw).toBeNull();
    });
  });

  describe('closed, paused, external state', () => {
    it('closed vault blocks every vault action, not the request', () => {
      const gates = getGates({ ...OPEN, closed: true });
      for (const action of ['deposit', 'withdraw', 'redeem', 'claim'] as const)
        expect(gates[action]).toEqual({ kind: 'closed' });
      expect(gates.request).toBeNull();
    });

    it('pause prehook on a selector blocks only that action', () => {
      const gates = getGates({
        ...OPEN,
        prehooks: [
          prehook(ACTION_SELECTORS.redeem, PAUSE_PREHOOK_ADDRESSES[base.id]),
        ],
      });
      expect(gates.redeem).toEqual({ kind: 'paused' });
      expect(gates.withdraw).toBeNull();
      expect(gates.deposit).toBeNull();
    });

    it('another prehook on the selector does not pause it', () => {
      const gates = getGates({
        ...OPEN,
        prehooks: [
          prehook(
            ACTION_SELECTORS.deposit,
            '0x0000000000000000000000000000000000000001',
          ),
        ],
      });
      expect(gates.deposit).toBeNull();
    });

    it('external-state prehook with a blocking status blocks its action', () => {
      const status = { kind: 'paused' } as const;
      const gates = getGates({
        ...OPEN,
        prehooks: [
          prehook(
            ACTION_SELECTORS.claim,
            EXTERNAL_STATE_PREHOOK_ADDRESSES[base.id] ?? '0x',
          ),
        ],
        externalState: status,
      });
      expect(gates.claim).toEqual({ kind: 'external-state', status });
      expect(gates.deposit).toBeNull();
    });

    it('external-state prehook with an open status lets it through', () => {
      const gates = getGates({
        ...OPEN,
        prehooks: [
          prehook(
            ACTION_SELECTORS.deposit,
            EXTERNAL_STATE_PREHOOK_ADDRESSES[base.id] ?? '0x',
          ),
        ],
        externalState: { kind: 'open' },
      });
      expect(gates.deposit).toBeNull();
    });

    it('closed wins over every other reason', () => {
      const gates = getGates({
        ...OPEN,
        closed: true,
        depositRole: WHITELIST_ROLE,
        prehooks: [
          prehook(ACTION_SELECTORS.deposit, PAUSE_PREHOOK_ADDRESSES[base.id]),
        ],
      });
      expect(gates.deposit).toEqual({ kind: 'closed' });
    });
  });
});

describe('getExternalStateStatus', () => {
  const storage = {
    executor: '0x0000000000000000000000000000000000000002',
    lastTotalBalance: 1000n,
    lastCheckedWatermark: 5n,
    paused: false,
  } as const;
  const executor = {
    oldestUpdateTimestamp: NOW - 100n,
    stalenessMax: 3600n,
    totalBalance: 1000n,
    bigChangeBps: 500n,
    watermark: 5n,
  };

  it('no executor → not deployed', () => {
    expect(
      getExternalStateStatus({
        storage: { ...storage, executor: undefined },
        executorState: undefined,
        nowSeconds: NOW,
      }),
    ).toEqual({ kind: 'not-deployed' });
  });

  it('pause flag → paused', () => {
    expect(
      getExternalStateStatus({
        storage: { ...storage, paused: true },
        executorState: executor,
        nowSeconds: NOW,
      }),
    ).toEqual({ kind: 'paused' });
  });

  it('unconfirmed move above the threshold → big change pending', () => {
    expect(
      getExternalStateStatus({
        storage,
        executorState: { ...executor, totalBalance: 1100n, watermark: 6n },
        nowSeconds: NOW,
      }),
    ).toEqual({ kind: 'big-change-pending', bigChangeBps: 500n });
  });

  it('oldest report past stalenessMax → stale', () => {
    expect(
      getExternalStateStatus({
        storage,
        executorState: executor,
        nowSeconds: NOW + 3600n,
      }),
    ).toEqual({ kind: 'stale', lastReportAt: NOW - 100n, stalenessMax: 3600n });
  });

  it('fresh report → open', () => {
    expect(
      getExternalStateStatus({
        storage,
        executorState: executor,
        nowSeconds: NOW,
      }),
    ).toEqual({ kind: 'open' });
  });
});

describe('stale-report message', () => {
  it('shows a formatted duration, not a float, for 5000 s', () => {
    const message = gateMessage(
      {
        kind: 'external-state',
        status: { kind: 'stale', lastReportAt: 0n, stalenessMax: 5000n },
      },
      String,
    );
    expect(message).toContain('older than 1h 23m.');
  });
});

describe('formatDuration', () => {
  it('formats days, hours and minutes', () => {
    expect(formatDuration(2n * 86_400n + 3n * 3_600n + 4n * 60n + 5n)).toBe(
      '2d 3h 4m',
    );
  });

  it('formats seconds under a minute', () => {
    expect(formatDuration(45n)).toBe('45s');
  });

  it('never goes below 0', () => {
    expect(formatDuration(-5n)).toBe('0s');
  });
});

describe('onUnlock', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const lockTime = NOW + 3_600n;
  const gatesNow = () =>
    getGates({ ...OPEN, lockTime, now: BigInt(Math.floor(Date.now() / 1000)) });

  it('keeps the lock at lockTime and fires one margin later, so a rerender drops it', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Number(lockTime) * 1000);
    const rerender = vi.fn();
    onUnlock(lockTime, rerender);

    expect(gatesNow().withdraw).toEqual({
      kind: 'locked',
      unlockTime: lockTime,
    });
    vi.advanceTimersByTime(Number(UNLOCK_MARGIN_SECONDS) * 1000 - 1);
    expect(rerender).not.toHaveBeenCalled();
    expect(gatesNow().withdraw).toEqual({
      kind: 'locked',
      unlockTime: lockTime,
    });
    vi.advanceTimersByTime(1);
    expect(rerender).toHaveBeenCalledTimes(1);
    expect(gatesNow().withdraw).toBeNull();
  });

  it("waits past setTimeout's 24.8-day limit without firing early", () => {
    vi.useFakeTimers();
    vi.setSystemTime(Number(NOW) * 1000);
    const farLock = NOW + 30n * 86_400n;
    const rerender = vi.fn();
    onUnlock(farLock, rerender);

    vi.advanceTimersByTime(25 * 86_400_000);
    expect(rerender).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5 * 86_400_000);
    expect(rerender).not.toHaveBeenCalled();
    vi.advanceTimersByTime(Number(UNLOCK_MARGIN_SECONDS) * 1000);
    expect(rerender).toHaveBeenCalledTimes(1);
  });

  it('schedules nothing for a past lock and clears on cleanup', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Number(lockTime + UNLOCK_MARGIN_SECONDS) * 1000);
    const rerender = vi.fn();
    onUnlock(lockTime, rerender)();
    vi.setSystemTime(Number(NOW) * 1000);
    onUnlock(lockTime, rerender)();
    vi.advanceTimersByTime(3_600_000);
    expect(rerender).not.toHaveBeenCalled();
  });
});
