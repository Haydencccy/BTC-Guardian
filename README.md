# BTC Guardian — Yield Wizard

> **Hackathon Demo**: 把 BTCFi 槓桿收益變成「可視 + 可控 + 可一鍵處理」的體驗

Starknet Sepolia 上運行，使用 JediSwap V2 真實 DEX Router 進行 swap。

---

## 專案結構

```
BTCguardian/
├── contracts/                # Cairo 智能合約 (Scarb)
│   ├── Scarb.toml
│   └── src/
│       ├── lib.cairo
│       ├── interfaces.cairo       # 所有合約介面
│       ├── mock_btc.cairo         # MockBTC ERC-20 (8 decimals)
│       ├── mock_usdc.cairo        # MockUSDC ERC-20 (6 decimals)
│       ├── mock_oracle.cairo      # Mock Price Oracle
│       ├── jediswap_adapter.cairo # JediSwap V2 整合
│       └── guardian_vault.cairo   # 核心 Vault + 風控引擎
├── frontend/                 # React + Vite + TypeScript
│   ├── src/
│   │   ├── components/       # UI 元件 (RiskBar, ActionPanel, etc.)
│   │   ├── hooks/            # 合約互動 hooks
│   │   ├── constants/        # ABI + 地址配置
│   │   └── utils/            # 格式化工具
│   └── .env.example          # 環境變數模板
└── README.md
```

---

## 快速開始

### 前置需求

- **Node.js** ≥ 18
- **Scarb** ≥ 2.8.0 (Cairo build tool)
- **Starkli** (Starknet CLI for deployment)
- **Braavos** 或 **Argent X** 錢包 (開啟 Sepolia 測試網)

### 1. 編譯合約

```bash
cd contracts
scarb build
```

生成的 Sierra JSON 會在 `target/dev/` 目錄。

### 2. 部署合約 (Starknet Sepolia)

使用 `starkli` 進行部署。確保已設定好 Sepolia 帳號與 private key。

```bash
# Step 1: Declare all classes
starkli declare target/dev/btc_guardian_MockBTC.contract_class.json
starkli declare target/dev/btc_guardian_MockUSDC.contract_class.json
starkli declare target/dev/btc_guardian_MockPriceOracle.contract_class.json
starkli declare target/dev/btc_guardian_JediSwapAdapter.contract_class.json
starkli declare target/dev/btc_guardian_GuardianVault.contract_class.json

# Step 2: Deploy MockBTC
starkli deploy <MOCK_BTC_CLASS_HASH> <OWNER_ADDRESS>

# Step 3: Deploy MockUSDC
starkli deploy <MOCK_USDC_CLASS_HASH> <OWNER_ADDRESS>

# Step 4: Deploy MockPriceOracle (initial price = $62,000 → 6200000000000)
starkli deploy <ORACLE_CLASS_HASH> <OWNER_ADDRESS> u256:6200000000000

# Step 5: Deploy JediSwapAdapter
starkli deploy <ADAPTER_CLASS_HASH> <JEDISWAP_ROUTER_ADDRESS> <BTC_ADDRESS> <USDC_ADDRESS> <POOL_FEE> <OWNER_ADDRESS>

# Step 6: Deploy GuardianVault
starkli deploy <VAULT_CLASS_HASH> <BTC_ADDRESS> <USDC_ADDRESS> <ORACLE_ADDRESS> <ADAPTER_ADDRESS> <OWNER_ADDRESS>
```

### 3. 初始化 (一次性)

```bash
# Mint MockBTC 給 User (1 BTC = 100000000)
starkli invoke <BTC_ADDRESS> mint <USER_ADDRESS> u256:100000000

# Mint MockUSDC 給 Vault (充足的 USDC 供 demo-mode 借貸 swap)
starkli invoke <USDC_ADDRESS> mint <VAULT_ADDRESS> u256:100000000000

# 在 JediSwap V2 Factory 建立 MockBTC/MockUSDC 池 + 加流動性
# (參考 JediSwap V2 官方文件取得 Factory / Router 地址)
```

### 4. 啟動前端

```bash
cd frontend
cp .env.example .env
# 編輯 .env 填入部署後的合約地址

npm install
npm run dev
```

前端會在 http://localhost:5173 啟動。

---

## 合約介面

### GuardianVault

| Function | Type | 說明 |
|----------|------|------|
| `open_position(profile, deposit_btc)` | external | 開倉: 存入 BTC, 選擇風險檔 (0=SAFE, 1=BALANCED, 2=MAX) |
| `loop_once()` | external | 一次 leverage step: 借 USDC → swap → 加 collateral |
| `get_health(user)` | view | 回傳 (ltv_bps, liq_price_e8, buffer_bps) |
| `get_position(user)` | view | 回傳 (collateral, debt, profile, is_open) |
| `maybe_defend()` | external | Auto-Defense: 賣 BTC → 還 USDC → 降 LTV 至 target |
| `safe_exit()` | external | 安全退出: 清債 → 退 BTC |

### MockPriceOracle

| Function | Type | 說明 |
|----------|------|------|
| `get_price_e8()` | view | BTC 價格 (USDC per BTC × 1e8) |
| `set_price_e8(new_price)` | external | Owner 設定價格 (模擬市場) |

### JediSwapAdapter

| Function | Type | 說明 |
|----------|------|------|
| `swap_usdc_to_btc(amount_in, min_out)` | external | USDC → BTC via JediSwap Router |
| `swap_btc_to_usdc(amount_in, min_out)` | external | BTC → USDC via JediSwap Router |

---

## 風險模型

| Profile | Target LTV | Max LTV | 說明 |
|---------|-----------|---------|------|
| SAFE | 30% | 40% | 低風險，保守槓桿 |
| BALANCED | 50% | 60% | 中等風險，平衡收益 |
| MAX | 65% | 75% | 高風險，最大槓桿 |

### 數學公式

```
collateral_value_usdc = collateral_btc × price_e8 / 1e10
ltv_bps = debt_usdc × 10000 / collateral_value_usdc
liq_price_e8 = debt_usdc × 1e10 × 10000 / (collateral_btc × max_bps)
buffer_bps = max_bps − ltv_bps
```

---

## Demo Flow (2-3 分鐘)

1. **Connect Wallet** (Sepolia)
2. **選 BALANCED → Deposit 0.2 BTC → Open Position**
3. **Loop Once** → 觀察 swap via JediSwap Router (pending → success)
4. **用 Slider 拉低 BTC 價格** (62k → 45k) → Risk Bar 變紅 ⚠
5. **點 Auto-Defense** → LTV 從 74% 降回 49% → 大 toast + 綠色
6. **點 Safe Exit** → Position 歸零 → BTC 退回錢包

---

## RPC 配置

```
Chrome (Braavos):
https://starknet-sepolia.g.alchemy.com/starknet/version/rpc/v0_9/nDBkbHd75p3yMZHThxdrvOtzI8Brgetf

Firefox (Braavos):
https://starknet-sepolia.g.alchemy.com/starknet/version/rpc/v0_10/nDBkbHd75p3yMZHThxdrvOtzI8Brgetf
```

---

## Roadmap

- [ ] 接入真借貸 (Vesu) — loop 使用真實 borrow/repay
- [ ] Oracle 生產化 — 換成 Pragma 或 Chainlink feed
- [ ] Keeper 自動防爆 — 不需人工點擊 Auto-Defense
- [ ] 策略市場 — 多策略選擇 + 風控訂閱服務
