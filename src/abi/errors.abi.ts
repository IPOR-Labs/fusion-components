// Source: IPOR-Labs/ipor-fusion contracts/ at e0dbbde (origin/main, 2026-11-19), copied 2026-12-06.
import { parseAbi } from 'viem';

/** Every custom error a user's call to a Plasma Vault, its WithdrawManager,
 *  its access manager or its pre-hooks can revert with. Pass it with the
 *  call's ABI to `simulateContract` so viem decodes the revert by name. */
export const fusionErrorsAbi = parseAbi([
  // vaults/PlasmaVault.sol
  'error NoSharesToRedeem()',
  'error NoSharesToMint()',
  'error NoAssetsToWithdraw()',
  'error NoSharesToWithdraw()',
  'error NoAssetsToDeposit()',
  'error NoSharesToDeposit()',
  'error UnsupportedFuse()',
  'error UnsupportedMethod()',
  'error WithdrawManagerInvalidSharesToRelease(uint256 sharesToRelease)',
  'error PermitFailed()',
  'error WithdrawManagerNotSet()',
  'error VotesPluginNotEnabled()',
  'error FeeManagerScaleMismatch(address feeManager)',
  'error InvalidPerformanceFee(uint256 feeInPercentage)',
  'error InvalidManagementFee(uint256 feeInPercentage)',
  'error AssetPriceIsZero()',
  'error MarketWithoutBalanceFuse(uint256 marketId)',
  'error InstantWithdrawalFuseIndexOutOfBounds(uint256 index, uint256 arrayLength)',
  'error InstantWithdrawalFuseEmptyParams(address fuse)',
  'error SafeCastOverflowedIntToUint(int256 value)',
  'error SafeCastOverflowedUintToInt(uint256 value)',
  // OpenZeppelin ERC-20 and ERC-4626, inherited by PlasmaVault
  'error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)',
  'error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)',
  'error ERC4626ExceededMaxDeposit(address receiver, uint256 assets, uint256 max)',
  'error ERC4626ExceededMaxMint(address receiver, uint256 shares, uint256 max)',
  'error ERC4626ExceededMaxWithdraw(address owner, uint256 assets, uint256 max)',
  'error ERC4626ExceededMaxRedeem(address owner, uint256 shares, uint256 max)',
  // vaults/PlasmaVaultBase.sol
  'error ERC20ExceededCap(uint256 increasedSupply, uint256 cap)',
  'error ERC20InvalidCap(uint256 cap)',
  // managers/withdraw/WithdrawManager.sol
  'error WithdrawManagerInvalidTimestamp(uint256 timestamp)',
  'error WithdrawManagerInvalidSharesToRelease(uint256 sharesToRelease, uint256 shares, uint256 plasmaVaultBalanceOfUnallocatedShares)',
  'error WithdrawManagerZeroShares()',
  'error WithdrawManagerInvalidFee(uint256 fee)',
  'error WithdrawManagerRequestNotBacked(address account, uint256 balance, uint256 shares)',
  'error WithdrawManagerRequestCapExceeded(address account, uint256 requestCap, uint256 shares)',
  'error WithdrawManagerPlasmaVaultNotSet()',
  'error WithdrawManagerSharesToReleaseExceedSupply(uint256 sharesToRelease, uint256 totalSupply)',
  'error WithdrawManagerReleasedRequestPending(address account, uint256 shares)',
  // managers/access/IporFusionAccessManager.sol and RedemptionDelayLib.sol
  'error AccessManagedUnauthorized(address caller)',
  'error TooShortExecutionDelayForRole(uint64 roleId, uint32 executionDelay)',
  'error TooLongRedemptionDelay(uint256 redemptionDelayInSeconds)',
  'error AccountIsLocked(uint256 unlockTime)',
  // handlers/pre_hooks/
  'error PreHooksLibInvalidArrayLength()',
  'error PreHooksLibInvalidSelector()',
  'error FunctionPaused(bytes4 selector)',
  'error ExchangeRateOutOfRange(uint256 current, uint256 expected, uint256 threshold)',
  'error ThresholdTooHigh(uint256 threshold)',
  // fuses/external_state/errors/ExternalStateErrors.sol (ExternalStatePausePreHook)
  'error ExternalStatePreHookPaused()',
  'error ExternalStatePreHookStale(uint256 oldestUpdate, uint256 now_, uint256 stalenessMax)',
  'error ExternalStatePreHookBigChangeDetected(uint256 previousTotal, uint256 currentTotal, uint256 thresholdBps)',
  'error ExternalStatePreHookExecutorNotDeployed()',
]);
