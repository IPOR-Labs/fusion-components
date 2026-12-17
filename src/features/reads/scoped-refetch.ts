import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import type { Address } from 'viem';

interface Scope {
  chainId: number;
  addresses: readonly string[];
}

/** True when a query key targets `chainId` and names one of `addresses`
 *  anywhere: a contract address or a call argument. Fits wagmi's keys
 *  (`readContract`, `readContracts`, `balance`, `getStorageAt`, ...). */
export const isScopedQuery = (queryKey: QueryKey, scope: Scope) => {
  const wanted = new Set(scope.addresses.map((item) => item.toLowerCase()));
  let onChain = false;
  let named = false;

  const visit = (value: unknown, key?: string) => {
    if (key === 'chainId' && value === scope.chainId) onChain = true;
    else if (typeof value === 'string' && wanted.has(value.toLowerCase()))
      named = true;
    else if (Array.isArray(value)) for (const item of value) visit(item);
    else if (value && typeof value === 'object')
      for (const [k, v] of Object.entries(value)) visit(v, k);
  };
  visit(queryKey);

  return onChain && named;
};

/** Refetches only the current vault's and account's reads. Call it after a
 *  confirmed transaction. */
export const useScopedRefetch = (args: {
  chainId: number;
  vault: Address;
  account?: Address;
}) => {
  const queryClient = useQueryClient();
  const addresses = args.account ? [args.vault, args.account] : [args.vault];

  return () =>
    queryClient.invalidateQueries({
      predicate: (query) =>
        isScopedQuery(query.queryKey, { chainId: args.chainId, addresses }),
    });
};
