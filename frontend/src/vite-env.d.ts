/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RPC_URL: string;
  readonly VITE_VAULT_ADDRESS: string;
  readonly VITE_ORACLE_ADDRESS: string;
  readonly VITE_BTC_ADDRESS: string;
  readonly VITE_USDC_ADDRESS: string;
  readonly VITE_ADAPTER_ADDRESS: string;
  readonly VITE_JEDISWAP_ROUTER_ADDRESS: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
