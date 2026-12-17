# vault-input

The user enters a chain and a vault address. A plain `GET` form writes them to the URL (`?chain=<id>&vault=<address>`), so a reload or a shared link opens the same vault. There is no vault list.

- Contract calls: none.
- States: empty, invalid (unsupported chain, missing or bad address, shown as text), ok.
- Exports: `parseVaultQuery` (URL query to a vault or a message), `VaultProvider` and `useVault()` (the chain and address for every other feature), `VaultInput` (the form).
- Needs: `src/wagmi-config.ts` (`SUPPORTED_CHAINS`), viem.
