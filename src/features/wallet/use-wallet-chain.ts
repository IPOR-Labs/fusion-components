import { useAccount, useSwitchChain } from "wagmi";
import { useVault } from "../vault-input/vault-context";
import { isWrongNetwork } from "./is-wrong-network";

/** Whether the wallet chain matches the vault chain, and the action that
 *  switches it. A feature's action button renders `SwitchChainButton`
 *  instead of itself while `wrongNetwork` is true. */
export function useWalletChain() {
	const vault = useVault();
	const { chainId, isConnected } = useAccount();
	const { switchChain, isPending } = useSwitchChain();

	return {
		isConnected,
		wrongNetwork: isWrongNetwork(isConnected, chainId, vault.chainId),
		switching: isPending,
		switchToVaultChain: () => switchChain({ chainId: vault.chainId }),
	};
}
