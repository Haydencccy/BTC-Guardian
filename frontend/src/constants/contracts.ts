// ── Contract addresses – populated by scripts/deploy.py ─────
// Keys match exactly what deploy.py writes to frontend/.env
export const CONTRACTS = {
  VAULT:   import.meta.env.VITE_GUARDIAN_VAULT_ADDRESS   || '0x0',
  ORACLE:  import.meta.env.VITE_PRICE_ORACLE_ADDRESS     || '0x0',
  BTC:     import.meta.env.VITE_MOCK_BTC_ADDRESS         || '0x0',
  USDC:    import.meta.env.VITE_MOCK_USDC_ADDRESS        || '0x0',
  ADAPTER: import.meta.env.VITE_JEDISWAP_ADAPTER_ADDRESS || '0x0',
} as const;

// ── JediSwap V2 Sepolia (immutable – no deployment needed) ───
export const JEDISWAP = {
  ROUTER:            '0x03c8e56d7f6afccb775160f1ae3b69e3db31b443e544e56bd845d8b3b3a87a21',
  FACTORY:           '0x050d3df81b920d3e608c4f7aeb67945a830413f618a1cf486bdcce66a395109c',
  NFT_POSITION_MGR:  '0x024fd9721eea36cf8cebc226fd9414057bbf895b47739822f849f622029f9399',
  POOL_CLASS_HASH:   '0x2cd3c16a0112b22ded4903707f268125fcf46fd7733761e62c13fc0157afd8d',
} as const;

export const RPC_URL =
  import.meta.env.VITE_STARKNET_RPC ||
  'https://api.cartridge.gg/x/starknet/sepolia';

// ── Risk profiles ───────────────────────────────────────────
export const PROFILES = [
  { id: 0, label: 'SAFE', target: 3000, max: 4000, color: '#00E676', icon: '🛡️', desc: 'Low leverage, high safety — ideal for long-term holds' },
  { id: 1, label: 'BALANCED', target: 5000, max: 6000, color: '#FFB800', icon: '⚖️', desc: 'Balanced risk & reward — fits most scenarios' },
  { id: 2, label: 'MAX', target: 6500, max: 7500, color: '#FF2E2E', icon: '🔥', desc: 'High leverage, high risk — for short-term plays' },
] as const;

// ── Token decimals ──────────────────────────────────────────
export const BTC_DECIMALS = 8;
export const USDC_DECIMALS = 6;
export const PRICE_DECIMALS = 8;

// ── Starknet Sepolia explorer ───────────────────────────────
export const EXPLORER_BASE = 'https://sepolia.voyager.online';
export const txUrl = (hash: string) => `${EXPLORER_BASE}/tx/${hash}`;
