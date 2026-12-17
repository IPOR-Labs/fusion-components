import { useConnection, useSwitchChain } from 'wagmi';
import { useVault } from '../vault-input/vault-context';
import { isWrongNetwork } from './is-wrong-network';

/** Whether the wallet chain matches the vault chain, and the action that
 *  switches it. A feature's action button renders `SwitchChainButton`
 *  instead of itself while `wrongNetwork` is true. */
export const useWalletChain = () => {
  const vault = useVault();
  const { chainId, isConnected } = useConnection();
  const { switchChain, isPending } = useSwitchChain();

  return {
    wrongNetwork: isWrongNetwork(isConnected, chainId, vault.chainId),
    switching: isPending,
    switchToVaultChain: () => switchChain({ chainId: vault.chainId }),
  };
};
