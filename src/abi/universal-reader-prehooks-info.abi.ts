import { parseAbi } from 'viem';

export const universalReaderPrehooksInfoAbi = parseAbi([
  'struct PreHookInfo { bytes4 selector; address implementation; bytes32[] substrates; }',
  'function getPreHooksInfo(address plasmaVault_) view returns (PreHookInfo[] preHooksInfo)',
]);
