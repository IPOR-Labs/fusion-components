# Agent instructions

A white-label example app for depositing into and withdrawing from an IPOR Fusion Plasma Vault. Copy the feature folders you need into your own app.

## Rules

- Every feature lives in `src/features/<feature>/`, and every feature folder has a `README.md` that names its contract calls, its states and the folders it needs.
- Every UI state has a Storybook story next to its component.
- Look a feature up in wagmi first, then viem. Check each API against its current docs.

## Verify

Run these before calling a change done:

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

`pnpm test` runs two Vitest projects: `unit` (pure logic, `src/**/*.test.ts`) and `storybook` (every story, in headless Chromium).

## Agent mode

`pnpm dev:agent` serves the real app with one module swapped: `vite.agent.config.ts` resolves `src/wagmi-config.ts` to `src/agent-mode/agent-wagmi-config.ts`, whose only connector is a private-key wallet, already connected. It is dev only: nothing in `src/features/` imports it, and `pnpm build` never includes it.

```sh
AGENT_SEND_CHAINS=8453 pnpm dev:agent --port 8090 --strictPort
```

- Set `STORYBOOK_TEST_PRIVATE_KEY` (`0x` + 64 hex) in `.env`. The limits `AGENT_SEND_CHAINS` (default `8453`), `AGENT_MAX_TXS` (`40`), `AGENT_MAX_TX_VALUE` (`0.01`) and `AGENT_MAX_RUN_VALUE` (`0.1`) are optional.
- The console prints `[agent-mode] run <id> may send on chain(s) …` at boot. `window.__agent` then returns `{ address, chainId, balance, runId, limits, txs }`.
- Sends and signatures beyond the limits throw an `[agent-mode]` refusal, and a refused send is logged in `txs` as `blocked`. Reads and chain switching are never limited. The budget survives a reload and resets when `pnpm dev:agent` restarts.

## Build the interface

Follow this order. Each step names the feature folder to copy (D17: copy folders, no npm package). A folder's `README.md` lists its contract calls, states and the folders it needs. Copy those too.

1. `vault-input`: read the vault address and chain from the URL. Every other feature reads them through `useVault()`.
2. `wallet`, `transactions`, `errors`, `reads`: connect, write with simulation and feedback, map errors, batch and refetch reads.
3. `overview`, `position`: the vault's asset, fees, cap and the user's "Current value".
4. `gates`: the reason an action would revert, shown before the user signs.
5. `deposit`: approve and deposit, and the native token zap.
6. `withdraw`: instant, scheduled request and hybrid.
7. `claim`: the state and claim of a scheduled request.

`app-shell` wires the features together. Use it as the example, not as something to copy.

## Contract facts that are easy to get wrong

- `maxWithdraw` is an upper bound, not what the vault can pay. They ignore liquidity held in markets. Simulate `redeem` of every share first, then search with simulated `withdraw` calls (`findMaxInstantWithdraw` in `withdraw`).
- Max is `redeem` of every share, never `withdraw(value)`: a `withdraw` of the rounded-down value can leave dust shares.
- Two errors share the name `WithdrawManagerInvalidSharesToRelease`. The one-argument error (`PlasmaVault.sol`) is a claim from a request that is not released, out of its window or above the request. The three-argument error (`WithdrawManager.sol`) is an instant withdraw that would take funds held for released requests. Map them to separate messages by argument count (`errors`).
- A request is claimable only after the curator released funds: `getLastReleaseFundsTimestamp()` must be greater than `endWithdrawWindowTimestamp − withdrawWindowInSeconds`. Before that the claim reverts, so show "Waiting for release" (`claim`).
- The user's lock time is `getAccountLockTime(account)` on the access manager. It is last deposit plus the redemption delay and is checked on `withdraw` and `redeem`, not on `redeemFromRequest` or `requestShares` (`gates`).
- Revoke before approve: some tokens (USDT on Ethereum) revert when `approve` changes a non-zero allowance to another non-zero value. Approve 0 first, for each token in `REVOKE_FIRST_TOKENS` (`deposit`).
- The native zap deposits from its own address, so on a private vault offer it only when the zap holds the deposit role: `hasRole(depositRole, zap)` (`zapCanDeposit` in `deposit`).
- Simulate before every write: `useContractWrite` runs `simulateContract` with `fusionErrorsAbi`, so a revert is decoded before the wallet opens. Never call `writeContract` directly.
- The position value moves with the share price. Label it "Current value", never "Deposited".
- Render error messages as text, never as HTML.
