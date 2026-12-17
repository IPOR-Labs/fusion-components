import { useConfig } from 'wagmi';
import { useVault } from '../vault-input/vault-context';
import { SwitchChainView } from './switch-chain-view';
import { useWalletChain } from './use-wallet-chain';

/** Renders only while the wallet is on another chain than the vault. */
export const SwitchChainButton = () => {
  const vault = useVault();
  const config = useConfig();
  const { wrongNetwork, switching, switchToVaultChain } = useWalletChain();
  if (!wrongNetwork) return null;

  const chain = config.chains.find((c) => c.id === vault.chainId);
  return (
    <SwitchChainView
      chainName={chain?.name ?? `chain ${vault.chainId}`}
      switching={switching}
      onSwitch={switchToVaultChain}
    />
  );
};
