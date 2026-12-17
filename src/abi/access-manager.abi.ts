import { parseAbi } from 'viem';

export const accessManagerAbi = parseAbi([
  'function getTargetFunctionRole(address target, bytes4 selector) view returns (uint64)',
  'function getAccountLockTime(address account_) view returns (uint256)',
  'function isTargetClosed(address target) view returns (bool)',
  'function hasRole(uint64 roleId, address account) view returns (bool isMember, uint32 executionDelay)',
]);
