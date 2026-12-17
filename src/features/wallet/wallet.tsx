import { useConnect, useConnection, useDisconnect } from 'wagmi';
import { WalletView } from './wallet-view';

/** Connect with an injected wallet, WalletConnect or a Safe, and disconnect. */
export const Wallet = () => {
  const { address, status } = useConnection();
  const { connectors, connect } = useConnect();
  const { disconnect } = useDisconnect();

  if (status === 'connecting' || status === 'reconnecting') {
    return <WalletView status="connecting" />;
  }
  if (status === 'connected' && address) {
    return (
      <WalletView
        status="connected"
        address={address}
        onDisconnect={() => disconnect()}
      />
    );
  }
  return (
    <WalletView
      status="disconnected"
      connectors={connectors.map(({ id, name }) => ({ id, name }))}
      onConnect={(id) => {
        const connector = connectors.find((c) => c.id === id);
        if (connector) connect({ connector });
      }}
    />
  );
};
