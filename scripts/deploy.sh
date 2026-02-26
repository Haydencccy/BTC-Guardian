#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────
# BTC Guardian — Starknet Sepolia Deployment Script
# Run from the project root: bash scripts/deploy.sh
# ──────────────────────────────────────────────────────────────

set -euo pipefail

echo "════════════════════════════════════════════"
echo "  BTC Guardian — Starknet Sepolia Deploy"
echo "════════════════════════════════════════════"

# ── Configuration ─────────────────────────────────────────────
# Fill these in before running
OWNER_ADDRESS="${OWNER_ADDRESS:?Set OWNER_ADDRESS env var}"
USER_ADDRESS="${USER_ADDRESS:?Set USER_ADDRESS env var}"

# JediSwap V2 Sepolia (verify from official docs)
JEDISWAP_ROUTER="${JEDISWAP_ROUTER:?Set JEDISWAP_ROUTER env var}"
POOL_FEE="${POOL_FEE:-3000}"  # 0.3% fee tier

# Initial BTC price: $62,000 → 62000 * 1e8 = 6200000000000
INITIAL_PRICE="6200000000000"

cd contracts

echo "▸ Building contracts..."
scarb build

echo ""
echo "▸ Declaring contract classes..."

MOCK_BTC_HASH=$(starkli declare target/dev/btc_guardian_MockBTC.contract_class.json 2>&1 | grep -oE '0x[a-f0-9]+' | head -1)
echo "  MockBTC class:   $MOCK_BTC_HASH"

MOCK_USDC_HASH=$(starkli declare target/dev/btc_guardian_MockUSDC.contract_class.json 2>&1 | grep -oE '0x[a-f0-9]+' | head -1)
echo "  MockUSDC class:  $MOCK_USDC_HASH"

ORACLE_HASH=$(starkli declare target/dev/btc_guardian_MockPriceOracle.contract_class.json 2>&1 | grep -oE '0x[a-f0-9]+' | head -1)
echo "  Oracle class:    $ORACLE_HASH"

ADAPTER_HASH=$(starkli declare target/dev/btc_guardian_JediSwapAdapter.contract_class.json 2>&1 | grep -oE '0x[a-f0-9]+' | head -1)
echo "  Adapter class:   $ADAPTER_HASH"

VAULT_HASH=$(starkli declare target/dev/btc_guardian_GuardianVault.contract_class.json 2>&1 | grep -oE '0x[a-f0-9]+' | head -1)
echo "  Vault class:     $VAULT_HASH"

echo ""
echo "▸ Deploying contracts..."

BTC_ADDR=$(starkli deploy "$MOCK_BTC_HASH" "$OWNER_ADDRESS" 2>&1 | grep -oE '0x[a-f0-9]+' | head -1)
echo "  MockBTC:         $BTC_ADDR"

USDC_ADDR=$(starkli deploy "$MOCK_USDC_HASH" "$OWNER_ADDRESS" 2>&1 | grep -oE '0x[a-f0-9]+' | head -1)
echo "  MockUSDC:        $USDC_ADDR"

ORACLE_ADDR=$(starkli deploy "$ORACLE_HASH" "$OWNER_ADDRESS" "u256:$INITIAL_PRICE" 2>&1 | grep -oE '0x[a-f0-9]+' | head -1)
echo "  Oracle:          $ORACLE_ADDR"

ADAPTER_ADDR=$(starkli deploy "$ADAPTER_HASH" "$JEDISWAP_ROUTER" "$BTC_ADDR" "$USDC_ADDR" "$POOL_FEE" "$OWNER_ADDRESS" 2>&1 | grep -oE '0x[a-f0-9]+' | head -1)
echo "  Adapter:         $ADAPTER_ADDR"

VAULT_ADDR=$(starkli deploy "$VAULT_HASH" "$BTC_ADDR" "$USDC_ADDR" "$ORACLE_ADDR" "$ADAPTER_ADDR" "$OWNER_ADDRESS" 2>&1 | grep -oE '0x[a-f0-9]+' | head -1)
echo "  Vault:           $VAULT_ADDR"

echo ""
echo "▸ Minting tokens..."

# Mint 1 BTC to user (100_000_000 raw)
starkli invoke "$BTC_ADDR" mint "$USER_ADDRESS" "u256:100000000"
echo "  → Minted 1 BTC to user"

# Mint 1,000,000 USDC to vault (1_000_000_000_000 raw)
starkli invoke "$USDC_ADDR" mint "$VAULT_ADDR" "u256:1000000000000"
echo "  → Minted 1M USDC to vault"

echo ""
echo "════════════════════════════════════════════"
echo "  DEPLOYMENT COMPLETE"
echo "════════════════════════════════════════════"
echo ""
echo "Update your frontend/.env with:"
echo ""
echo "VITE_VAULT_ADDRESS=$VAULT_ADDR"
echo "VITE_ORACLE_ADDRESS=$ORACLE_ADDR"
echo "VITE_BTC_ADDRESS=$BTC_ADDR"
echo "VITE_USDC_ADDRESS=$USDC_ADDR"
echo "VITE_ADAPTER_ADDRESS=$ADAPTER_ADDR"
echo "VITE_JEDISWAP_ROUTER_ADDRESS=$JEDISWAP_ROUTER"
echo ""
echo "Don't forget to:"
echo "  1. Create MockBTC/MockUSDC pool on JediSwap V2 Factory (Sepolia)"
echo "  2. Add liquidity to the pool (owner)"
echo "  3. Verify all addresses on Starkscan Sepolia"
