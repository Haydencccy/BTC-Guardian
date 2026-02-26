import { motion, AnimatePresence } from 'framer-motion';
import { PROFILES } from '../constants/contracts';

interface Props {
  selected: number;
  onSelect: (id: number) => void;
}

export function ProfileSelector({ selected, onSelect }: Props) {
  const activeProfile = PROFILES[selected] ?? PROFILES[1];

  return (
    <div className="glass-card p-4">
      <h2 className="text-xs text-gray-500 uppercase tracking-widest mb-3 font-display">
        Risk Profile
      </h2>
      <div className="grid grid-cols-3 gap-3">
        {PROFILES.map(p => {
          const isActive = selected === p.id;
          return (
            <motion.button
              key={p.id}
              onClick={() => onSelect(p.id)}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              className={`
                relative rounded-xl p-4 text-center transition-all duration-200 border
                ${
                  isActive
                    ? 'bg-surface-raised border-btc/40 ring-1'
                    : 'bg-transparent border-surface-border hover:border-surface-hover'
                }
              `}
              style={isActive ? {
                boxShadow: `0 0 28px ${p.color}30, inset 0 0 20px ${p.color}08`,
                borderColor: `${p.color}60`,
              } : {}}
            >
              {/* Active indicator dot */}
              {isActive && (
                <motion.div
                  layoutId="profileDot"
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full shadow-lg"
                  style={{ background: p.color, boxShadow: `0 0 8px ${p.color}80` }}
                  transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                />
              )}

              <div className="text-lg mb-1">{p.icon}</div>
              <div
                className="font-display font-700 text-lg tracking-wide mb-1 transition-colors duration-200"
                style={{ color: isActive ? p.color : '#555' }}
              >
                {p.label}
              </div>
              <div className="text-[10px] text-gray-500 font-mono">
                LTV {p.target / 100}% → {p.max / 100}%
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* ── Selected profile description ──────────────── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeProfile.id}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.2 }}
          className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg"
          style={{ background: `${activeProfile.color}0A`, border: `1px solid ${activeProfile.color}18` }}
        >
          <span className="text-sm">{activeProfile.icon}</span>
          <span className="text-xs text-gray-400">{activeProfile.desc}</span>
          <span className="ml-auto text-[10px] font-mono px-2 py-0.5 rounded-full" style={{ color: activeProfile.color, background: `${activeProfile.color}15` }}>
            Affects risk threshold
          </span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
