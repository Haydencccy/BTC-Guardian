import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useOracle } from '../hooks/useOracle';
import { priceToNumber } from '../utils/formatters';
import type { ToastData } from '../App';
import type { ActivityRecord } from '../hooks/useActivityLog';

interface Props {
  addToast: (t: Omit<ToastData, 'id'>) => void;
  addActivity: (entry: Omit<ActivityRecord, 'id' | 'timestamp'>) => void;
}

const MIN_PRICE = 20000;
const MAX_PRICE = 90000;
const STEP = 500;

export function PriceSlider({ addToast, addActivity }: Props) {
  const { priceE8, setPrice, loading } = useOracle();
  const currentPrice = priceToNumber(priceE8);
  const [sliderValue, setSliderValue] = useState(62000);

  // Sync slider with oracle price on load
  useEffect(() => {
    if (currentPrice > 0) {
      setSliderValue(Math.round(currentPrice));
    }
  }, [currentPrice]);

  const handleSet = async () => {
    try {
      const hash = await setPrice(sliderValue);
      addToast({
        type: 'info',
        title: 'Price Updated',
        message: `BTC = $${sliderValue.toLocaleString()}`,
      });
      addActivity({
        type: 'price',
        title: 'Price Updated',
        message: `BTC price set to $${sliderValue.toLocaleString()}`,
        txHash: hash,
      });
    } catch (err: any) {
      addToast({ type: 'error', title: 'Set Price Failed', message: err.message });
    }
  };

  const pctColor = () => {
    const ratio = (sliderValue - MIN_PRICE) / (MAX_PRICE - MIN_PRICE);
    if (ratio > 0.5) return '#00E676';
    if (ratio > 0.25) return '#FFB800';
    return '#FF2E2E';
  };

  return (
    <div className="glass-card p-6">
      <div className="flex items-center justify-between mb-1">
        <h2 className="font-display font-700 text-xs uppercase tracking-widest text-gray-500">
          Price Control <span className="text-gray-600">(Admin / Demo)</span>
        </h2>
      </div>

      <p className="text-[10px] text-gray-600 mb-4">
        Simulate market stress — lower price to trigger danger zone
      </p>

      {/* Current vs target */}
      <div className="flex items-baseline justify-between mb-4">
        <div>
          <div className="text-xs text-gray-600">Current</div>
          <div className="font-mono text-lg text-gray-300">
            ${currentPrice > 0 ? currentPrice.toLocaleString() : '—'}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-gray-600">Target</div>
          <motion.div
            key={sliderValue}
            initial={{ scale: 1.1, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            className="font-mono text-2xl font-700"
            style={{ color: pctColor() }}
          >
            ${sliderValue.toLocaleString()}
          </motion.div>
        </div>
      </div>

      {/* Slider */}
      <input
        type="range"
        min={MIN_PRICE}
        max={MAX_PRICE}
        step={STEP}
        value={sliderValue}
        onChange={e => setSliderValue(Number(e.target.value))}
        className="w-full mb-4"
      />

      {/* Labels */}
      <div className="flex justify-between text-[10px] text-gray-600 font-mono mb-4">
        <span>${MIN_PRICE.toLocaleString()}</span>
        <span>${MAX_PRICE.toLocaleString()}</span>
      </div>

      {/* Set button */}
      <motion.button
        onClick={handleSet}
        disabled={loading}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.97 }}
        className="w-full py-2.5 rounded-lg text-sm font-display font-600
                   bg-surface-raised border border-surface-border
                   hover:border-btc/30 transition-all
                   disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {loading ? 'Updating...' : '📡 Set Oracle Price'}
      </motion.button>
    </div>
  );
}
