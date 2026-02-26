#!/usr/bin/env python3
"""
BTC Guardian — Starknet Sepolia Auto-Deploy
=============================================
Usage:
    1. cp .env.example .env
    2. Set ACCOUNT_ADDRESS and PRIVATE_KEY in .env
    3. source .venv/bin/activate
    4. python scripts/deploy.py

Requires: starknet-py==0.24.3  python-dotenv
Python:   3.11+ (tested on 3.14.2)

What this script does:
  ① Declares all 5 Sierra contract classes on Sepolia
  ② Deploys MockBTC, MockUSDC, MockPriceOracle, JediSwapAdapter, GuardianVault
  ③ Mints 1 BTC to deployer, 1M USDC to vault, 500k USDC to deployer
  ④ Writes all addresses to  frontend/.env  (ready for npm run dev)
  ⑤ Generates  scripts/create_pool.py  for optional JediSwap liquidity setup
"""

import asyncio
import json
import math
import os
import sys
import time
from pathlib import Path
from dotenv import load_dotenv

# ── SSL fix for macOS Python.org builds ─────────────────────────────────────
import ssl
import certifi
ssl_context = ssl.create_default_context(cafile=certifi.where())
os.environ.setdefault("SSL_CERT_FILE", certifi.where())
os.environ.setdefault("REQUESTS_CA_BUNDLE", certifi.where())

# ── starknet-py 0.28.x imports ──────────────────────────────────────────────
from starknet_py.net.full_node_client import FullNodeClient
from starknet_py.net.account.account import Account
from starknet_py.net.models import StarknetChainId
from starknet_py.net.signer.stark_curve_signer import KeyPair, StarkCurveSigner
from starknet_py.contract import Contract
from starknet_py.common import create_casm_class, create_sierra_compiled_contract
from starknet_py.hash.casm_class_hash import compute_casm_class_hash
from starknet_py.hash.sierra_class_hash import compute_sierra_class_hash

# ── Paths ────────────────────────────────────────────────────────────────────
ROOT          = Path(__file__).parent.parent
CONTRACTS_DIR = ROOT / "contracts" / "target" / "dev"
FRONTEND_ENV  = ROOT / "frontend" / ".env"

load_dotenv(ROOT / ".env")

# ── Runtime config ───────────────────────────────────────────────────────────
SEPOLIA_RPC = (
    os.getenv("STARKNET_RPC")
    or "https://api.cartridge.gg/x/starknet/sepolia"
)
ACCOUNT_ADDRESS = os.getenv("ACCOUNT_ADDRESS", "")
PRIVATE_KEY_HEX = os.getenv("PRIVATE_KEY", "")

# ── JediSwap V2 Sepolia (immutable official addresses) ───────────────────────
JEDISWAP = {
    "router":               "0x03c8e56d7f6afccb775160f1ae3b69e3db31b443e544e56bd845d8b3b3a87a21",
    "factory":              "0x050d3df81b920d3e608c4f7aeb67945a830413f618a1cf486bdcce66a395109c",
    "nft_position_manager": "0x024fd9721eea36cf8cebc226fd9414057bbf895b47739822f849f622029f9399",
    "pool_class_hash":      "0x2cd3c16a0112b22ded4903707f268125fcf46fd7733761e62c13fc0157afd8d",
}

INITIAL_BTC_PRICE_E8 = 62_000 * 10**8   # $62,000.00 in 8-decimal
POOL_FEE             = 3000              # 0.30 %

# ── ANSI colour helpers ───────────────────────────────────────────────────────
G = "\033[32m"; Y = "\033[33m"; R = "\033[31m"; B = "\033[34m"; NC = "\033[0m"
def ok(m):   print(f"  {G}✓{NC}  {m}")
def inf(m):  print(f"  {B}→{NC}  {m}")
def warn(m): print(f"  {Y}!{NC}  {m}")
def die(m):  print(f"  {R}✗{NC}  {m}", file=sys.stderr); sys.exit(1)


# ── Artifact helpers ─────────────────────────────────────────────────────────
def load_sierra(name: str) -> str:
    p = CONTRACTS_DIR / f"btc_guardian_{name}.contract_class.json"
    if not p.exists():
        die(f"Missing Sierra artifact: {p}\n     Run: cd contracts && scarb build")
    return p.read_text()

def load_casm(name: str) -> str:
    p = CONTRACTS_DIR / f"btc_guardian_{name}.compiled_contract_class.json"
    if not p.exists():
        die(f"Missing CASM artifact: {p}\n     Run: cd contracts && scarb build")
    return p.read_text()

def abi_of(name: str) -> list:
    return json.loads(load_sierra(name))["abi"]


