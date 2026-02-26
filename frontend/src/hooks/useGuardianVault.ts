import { useState, useEffect, useCallback, useRef } from 'react';
import { Contract, RpcProvider, CallData, hash, type AccountInterface } from 'starknet';
import { useAccount } from '@starknet-react/core';
import { CONTRACTS, RPC_URL, PROFILES } from '../constants/contracts';
import { VAULT_ABI, ERC20_ABI } from '../constants/abis';

export type PositionData = {
  collateral: bigint;
  debt: bigint;
  profile: number;
  isOpen: boolean;
};

export type HealthData = {
  ltvBps: bigint;
  liqPriceE8: bigint;
  bufferBps: bigint;
};

const provider = new RpcProvider({ nodeUrl: RPC_URL, blockIdentifier: 'latest' as any });

/** starknet.js may return u256 as a BigInt, a {low,high} struct, or nested.
 *  This helper normalises any of those to a single bigint. */
function toBigInt(v: any): bigint {
  if (v === undefined || v === null) return 0n;
  if (typeof v === 'bigint') return v;
  if (typeof v === 'boolean') return v ? 1n : 0n;
  if (typeof v === 'number') return BigInt(v);
  // Cairo u256 = { low: u128, high: u128 }
  if (v?.low !== undefined) {
    const low = BigInt(v.low.toString());
    const high = BigInt(v.high.toString());
    return low + (high << 128n);
  }
  // Array/Result wrapper — take first element
  if (Array.isArray(v) && v.length === 1) return toBigInt(v[0]);
  try {
    return BigInt(v.toString());
  } catch {
    return 0n;
  }
}

/** Flatten a starknet.js Result / tuple into a flat array of primitives.
 *  Handles nested u256 {low,high}, arrays, objects, etc. */
function flattenResult(v: any): any[] {
  if (v === undefined || v === null) return [];
  // If it's an array or Result, flatten recursively
  if (Array.isArray(v)) return v.flatMap(flattenResult);
  // Named struct with numeric keys (Result-like object)
  if (typeof v === 'object' && !('low' in v)) {
    const keys = Object.keys(v).filter(k => /^\d+$/.test(k)).sort((a, b) => +a - +b);
    if (keys.length > 0) return keys.flatMap(k => flattenResult(v[k]));
  }
  // Primitive or u256 — return as-is for toBigInt to handle
  return [v];
}

function getVaultRead() {
  return new Contract(VAULT_ABI, CONTRACTS.VAULT, provider);
}

function getVaultWrite(account: AccountInterface) {
  return new Contract(VAULT_ABI, CONTRACTS.VAULT, account);
}

function getBtcRead() {
  return new Contract(ERC20_ABI, CONTRACTS.BTC, provider);
}

