# fusion-components

A white-label example app that shows how to build a deposit and withdraw interface for an IPOR Fusion Plasma Vault. It runs locally against live chains with your own RPC URLs. Copy the feature folders in `src/features/` into your own app.

## Start

Requires Node 22+ and pnpm (`corepack enable`).

```sh
pnpm install
cp .env.example .env   # fill the RPC URL of each chain you use
pnpm dev
```

Install scripts are off (`.npmrc`). The story tests need a Chromium build once:

```sh
pnpm exec playwright install chromium-headless-shell
```

## Scripts

| Script           | What it does                              |
| ---------------- | ----------------------------------------- |
| `pnpm dev`       | Starts the app                            |
| `pnpm storybook` | Starts Storybook, one story per UI state  |
| `pnpm test`      | Runs unit tests and every story as a test |
| `pnpm typecheck` | TypeScript, strict                        |
| `pnpm lint`      | Biome lint and format check               |
| `pnpm build`     | Production build                          |

Open the URL `pnpm dev` prints with `?chain=<chainId>&vault=<vaultAddress>` appended, for example `?chain=8453&vault=0x…` for a vault on Base.

Agents: read `AGENTS.md`.

## Case map

Each case maps to the feature folder in `src/features/` and its Storybook story (`Title / Story`).

| Code | Case                                        | Folder     | Story                                                                                           |
| ---- | ------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| K1   | Direct deposit with approve                 | `deposit`  | Deposit / ApproveThenDeposit                                                                    |
| K3   | Native token zap                            | `deposit`  | Deposit / NativeZapSelected                                                                     |
| K5   | Onboarding contribution and net deposit     | `deposit`  | Deposit / FeeShown                                                                              |
| K6   | Whitelist gate                              | `gates`    | Gates / NotWhitelisted                                                                          |
| K7   | Supply cap and capacity bar                 | `overview` | Overview / Loaded                                                                               |
| K8   | Redemption lock with the user's unlock time | `gates`    | Gates / Locked                                                                                  |
| K9   | Vault closed, pause prehook, external state | `gates`    | Gates / Closed, Paused                                                                          |
| K10  | Revoke before approve                       | `deposit`  | Deposit / NeedsRevoke                                                                           |
| K11  | Instant withdraw and Max as `redeem`        | `withdraw` | Withdraw / MaxRedeemsAll                                                                        |
| K13  | Scheduled request and replacing a request   | `withdraw` | Withdraw / ReplaceRequest                                                                       |
| K14  | Claim with timer states and partial redeem  | `claim`    | Claim / PartiallyClaimable                                                                      |
| K15  | Withdraw and request fees with the payout   | `withdraw` | Withdraw / FeeAndPayout                                                                         |
| K16  | Hybrid routing above the instant limit      | `withdraw` | Withdraw / Request                                                                              |
| K17  | Wrong network and switching chain           | `wallet`   | Wallet / WrongNetwork                                                                           |
| U1   | Max instant withdraw with a withdraw fee    | `withdraw` | Withdraw / MaxBelowPosition                                                                     |
| U2   | A request past its claim window             | `claim`    | Claim / Expired                                                                                 |
| U3   | Claim before funds are released             | `claim`    | Claim / WaitingForRelease                                                                       |
| U4   | "Current value", not "Deposited"            | `position` | Position / CurrentValueWithShares                                                               |
| U5   | Errors mapped and rendered as text          | `errors`   | Transactions/Feedback / MarkupStaysText                                                         |
| U6   | Batched reads and scoped refetch            | `reads`    | Withdraw / Success (refreshed values; batching in `src/features/overview/use-overview-data.ts`) |
| U7   | Which withdraw paths to offer               | `withdraw` | Withdraw / NoWithdrawManager                                                                    |
| U8   | Wallet connect                              | `wallet`   | Wallet / Connected                                                                              |
