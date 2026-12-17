import { base, mainnet } from 'viem/chains';
import { describe, expect, it } from 'vitest';
import { PUBLIC_ROLE, WHITELIST_ROLE } from '../gates/gates';
import {
  buildZapIn,
  NATIVE_ZAPS,
  type NativeZap,
  nativeMax,
  pickNativeZaps,
  ZAP_IN_GAS_LIMIT,
  zapCanDeposit,
} from './native-zaps';

const WETH_MAINNET = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
const STETH = '0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84';
const USDC_BASE = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const VAULT = '0x1111111111111111111111111111111111111111';
const USER = '0x2222222222222222222222222222222222222222';

describe('zapCanDeposit', () => {
  it('offers the zap when the deposit role is public', () => {
    expect(zapCanDeposit(PUBLIC_ROLE, false)).toBe(true);
  });

  it('offers the zap on a private vault when the zap holds the role', () => {
    expect(zapCanDeposit(WHITELIST_ROLE, true)).toBe(true);
  });

  it('does not offer the zap on a private vault when the zap lacks the role', () => {
    expect(zapCanDeposit(WHITELIST_ROLE, false)).toBe(false);
  });
});

describe('pickNativeZaps', () => {
  it('example: a WETH vault on Ethereum offers the wrap zap', () => {
    expect(pickNativeZaps(mainnet.id, WETH_MAINNET).map((z) => z.id)).toEqual([
      'wrapEthToWeth',
    ]);
  });

  it('offers the stake zap for an stETH vault', () => {
    expect(pickNativeZaps(mainnet.id, STETH).map((z) => z.id)).toEqual([
      'stakeEthToSteth',
    ]);
  });

  it('offers nothing when no zap outputs the asset', () => {
    expect(pickNativeZaps(base.id, USDC_BASE)).toEqual([]);
  });

  it('matches the address case-insensitively', () => {
    expect(
      pickNativeZaps(mainnet.id, WETH_MAINNET.toLowerCase() as `0x${string}`),
    ).toHaveLength(1);
  });
});

describe('buildZapIn', () => {
  const wrap = NATIVE_ZAPS[0] as NativeZap;
  const stake = NATIVE_ZAPS[1] as NativeZap;
  const args = {
    vault: VAULT,
    receiver: USER,
    amount: 1_000_000n,
  } as const;

  it('wrap keeps the full amount as the minimum and sends it as value', () => {
    const zapIn = buildZapIn({ ...args, zap: wrap, asset: WETH_MAINNET });
    expect(zapIn.minAmountToDeposit).toBe(1_000_000n);
    expect(zapIn.calls[0]?.nativeTokenAmount).toBe(1_000_000n);
    expect(zapIn.calls[0]?.target).toBe(WETH_MAINNET);
  });

  it('stake allows 0.5% slippage', () => {
    const zapIn = buildZapIn({ ...args, zap: stake, asset: STETH });
    expect(zapIn.minAmountToDeposit).toBe(995_000n);
  });
});

describe('nativeMax', () => {
  const fee = 10n ** 9n; // 1 gwei
  const reserve = fee * ZAP_IN_GAS_LIMIT;

  it('keeps maxFeePerGas × the zapIn gas limit for gas', () => {
    expect(nativeMax(10n ** 18n, fee)).toBe(10n ** 18n - reserve);
  });

  it('gives 0 when the balance is below the reserve', () => {
    expect(nativeMax(reserve - 1n, fee)).toBe(0n);
  });

  it('gives 0 when the balance equals the reserve', () => {
    expect(nativeMax(reserve, fee)).toBe(0n);
  });
});
