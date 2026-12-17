import { useState } from 'react';
import type { Abi, Address, Hash } from 'viem';
import { useConfig, useConnection } from 'wagmi';
import {
  simulateContract,
  waitForTransactionReceipt,
  writeContract,
} from 'wagmi/actions';
import { fusionErrorsAbi } from '../../abi/errors.abi';
import type { SupportedChainId } from '../../wagmi-config';
import { decodeTxError, type ErrorUnits } from '../errors/decode-tx-error';
import { runTransaction, type TransactionStep } from './run-transaction';

export interface ContractCall {
  chainId: SupportedChainId;
  address: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
  value?: bigint;
}

export type TransactionState =
  | { status: 'idle' }
  | { status: 'pending'; step: TransactionStep }
  | { status: 'success'; hash: Hash; safe: boolean }
  | { status: 'error'; message: string };

/** Runs a contract write through simulate, write and the receipt wait (none
 *  for a Safe) and returns its state for `TransactionFeedback`. `onConfirmed`
 *  runs after a confirmed receipt, never for a Safe proposal: pass
 *  `useScopedRefetch`'s function there. */
export const useContractWrite = (options?: {
  units?: ErrorUnits;
  onConfirmed?: () => void;
}) => {
  const config = useConfig();
  const { connector } = useConnection();
  const [state, setState] = useState<TransactionState>({ status: 'idle' });

  const write = async (call: ContractCall) => {
    try {
      const result = await runTransaction({
        simulate: async () => {
          // The errors ABI lets viem decode a revert by name. `ContractCall`
          // takes any ABI, so wagmi's per-ABI parameter types cannot apply.
          const { request } = await simulateContract(config, {
            ...call,
            abi: [...call.abi, ...fusionErrorsAbi],
          } as never);
          return request;
        },
        write: (request) => writeContract(config, request as never),
        waitForReceipt: (hash) =>
          waitForTransactionReceipt(config, { hash, chainId: call.chainId }),
        isSafe: connector?.id === 'safe',
        onStep: (step) => setState({ status: 'pending', step }),
        onConfirmed: options?.onConfirmed,
      });
      setState({ status: 'success', ...result });
    } catch (error) {
      console.error(error);
      setState({
        status: 'error',
        message: decodeTxError(error, options?.units),
      });
    }
  };

  return { state, write };
};
