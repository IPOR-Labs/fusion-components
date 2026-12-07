# transactions

Runs a contract write: simulate, then write, then wait for the receipt.

- Contract calls: whatever call the feature passes to `write`.
- States: idle, pending (`simulate`, `wallet`, `receipt`), success (confirmed, or submitted to a Safe), error (a plain message from `errors`).
- Exports: `useContractWrite({ units?, onConfirmed? })` returns `{ state, write(call) }`. `TransactionFeedback` renders `state`. `runTransaction` is the pure step order the hook wraps. `parseAmount(text, decimals)` turns decimal text (point or comma) into token units, or `"invalid"`; `invalidAmountText(decimals)` explains the invalid case.
- Success shows the hash linked to the vault chain's block explorer (`<explorer>/tx/<hash>`, new tab) when wagmi's chain has one, plain text otherwise and for a Safe submission.
- Simulate first: every write is simulated with the call's ABI plus `fusionErrorsAbi`, so a revert shows its decoded message before the wallet opens.
- Safe: with wagmi's `safe` connector the write returns once the transaction is proposed. The owners still sign and execute it, so the hook does not wait for a receipt and shows "Submitted to your Safe".
- After a confirmed receipt: pass the function from `useScopedRefetch` (`reads`) as `onConfirmed`. A Safe proposal never runs it: the owners have not executed it yet.
- No gas price service: the wallet sets the gas price.
- Needs: `vault-input` (`useVault`), `errors`, `src/abi/errors.abi.ts`, `src/wagmi-config.ts`, wagmi.
