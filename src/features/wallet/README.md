# wallet

Connect and disconnect a wallet, and switch the wallet to the vault's chain.

- Contract calls: none.
- States: disconnected (one button per connector), connecting, connected (address and disconnect), wrong network (a switch-chain button).
- Exports: `Wallet` (connect UI), `useWalletChain()` (`wrongNetwork`, `switching`, `switchToVaultChain`), `SwitchChainButton` (renders only on the wrong network; a feature's action button renders it in place of itself), `isWrongNetwork` (pure check).
- Connectors: injected, WalletConnect and Safe only, registered in `src/wagmi-config.ts`. WalletConnect needs `VITE_WALLETCONNECT_PROJECT_ID` in `.env`.
- Needs: `vault-input` (`useVault`), `src/wagmi-config.ts`, wagmi.