export function useGuardianVault() {
  const { account, address } = useAccount();

  const [position, setPosition] = useState<PositionData | null>(null);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [btcBalance, setBtcBalance] = useState<bigint>(0n);
  const [loading, setLoading] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Polling for position & health ─────────────────────────
  const fetchData = useCallback(async () => {
    if (!address || CONTRACTS.VAULT === '0x0') return;
    try {
      // Use raw callContract to avoid starknet.js tuple parsing issues.
      // Each felt252 in the result array is a raw number.
      const calldata = CallData.compile({ user: address });

      const [posRes, hpRes, balRes] = await Promise.all([
        provider.callContract({
          contractAddress: CONTRACTS.VAULT,
          entrypoint: 'get_position',
          calldata,
        }, 'latest'),
        provider.callContract({
          contractAddress: CONTRACTS.VAULT,
          entrypoint: 'get_health',
          calldata,
        }, 'latest'),
        provider.callContract({
          contractAddress: CONTRACTS.BTC,
          entrypoint: 'balance_of',
          calldata,
        }, 'latest'),
      ]);

      // get_position returns: [col_low, col_high, debt_low, debt_high, profile, isOpen]
      const pr = posRes as string[];
      const collatRaw  = BigInt(pr[0]) + (BigInt(pr[1]) << 128n);
      const debtRaw    = BigInt(pr[2]) + (BigInt(pr[3]) << 128n);
      const profileVal = Number(BigInt(pr[4]));
      const isOpenVal  = BigInt(pr[5]) !== 0n;

      setPosition({ collateral: collatRaw, debt: debtRaw, profile: profileVal, isOpen: isOpenVal });

      // get_health returns: [ltv_low, ltv_high, liq_low, liq_high, buf_low, buf_high]
      const hr = hpRes as string[];
      const ltvBps    = BigInt(hr[0]) + (BigInt(hr[1]) << 128n);
      const liqPrice  = BigInt(hr[2]) + (BigInt(hr[3]) << 128n);
      const bufferBps = BigInt(hr[4]) + (BigInt(hr[5]) << 128n);

      setHealth({ ltvBps, liqPriceE8: liqPrice, bufferBps });

      // balance_of returns: [low, high]
      const br = balRes as string[];
      const bal = BigInt(br[0]) + (BigInt(br[1]) << 128n);
      setBtcBalance(bal);

      console.log('[Guardian] pos:', { collateral: collatRaw, debt: debtRaw, profile: profileVal, isOpen: isOpenVal });
      console.log('[Guardian] health:', { ltvBps, liqPrice, bufferBps });
      console.log('[Guardian] btcBal:', bal);
    } catch (err) {
      console.warn('[useGuardianVault] fetch error:', err);
    }
  }, [address]);

  useEffect(() => {
    fetchData();
    intervalRef.current = setInterval(fetchData, 1500);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchData]);

  // ── Open Position ─────────────────────────────────────────
  const openPosition = useCallback(
    async (profile: number, depositBtcRaw: bigint) => {
      if (!account) throw new Error('Not connected');
      setLoading(true);
      try {
        // Multicall: approve + open_position
        const tx = await account.execute([
          {
            contractAddress: CONTRACTS.BTC,
            entrypoint: 'approve',
            calldata: [CONTRACTS.VAULT, depositBtcRaw.toString(), '0'],
          },
          {
            contractAddress: CONTRACTS.VAULT,
            entrypoint: 'open_position',
            calldata: [profile.toString(), depositBtcRaw.toString(), '0'],
          },
        ]);
        await provider.waitForTransaction(tx.transaction_hash);
        await fetchData();
        return tx.transaction_hash;
      } finally {
        setLoading(false);
      }
    },
    [account, fetchData],
  );

  // ── Loop Once ─────────────────────────────────────────────
  const loopOnce = useCallback(async () => {
    if (!account) throw new Error('Not connected');
    setLoading(true);
    try {
      const vault = getVaultWrite(account);
      const tx = await vault.loop_once();
      await provider.waitForTransaction(tx.transaction_hash);
      await fetchData();
      return tx.transaction_hash;
    } finally {
      setLoading(false);
    }
  }, [account, fetchData]);

  // ── Maybe Defend ──────────────────────────────────────────
  const defend = useCallback(async () => {
    if (!account) throw new Error('Not connected');
    setLoading(true);
    try {
      const vault = getVaultWrite(account);
      const tx = await vault.maybe_defend();
      await provider.waitForTransaction(tx.transaction_hash);
      await fetchData();
      return tx.transaction_hash;
    } finally {
      setLoading(false);
    }
  }, [account, fetchData]);

  // ── Safe Exit ─────────────────────────────────────────────
  const safeExit = useCallback(async () => {
    if (!account) throw new Error('Not connected');
    setLoading(true);
    try {
      const vault = getVaultWrite(account);
      const tx = await vault.safe_exit();
      await provider.waitForTransaction(tx.transaction_hash);
      await fetchData();
      return tx.transaction_hash;
    } finally {
      setLoading(false);
    }
  }, [account, fetchData]);

  // ── Derived state ─────────────────────────────────────────
  const profileConfig = position
    ? PROFILES[position.profile] ?? PROFILES[1]
    : PROFILES[1];

  const isInDanger = health
    ? Number(health.ltvBps) > profileConfig.max
    : false;

  return {
    position,
    health,
    btcBalance,
    loading,
    isInDanger,
    profileConfig,
    openPosition,
    loopOnce,
    defend,
    safeExit,
    refresh: fetchData,
  };
}
