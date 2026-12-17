import { parseAbi } from 'viem';

export const feeAccountAbi = parseAbi([
  'function FEE_MANAGER() view returns (address)',
]);
