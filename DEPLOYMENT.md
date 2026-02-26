# BTC Guardian — 部署指南

> Starknet Sepolia 部署指南 (2 月 13 日完成編譯)

---

## 編譯狀態 ✓

所有合約已成功編譯到 `contracts/target/dev/`:

| 合約 | 檔案 | 大小 |
|------|------|------|
| MockBTC | `btc_guardian_MockBTC.contract_class.json` | 113 KB |
| MockUSDC | `btc_guardian_MockUSDC.contract_class.json` | 113 KB |
| MockPriceOracle | `btc_guardian_MockPriceOracle.contract_class.json` | 41 KB |
| JediSwapAdapter | `btc_guardian_JediSwapAdapter.contract_class.json` | 89 KB |
| GuardianVault | `btc_guardian_GuardianVault.contract_class.json` | 250 KB |

---

## 部署方案

### 方案 A：使用 Starkscan Web UI（推薦給初學者）

1. **前往** [Starkscan Sepolia](https://sepolia.starkscan.co)
2. **連接錢包** → Braavos / Argent X（Sepolia）
3. **進入 "Deploy" 頁面**
4. **上傳合約 JSON 檔案** 並填入建構函數參數

#### 建構函數參數順序：

**MockBTC / MockUSDC:**
```
owner_address
```

**MockPriceOracle:**
```
owner_address
initial_price_e8 (例: 6200000000000 = $62,000)
```

**JediSwapAdapter:**
```
router (JediSwap V2 Router address on Sepolia)
btc_token (MockBTC 地址)
usdc_token (MockUSDC 地址)
pool_fee (3000 代表 0.3%)
owner_address
```

**GuardianVault:**
```
btc_token (MockBTC 地址)
usdc_token (MockUSDC 地址)
oracle (MockPriceOracle 地址)
adapter (JediSwapAdapter 地址)
owner_address
```

---

### 方案 B：使用 Starkli CLI（進階）

#### 1. 安裝 Starkli

```bash
# 對於 macOS / Linux：使用官方安裝腳本（需要 Rust）
curl --proto '=https' --tlsv1.2 -sSf https://raw.githubusercontent.com/foundry-rs/starknet-foundry/master/scripts/install/install.sh | sh
```

#### 2. 設定 Starknet 帳號

```bash
export STARKNET_ACCOUNT=~/.starknet_accounts/starknet_open_zeppelin_1
export STARKNET_KEY_FILE=~/.starknet_keys/starknet_open_zeppelin_1_key
export STARKNET_NETWORK=sepolia
```

#### 3. Declare 合約類

```bash
cd contracts
starkli declare target/dev/btc_guardian_MockBTC.contract_class.json
# 保存返回的 class hash
```

重複上述命令給所有 5 個合約。

#### 4. Deploy 合約

```bash
starkli deploy <CLASS_HASH> <constructor_arg1> <constructor_arg2> ...
```

---

### 方案 C：Python 部署腳本（高度自動化）

```bash
# 1. 安裝依賴
pip install starknet.py python-dotenv

# 2. 設定 .env
cat > .env << EOF
ACCOUNT_ADDRESS=0x...your_account...
PRIVATE_KEY=0x...your_key...
JEDISWAP_ROUTER=0x...jediswap_v2_router_on_sepolia...
EOF

# 3. 執行部署
python scripts/deploy.py
```

---

## 二階段設定（部署後必做）

### 1. 在 JediSwap V2 Factory 建立流動性池

需要使用 JediSwap 官方前端或合約調用：

```
Factory 合約：Call create_pool(
  token0: MockBTC 地址,
  token1: MockUSDC 地址,
  fee: 3000,  # 0.3% fee tier
  initial_sqrt_price_x96: <calculate from $62,000>
)
```

### 2. Owner 加入流動性

```
Router 合約：Call mint(
  pool: <created pool address>,
  tick_lower: <>,
  tick_upper: <>,
  amount: <sufficient liquidity>
)
```

### 3. Mint Token 給用戶與合約

```bash
# Mint 1 BTC 給用戶 (100_000_000 raw, 8 decimals)
starkli invoke <BTC_ADDRESS> mint <USER_ADDRESS> u256:100000000

# Mint 1M USDC 到 Vault (1_000_000_000_000 raw, 6 decimals)
starkli invoke <USDC_ADDRESS> mint <VAULT_ADDRESS> u256:1000000000000
```

---

## 部署後檢核清單

- [ ] MockBTC / MockUSDC 已部署
- [ ] MockPriceOracle 已部署（初始價格 = $62,000）
- [ ] JediSwapAdapter 註冊到 JediSwap Router
- [ ] GuardianVault 已部署（指向所有依賴合約）
- [ ] 用戶 BTC 帳戶有餘額（≥ 1 BTC）
- [ ] JediSwap 池已創建 & 有足夠流動性
- [ ] 前端 `.env` 已填入所有地址

---

## Sepolia RPC & JediSwap 地址

### RPC (choose one based on browser):

```
Chrome:   https://starknet-sepolia.g.alchemy.com/starknet/version/rpc/v0_9/.../
Firefox:  https://starknet-sepolia.g.alchemy.com/starknet/version/rpc/v0_10/.../
```

### JediSwap V2 Sepolia (verify from official docs):

```
Factory:  0x... (see https://docs.jediswap.xyz)
Router:   0x...
```

---

## 常見問題

**Q: 編譯失敗？**
A: 確認 `scarb --version` ≥ 2.8.0，再執行 `scarb clean && scarb build`

**Q: 部署時 `set_price_e8` 的參數？**
A: 格式為 `price_usd * 10^8`，例如 $62,000 = `6200000000000`

**Q:部署後前端顯示「Not Connected」？**
A: 檢查 `frontend/.env` 中的地址格式（應為 `0x...`），並確認 Braavos 錢包已選擇 Sepolia

---

## 下一步

1. 選擇部署方案 (A / B / C)
2. 部署 5 個合約
3. 建立 JediSwap 池 + 加流動性
4. 更新 `frontend/ .env`
5. 執行 Demo Flow：
   - Connect Wallet → Select BALANCED → Deposit 0.2 BTC
   - Loop Once → 觀察 Swap
   - 用 Slider 拉低價格 → Risk Bar 變紅
   - 點 Auto-Defense → LTV 回綠
   - Safe Exit → 完成
