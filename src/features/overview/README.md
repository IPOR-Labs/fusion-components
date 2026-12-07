# overview

The vault without a wallet: name, asset, share price, supply cap with a capacity bar, and the deposit, withdraw and request fees.

- Contract calls, in three rounds:
  1. PlasmaVault `name`, `decimals`, `asset`, `totalSupply`, `cap`, `getPerformanceFeeData`, and `eth_getStorageAt` of the WithdrawManager slot (the vault has no getter for it).
  2. Asset `symbol`, `decimals`; PlasmaVault `convertToAssets` of one share and of the cap; WithdrawManager `getWithdrawFee`, `getRequestFee`; FeeAccount `FEE_MANAGER`.
  3. FeeManager `getDepositFee`.
- Contract facts: `cap()` is in shares, so the capacity bar compares it with `totalSupply`. A cap of `maxUint256` means no cap. A WithdrawManager slot holding the zero address means the vault has no WithdrawManager, so no withdraw or request fee. Fee rates are 1e18 for 100%.
- States: loading, loaded, no WithdrawManager, no cap, read error (with Retry; the raw error goes to the console).
- Exports: `Overview` (live), `OverviewView` (reads `OverviewContext`), `useOverviewData` (with `units`, the `ErrorUnits` for `transactions`), `formatFee`, `formatAmount` (a token or share amount with `Intl.NumberFormat`, at most 6 fraction digits; inputs keep the exact `formatUnits` string).
- Needs: `vault-input` (`useVault`), `src/abi/`, wagmi, viem.
