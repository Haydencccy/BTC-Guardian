#!/usr/bin/env python3
"""
BTC Guardian — Mint tokens & write frontend/.env
=================================================
使用已部署的合約位址，直接執行 mint 並輸出 frontend/.env。

Usage:
    source .venv/bin/activate
    python scripts/mint_and_env.py
"""

import asyncio
import os
import ssl
import sys
from pathlib import Path

import certifi
from dotenv import load_dotenv

ssl_context = ssl.create_default_context(cafile=certifi.where())
os.environ.setdefault("SSL_CERT_FILE", certifi.where())
os.environ.setdefault("REQUESTS_CA_BUNDLE", certifi.where())

from starknet_py.net.full_node_client import FullNodeClient
from starknet_py.net.account.account import Account
from starknet_py.net.models import StarknetChainId
from starknet_py.net.signer.stark_curve_signer import KeyPair, StarkCurveSigner
from starknet_py.contract import Contract

ROOT = Path(__file__).parent.parent
load_dotenv(ROOT / ".env")

SEPOLIA_RPC     = os.getenv("STARKNET_RPC", "https://api.cartridge.gg/x/starknet/sepolia")
ACCOUNT_ADDRESS = os.getenv("ACCOUNT_ADDRESS", "")
PRIVATE_KEY     = os.getenv("PRIVATE_KEY", "")

# ── 已部署的合約位址 ─────────────────────────────────────────────────────────
ADDRESSES = {
    "MockBTC":        "0x4afd9b096bdbbd0d682fa2a5fa9e9bc7794a876d1c8d66984563aae0a7ddedb",
    "MockUSDC":       "0x688744fb7f87871489e0561eaf62c5dcbc6875581f2419c9337d18ee6fa8523",
    "MockPriceOracle":"0x59e7c950c72b3a828ec49cd8aeda2abf0e84cf36dbce3dcadca2cd503339b4d",
    "JediSwapAdapter":"0x3ab3cf5d78977f86ccbbf62f7ecdb2a55439570f2e0b373fe0fbad303397471",
    "GuardianVault":  "0xde78f0d901be930f1d488178850b3eac95494db0704986a4ce380675b69673",
}

CONTRACTS_DIR = ROOT / "contracts" / "target" / "dev"

def ok(label, msg=""):  print(f"  \033[32m✓\033[0m  {label:<28} {msg}")
def info(msg):           print(f"  \033[34m→\033[0m  {msg}")
def err(msg):            print(f"  \033[31m✗\033[0m  {msg}", file=sys.stderr)


def load_abi(name: str) -> list:
    sierra_file = CONTRACTS_DIR / f"btc_guardian_{name}.contract_class.json"
    with open(sierra_file) as f:
        data = json.load(f)
    return data["abi"]


import json


async def invoke_fn(contract, fn: str, args: list, label: str):
    info(f"{label} …")
    prepared = contract.functions[fn].prepare_invoke_v3(*args)
    invocation = await prepared.invoke(auto_estimate=True)
    info(f"  tx {hex(invocation.hash)} – waiting …")
    await invocation.wait_for_acceptance()
    ok(label)


async def main():
    print()
    print("╔══════════════════════════════════════════════╗")
    print("║   BTC Guardian — Mint & Write .env           ║")
    print("╚══════════════════════════════════════════════╝")
    print()

    if not ACCOUNT_ADDRESS or not PRIVATE_KEY:
        err("ACCOUNT_ADDRESS / PRIVATE_KEY not set in .env")
        sys.exit(1)

    client  = FullNodeClient(node_url=SEPOLIA_RPC)
    signer  = StarkCurveSigner(
        account_address=int(ACCOUNT_ADDRESS, 16),
        key_pair=KeyPair.from_private_key(int(PRIVATE_KEY, 16)),
        chain_id=StarknetChainId.SEPOLIA,
    )
    account = Account(
        client=client,
        address=int(ACCOUNT_ADDRESS, 16),
        signer=signer,
        chain=StarknetChainId.SEPOLIA,
    )
    deployer = account.address

    # ── 載入合約 ABI ──────────────────────────────────────────────────────────
    btc_c   = await Contract.from_address(int(ADDRESSES["MockBTC"], 16),      provider=account)
    usdc_c  = await Contract.from_address(int(ADDRESSES["MockUSDC"], 16),     provider=account)
    vault_c = await Contract.from_address(int(ADDRESSES["GuardianVault"], 16), provider=account)

    print("[1/2]  Mint initial token balances")
    await invoke_fn(btc_c,  "mint", [deployer,           100_000_000],   "Mint 1 BTC  → deployer")
    await invoke_fn(usdc_c, "mint", [vault_c.address, 1_000_000_000_000], "Mint 1M USDC → GuardianVault")
    await invoke_fn(usdc_c, "mint", [deployer,           500_000_000_000], "Mint 500k USDC → deployer")
    print()

    # ── 寫入 frontend/.env ───────────────────────────────────────────────────
    print("[2/2]  Write frontend/.env")
    frontend_env = ROOT / "frontend" / ".env"
    with open(frontend_env, "w") as f:
        f.write(f"VITE_STARKNET_RPC={SEPOLIA_RPC}\n")
        f.write(f"VITE_CHAIN_ID=0x534e5f5345504f4c4941\n")
        f.write(f"VITE_GUARDIAN_VAULT_ADDRESS={ADDRESSES['GuardianVault']}\n")
        f.write(f"VITE_MOCK_BTC_ADDRESS={ADDRESSES['MockBTC']}\n")
        f.write(f"VITE_MOCK_USDC_ADDRESS={ADDRESSES['MockUSDC']}\n")
        f.write(f"VITE_PRICE_ORACLE_ADDRESS={ADDRESSES['MockPriceOracle']}\n")
        f.write(f"VITE_JEDISWAP_ADAPTER_ADDRESS={ADDRESSES['JediSwapAdapter']}\n")
    ok("frontend/.env", "written ✓")
    print()

    # ── 列印摘要 ──────────────────────────────────────────────────────────────
    print("╔══════════════════════════════════════════════╗")
    print("║          Deployment Summary                  ║")
    print("╚══════════════════════════════════════════════╝")
    for name, addr in ADDRESSES.items():
        print(f"  {name:<20}  {addr}")
    print()
    print("  Next step:")
    print("    scp frontend/.env hayden@192.168.16.205:~/btc/BTCguardian/frontend/")
    print("    scp .env          hayden@192.168.16.205:~/btc/BTCguardian/")
    print("    ssh hayden@192.168.16.205 'cd ~/btc/BTCguardian && ./start.sh --rebuild'")
    print()


if __name__ == "__main__":
    asyncio.run(main())
