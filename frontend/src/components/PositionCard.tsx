import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAccount } from '@starknet-react/core';
import { useGuardianVault } from '../hooks/useGuardianVault';
import { formatBTC, formatUSDC, formatPrice, btcToRaw } from '../utils/formatters';
import { useOracle } from '../hooks/useOracle';
import { txUrl } from '../constants/contracts';
import type { ToastData, SwapInfo } from '../App';
import type { ActivityRecord } from '../hooks/useActivityLog';

interface Props {
  selectedProfile: number;
  addToast: (t: Omit<ToastData, 'id'>) => void;
  setSwapInfo: (info: SwapInfo) => void;
  addActivity: (entry: Omit<ActivityRecord, 'id' | 'timestamp'>) => void;
}

export function PositionCard({ selectedProfile, addToast, setSwapInfo, addActivity }: Props) {
  const { isConnected } = useAccount();
  const { position, health, btcBalance, openPosition, loading } = useGuardianVault();
  const { priceE8 } = useOracle();
  const [depositAmount, setDepositAmount] = useState('0.2');

  const isOpen = position?.isOpen ?? false;

  const handleOpen = async () => {
    try {
      const raw = btcToRaw(parseFloat(depositAmount));
      setSwapInfo({ status: 'pending', tokenIn: 'BTC', amountIn: depositAmount });
      const hash = await openPosition(selectedProfile, raw);
      addToast({
        type: 'success',
        title: 'Position Opened',
        message: `Deposited ${depositAmount} BTC · ${hash?.slice(0, 10)}...`,
      });
      addActivity({
        type: 'open',
        title: 'Open Position',
        message: `Deposited ${depositAmount} BTC`,
        txHash: hash,
      });
      setSwapInfo({ status: 'success', txHash: hash });
    } catch (err: any) {
      addToast({ type: 'error', title: 'Open Failed', message: err.message });
      addActivity({ type: 'error', title: 'Open Failed', message: err.message?.slice(0, 120) });
      setSwapInfo({ status: 'failed' });
    }
  };

  if (!isConnected) {
    return (
      <div className="glass-card p-8 text-center">
        <div className="text-6xl mb-4">₿</div>
        <p className="text-gray-500 font-display">Connect wallet to get started</p>
      </div>
    );
  }

  // ── No position → show deposit form ───────────────────────
  if (!isOpen) {
    return (
      <div className="glass-card p-6">
        <h2 className="font-display font-700 text-lg mb-4 text-gray-200">
          Deposit & Open Position
        </h2>

        <div className="space-y-4">
          <div>
            <label className="text-xs text-gray-500 uppercase tracking-wider">
              Deposit Amount (BTC)
            </label>
            <div className="mt-2 flex items-center gap-3">
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={depositAmount}
                onChange={e => setDepositAmount(e.target.value)}
                className="flex-1 bg-surface rounded-lg px-4 py-3 text-lg font-mono
                           border border-surface-border focus:border-btc/40
                           focus:outline-none transition-colors"
              />
              <span className="text-btc font-display font-700">BTC</span>
            </div>
            <p className="text-xs text-gray-600 mt-1">
              Balance: {formatBTC(btcBalance)} BTC
            </p>
          </div>

          <motion.button
            onClick={handleOpen}
            disabled={loading}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            className="w-full py-3.5 rounded-xl font-display font-700 text-sm
                       bg-gradient-to-r from-btc to-yellow-500 text-black
                       hover:shadow-lg hover:shadow-btc/20 transition-all
                       disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? 'Processing...' : '✦ Open Position'}
          </motion.button>
        </div>
      </div>
    );
  }

  // ── Position exists → show stats ──────────────────────────
  return (
    <div className="glass-card p-6">
      <h2 className="font-display font-700 text-lg mb-4 text-gray-200">
        Position
      </h2>

      <div className="grid grid-cols-2 gap-4">
        <StatBox
          label="Collateral"
          value={formatBTC(position!.collateral) + ' BTC'}
          accent={false}
        />
        <StatBox
          label="Debt"
          value={formatUSDC(position!.debt) + ' USDC'}
          accent={false}
        />
        <StatBox
          label="BTC Price"
          value={formatPrice(priceE8)}
          accent={false}
        />
        <StatBox
          label="Liquidation Price"
          value={health ? formatPrice(health.liqPriceE8) : '—'}
          accent={true}
        />
      </div>
    </div>
  );
}

function StatBox({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: boolean;
}) {
  return (
    <div className="bg-surface rounded-xl p-4 border border-surface-border">
      <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">{label}</div>
      <div
        className={`font-mono text-lg font-600 ${
          accent ? 'text-warning' : 'text-gray-200'
        }`}
      >
        {value}
      </div>
    </div>
  );
}
