#!/usr/bin/env python3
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

SEPOLIA_RPC  = os.getenv("STARKNET_RPC", "https://api.cartridge.gg/x/starknet/sepolia")
ACCOUNT_ADDR = os.getenv("ACCOUNT_ADDRESS", "")
PRIVATE_KEY  = os.getenv("PRIVATE_KEY", "")

BTC_ADDR  = 0x7a424758733ebab8a0fd9813f1551b701ccc7c7897b35f41f34f870c7050d73
USDC_ADDR = 0x6f5630e6510e4049011a7669bc0c5044e55378a3dafcfb2a93bb3c76e61530b
FACTORY   = int("0x050d3df81b920d3e608c4f7aeb67945a830413f618a1cf486bdcce66a395109c", 16)
NFT_MGR   = int("0x024fd9721eea36cf8cebc226fd9414057bbf895b47739822f849f622029f9399", 16)
POOL_FEE  = 3000
SQRT_PRICE_X96 = 1972765337271451097814488055808

FACTORY_ABI = [{
    "type": "function", "name": "create_pool",
    "inputs": [
        {"name": "tokenA", "type": "core::starknet::contract_address::ContractAddress"},
        {"name": "tokenB", "type": "core::starknet::contract_address::ContractAddress"},
        {"name": "fee",    "type": "core::integer::u32"}
    ],
    "outputs": [{"type": "core::starknet::contract_address::ContractAddress"}],
    "state_mutability": "external"
}]

NFT_ABI = [{
    "type": "function", "name": "mint",
    "inputs": [
        {"name": "params", "type": "jediswap_v2_nft_position_manager::nft_position_manager::MintParams"}
    ],
    "outputs": [
        {"name": "token_id",  "type": "core::integer::u256"},
        {"name": "liquidity", "type": "core::integer::u128"},
        {"name": "amount0",   "type": "core::integer::u256"},
        {"name": "amount1",   "type": "core::integer::u256"}
    ],
    "state_mutability": "external"
}]

ERC20_ABI = [{
    "type": "function", "name": "approve",
    "inputs": [
        {"name": "spender", "type": "core::starknet::contract_address::ContractAddress"},
        {"name": "amount",  "type": "core::integer::u256"}
    ],
    "outputs": [{"type": "core::bool"}],
    "state_mutability": "external"
}]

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
    print(f"Pool: {pool_addr}")

    amt_btc  =  10_000_000    # 0.1 BTC
    amt_usdc = 6_200_000_000  # 6200 USDC

    print("Approving tokens …")
    for tok, amt in [(btc_erc, amt_btc), (usdc_erc, amt_usdc)]:
        rx = await tok.functions["approve"].invoke_v3(NFT_MGR, amt, 0, auto_estimate=True)
        await rx.wait_for_acceptance()

    print("Minting full-range liquidity position …")
    deadline = int(time.time()) + 3600
    nft_mgr  = Contract(address=NFT_MGR, abi=NFT_ABI, provider=account)
    r3 = await nft_mgr.functions["mint"].invoke_v3({
        "token0": BTC_ADDR, "token1": USDC_ADDR, "fee": POOL_FEE,
        "tick_lower": -887272, "tick_upper": 887272,
        "amount0_desired": amt_btc, "amount1_desired": amt_usdc,
        "amount0_min": 0, "amount1_min": 0,
        "recipient": int(ACCOUNT_ADDR, 16),
        "deadline": deadline,
    }, auto_estimate=True)
    await r3.wait_for_acceptance()
    print("Done! JediSwap pool is live with initial liquidity.")
    print(f"Pool address: {pool_addr}")

asyncio.run(main())