# ── starknet-py wrappers ──────────────────────────────────────────────────────
async def declare(account: Account, name: str) -> int:
    """Declare Sierra contract; skip silently if already on-chain."""
    inf(f"Declaring   {name} …")
    sierra_str = load_sierra(name)
    casm_str   = load_casm(name)

    sierra_obj  = create_sierra_compiled_contract(sierra_str)
    class_hash  = compute_sierra_class_hash(sierra_obj)

    try:
        await account.client.get_class_by_hash(class_hash)
        ok(f"{name:<26}  already declared  → {hex(class_hash)}")
        return class_hash
    except Exception:
        pass

    result = await Contract.declare_v3(
        account=account,
        compiled_contract=sierra_str,
        compiled_contract_casm=casm_str,
        auto_estimate=True,
    )
    inf(f"  tx {hex(result.hash)} – waiting …")
    await result.wait_for_acceptance()
    ok(f"{name:<26}  declared          → {hex(result.class_hash)}")
    return result.class_hash


async def deploy_contract(
    account: Account,
    class_hash: int,
    abi: list,
    ctor_args: list,
    label: str,
) -> Contract:
    """Deploy by class_hash and wait for acceptance."""
    inf(f"Deploying   {label} …")
    result = await Contract.deploy_contract_v3(
        account=account,
        class_hash=class_hash,
        abi=abi,
        constructor_args=ctor_args,
        auto_estimate=True,
    )
    inf(f"  tx {hex(result.hash)} – waiting …")
    await result.wait_for_acceptance()
    ok(f"{label:<26}  deployed          → {hex(result.deployed_contract.address)}")
    return result.deployed_contract


async def invoke_fn(contract: Contract, fn: str, args: list, label: str):
    """Invoke a write function and wait for acceptance."""
    inf(f"{label} …")
    prepared = contract.functions[fn].prepare_invoke_v3(*args)
    r = await prepared.invoke(auto_estimate=True)
    await r.wait_for_acceptance()
    ok(label)


