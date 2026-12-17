# reads

How every feature reads the chain.

- **Batch the reads.** Read a screen's contract values with `useReadContracts`. The wagmi config turns on multicall batching (`batch: { multicall: true }` in `src/wagmi-config.ts`), so the reads of one render go out as one multicall3 call. A read that needs another read's result (an address stored on the vault) waits for it: one round per dependency level, each one multicall.
- **No polling.** The `QueryClient` defaults in `src/main.tsx` refetch on window focus and never on an interval. Only the claim timer reads set `refetchInterval`.
- **Scoped refetch.** After a confirmed transaction call the function `useScopedRefetch({ chainId, vault, account })` returns. It refetches only the queries whose key names this chain and the vault or the account address, never every query in the app.

- Contract calls: none of its own.
- States: none (no UI).
- Exports: `isScopedQuery` (the query filter), `useScopedRefetch`.
- Needs: TanStack Query, viem.
- RPC: every chain's Alchemy URL is built from one key in `.env` (`VITE_ALCHEMY_API_KEY`, see `src/wagmi-config.ts`). Without a key, and on Katana, viem's public RPC is used, which is rate limited.
