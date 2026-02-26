import { motion } from 'framer-motion';
import { RpcProvider, CallData } from 'starknet';
import { useAccount } from '@starknet-react/core';
import { useGuardianVault } from '../hooks/useGuardianVault';
import { bpsToPercentNum } from '../utils/formatters';
import { CONTRACTS, RPC_URL, txUrl } from '../constants/contracts';
import type { ToastData, SwapInfo } from '../App';
import type { ActivityRecord } from '../hooks/useActivityLog';

interface Props {
  addToast: (t: Omit<ToastData, 'id'>) => void;
  setSwapInfo: (info: SwapInfo) => void;
  addActivity: (entry: Omit<ActivityRecord, 'id' | 'timestamp'>) => void;
}

export function ActionPanel({ addToast, setSwapInfo, addActivity }: Props) {
  const { position, health, loading, isInDanger, loopOnce, defend, safeExit, profileConfig } =
    useGuardianVault();
  const { address } = useAccount();

  const isOpen = position?.isOpen ?? false;
  const ltvPercent = health ? bpsToPercentNum(health.ltvBps) : 0;

  // ── Loop Once ───────────────────────────────────────────
  const handleLoop = async () => {
    try {
      setSwapInfo({
        status: 'pending',
        tokenIn: 'USDC',
        tokenOut: 'BTC',
      });
      addToast({ type: 'info', title: 'Loop Once', message: 'Swap via JediSwap Router in progress...' });
      const hash = await loopOnce();
      setSwapInfo({
        status: 'success',
        tokenIn: 'USDC',
        tokenOut: 'BTC',
        txHash: hash,
      });
      addToast({
        type: 'success',
        title: 'Loop Success',
        message: `Leverage step complete · ${hash?.slice(0, 10)}...`,
      });
      addActivity({ type: 'loop', title: 'Loop Once', message: 'Borrow USDC → Swap BTC → Add Collateral', txHash: hash });
    } catch (err: any) {
      setSwapInfo({ status: 'failed' });
      addToast({ type: 'error', title: 'Loop Failed', message: err.message });
      addActivity({ type: 'error', title: 'Loop Failed', message: err.message?.slice(0, 120) });
    }
  };

  // ── Auto-Defense ────────────────────────────────────────
  const handleDefend = async () => {
    const oldLtv = ltvPercent;
    try {
      setSwapInfo({ status: 'pending', tokenIn: 'BTC', tokenOut: 'USDC' });
      addToast({ type: 'info', title: 'Auto-Defense', message: 'Reducing leverage...' });
      const hash = await defend();

      // Read NEW LTV directly from chain (React state is stale in this closure)
      let newLtv = 0;
      try {
        const prov = new RpcProvider({ nodeUrl: RPC_URL, blockIdentifier: 'latest' as any });
        const calldata = CallData.compile({ user: address ?? '0x0' });
        const hr = await prov.callContract({
          contractAddress: CONTRACTS.VAULT,
          entrypoint: 'get_health',
          calldata,
        }, 'latest') as string[];
        const freshLtvBps = BigInt(hr[0]) + (BigInt(hr[1]) << 128n);
        newLtv = Number(freshLtvBps) / 100;
      } catch (e) {
        console.warn('[Defense] failed to read new LTV:', e);
      }

      setSwapInfo({ status: 'success', tokenIn: 'BTC', tokenOut: 'USDC', txHash: hash });
      addToast({
        type: 'defense',
        title: '✦ AUTO-DEFENSE Success',
        message: `LTV ${oldLtv.toFixed(1)}% → ${newLtv.toFixed(1)}%`,
      });
      addActivity({ type: 'defend', title: 'Auto-Defense', message: `LTV ${oldLtv.toFixed(1)}% → ${newLtv.toFixed(1)}%`, txHash: hash });
    } catch (err: any) {
      setSwapInfo({ status: 'failed' });
      addToast({ type: 'error', title: 'Defense Failed', message: err.message });
      addActivity({ type: 'error', title: 'Defense Failed', message: err.message?.slice(0, 120) });
    }
  };

  // ── Safe Exit ───────────────────────────────────────────
  const handleExit = async () => {
    try {
      setSwapInfo({ status: 'pending', tokenIn: 'BTC', tokenOut: 'USDC' });
      const hash = await safeExit();
      setSwapInfo({ status: 'success', txHash: hash });
      addToast({
        type: 'success',
        title: 'Safe Exit Complete',
        message: 'Position closed, BTC returned to wallet',
      });
      addActivity({ type: 'exit', title: 'Safe Exit', message: 'Repay Debt → BTC returned to wallet', txHash: hash });
    } catch (err: any) {
      setSwapInfo({ status: 'failed' });
      addToast({ type: 'error', title: 'Exit Failed', message: err.message });
      addActivity({ type: 'error', title: 'Exit Failed', message: err.message?.slice(0, 120) });
    }
  };

  if (!isOpen) {
    return (
      <div className="glass-card p-6">
        <h2 className="font-display font-700 text-xs uppercase tracking-widest text-gray-500 mb-3">
          Actions (Demo Only)
        </h2>
        <p className="text-sm text-gray-600">Open a position first to use Loop / Defense / Exit</p>
      </div>
    );
  }

  return (
    <div className="glass-card p-6 space-y-3">
      <h2 className="font-display font-700 text-xs uppercase tracking-widest text-gray-500 mb-3">
        Actions
      </h2>

      {/* Loop Once */}
      <ActionButton
        onClick={handleLoop}
        disabled={loading}
        label="⟳ Loop Once"
        desc="Borrow → Swap USDC→BTC → Add Collateral"
        variant="primary"
      />

      {/* Auto-Defense */}
      <ActionButton
        onClick={handleDefend}
        disabled={loading || !isInDanger}
        label="🛡 Auto-Defense"
        desc={isInDanger ? '⚠ LTV exceeds MAX — click to deleverage' : 'Risk within safe range'}
        variant={isInDanger ? 'danger' : 'disabled'}
      />

      {/* Safe Exit */}
      <ActionButton
        onClick={handleExit}
        disabled={loading}
        label="↩ Safe Exit"
        desc="Repay Debt → Return remaining BTC"
        variant="secondary"
      />
    </div>
  );
}

function ActionButton({
  onClick,
  disabled,
  label,
  desc,
  variant,
}: {
  onClick: () => void;
  disabled: boolean;
  label: string;
  desc: string;
  variant: 'primary' | 'danger' | 'secondary' | 'disabled';
}) {
  const base =
    'w-full rounded-xl px-5 py-4 text-left transition-all duration-200 border disabled:opacity-30 disabled:cursor-not-allowed';

  const variants: Record<string, string> = {
    primary: 'bg-surface border-btc/20 hover:border-btc/50 hover:bg-surface-raised',
    danger:
      'bg-danger/10 border-danger/40 hover:bg-danger/20 hover:border-danger/60 hover:shadow-lg hover:shadow-danger/10',
    secondary: 'bg-surface border-surface-border hover:border-gray-500/30 hover:bg-surface-raised',
    disabled: 'bg-surface border-surface-border',
  };

  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      whileHover={!disabled ? { scale: 1.01 } : {}}
      whileTap={!disabled ? { scale: 0.98 } : {}}
      className={`${base} ${variants[variant]}`}
    >
      <div
        className={`font-display font-700 text-sm ${
          variant === 'danger' ? 'text-danger' : variant === 'primary' ? 'text-btc' : 'text-gray-300'
        }`}
      >
        {label}
      </div>
      <div className="text-xs text-gray-500 mt-0.5">{desc}</div>
    </motion.button>
  );
}
