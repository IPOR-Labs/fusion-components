import { parseAbi } from 'viem';

export const feeManagerAbi = parseAbi([
  'function calculateDepositFee(uint256 shares_) view returns (uint256)',
  'function getDepositFee() view returns (uint256)',
]);
