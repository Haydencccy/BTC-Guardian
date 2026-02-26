import { BTC_DECIMALS, USDC_DECIMALS, PRICE_DECIMALS } from '../constants/contracts';

/** Format BTC amount from raw (8-dec) to human string */
export function formatBTC(raw: bigint | number | string): string {
  const n = Number(BigInt(raw)) / 10 ** BTC_DECIMALS;
  return n.toFixed(4);
}

/** Format USDC amount from raw (6-dec) to human string */
export function formatUSDC(raw: bigint | number | string): string {
  const n = Number(BigInt(raw)) / 10 ** USDC_DECIMALS;
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Format price from price_e8 to human string like $62,000 */
export function formatPrice(priceE8: bigint | number | string): string {
  const n = Number(BigInt(priceE8)) / 10 ** PRICE_DECIMALS;
  return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

/** Format price_e8 to raw number for computations */
export function priceToNumber(priceE8: bigint | number | string): number {
  return Number(BigInt(priceE8)) / 10 ** PRICE_DECIMALS;
}

/** Format basis points to percentage string */
export function bpsToPercent(bps: bigint | number | string): string {
  const n = Number(BigInt(bps)) / 100;
  return n.toFixed(1) + '%';
}

/** Convert basis points to a 0-100 percentage number */
export function bpsToPercentNum(bps: bigint | number | string): number {
  return Number(BigInt(bps)) / 100;
}

/** Truncate address for display */
export function truncateAddr(addr: string): string {
  if (addr.length <= 12) return addr;
  return addr.slice(0, 6) + '...' + addr.slice(-4);
}

/** Convert a human BTC amount to raw (8-dec) bigint */
export function btcToRaw(amount: number): bigint {
  return BigInt(Math.round(amount * 10 ** BTC_DECIMALS));
}

/** Convert human USD price to price_e8 bigint */
export function priceToE8(usdPrice: number): bigint {
  return BigInt(Math.round(usdPrice * 10 ** PRICE_DECIMALS));
}
