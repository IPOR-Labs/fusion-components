import type { Address } from 'viem';

interface ConnectorOption {
  id: string;
  name: string;
}

export type WalletViewProps =
  | {
      status: 'disconnected';
      connectors: ConnectorOption[];
      onConnect: (connectorId: string) => void;
    }
  | { status: 'connecting' }
  | { status: 'connected'; address: Address; onDisconnect: () => void };

const buttonClass = 'rounded-md border border-border px-3 py-1.5 text-sm';

export const WalletView = (props: WalletViewProps) => {
  if (props.status === 'connecting') {
    return <p className="text-sm">Connecting…</p>;
  }
  if (props.status === 'connected') {
    return (
      <div className="flex items-center gap-3 text-sm">
        <span className="break-all font-mono">{props.address}</span>
        <button
          type="button"
          className={buttonClass}
          onClick={props.onDisconnect}
        >
          Disconnect
        </button>
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      {props.connectors.map((connector) => (
        <button
          key={connector.id}
          type="button"
          className={buttonClass}
          onClick={() => props.onConnect(connector.id)}
        >
          {connector.name}
        </button>
      ))}
    </div>
  );
};
