# errors

Turns any error a transaction throws into one plain sentence.

- Contract calls: none. Pass `fusionErrorsAbi` (`src/abi/errors.abi.ts`) with the call's ABI to `simulateContract`, so viem decodes a revert by its error name. `useContractWrite` in `transactions` does this.
- Exports: `decodeTxError(error, units?)`, `isRevert(error)` (a read reverted on chain, not a failed request; `overview` and `gates` use it for reads older vaults lack), `ERROR_MESSAGES` (the table from error name to message).
- Order: a wallet rejection reads "Rejected in wallet". A contract revert maps its `errorName` through the table, with the error's arguments (the unlock time, the cap, the max amount). An RPC failure reads "Network problem, retry". A revert the table lacks names the error and its 4-byte selector. Anything else reads a generic message.
- Amounts: pass `units` (`assetDecimals`, `assetSymbol`, `shareDecimals`) to show them in tokens; without it they show in base units.
- Easy to get wrong: two errors share the name `WithdrawManagerInvalidSharesToRelease`. The one-argument error (`PlasmaVault.sol:237`) means a claim from a request that is not released, out of its window or above the request. The three-argument error (`WithdrawManager.sol:37`) means an instant withdraw that would take funds held for released requests. The table tells them apart by argument count.
- Rendering: render the message as text only, never as HTML. Log the raw error to the console.
- Needs: viem, `src/abi/errors.abi.ts`.
