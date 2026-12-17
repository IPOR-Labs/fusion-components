# position

The connected account's position: "Current value" with its shares next to it.

- Contract calls, in two rounds: PlasmaVault `balanceOf(account)`, then `convertToAssets(shares)`.
- Contract facts: the value moves with the share price, so label it "Current value", never "Deposited". Both query keys name the vault, so the scoped refetch after a deposit updates the position without a reload.
- States (stories): no wallet, loading, current value with shares, no shares, read error (with Retry; the raw error goes to the console).
- Exports: `Position` (live), `PositionView` (reads `PositionContext`), `usePositionData`.
- Needs: `vault-input` (`useVault`), `overview` (`useOverviewData` for the symbol and decimals; same query keys, no extra request), `src/abi/`, wagmi, viem.
