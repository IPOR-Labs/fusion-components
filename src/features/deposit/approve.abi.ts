// ERC-20 `approve` with no outputs. Ethereum USDT returns nothing, so viem's
// `erc20Abi` (which expects a bool) fails to decode its result. A standard
// token's bool is ignored.
export const approveAbi = [
  {
    type: 'function',
    name: 'approve',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
] as const;
