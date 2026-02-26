import { useState, useEffect, useCallback } from 'react';
import { Contract, RpcProvider } from 'starknet';
import { useAccount } from '@starknet-react/core';
import { CONTRACTS, RPC_URL } from '../constants/contracts';
import { ORACLE_ABI } from '../constants/abis';
import { priceToE8 } from '../utils/formatters';

const provider = new RpcProvider({ nodeUrl: RPC_URL, blockIdentifier: 'latest' as any });

export function useOracle() {
  const { account } = useAccount();
  const [priceE8, setPriceE8] = useState<bigint>(0n);
  const [loading, setLoading] = useState(false);

  const fetchPrice = useCallback(async () => {
    if (CONTRACTS.ORACLE === '0x0') return;
    try {
      // Raw call to avoid u256 parsing issues
      const res = await provider.callContract({
        contractAddress: CONTRACTS.ORACLE,
        entrypoint: 'get_price_e8',
        calldata: [],
      }, 'latest');
      const r = res as string[];
      const price = BigInt(r[0]) + (BigInt(r[1]) << 128n);
      setPriceE8(price);
    } catch (err) {
      console.warn('[useOracle] fetch error:', err);
    }
  }, []);

  useEffect(() => {
    fetchPrice();
    const id = setInterval(fetchPrice, 2000);
    return () => clearInterval(id);
  }, [fetchPrice]);

  const setPrice = useCallback(
    async (usdPrice: number) => {
      if (!account) throw new Error('Not connected');
      setLoading(true);
      try {
        const oracle = new Contract(ORACLE_ABI, CONTRACTS.ORACLE, account);
        const newPriceE8 = priceToE8(usdPrice);
        const tx = await oracle.set_price_e8(newPriceE8);
        await provider.waitForTransaction(tx.transaction_hash);
        setPriceE8(newPriceE8);
        return tx.transaction_hash;
      } finally {
        setLoading(false);
      }
    },
    [account],
  );

  return { priceE8, loading, setPrice, refresh: fetchPrice };
}
