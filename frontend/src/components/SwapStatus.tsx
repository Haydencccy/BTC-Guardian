import { motion } from 'framer-motion';
import { txUrl } from '../constants/contracts';
import type { SwapInfo } from '../App';

interface Props {
  info: SwapInfo;
}

export function SwapStatus({ info }: Props) {
  if (info.status === 'idle') return null;

  const statusConfig = {
    pending: { color: 'text-btc', bg: 'bg-btc/10', label: 'Pending', icon: '◎' },
    success: { color: 'text-safe', bg: 'bg-safe/10', label: 'Success', icon: '✓' },
    failed: { color: 'text-danger', bg: 'bg-danger/10', label: 'Failed', icon: '✗' },
    idle: { color: '', bg: '', label: '', icon: '' },
  };

  const cfg = statusConfig[info.status];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-5"
    >
      <h2 className="font-display font-700 text-xs uppercase tracking-widest text-gray-500 mb-3">
        Swap Status
      </h2>

      <div className="flex items-center gap-3 mb-3">
        <span
          className={`w-8 h-8 rounded-lg ${cfg.bg} flex items-center justify-center ${cfg.color} text-lg font-bold ${
            info.status === 'pending' ? 'animate-pulse' : ''
          }`}
        >
          {cfg.icon}
        </span>
        <div>
          <span className={`font-display font-600 text-sm ${cfg.color}`}>{cfg.label}</span>
          {info.tokenIn && info.tokenOut && (
            <div className="text-xs text-gray-500">
              Swap via JediSwap Router: {info.tokenIn} → {info.tokenOut}
            </div>
          )}
        </div>
      </div>

      {info.amountIn && (
        <div className="text-xs text-gray-500 font-mono">
          In: {info.amountIn} {info.tokenIn}
          {info.amountOut && <> · Out: {info.amountOut} {info.tokenOut}</>}
        </div>
      )}

      {info.txHash && (
        <a
          href={txUrl(info.txHash)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block mt-2 text-xs text-btc/80 hover:text-btc font-mono
                     underline underline-offset-2 decoration-btc/20 hover:decoration-btc/50
                     transition-colors"
        >
          TX: {info.txHash.slice(0, 12)}...{info.txHash.slice(-6)}
        </a>
      )}
    </motion.div>
  );
}
