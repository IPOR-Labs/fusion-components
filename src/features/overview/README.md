# overview

The vault without a wallet: name, asset, share price, supply cap with a capacity bar labelled used / total in the asset, the deposit, withdraw and request fees, and the active gates with the unlock time.

- Contract calls, in three rounds:
  1. PlasmaVault `name`, `decimals`, `asset`, `totalSupply`, `cap`, `getPerformanceFeeData`, and `eth_getStorageAt` of the WithdrawManager slot and its legacy slot (the vault has no getter for it). The current slot wins when non-zero, else the legacy one: vaults deployed before the slot fix keep the address there (`withdrawManagerFromSlots`).
  2. Asset `symbol`, `decimals`; PlasmaVault `convertToAssets` of one share and of the cap; WithdrawManager `getWithdrawFee`, `getRequestFee`; FeeAccount `FEE_MANAGER`.
  3. FeeManager `getDepositFee`.
- Contract facts: `cap()` is in shares, so the capacity bar compares it with `totalSupply`. A cap of `maxUint256` means no cap. A WithdrawManager slot holding the zero address means the vault has no WithdrawManager, so no withdraw or request fee. Fee rates are 1e18 for 100%. Older vaults predate the deposit fee: their fee account is a plain account, so `FEE_MANAGER` or `getDepositFee` reverts. A revert in either read means a 0% deposit fee, as those vaults charge none (`isRevert` from `errors`); any other failure is a read error.
- Gates: `Overview` calls `useGates` with the same query keys as `withdraw`, so no new reads. `OverviewView` takes them as its `gates` prop and lists each closed reason once with the actions it blocks (`activeGates`), through `GateNotice`.
- States: loading, loaded, gated, no WithdrawManager, no cap, read error (with Retry; the raw error goes to the console).
- Exports: `Overview` (live), `OverviewView` (reads `OverviewContext`), `useOverviewData` (with `units`, the `ErrorUnits` for `transactions`), `activeGates`, `formatFee`, `formatAmount` (a token or share amount with `Intl.NumberFormat`, at most 6 fraction digits; inputs keep the exact `formatUnits` string).
- Needs: `vault-input` (`useVault`), `errors` (`isRevert`), `gates` (`useGates`, `GateNotice`), `src/abi/`, wagmi, viem.