# ── Main ─────────────────────────────────────────────────────────────────────
async def main():
    print()
    print("╔══════════════════════════════════════════════╗")
    print("║   BTC Guardian — Starknet Sepolia Deploy     ║")
    print("╚══════════════════════════════════════════════╝")
    print()

    # Validate .env
    if not ACCOUNT_ADDRESS or ACCOUNT_ADDRESS in ("", "0x0"):
        die("ACCOUNT_ADDRESS missing.  Edit .env → ACCOUNT_ADDRESS=0x…")
    if not PRIVATE_KEY_HEX or PRIVATE_KEY_HEX in ("", "0x0"):
        die("PRIVATE_KEY missing.      Edit .env → PRIVATE_KEY=0x…")

    # Build account
    client   = FullNodeClient(node_url=SEPOLIA_RPC)
    key_pair = KeyPair.from_private_key(int(PRIVATE_KEY_HEX, 16))
    signer   = StarkCurveSigner(
        account_address=int(ACCOUNT_ADDRESS, 16),
        key_pair=key_pair,
        chain_id=StarknetChainId.SEPOLIA,
    )
    account  = Account(
        client=client,
        address=int(ACCOUNT_ADDRESS, 16),
        signer=signer,
        chain=StarknetChainId.SEPOLIA,
    )

    inf(f"Deployer : {ACCOUNT_ADDRESS}")
    balance = await account.get_balance()
    inf(f"STRK balance: {balance / 1e18:.4f} STRK (Sepolia)")
    if balance < 10**16:  # < 0.01 STRK
        warn("Low STRK balance! Faucet: https://starknet-faucet.vercel.app/")
    print()

    # ── ① Declare all classes ─────────────────────────────────────────────
    print(f"{B}[1/5]  Declare contract classes{NC}")
    h_btc     = await declare(account, "MockBTC")
    h_usdc    = await declare(account, "MockUSDC")
    h_oracle  = await declare(account, "MockPriceOracle")
    h_adapter = await declare(account, "JediSwapAdapter")
    h_vault   = await declare(account, "GuardianVault")
    print()

    deployer = int(ACCOUNT_ADDRESS, 16)

    # ── ② Deploy tokens + oracle ─────────────────────────────────────────
    print(f"{B}[2/5]  Deploy MockBTC / MockUSDC / MockPriceOracle{NC}")
    btc_c    = await deploy_contract(account, h_btc,    abi_of("MockBTC"),    [deployer],                          "MockBTC")
    usdc_c   = await deploy_contract(account, h_usdc,   abi_of("MockUSDC"),   [deployer],                          "MockUSDC")
    oracle_c = await deploy_contract(account, h_oracle, abi_of("MockPriceOracle"), [deployer, INITIAL_BTC_PRICE_E8], "MockPriceOracle")
    print()

    # ── ③ Deploy JediSwapAdapter (mock swap via oracle price) ──────────
    print(f"{B}[3/5]  Deploy JediSwapAdapter (mock swap){NC}")
    adapter_c = await deploy_contract(
        account, h_adapter, abi_of("JediSwapAdapter"),
        [oracle_c.address, btc_c.address, usdc_c.address, deployer],
        "JediSwapAdapter",
    )
    print()

    # ── ④ Deploy GuardianVault ────────────────────────────────────────────
    print(f"{B}[4/5]  Deploy GuardianVault{NC}")
    vault_c = await deploy_contract(
        account, h_vault, abi_of("GuardianVault"),
        [btc_c.address, usdc_c.address, oracle_c.address, adapter_c.address, deployer],
        "GuardianVault",
    )
    print()

    # ── ⑤ Mint tokens ────────────────────────────────────────────────────
    print(f"{B}[5/5]  Mint initial token balances{NC}")
    # 1 BTC (8 dec) → deployer, so they can open a position
    await invoke_fn(btc_c,  "mint", [deployer,          100_000_000],   "Mint 1 BTC  → deployer")
    # 1 M USDC (6 dec) → vault, to back liquidation swaps
    await invoke_fn(usdc_c, "mint", [vault_c.address, 1_000_000_000_000], "Mint 1M USDC → GuardianVault")
    # 500 k USDC → deployer for testing
    await invoke_fn(usdc_c, "mint", [deployer,          500_000_000_000], "Mint 500k USDC → deployer")
    print()

    # ── Collect addresses ─────────────────────────────────────────────────
    addrs = {
        "VITE_MOCK_BTC_ADDRESS":             hex(btc_c.address),
        "VITE_MOCK_USDC_ADDRESS":            hex(usdc_c.address),
        "VITE_PRICE_ORACLE_ADDRESS":         hex(oracle_c.address),
        "VITE_JEDISWAP_ADAPTER_ADDRESS":     hex(adapter_c.address),
        "VITE_GUARDIAN_VAULT_ADDRESS":       hex(vault_c.address),
        "VITE_JEDISWAP_ROUTER_ADDRESS":      JEDISWAP["router"],
        "VITE_JEDISWAP_FACTORY_ADDRESS":     JEDISWAP["factory"],
        "VITE_JEDISWAP_NFT_MANAGER_ADDRESS": JEDISWAP["nft_position_manager"],
    }

    # ── Write frontend/.env ───────────────────────────────────────────────
    lines = [
        "# Auto-generated by scripts/deploy.py — do not edit manually\n",
        f"VITE_STARKNET_RPC={SEPOLIA_RPC}\n",
        "\n",
        "# Deployed addresses\n",
    ]
    for k, v in addrs.items():
        lines.append(f"{k}={v}\n")
    FRONTEND_ENV.write_text("".join(lines))
    ok(f"frontend/.env  written  ({FRONTEND_ENV})")
    print()

    # ── Summary ───────────────────────────────────────────────────────────
    print("╔═══════════════════════════════════════════════════════════════╗")
    print("║                   DEPLOYMENT COMPLETE                        ║")
    print("╠═══════════════════════════════════════════════════════════════╣")
    for k, v in addrs.items():
        label = k.replace("VITE_", "").replace("_ADDRESS", "")
        print(f"║  {label:<32}  {v}")
    print("╚═══════════════════════════════════════════════════════════════╝")
    print()
    print(f"{G}Next steps:{NC}")
    print("  1.  cd frontend && npm run dev")
    print("  2.  Open http://localhost:5173")
    print("  3.  Connect Argent / Braavos on Starknet Sepolia")
    print("  4.  (Optional) python scripts/create_pool.py  ← seeds JediSwap liquidity")
    print()

    _write_create_pool_script(btc_c.address, usdc_c.address)


