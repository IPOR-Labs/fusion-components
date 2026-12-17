# claim

The claim of a scheduled request (K14, D25): the request's state with the time left, then `redeemFromRequest(shares, account, account)` with shares capped at min(requested, balance, `getSharesToRelease()`). When fewer shares are released than requested, the claim takes what is released and says so.

- Contract calls:
  1. WithdrawManager address (shared with `overview`): the WithdrawManager storage slot. None → the feature renders nothing (U7).
  2. One multicall on the WithdrawManager, polled every 30 s (the only polled reads, D28): `requestInfo(account)` (shares, `endWithdrawWindowTimestamp`, `withdrawWindowInSeconds`), `getLastReleaseFundsTimestamp()`, `getSharesToRelease()`.
  3. Balance (shared with `position`): PlasmaVault `balanceOf(account)`. Gate: `useGates().claim` (vault closed, function paused).
  4. Write: PlasmaVault `redeemFromRequest(shares, account, account)`. After the confirmed write the scoped refetch rereads the request, the release and the position.
- State order (`getClaimState` in `claim-state.ts`): no request (no shares, or `end < window`) → pending (claim running) → expired (`now > end`) → released (`end − window < lastRelease`): claimable, partially claimable, or waiting for release when nothing is left to release → not released: waiting for the window before `end − window / 2`, else waiting for release.
- Contract facts:
  - A request is claimable while `end − window ≤ now ≤ end` and the curator released funds after the request: `getLastReleaseFundsTimestamp() > end − window` (WithdrawManager `_canWithdrawFromRequest`). A release at the request's own second does not count.
  - "Claiming opens in" (end − window / 2) is the main app's estimate, not a contract rule: a release before it makes the request claimable at once, and the request is not claimable after it until a release.
  - A claim above `getSharesToRelease()` or above the request reverts `WithdrawManagerInvalidSharesToRelease(shares)` (one argument, `PlasmaVault.sol` `redeemFromRequest`); a claim above the balance reverts `ERC4626ExceededMaxRedeem`. Hence the cap.
  - The redemption lock does not apply to `redeemFromRequest`; the vault closed and pause gates do.
  - An expired request is not claimable; the user requests again from `withdraw`.
- States (stories): no wallet, loading, read error, no WithdrawManager, no request, waiting for the window, waiting for release, claimable, partially claimable, expired, pending, vault closed (gate), claim reverted. On the wrong network the action button is `SwitchChainButton`.
- Exports: `Claim` (live), `ClaimView` (reads `ClaimContext`), `useClaimData`, `getClaimState`.
- Needs: `vault-input` (`useVault`), `overview` (`useOverviewData`, `units` for error messages), `position` (`usePositionData`), `gates` (`useGates`, `GateNotice`), `transactions`, `reads` (`useScopedRefetch`), `wallet` (`useWalletChain`, `SwitchChainButton`), `errors` (through `transactions`), `src/abi/plasma-vault.abi.ts`, `src/abi/withdraw-manager.abi.ts`, wagmi, viem.
