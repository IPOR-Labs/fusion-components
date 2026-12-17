import { createContext, type ReactNode, useContext } from 'react';
import type { Address } from 'viem';
import type { SupportedChainId } from '../../wagmi-config';

interface Vault {
  chainId: SupportedChainId;
  address: Address;
}

const VaultContext = createContext<Vault | undefined>(undefined);

export const VaultProvider = (props: { vault: Vault; children: ReactNode }) => {
  return (
    <VaultContext.Provider value={props.vault}>
      {props.children}
    </VaultContext.Provider>
  );
};

/** The vault the user entered: chain and address from the URL. */
export const useVault = () => {
  const vault = useContext(VaultContext);
  if (!vault) throw new Error('useVault needs a VaultProvider');
  return vault;
};
