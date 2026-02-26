import { useAccount, useConnect, useDisconnect } from '@starknet-react/core';
import { truncateAddr } from '../utils/formatters';

export function ConnectWallet() {
  const { address, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();

  if (isConnected && address) {
    return (
      <div className="flex items-center gap-3">
        <div className="glass-card px-4 py-2 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-safe animate-pulse" />
          <span className="text-sm font-mono text-gray-300">{truncateAddr(address)}</span>
        </div>
        <button
          onClick={() => disconnect()}
          className="text-xs text-gray-500 hover:text-danger transition-colors"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      {connectors.map(connector => (
        <button
          key={connector.id}
          onClick={() => connect({ connector })}
          className="glass-card px-5 py-2.5 text-sm font-display font-600 text-btc
                     hover:glow-btc hover:border-btc/30 transition-all duration-200
                     active:scale-95"
        >
          {'Connect ' + (connector.id === 'braavos' ? 'Braavos' : 'Argent X')}
        </button>
      ))}
    </div>
  );
}
