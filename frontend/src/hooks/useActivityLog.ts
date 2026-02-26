import { useState, useCallback, useEffect } from 'react';

/* ── Activity record type ────────────────────────────────── */
export type ActivityRecord = {
  id: string;
  timestamp: number;
  type: 'open' | 'loop' | 'defend' | 'exit' | 'faucet' | 'price' | 'error';
  title: string;
  message: string;
  txHash?: string;
};

const STORAGE_PREFIX = 'btcg_activity_';
const MAX_RECORDS = 50; // keep at most 50 per wallet

function storageKey(address: string): string {
  return STORAGE_PREFIX + address.toLowerCase();
}

function loadRecords(address: string | undefined): ActivityRecord[] {
  if (!address) return [];
  try {
    const raw = localStorage.getItem(storageKey(address));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRecords(address: string, records: ActivityRecord[]): void {
  try {
    // Only keep the most recent MAX_RECORDS
    const trimmed = records.slice(0, MAX_RECORDS);
    localStorage.setItem(storageKey(address), JSON.stringify(trimmed));
  } catch {
    // localStorage full or unavailable — silently ignore
  }
}

/**
 * Persistent, per-wallet activity log stored in localStorage.
 * Automatically switches records when the connected address changes.
 */
export function useActivityLog(address: string | undefined) {
  const [activities, setActivities] = useState<ActivityRecord[]>([]);

  // Reload whenever address changes
  useEffect(() => {
    setActivities(loadRecords(address));
  }, [address]);

  const addActivity = useCallback(
    (entry: Omit<ActivityRecord, 'id' | 'timestamp'>) => {
      if (!address) return;
      const record: ActivityRecord = {
        ...entry,
        id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: Date.now(),
      };
      setActivities(prev => {
        const next = [record, ...prev].slice(0, MAX_RECORDS);
        saveRecords(address, next);
        return next;
      });
    },
    [address],
  );

  const clearActivities = useCallback(() => {
    if (!address) return;
    setActivities([]);
    localStorage.removeItem(storageKey(address));
  }, [address]);

  return { activities, addActivity, clearActivities };
}
