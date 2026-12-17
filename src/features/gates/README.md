# gates

Why an action on the vault would revert, before the user signs: vault closed, function paused, External State block, not whitelisted, redemption lock. `useGates()` returns one reason (or null) per action: `deposit`, `withdraw`, `redeem`, `request`, `claim`. `GateNotice` renders the reason as text.

- Contract calls:
  1. PlasmaVault `getAccessManagerAddress()`; UniversalReader `getPreHooksInfo(vault)` (per-chain address in `gates.addresses.ts`). One multicall. The reader reverts on older vaults without pre-hooks: a revert means no pre-hooks, so no pause or External State gate; any other failure is a read error.
  2. Access manager `getTargetFunctionRole(vault, deposit selector)`, `getAccountLockTime(account)`, `isTargetClosed(vault)`. One multicall.
  3. Only when the deposit role is not `PUBLIC_ROLE`: access manager `hasRole(depositRole, account)`, plus `hasRole(depositRole, zap)` in the same multicall when the caller passes `useGates(zap)` (deposit passes the native zap). The ready state carries `depositRole` and `zapHasRole`.
  4. Only when the vault registers the chain's `ExternalStatePausePreHook`: the vault's `ExternalStateStorage` slots (`getStorageAt`, no getter exists) and the executor's `getOldestUpdateTimestamp`, `stalenessMax`, `getBalanceFuseSnapshot`, all at the latest block.
- Order (`getGates` in `gates.ts`): closed → paused → External State block → not whitelisted (deposit only) → locked (withdraw and redeem only).
- Contract facts:
  - The vault is public when the deposit role is `PUBLIC_ROLE` (`type(uint64).max`); otherwise the account needs that role. It is usually `WHITELIST_ROLE` (800), but a vault may set another.
  - `getAccountLockTime` is last deposit + the current redemption delay; 0 when the account never deposited, and in the past once unlocked. The lock is checked on `withdraw` and `redeem` (and share transfers), not on `redeemFromRequest`: a claim is never lock-blocked.
  - A function is paused when the chain's pause pre-hook is registered for its selector. The External State pre-hook blocks only the selectors it is registered for, and only while its market is not open (`getExternalStateStatus` in `external-state.ts`, same checks and order as the pre-hook).
  - `isTargetClosed(vault)` blocks every vault function. `requestShares` is on the WithdrawManager, a separate target with no vault pre-hooks, so `request` has no gate.
  - The lock is judged against the browser clock at render; `getAccountLockTime` ignores redemption-delay exemptions.
- States (stories in `gates.stories.tsx`): open, not whitelisted, locked, closed, paused, External State paused, big change pending, stale, not deployed. The deposit view has a `NotWhitelisted` story.
- Exports: `useGates`, `GateNotice`, `getGates`, `gateMessage`, `formatDuration`, `onUnlock`, `UNLOCK_MARGIN_SECONDS`, `getExternalStateStatus`, `ACTION_SELECTORS`, `PUBLIC_ROLE`, `WHITELIST_ROLE`, the address tables.
- Needs: `vault-input` (`useVault`), `errors` (`isRevert`), `src/abi/` (`access-manager`, `universal-reader-prehooks-info`, `external-state-executor`, `plasma-vault`), `src/wagmi-config.ts` (`SupportedChainId`), wagmi, viem, TanStack Query.
