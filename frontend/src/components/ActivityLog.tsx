import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { txUrl } from '../constants/contracts';
import type { ActivityRecord } from '../hooks/useActivityLog';

interface Props {
  activities: ActivityRecord[];
  onClear: () => void;
}

/* ── Icon & color per type ───────────────────────────────── */
const TYPE_CONFIG: Record<
  ActivityRecord['type'],
  { icon: string; color: string; bg: string }
> = {
  open:    { icon: '📂', color: 'text-btc',       bg: 'bg-btc/10' },
  loop:    { icon: '⟳',  color: 'text-blue-400',  bg: 'bg-blue-400/10' },
  defend:  { icon: '🛡', color: 'text-amber-400', bg: 'bg-amber-400/10' },
  exit:    { icon: '↩',  color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
  faucet:  { icon: '🪙', color: 'text-yellow-400', bg: 'bg-yellow-400/10' },
  price:   { icon: '📊', color: 'text-purple-400', bg: 'bg-purple-400/10' },
  error:   { icon: '✗',  color: 'text-danger',     bg: 'bg-danger/10' },
};

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const secs = Math.floor(diff / 1000);
  if (secs < 60)   return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60)   return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24)  return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString('en-US', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ActivityLog({ activities, onClear }: Props) {
  const [expanded, setExpanded] = useState(true);

  if (activities.length === 0) {
    return (
      <div className="glass-card p-5">
        <h2 className="font-display font-700 text-xs uppercase tracking-widest text-gray-500 mb-3">
          📜 Activity Log
        </h2>
        <p className="text-sm text-gray-600 italic">
          No records yet — actions will be logged here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-card p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => setExpanded(e => !e)}
          className="font-display font-700 text-xs uppercase tracking-widest text-gray-500 hover:text-gray-300 transition-colors flex items-center gap-1.5"
        >
          📜 Activity Log
          <span className="text-btc/60 font-mono text-[10px]">
            ({activities.length})
          </span>
          <span className="text-[10px] ml-1">{expanded ? '▾' : '▸'}</span>
        </button>

        {expanded && (
          <button
            onClick={onClear}
            className="text-[10px] text-gray-600 hover:text-danger transition-colors uppercase tracking-wider"
          >
            Clear
          </button>
        )}
      </div>

      {/* List */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
              {activities.map((a, i) => {
                const cfg = TYPE_CONFIG[a.type] || TYPE_CONFIG.error;
                return (
                  <motion.div
                    key={a.id}
                    initial={i === 0 ? { opacity: 0, x: -8 } : false}
                    animate={{ opacity: 1, x: 0 }}
                    className={`flex items-start gap-2.5 rounded-lg px-3 py-2 ${cfg.bg} border border-white/[0.03]`}
                  >
                    {/* Icon */}
                    <span className="text-sm mt-0.5 shrink-0">{cfg.icon}</span>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-display font-700 ${cfg.color} truncate`}>
                          {a.title}
                        </span>
                        <span
                          className="text-[10px] text-gray-600 shrink-0 font-mono"
                          title={formatDate(a.timestamp)}
                        >
                          {relativeTime(a.timestamp)}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 leading-snug mt-0.5 break-all">
                        {a.message}
                      </p>
                      {a.txHash && (
                        <a
                          href={txUrl(a.txHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-btc/50 hover:text-btc transition-colors font-mono mt-0.5 inline-block"
                        >
                          {a.txHash.slice(0, 12)}… ↗
                        </a>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