# ── create_pool.py generator ─────────────────────────────────────────────────
def _write_create_pool_script(btc_addr: int, usdc_addr: int):
    """Write scripts/create_pool.py that creates & seeds the JediSwap V2 pool."""
    # sqrtPriceX96 for $62,000: price = 620 (adjusting for 8-vs-6 decimals)
    sqrt_price_x96 = int(math.sqrt(620) * (2**96))

    content = f'''#!/usr/bin/env python3
"""
Create MockBTC / MockUSDC pool on JediSwap V2 Sepolia and add initial liquidity.
Run AFTER deploy.py succeeds.
"""
import asyncio, json, math, os, time
from pathlib import Path
from dotenv import load_dotenv
from starknet_py.net.full_node_client import FullNodeClient
from starknet_py.net.account.account import Account
from starknet_py.net.models import StarknetChainId
from starknet_py.net.signer.stark_curve_signer import KeyPair, StarkCurveSigner
from starknet_py.contract import Contract

ROOT = Path(__file__).parent.parent
load_dotenv(ROOT / ".env")

SEPOLIA_RPC  = os.getenv("STARKNET_RPC", "{SEPOLIA_RPC}")
ACCOUNT_ADDR = os.getenv("ACCOUNT_ADDRESS", "")
PRIVATE_KEY  = os.getenv("PRIVATE_KEY", "")

BTC_ADDR  = {hex(btc_addr)}
USDC_ADDR = {hex(usdc_addr)}
FACTORY   = int("{JEDISWAP["factory"]}", 16)
NFT_MGR   = int("{JEDISWAP["nft_position_manager"]}", 16)
POOL_FEE  = 3000
SQRT_PRICE_X96 = {sqrt_price_x96}

FACTORY_ABI = [{{
    "type": "function", "name": "create_pool",
    "inputs": [
        {{"name": "tokenA", "type": "core::starknet::contract_address::ContractAddress"}},
        {{"name": "tokenB", "type": "core::starknet::contract_address::ContractAddress"}},
        {{"name": "fee",    "type": "core::integer::u32"}}
    ],
    "outputs": [{{"type": "core::starknet::contract_address::ContractAddress"}}],
    "state_mutability": "external"
}}]

NFT_ABI = [{{
    "type": "function", "name": "mint",
    "inputs": [
        {{"name": "params", "type": "jediswap_v2_nft_position_manager::nft_position_manager::MintParams"}}
    ],
    "outputs": [
        {{"name": "token_id",  "type": "core::integer::u256"}},
        {{"name": "liquidity", "type": "core::integer::u128"}},
        {{"name": "amount0",   "type": "core::integer::u256"}},
        {{"name": "amount1",   "type": "core::integer::u256"}}
    ],
    "state_mutability": "external"
}}]

ERC20_ABI = [{{
    "type": "function", "name": "approve",
    "inputs": [
        {{"name": "spender", "type": "core::starknet::contract_address::ContractAddress"}},
        {{"name": "amount",  "type": "core::integer::u256"}}
    ],
    "outputs": [{{"type": "core::bool"}}],
    "state_mutability": "external"
}}]

async def main():
    client   = FullNodeClient(node_url=SEPOLIA_RPC)
    kp       = KeyPair.from_private_key(int(PRIVATE_KEY, 16))
    signer   = StarkCurveSigner(int(ACCOUNT_ADDR, 16), kp, StarknetChainId.SEPOLIA)
    account  = Account(client=client, address=int(ACCOUNT_ADDR, 16), signer=signer, chain=StarknetChainId.SEPOLIA)

    factory  = Contract(address=FACTORY,  abi=FACTORY_ABI, provider=account)
    btc_erc  = Contract(address=BTC_ADDR, abi=ERC20_ABI,   provider=account)
    usdc_erc = Contract(address=USDC_ADDR,abi=ERC20_ABI,   provider=account)

    print("Creating MockBTC/MockUSDC pool on JediSwap V2 …")
    r = await factory.functions["create_pool"].invoke_v3(BTC_ADDR, USDC_ADDR, POOL_FEE, auto_estimate=True)
    await r.wait_for_acceptance()
    pool_addr = hex(r.result[0])
    print(f"Pool: {{pool_addr}}")

    amt_btc  =  10_000_000    # 0.1 BTC
    amt_usdc = 6_200_000_000  # 6200 USDC

    print("Approving tokens …")
    for tok, amt in [(btc_erc, amt_btc), (usdc_erc, amt_usdc)]:
        rx = await tok.functions["approve"].invoke_v3(NFT_MGR, amt, 0, auto_estimate=True)
        await rx.wait_for_acceptance()

    print("Minting full-range liquidity position …")
    deadline = int(time.time()) + 3600
    nft_mgr  = Contract(address=NFT_MGR, abi=NFT_ABI, provider=account)
    r3 = await nft_mgr.functions["mint"].invoke_v3({{
        "token0": BTC_ADDR, "token1": USDC_ADDR, "fee": POOL_FEE,
        "tick_lower": -887272, "tick_upper": 887272,
        "amount0_desired": amt_btc, "amount1_desired": amt_usdc,
        "amount0_min": 0, "amount1_min": 0,
        "recipient": int(ACCOUNT_ADDR, 16),
        "deadline": deadline,
    }}, auto_estimate=True)
    await r3.wait_for_acceptance()
    print("Done! JediSwap pool is live with initial liquidity.")
    print(f"Pool address: {{pool_addr}}")

asyncio.run(main())
'''
    out = ROOT / "scripts" / "create_pool.py"
    out.write_text(content)
    print(f"  {G}✓{NC}  scripts/create_pool.py  written  ({out})")


if __name__ == "__main__":
    asyncio.run(main())
