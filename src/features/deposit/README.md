# deposit

Direct deposit of the vault asset: amount with balance and Max, revoke and approve when needed, then `deposit(amount, account)`. Shows the onboarding contribution and the net deposit, and blocks an amount above the supply cap.

- Contract calls:
  1. Asset `balanceOf(account)`, `allowance(account, vault)`; PlasmaVault `maxDeposit(account)` (one multicall).
  2. Onboarding contribution, only when the deposit fee rate is above 0: PlasmaVault `convertToShares(amount)` → FeeManager `calculateDepositFee(shares)` → PlasmaVault `convertToAssets(feeShares)`. Net deposit = amount − contribution.
  3. Gates: `useGates().deposit` (vault closed, deposit paused, External State block, not whitelisted). A gate disables the button and shows its reason.
  4. Native token zap (`native-zaps.ts`), only when a zap outputs the vault asset on the chain (`pickNativeZaps`: ETH to WETH, ETH to stETH on Ethereum): the form offers "Pay with <native>". Chosen, the balance is `useBalance`, no approval is needed, and Deposit calls `ERC4626ZapInWithNativeToken.zapIn(...)` with `value`, no referral variant. The wrap zap is 1:1 (min out = amount), the stake zap allows 0.5% slippage.
  5. Writes: asset `approve(vault, 0)` (revoke), asset `approve(vault, amount)`, PlasmaVault `deposit(amount, account)`. After each confirmed write the scoped refetch updates balance, allowance, `maxDeposit` and the position.
- Step order (`getDepositStep` in `deposit-step.ts`): no balance → enter an amount → above balance → above `maxDeposit` (with the max) → revoke → approve → deposit.
- Contract facts:
  - `maxDeposit(account)` is the room left under the supply cap, in assets. Block above it and show it.
  - Some tokens (`REVOKE_FIRST_TOKENS`: USDT on Ethereum) revert when `approve` changes a non-zero allowance to another non-zero value. Set it to 0 first. Add a token to the list for its chain.
  - Ethereum USDT's `approve` returns nothing, so the writes use `approve.abi.ts` (no outputs), not viem's `erc20Abi`.
  - The contribution row shows only when the fee is above 0.
- States (stories): native zap offered, not offered, selected, pending, error; no wallet, loading, read error, no balance, Max, above balance, needs approval, needs revoke, ready to deposit, approve then deposit, fee shown, above cap, pending, success, transaction error, not whitelisted (gate). On the wrong network the action button is `SwitchChainButton`.
- Contract facts (native zap): the zap contract address per chain is `ZAP_IN_NATIVE_TOKEN_ADDRESS`; the zap registry is copied from ipor-webapp with its source noted, trimmed to the native-in zaps. With the native token, Max keeps a gas reserve for `zapIn`: balance − `maxFeePerGas` (wagmi `useEstimateFeesPerGas`) × `ZAP_IN_GAS_LIMIT` (1,000,000), at least 0 (`nativeMax`). Max is off until the fee estimate loads. `zapIn` calls the vault's `deposit` from the zap contract, so on a private vault the zap itself needs the deposit role: the form offers the zap only when the role is public or `hasRole(depositRole, zap)` is true (`zapCanDeposit`; the read is in `useGates(zap)`'s role batch, no extra round).
- Exports: `Deposit` (live), `DepositView` (reads `DepositContext`), `useDepositData`, `getDepositStep`, `needsRevoke`, `REVOKE_FIRST_TOKENS`, `depositSummary`.
- Needs: `vault-input` (`useVault`), `gates` (`useGates`, `GateNotice`), `overview` (`useOverviewData` for the asset, decimals, fee rate, fee manager and error units, `formatFee`; same query keys, no extra request), `transactions` (`parseAmount`), `reads` (`useScopedRefetch`), `wallet` (`useWalletChain`, `SwitchChainButton`), `errors` (through `transactions`), `src/abi/`, wagmi, viem.
