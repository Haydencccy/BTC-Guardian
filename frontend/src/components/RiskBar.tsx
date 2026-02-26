import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGuardianVault } from '../hooks/useGuardianVault';
import { PROFILES } from '../constants/contracts';
import { bpsToPercentNum } from '../utils/formatters';
import type { ToastData } from '../App';

interface Props {
  addToast: (t: Omit<ToastData, 'id'>) => void;
  selectedProfile: number;
}

export function RiskBar({ addToast, selectedProfile }: Props) {
  const { health, position, isInDanger, profileConfig: onChainProfile } = useGuardianVault();
  const [shake, setShake] = useState(false);
  const prevDanger = useRef(false);

  const isOpen = position?.isOpen ?? false;

  // Use on-chain profile when position is open, otherwise preview the UI-selected profile
  const profileConfig = isOpen ? onChainProfile : (PROFILES[selectedProfile] ?? PROFILES[1]);

  const ltvPercent = health ? bpsToPercentNum(health.ltvBps) : 0;
  const targetPercent = profileConfig.target / 100;
  const maxPercent = profileConfig.max / 100;

  // Trigger shake when entering danger zone
  useEffect(() => {
    if (isInDanger && !prevDanger.current) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
    prevDanger.current = isInDanger;
  }, [isInDanger]);

  const barColor = (pct: number) => {
    if (pct <= targetPercent) return '#00E676';
    if (pct <= maxPercent) return '#FFB800';
    return '#FF2E2E';
  };

  return (
    <div
      className={`glass-card p-6 transition-all duration-300 ${
        isInDanger ? 'danger-zone' : ''
      } ${shake ? 'shake' : ''}`}
    >
      {/* ── Header ──────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-display font-700 text-xs uppercase tracking-widest text-gray-500">
          Risk Meter
        </h2>
        <div className="flex items-center gap-2">
          <span
            className="text-xs font-mono px-2 py-0.5 rounded-full transition-all duration-300"
            style={{ color: profileConfig.color, background: `${profileConfig.color}15` }}
          >
            {profileConfig.icon} {profileConfig.label}
          </span>
        </div>
      </div>

      {/* ── Hero LTV number ─────────────────────────────── */}
      <div className="text-center my-6">
        <motion.span
          key={ltvPercent.toFixed(1)}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-display font-800 text-6xl tracking-tight"
          style={{ color: barColor(ltvPercent) }}
        >
          {isOpen ? ltvPercent.toFixed(1) : '0.0'}
        </motion.span>
        <span className="text-2xl text-gray-500 ml-1">%</span>
        <div className="text-xs text-gray-600 mt-1 tracking-wider">LOAN-TO-VALUE</div>
      </div>

      {/* ── Bar track ───────────────────────────────────── */}
      <div className="relative h-3 bg-surface rounded-full overflow-visible">
        {/* Fill */}
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full"
          animate={{
            width: `${Math.min(ltvPercent, 100)}%`,
            background: `linear-gradient(90deg, #00E676 0%, #FFB800 ${
              (targetPercent / Math.max(ltvPercent, 1)) * 100
            }%, ${barColor(ltvPercent)} 100%)`,
          }}
          transition={{ type: 'spring', damping: 20, stiffness: 100 }}
        />

        {/* Target marker */}
        <div
          className="absolute top-[-4px] bottom-[-4px] w-[2px] bg-gray-500/40"
          style={{ left: `${targetPercent}%` }}
        >
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] text-gray-600 whitespace-nowrap">
            TARGET
          </div>
        </div>

        {/* Max marker */}
        <div
          className="absolute top-[-4px] bottom-[-4px] w-[2px] bg-danger/60"
          style={{ left: `${maxPercent}%` }}
        >
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] text-danger whitespace-nowrap">
            MAX
          </div>
        </div>

        {/* Current LTV pointer */}
        {isOpen && ltvPercent > 0 && (
          <motion.div
            className="absolute top-[-7px]"
            animate={{ left: `${Math.min(ltvPercent, 100)}%` }}
            transition={{ type: 'spring', damping: 20, stiffness: 100 }}
            style={{ marginLeft: '-6px' }}
          >
            <div
              className="w-3 h-3 rotate-45 rounded-[2px]"
              style={{
                background: barColor(ltvPercent),
                boxShadow: `0 0 10px ${barColor(ltvPercent)}80`,
              }}
            />
          </motion.div>
        )}
      </div>

      {/* Scale labels */}
      <div className="flex justify-between mt-4 text-[10px] text-gray-600 font-mono">
        <span>0%</span>
        <span>25%</span>
        <span>50%</span>
        <span>75%</span>
        <span>100%</span>
      </div>

      {/* ── Danger banner ───────────────────────────────── */}
      <AnimatePresence>
        {isInDanger && (
          <motion.div
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            className="mt-5 bg-danger/10 border border-danger/40 rounded-xl py-3 px-4 text-center"
          >
            <span className="text-danger font-display font-700 text-sm tracking-wide animate-pulse">
              ⚠ DEFENSE TRIGGER READY — LTV exceeds MAX
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Buffer info ─────────────────────────────────── */}
      {isOpen && health && !isInDanger && (
        <div className="mt-4 text-center">
          <span className="text-xs text-gray-600">
            Buffer: <span className="text-safe font-mono">{bpsToPercentNum(health.bufferBps).toFixed(1)}%</span> to MAX
          </span>
        </div>
      )}
    </div>
  );
}
