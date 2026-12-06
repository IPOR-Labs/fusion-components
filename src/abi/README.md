# abi

Contract ABIs, copied unchanged from `IPOR-Labs/ipor-webapp` `packages/fusion-sdk/src/abi/` (the SDK is not on npm). Each file's first line names its source commit and the copy date. ERC-20 reads use viem's `erc20Abi`.

`errors.abi.ts` is the exception: the custom errors of PlasmaVault, PlasmaVaultBase, WithdrawManager, the access manager and the pre-hooks, copied as Solidity signatures from `IPOR-Labs/ipor-fusion` `contracts/` (commit on its first line), with the OpenZeppelin ERC-20 and ERC-4626 errors PlasmaVault inherits.

`external-state-executor.abi.ts` comes from `packages/fusion-sdk/src/markets/external-state/abi/`. The SDK ABIs lack `WithdrawManagerRequestCapExceeded`, `FunctionPaused` and `ExchangeRateOutOfRange`.
