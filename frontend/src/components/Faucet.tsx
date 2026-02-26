import { useState, useCallback } from 'react';
import { useAccount } from '@starknet-react/core';
import { RpcProvider } from 'starknet';
import { CONTRACTS, RPC_URL, BTC_DECIMALS } from '../constants/contracts';
import type { ToastData } from '../App';
import type { ActivityRecord } from '../hooks/useActivityLog';

const provider = new RpcProvider({ nodeUrl: RPC_URL, blockIdentifier: 'latest' as any });

type Props = {
  addToast: (t: Omit<ToastData, 'id'>) => void;
  addActivity: (entry: Omit<ActivityRecord, 'id' | 'timestamp'>) => void;
};

export function Faucet({ addToast, addActivity }: Props) {
  const { account, address } = useAccount();
  const [amount, setAmount] = useState('10');
  const [loading, setLoading] = useState(false);

  const mint = useCallback(async () => {
    if (!account || !address) return;
    setLoading(true);
    try {
      const raw = BigInt(Math.round(parseFloat(amount) * 10 ** BTC_DECIMALS));

      const tx = await account.execute([
        {
          contractAddress: CONTRACTS.BTC,
          entrypoint: 'mint',
          calldata: [address, raw.toString(), '0'],
        },
      ]);
      await provider.waitForTransaction(tx.transaction_hash);
      addToast({
        type: 'success',
        title: 'Faucet',
        message: `Minted ${amount} BTC to your wallet`,
      });
      addActivity({
        type: 'faucet',
        title: 'Faucet Mint',
        message: `Claimed ${amount} BTC`,
        txHash: tx.transaction_hash,
      });
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Mint Failed',
        message: err?.message?.slice(0, 120) || String(err),
      });
    } finally {
      setLoading(false);
    }
  }, [account, address, amount, addToast]);

  if (!address) return null;

  return (
    <div className="card-glass p-5 space-y-3">
      <h3 className="font-display text-lg font-700 text-amber-400 tracking-wide">
        🪙 Faucet — Claim Test BTC
      </h3>
      <p className="text-xs text-gray-500">
        Sepolia Testnet — Anyone can claim MockBTC for the demo.
      </p>

      {/* Amount */}
      <div>
        <label className="text-xs text-gray-400 uppercase tracking-wider">
          Amount (BTC)
        </label>
        <input
          type="number"
          min="0.01"
          step="1"
          value={amount}
          onChange={e => setAmount(e.target.value)}
          className="w-full mt-1 px-3 py-2 rounded-lg bg-black/40 border border-gray-700 text-sm text-gray-200 focus:border-amber-500 focus:outline-none"
        />
      </div>

      <button
        onClick={mint}
        disabled={loading || !amount}
        className="w-full py-3 rounded-xl font-bold text-black bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-500 hover:to-yellow-600 disabled:opacity-40 transition-all"
      >
        {loading ? '⏳ Minting…' : `🪙 Claim ${amount} BTC`}
      </button>
    </div>
  );
}
