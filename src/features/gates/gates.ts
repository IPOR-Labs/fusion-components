import {
  type Address,
  type Hex,
  isAddressEqual,
  maxUint64,
  toFunctionSelector,
} from 'viem';
import type { SupportedChainId } from '../../wagmi-config';
import type { ExternalStateStatus } from './external-state';
import {
  EXTERNAL_STATE_PREHOOK_ADDRESSES,
  PAUSE_PREHOOK_ADDRESSES,
} from './gates.addresses';

export type GateAction =
  | 'deposit'
  | 'withdraw'
  | 'redeem'
  | 'request'
  | 'claim';

export type GateReason =
  | { kind: 'closed' }
  | { kind: 'paused' }
  | { kind: 'external-state'; status: ExternalStateStatus }
  | { kind: 'not-whitelisted' }
  | { kind: 'locked'; unlockTime: bigint };

/** Null when the action is open. */
export type Gates = Record<GateAction, GateReason | null>;

// IporFusionAccessManager roles (ipor-fusion contracts/libraries/Roles.sol).
export const PUBLIC_ROLE = maxUint64;
export const WHITELIST_ROLE = 800n;

/** The PlasmaVault function behind each vault action. `request` calls the
 *  WithdrawManager, which has no vault pre-hooks and is a separate access
 *  manager target. */
export const ACTION_SELECTORS = {
  deposit: toFunctionSelector('deposit(uint256,address)'),
  withdraw: toFunctionSelector('withdraw(uint256,address,address)'),
  redeem: toFunctionSelector('redeem(uint256,address,address)'),
  claim: toFunctionSelector('redeemFromRequest(uint256,address,address)'),
} as const satisfies Partial<Record<GateAction, Hex>>;

// RedemptionDelayLib checks the lock on withdraw and redeem only, not on
// redeemFromRequest (ipor-fusion contracts/libraries/RedemptionDelayLib.sol).
const LOCKED_ACTIONS: readonly GateAction[] = ['withdraw', 'redeem'];

/** The contract locks while `lockTime > block.timestamp`, and at the clock's
 *  `lockTime` the latest block can still be older (up to ~12 s on Ethereum).
 *  Keep the lock one block longer so the gate and a simulation run after it
 *  agree. */
export const UNLOCK_MARGIN_SECONDS = 15n;

export interface GateInputs {
  chainId: SupportedChainId;
  /** `getTargetFunctionRole(vault, deposit selector)`. */
  depositRole: bigint;
  /** `hasRole(depositRole, account)`; ignored when the role is `PUBLIC_ROLE`. */
  whitelisted: boolean;
  /** `getAccountLockTime(account)`, unix seconds; 0 when never deposited. */
  lockTime: bigint;
  /** Unix seconds. */
  now: bigint;
  /** `isTargetClosed(vault)`. */
  closed: boolean;
  /** `getPreHooksInfo(vault)`. */
  prehooks: readonly { selector: Hex; implementation: Address }[];
  /** Undefined when the vault registers no External State pre-hook. */
  externalState: ExternalStateStatus | undefined;
}

/** Why each action would revert, first reason first: closed, paused, External
 *  State block, not whitelisted (deposit), redemption lock (withdraw, redeem). */
export const getGates = (inputs: GateInputs): Gates => {
  const pausePrehook = PAUSE_PREHOOK_ADDRESSES[inputs.chainId];
  const externalStatePrehook = EXTERNAL_STATE_PREHOOK_ADDRESSES[inputs.chainId];
  const hasPrehook = (selector: Hex, implementation: Address | undefined) =>
    implementation !== undefined &&
    inputs.prehooks.some(
      (prehook) =>
        prehook.selector === selector &&
        isAddressEqual(prehook.implementation, implementation),
    );

  const gate = (action: GateAction): GateReason | null => {
    const selector =
      action === 'request' ? undefined : ACTION_SELECTORS[action];
    if (selector === undefined) return null;
    if (inputs.closed) return { kind: 'closed' };
    if (hasPrehook(selector, pausePrehook)) return { kind: 'paused' };
    if (
      hasPrehook(selector, externalStatePrehook) &&
      inputs.externalState !== undefined &&
      inputs.externalState.kind !== 'open'
    )
      return { kind: 'external-state', status: inputs.externalState };
    if (
      action === 'deposit' &&
      inputs.depositRole !== PUBLIC_ROLE &&
      !inputs.whitelisted
    )
      return { kind: 'not-whitelisted' };
    if (
      LOCKED_ACTIONS.includes(action) &&
      inputs.now < inputs.lockTime + UNLOCK_MARGIN_SECONDS
    )
      return { kind: 'locked', unlockTime: inputs.lockTime };
    return null;
  };

  return {
    deposit: gate('deposit'),
    withdraw: gate('withdraw'),
    redeem: gate('redeem'),
    request: gate('request'),
    claim: gate('claim'),
  };
};

// setTimeout fires at once above 2^31 - 1 ms (24.8 days).
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

/** Calls `callback` once at `lockTime` (unix seconds) plus
 *  `UNLOCK_MARGIN_SECONDS`, when `getGates` drops the lock, so a view judging
 *  the lock with the clock rerenders when it ends. Returns the cleanup; a past
 *  lock schedules nothing. */
export const onUnlock = (
  lockTime: bigint,
  callback: () => void,
): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    const delay = Number(lockTime + UNLOCK_MARGIN_SECONDS) * 1000 - Date.now();
    if (delay <= 0) return;
    timer = setTimeout(
      () => {
        if (delay > MAX_TIMEOUT_MS) schedule();
        else callback();
      },
      Math.min(delay, MAX_TIMEOUT_MS),
    );
  };
  schedule();
  return () => clearTimeout(timer);
};

/** "2d 3h 4m" down to minutes, or "45s" under a minute. */
export const formatDuration = (seconds: bigint) => {
  if (seconds < 60n) return `${seconds > 0n ? seconds : 0n}s`;
  const parts = [
    [seconds / 86_400n, 'd'],
    [(seconds % 86_400n) / 3_600n, 'h'],
    [(seconds % 3_600n) / 60n, 'm'],
  ] as const;
  return parts
    .filter(([value]) => value > 0n)
    .map(([value, unit]) => `${value}${unit}`)
    .join(' ');
};

/** The reason as plain text. `formatTime` renders a unix-seconds timestamp. */
export const gateMessage = (
  reason: GateReason,
  formatTime: (unixSeconds: bigint) => string,
): string => {
  switch (reason.kind) {
    case 'closed':
      return 'The vault is closed by its curator. Deposits, withdrawals and claims are off until it reopens.';
    case 'paused':
      return 'The curator has paused this action on the vault.';
    case 'not-whitelisted':
      return 'This vault is private and your account is not on its whitelist. Ask the curator for access.';
    case 'locked':
      return `Your shares are locked after your last deposit until ${formatTime(reason.unlockTime)}.`;
    case 'external-state':
      switch (reason.status.kind) {
        case 'paused':
          return 'Blocked: a custodian report moved the off-chain balance more than the vault allows. It resumes after the curator re-confirms the balance.';
        case 'big-change-pending':
          return `Blocked: a custodian report moved the off-chain balance by more than ${Number(reason.status.bigChangeBps) / 100}%. It resumes after the curator reviews it.`;
        case 'stale':
          return `Blocked: the custodian balance report is older than ${formatDuration(reason.status.stalenessMax)}. It resumes after the next confirmed report.`;
        case 'not-deployed':
          return "Blocked: the vault's off-chain balance market is not active yet.";
        case 'open':
          return '';
      }
  }
};
