import { parseAbi } from 'viem';

export const withdrawManagerAbi = parseAbi([
  'struct WithdrawRequestInfo { uint256 shares; uint256 endWithdrawWindowTimestamp; bool canWithdraw; uint256 withdrawWindowInSeconds; }',
  'function requestInfo(address account_) view returns (WithdrawRequestInfo)',
  'function requestShares(uint256 shares_)',
  'function getWithdrawFee() view returns (uint256)',
  'function getRequestFee() view returns (uint256)',
  'function getLastReleaseFundsTimestamp() view returns (uint256)',
  'function getSharesToRelease() view returns (uint256)',
]);
