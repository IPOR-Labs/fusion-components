import { type Address, getAddress, isAddress } from 'viem';
import { SUPPORTED_CHAINS, type SupportedChainId } from '../../wagmi-config';

export type VaultQuery =
  | { status: 'empty' }
  | { status: 'invalid'; message: string }
  | { status: 'ok'; chainId: SupportedChainId; address: Address };

/** Reads `?chain=<id>&vault=<address>` from a URL query string. */
export const parseVaultQuery = (search: string): VaultQuery => {
  const params = new URLSearchParams(search);
  const chain = params.get('chain');
  const vault = params.get('vault');

  if (!chain && !vault) return { status: 'empty' };

  const supported = SUPPORTED_CHAINS.find((item) => String(item.id) === chain);
  if (!supported) {
    return { status: 'invalid', message: `Chain ${chain} is not supported.` };
  }
  if (!vault) return { status: 'invalid', message: 'Enter the vault address.' };
  if (!isAddress(vault, { strict: false })) {
    return { status: 'invalid', message: `${vault} is not a valid address.` };
  }

  return { status: 'ok', chainId: supported.id, address: getAddress(vault) };
};
