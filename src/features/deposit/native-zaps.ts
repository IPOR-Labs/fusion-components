// Only the zaps that take the chain's native token are kept.
import {
  type Address,
  encodeFunctionData,
  erc20Abi,
  isAddressEqual,
  maxUint256,
  parseAbi,
  zeroAddress,
} from 'viem';
import {
  arbitrum,
  base,
  ink,
  mainnet,
  monad,
  plasma,
  robinhood,
  unichain,
} from 'viem/chains';
import { PUBLIC_ROLE } from '../gates/gates';

export const ZAP_IN_NATIVE_TOKEN_ADDRESS: Partial<Record<number, Address>> = {
  [mainnet.id]: '0x677251190C0cCcC6E7e71C385B3EA660Dfd89c00',
  [arbitrum.id]: '0x3285A189127E9d6f4Ed991f2976cae5625712D5E',
  [unichain.id]: '0x9d132CF83BF9160fa8BF31b95C8A29E46cB815f7',
  [ink.id]: '0x953d2890f39361CF0A776cC1D9B5D2789fC05d53',
  [base.id]: '0xEbCf47837ad71Fc98d5B608356eaC1FF38fa67DB',
  [monad.id]: '0x9C63081FcA9896676aFf917b16ee831eFEAC98FA',
  [robinhood.id]: '0x3A7c78c7d031C4FA3C0F6b3DB4d91B8FDC9Ce2D3',
};

const WETH: Partial<Record<number, Address>> = {
  [mainnet.id]: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
  [arbitrum.id]: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1',
  [base.id]: '0x4200000000000000000000000000000000000006',
  [unichain.id]: '0x4200000000000000000000000000000000000006',
  [ink.id]: '0x4200000000000000000000000000000000000006',
  [plasma.id]: '0x9895D81bB462A195b4922ED7De0e3ACD007c32CB',
  [robinhood.id]: '0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73',
};

const STETH: Partial<Record<number, Address>> = {
  [mainnet.id]: '0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84',
};

const wethAbi = parseAbi(['function deposit() payable']);
const stEthAbi = parseAbi([
  'function submit(address referral) payable returns (uint256)',
]);

export interface NativeZap {
  id: 'wrapEthToWeth' | 'stakeEthToSteth';
  /** The token the zap pays into the vault, per chain. */
  tokenOut: Partial<Record<number, Address>>;
  /** A pure 1:1 conversion: the minimum output is the input, no slippage. */
  exact: boolean;
  /** The calls that turn the native amount into `tokenOut` and approve the vault. */
  calls: (token: Address, vault: Address, amount: bigint) => ZapCall[];
}

interface ZapCall {
  target: Address;
  data: `0x${string}`;
  nativeTokenAmount: bigint;
}

const approveVault = (token: Address, vault: Address): ZapCall => ({
  target: token,
  data: encodeFunctionData({
    abi: erc20Abi,
    functionName: 'approve',
    args: [vault, maxUint256],
  }),
  nativeTokenAmount: 0n,
});

export const NATIVE_ZAPS: readonly NativeZap[] = [
  {
    id: 'wrapEthToWeth',
    tokenOut: WETH,
    exact: true,
    calls: (token, vault, amount) => [
      {
        target: token,
        data: encodeFunctionData({ abi: wethAbi, functionName: 'deposit' }),
        nativeTokenAmount: amount,
      },
      approveVault(token, vault),
    ],
  },
  {
    id: 'stakeEthToSteth',
    tokenOut: STETH,
    exact: false,
    calls: (token, vault, amount) => [
      {
        target: token,
        data: encodeFunctionData({
          abi: stEthAbi,
          functionName: 'submit',
          args: [zeroAddress],
        }),
        nativeTokenAmount: amount,
      },
      approveVault(token, vault),
    ],
  },
];

/** Slippage allowed on a zap that is not 1:1 (0.5%), in basis points. */
const SLIPPAGE_BPS = 50n;

/** The native token zaps whose output is the vault asset on this chain. */
export const pickNativeZaps = (chainId: number, asset: Address) => {
  return NATIVE_ZAPS.filter((zap) => {
    const out = zap.tokenOut[chainId];
    return out !== undefined && isAddressEqual(out, asset);
  });
};

/** `zapIn` calls the vault's `deposit` from the zap contract, so on a private
 *  vault the zap itself needs the deposit role. */
export const zapCanDeposit = (depositRole: bigint, zapHasRole: boolean) => {
  return depositRole === PUBLIC_ROLE || zapHasRole;
};

/** Gas kept for the `zapIn` transaction when Max pays with the native token. */
export const ZAP_IN_GAS_LIMIT = 1_000_000n;

/** Max for the native token: the balance minus `maxFeePerGas × ZAP_IN_GAS_LIMIT`, at least 0. */
export const nativeMax = (balance: bigint, maxFeePerGas: bigint) => {
  const reserve = maxFeePerGas * ZAP_IN_GAS_LIMIT;
  return balance > reserve ? balance - reserve : 0n;
};

/** The `zapIn` argument: native `amount` in, `asset` out into `vault`. */
export const buildZapIn = (args: {
  zap: NativeZap;
  asset: Address;
  vault: Address;
  receiver: Address;
  amount: bigint;
}) => {
  const { zap, asset, vault, amount } = args;
  return {
    vault,
    receiver: args.receiver,
    minAmountToDeposit: zap.exact
      ? amount
      : (amount * (10_000n - SLIPPAGE_BPS)) / 10_000n,
    assetsToRefundToSender: [],
    calls: zap.calls(asset, vault, amount),
  };
};
