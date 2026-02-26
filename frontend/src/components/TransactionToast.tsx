import { motion } from 'framer-motion';
import type { ToastData } from '../App';

interface Props {
  toast: ToastData;
  onDismiss: (id: number) => void;
}

const colorMap = {
  success: { bg: 'bg-safe/10', border: 'border-safe/40', text: 'text-safe', icon: '✓' },
  error: { bg: 'bg-danger/10', border: 'border-danger/40', text: 'text-danger', icon: '✗' },
  info: { bg: 'bg-btc/10', border: 'border-btc/40', text: 'text-btc', icon: 'ℹ' },
  defense: { bg: 'bg-safe/15', border: 'border-safe/60', text: 'text-safe', icon: '🛡' },
};

export function TransactionToast({ toast, onDismiss }: Props) {
  const style = colorMap[toast.type];
  const isDefense = toast.type === 'defense';

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      transition={{ type: 'spring', damping: 20, stiffness: 200 }}
      onClick={() => onDismiss(toast.id)}
      className={`
        pointer-events-auto cursor-pointer
        ${style.bg} ${style.border} border rounded-xl
        backdrop-blur-xl shadow-2xl
        ${isDefense ? 'p-6 min-w-[340px]' : 'p-4 min-w-[280px]'}
      `}
    >
      <div className="flex items-start gap-3">
        <span className={`${isDefense ? 'text-3xl' : 'text-lg'} ${style.text}`}>
          {style.icon}
        </span>
        <div>
          <div
            className={`font-display font-700 ${style.text} ${
              isDefense ? 'text-xl' : 'text-sm'
            }`}
          >
            {toast.title}
          </div>
          <div
            className={`${
              isDefense ? 'text-lg font-mono font-600 text-white mt-1' : 'text-xs text-gray-400 mt-0.5'
            }`}
          >
            {toast.message}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <motion.div
        className={`mt-3 h-[2px] ${style.text.replace('text-', 'bg-')} rounded-full origin-left`}
        initial={{ scaleX: 1 }}
        animate={{ scaleX: 0 }}
        transition={{ duration: isDefense ? 8 : 5, ease: 'linear' }}
      />
    </motion.div>
  );
}
