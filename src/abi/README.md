# abi

Contract ABIs of the IPOR Fusion contracts, written as viem `parseAbi` signatures that list only the functions the app calls. Tuples use `struct` signatures. To call another function, add its Solidity signature. ERC-20 reads use viem's `erc20Abi`.

`errors.abi.ts` holds the custom errors of PlasmaVault, PlasmaVaultBase, WithdrawManager, the access manager and the pre-hooks, copied as Solidity signatures from `IPOR-Labs/ipor-fusion` `contracts/` (commit on its first line), with the OpenZeppelin ERC-20 and ERC-4626 errors PlasmaVault inherits. `useContractWrite` passes it with every write's ABI, so the call ABIs carry no errors (the native zap keeps its own).
