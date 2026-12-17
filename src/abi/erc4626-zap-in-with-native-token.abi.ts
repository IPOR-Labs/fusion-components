// Only `zapIn` without the referral code (D30 K2) and the contract's custom errors are kept.
import type { Abi } from 'viem';

export const erc4626ZapInWithNativeTokenAbi = [
  {
    type: 'function',
    name: 'zapIn',
    inputs: [
      {
        name: 'zapInData_',
        type: 'tuple',
        internalType: 'struct ZapInData',
        components: [
          { name: 'vault', type: 'address', internalType: 'address' },
          { name: 'receiver', type: 'address', internalType: 'address' },
          {
            name: 'minAmountToDeposit',
            type: 'uint256',
            internalType: 'uint256',
          },
          {
            name: 'assetsToRefundToSender',
            type: 'address[]',
            internalType: 'address[]',
          },
          {
            name: 'calls',
            type: 'tuple[]',
            internalType: 'struct Call[]',
            components: [
              { name: 'target', type: 'address', internalType: 'address' },
              { name: 'data', type: 'bytes', internalType: 'bytes' },
              {
                name: 'nativeTokenAmount',
                type: 'uint256',
                internalType: 'uint256',
              },
            ],
          },
        ],
      },
    ],
    outputs: [{ name: 'results', type: 'bytes[]', internalType: 'bytes[]' }],
    stateMutability: 'payable',
  },
  { type: 'error', name: 'ERC4626VaultIsZero', inputs: [] },
  { type: 'error', name: 'FailedInnerCall', inputs: [] },
  { type: 'error', name: 'InsufficientDepositAssetBalance', inputs: [] },
  { type: 'error', name: 'MinAmountToDepositIsZero', inputs: [] },
  { type: 'error', name: 'NoCalls', inputs: [] },
  { type: 'error', name: 'ReceiverIsZero', inputs: [] },
] as const satisfies Abi;
