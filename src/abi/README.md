# abi

Contract ABIs of the IPOR Fusion contracts. ERC-20 reads use viem's `erc20Abi`.

`errors.abi.ts` is the exception: the custom errors of PlasmaVault, PlasmaVaultBase, WithdrawManager, the access manager and the pre-hooks, copied as Solidity signatures from `IPOR-Labs/ipor-fusion` `contracts/` (commit on its first line), with the OpenZeppelin ERC-20 and ERC-4626 errors PlasmaVault inherits.

The other ABIs lack the errors `WithdrawManagerRequestCapExceeded`, `FunctionPaused` and `ExchangeRateOutOfRange`, which `errors.abi.ts` covers.
