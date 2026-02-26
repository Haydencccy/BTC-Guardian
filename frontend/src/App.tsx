import { useState, useCallback } from 'react';
import { StarknetConfig, publicProvider, InjectedConnector, useAccount } from '@starknet-react/core';
import { sepolia } from '@starknet-react/chains';
import { Layout } from './components/Layout';
import { ConnectWallet } from './components/ConnectWallet';
import { ProfileSelector } from './components/ProfileSelector';
import { PositionCard } from './components/PositionCard';
import { RiskBar } from './components/RiskBar';
import { ActionPanel } from './components/ActionPanel';
import { PriceSlider } from './components/PriceSlider';
import { TransactionToast } from './components/TransactionToast';
import { SwapStatus } from './components/SwapStatus';
import { Faucet } from './components/Faucet';
import { ActivityLog } from './components/ActivityLog';
import { useActivityLog } from './hooks/useActivityLog';
import { PROFILES } from './constants/contracts';
import type { ActivityRecord } from './hooks/useActivityLog';

/* ── Wallet connectors ───────────────────────────────────── */
const connectors = [
  new InjectedConnector({ options: { id: 'braavos', name: 'Braavos' } }),
  new InjectedConnector({ options: { id: 'argentX', name: 'Argent X' } }),
];

/* ── Toast type ──────────────────────────────────────────── */
export type ToastData = {
  id: number;
  type: 'success' | 'error' | 'info' | 'defense';
  title: string;
  message: string;
};

export type SwapInfo = {
  status: 'idle' | 'pending' | 'success' | 'failed';
  amountIn?: string;
  tokenIn?: string;
  amountOut?: string;
  tokenOut?: string;
  txHash?: string;
};

export default function App() {
  return (
    <StarknetConfig chains={[sepolia]} provider={publicProvider()} connectors={connectors}>
      <AppInner />
    </StarknetConfig>
  );
}

function AppInner() {
  const { address } = useAccount();
  const [selectedProfile, setSelectedProfile] = useState<number>(1); // default BALANCED
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const [swapInfo, setSwapInfo] = useState<SwapInfo>({ status: 'idle' });
  const { activities, addActivity, clearActivities } = useActivityLog(address);

  const addToast = useCallback((toast: Omit<ToastData, 'id'>) => {
    const id = Date.now();
    setToasts(prev => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, toast.type === 'defense' ? 8000 : 5000);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return (
      <Layout>
        {/* ── Header row ─────────────────────────────────── */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-800 tracking-tight text-gradient-btc">
              ₿ BTC GUARDIAN
            </h1>
            <p className="text-sm text-gray-500 mt-1 tracking-wide">
              YIELD WIZARD · STARKNET SEPOLIA
            </p>
          </div>
          <ConnectWallet />
        </div>

        {/* ── Two-column layout ──────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Left: Position + Risk */}
          <div className="lg:col-span-3 space-y-5">
            <ActionPanel
              addToast={addToast}
              setSwapInfo={setSwapInfo}
              addActivity={addActivity}
            />
            <Faucet addToast={addToast} addActivity={addActivity} />
            <ProfileSelector
              selected={selectedProfile}
              onSelect={(id) => {
                if (id !== selectedProfile) {
                  setSelectedProfile(id);
                  const p = PROFILES[id];
                  if (p) addToast({ type: 'info', title: `${p.icon} ${p.label}`, message: `Target ${p.target / 100}% · Max ${p.max / 100}%` });
                }
              }}
            />
            <RiskBar
              addToast={addToast}
              selectedProfile={selectedProfile}
            />
          </div>

          {/* Right: Position + Admin */}
          <div className="lg:col-span-2 space-y-5">
            <PositionCard
              selectedProfile={selectedProfile}
              addToast={addToast}
              setSwapInfo={setSwapInfo}
              addActivity={addActivity}
            />
            <PriceSlider addToast={addToast} addActivity={addActivity} />
            <SwapStatus info={swapInfo} />
            <ActivityLog activities={activities} onClear={clearActivities} />
          </div>
        </div>

        {/* ── Toast overlay ──────────────────────────────── */}
        <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 pointer-events-none">
          {toasts.map(t => (
            <TransactionToast key={t.id} toast={t} onDismiss={removeToast} />
          ))}
        </div>
      </Layout>
  );
}
