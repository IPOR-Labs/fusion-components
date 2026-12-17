import { parseAbi } from 'viem';

// ERC-20 `approve` with no outputs. Ethereum USDT returns nothing, so viem's
// `erc20Abi` (which expects a bool) fails to decode its result. A standard
// token's bool is ignored.
export const approveAbi = parseAbi([
  'function approve(address spender, uint256 amount)',
]);
