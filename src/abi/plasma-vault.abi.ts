import { parseAbi } from 'viem';

export const plasmaVaultAbi = parseAbi([
  'struct PerformanceFeeData { address feeAccount; uint16 feeInPercentage; }',
  'function name() view returns (string)',
  'function decimals() view returns (uint8)',
  'function asset() view returns (address)',
  'function totalSupply() view returns (uint256)',
  'function cap() view returns (uint256)',
  'function balanceOf(address account) view returns (uint256)',
  'function maxDeposit(address) view returns (uint256)',
  'function convertToShares(uint256 assets) view returns (uint256)',
  'function convertToAssets(uint256 shares) view returns (uint256)',
  'function previewWithdraw(uint256 assets) view returns (uint256)',
  'function getAccessManagerAddress() view returns (address)',
  'function getPerformanceFeeData() view returns (PerformanceFeeData feeData)',
  'function deposit(uint256 assets_, address receiver_) returns (uint256)',
  'function withdraw(uint256 assets_, address receiver_, address owner_) returns (uint256)',
  'function redeem(uint256 shares_, address receiver_, address owner_) returns (uint256)',
  'function redeemFromRequest(uint256 shares_, address receiver_, address owner_) returns (uint256)',
]);
