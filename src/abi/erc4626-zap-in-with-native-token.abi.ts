// Only `zapIn` without the referral code (D30 K2) and the contract's custom errors are kept.
import { parseAbi } from 'viem';

export const erc4626ZapInWithNativeTokenAbi = parseAbi([
  'struct Call { address target; bytes data; uint256 nativeTokenAmount; }',
  'struct ZapInData { address vault; address receiver; uint256 minAmountToDeposit; address[] assetsToRefundToSender; Call[] calls; }',
  'function zapIn(ZapInData zapInData_) payable returns (bytes[] results)',
  'error ERC4626VaultIsZero()',
  'error FailedInnerCall()',
  'error InsufficientDepositAssetBalance()',
  'error MinAmountToDepositIsZero()',
  'error NoCalls()',
  'error ReceiverIsZero()',
]);
