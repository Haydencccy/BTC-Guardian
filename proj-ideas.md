BTC Guardian 計劃書
0. TL;DR（給團隊 30 秒）
•	這是一個 Hackathon 爆點展示：
Slider 壓力測試 → Risk Bar 變紅 → Auto-Defense 一鍵回綠 → Safe Exit 一鍵退出
•	Sepolia 上用 真 DEX Router（JediSwap v2） 做 swap；為了 100% 可重現，自己建 MockBTC/MockUSDC 池並加流動性。
•	借貸（Vesu）不做，放 roadmap（融資故事）。
 
1) 專案用途與“評審看見的價值”
1.1 用途（產品敘事）
BTCFi 槓桿收益很難用：用戶不懂 LTV/清算，價格一跌就爆。
BTC Guardian 的用途是把 BTCFi 變成 “可視 + 可控 + 可一鍵處理” 的體驗：
•	可視：Risk Bar + Liquidation Price + Buffer（距離清算的安全邊際）
•	可控：三個 Risk Profiles（SAFE/BALANCED/MAX）把風險參數變成產品選項
•	可一鍵處理：Auto-Defense（自動減倉回到安全區）、Safe Exit（安全退出）
1.2 Hackathon 成功標準（Definition of Done）
1.	Loop Once 成功（真 swap）：UI 顯示 router pending/success，position 變化可見
2.	壓力測試可控：拉低價格必定進紅區
3.	Auto-Defense 必定生效：一鍵把紅區拉回綠區（有巨大 toast）
4.	Safe Exit 必定成功：退出後 position 歸零
5.	所有流程在 Starknet Sepolia 可穩定重現。
 
2) Demo Flow（最重要：演示與錄影都按這個走）
2.1 演示角色分工
•	User Wallet：開倉、loop、defend、exit
•	Owner/Admin Wallet：控制 oracle 價格（Slider 對應 set_price）
這樣能保證 demo 的“價格衝擊” deterministic，而不用等市場/外部 oracle。
2.2 演示前準備（一次性）
•	Sepolia 已部署：MockBTC / MockUSDC / MockPriceOracle / GuardianVault / JediSwapAdapter
•	已在 JediSwap v2 Factory 建立 MockBTC/MockUSDC 池，並由 Owner 加入足夠流動性（確保 swap 永遠成功）。
•	User Wallet 已有 MockBTC，且已 approve Vault
2.3 2–3 分鐘 Demo 腳本（逐段 + 口述）
下面是你可以直接照讀的口述稿（錄影片也能用）：
(0:00–0:15) 問題
“BTCFi 槓桿收益很吸引，但大多數人不知道自己離清算多近。價格一跌，才發現已經在爆倉邊緣。”
(0:15–0:35) 解法
“BTC Guardian 把槓桿收益變成一個 wizard：你只選風險檔，系統幫你做；而且把清算風險用 Risk Bar 直接可視化。危險時，一鍵 Auto-Defense 幫你降槓桿回安全區。”
(0:35–1:05) 開倉
1.	Connect wallet（Sepolia）
2.	選 BALANCED
3.	Deposit 0.2 BTC → Open Position
“現在我只做一個簡單的開倉，背後 vault 會記錄 collateral、debt、以及風險檔參數。”
(1:05–1:25) Loop Once（真 swap）
4) 點 Loop Once
“這裡會做一次 bounded leverage step：把 USDC swap 成 BTC 再加到 collateral。重點是：swap 是走真實 DEX router，不是 mock。”
UI 必須展示：
•	Swap via JediSwap Router：Pending → Success
•	Last swap in/out + tx hash
(1:25–1:55) 爆點 1：壓力測試（Risk Bar 變紅）
5) 用 Slider 把 BTC price 拉低（例如 62k → 45k）
“我現在做壓力測試。當價格下跌，collateral value 降低，LTV 會上升，Risk Bar 會往清算線移動。”
UI 進紅區：
•	顯示紅色 banner：Defense Trigger Ready
•	Risk card 輕微震動/紅色脈衝（記憶點）
(1:55–2:15) 爆點 2：Auto-Defense 一鍵回綠
6) 點 Auto-Defense
“Auto-Defense 會透過 DEX 把部分 BTC swap 回 USDC，用來償還 debt，讓 LTV 回到 target 或至少低於 max。”
UI 必須：
•	大 toast：LTV 74% → 49%
•	Risk Bar marker 彈回綠區
(2:15–2:40) Safe Exit
7) 點 Safe Exit
“最後我一鍵退出。Vault 會把 debt 清掉並把剩餘 BTC 退回使用者，讓整個 position 完整收斂。”
(2:40–3:00) Roadmap（融資故事伏筆）
“Hackathon 版聚焦風險引擎與 UX。下一步會把借貸接到 Vesu、oracle 換成生產級 feed，並加入 keeper 自動防爆與策略市場。”
2.4 Demo 的“絕對必拍鏡頭”
•	Slider 拉到紅區 → 紅色 banner + Risk Bar 變紅
•	按 Auto-Defense → 立即回綠 + 大 toast（old → new LTV）
這兩幕就是你作品的 “爆點”。
 
3) 背後原理（評審問答用）
3.1 為什麼價格下跌會讓風險上升？
•	Vault 記錄：
o	collateral_btc（抵押 BTC 數量）
o	debt_usdc（負債 USDC）
•	Oracle 提供：price_e8（USDC/BTC）
•	抵押價值：collateral_value_usdc = collateral_btc * price
•	LTV：debt_usdc / collateral_value_usdc
當 price 下跌 → collateral_value_usdc 下跌 → LTV 上升 → 更接近清算線。
3.2 Auto-Defense 的本質是什麼？
Auto-Defense 的本質不是魔法，而是把“看見風險”變成“可執行動作”：
•	賣出部分 BTC（swap BTC→USDC）
•	用 USDC 償還 debt
•	debt 減少 → LTV 降低 → 回到安全區
3.3 為什麼 hackathon 版本用 Mock Oracle？
•	目的：讓 demo deterministic，評審每次都能重現“進紅區→回綠區”。
•	生產版會換成真正 oracle feed（這放 roadmap）。
3.4 為什麼一定要“自己建池 + 自己加流動性”？
使用外部池子 demo 會有不可控因素（深度不足、路由失敗、滑點極端）。
自己建 MockBTC/MockUSDC 池並加流動性 → swap 絕大部分情況必定成功 → demo 穩定。
JediSwap v2 的 Sepolia Factory 地址在官方文件提供。
 
4) 開發交付內容（只給流程圖 + technical spec）
4.1 系統架構圖
flowchart LR
  UI[Web UI (Sepolia)] -->|calls| Vault[GuardianVault]
  UI -->|owner calls| Oracle[MockPriceOracle]
  Vault -->|swap| Adapter[JediSwapAdapter]
  Adapter --> Router[JediSwap v2 Router]
  Router --> Pool[(MockBTC/MockUSDC Pool)]
  Vault <--> BTC[MockBTC ERC20]
  Vault <--> USDC[MockUSDC ERC20]
4.2 關鍵流程圖：Loop Once
 
 4.3 關鍵流程圖：壓力測試 + Auto-Defense
sequenceDiagram
  participant O as Owner
  participant Or as Oracle
  participant UI as UI
  participant V as Vault
  participant A as Adapter
  participant R as Router
  participant P as Pool

  O->>Or: set_price_e8(lower)
  UI->>V: get_health()
  V-->>UI: ltv rises -> DANGER

  UI->>V: maybe_defend()
  V->>V: compute repay_needed
  V->>A: swap_btc_to_usdc(btc_to_sell, min_out)
  A->>R: router.swapExactIn(path BTC->USDC)
  R->>P: trade
  P-->>R: USDC out
  R-->>A: USDC out
  A-->>V: USDC out
  V->>V: debt -= repay; collateral -= sold
  V-->>UI: emit DefenseTriggered(old->new)
 
5) Technical Spec（給開發人員）
5.1 Network
•	Starknet Sepolia（官方測試網；取代 Goerli；適合 debug & demo）。
5.2 DEX（必須）
•	JediSwap v2 Sepolia
o	Factory（Sepolia）：官方文件列出
o	Router：你們需要用 v2 “Swap Router”；若文件頁面未在摘要顯示 swap router 行，請開發到該頁面確認完整地址（同一頁會列出相关合约）。
o	Pool class hash：官方文件列出
注意：我這裡把 “地址來源” 指定為 JediSwap 官方文件，避免任何第三方地址錯誤。
5.3 Tokens & Oracle（必須）
•	MockBTC（8 decimals）
•	MockUSDC（6 decimals）
•	MockPriceOracle：price_e8（USDC/BTC * 1e8）
5.4 Vault 風控參數（必須固定在 UI 顯示）
•	SAFE：target 30%（3000 bps），max 40%（4000 bps）
•	BALANCED：target 50%（5000 bps），max 60%（6000 bps）
•	MAX：target 65%（6500 bps），max 75%（7500 bps）
5.5 合約必備 entrypoints（最小集合）
GuardianVault
•	open_position(profile, deposit_btc)
•	loop_once()
•	get_health(user) -> (ltv_bps, liq_price_e8, buffer_bps)
•	maybe_defend()
•	safe_exit()
MockPriceOracle
•	set_price_e8(new_price_e8)（onlyOwner）
•	get_price_e8()
JediSwapAdapter
•	swap_usdc_to_btc(amount_in, min_out) -> amount_out
•	swap_btc_to_usdc(amount_in, min_out) -> amount_out
5.6 UI 呼叫規範
•	Poll get_health() 每 0.5–1 秒
•	Slider（Owner）調價：呼叫 oracle.set_price_e8
•	Danger 判斷：ltv_bps > max_bps(profile) → 顯示紅區 UI + 開啟 Auto-Defense 按鈕
•	所有 tx 顯示：pending / success / failed + tx hash
5.7 Demo 穩定性策略（必做）
•	在 Sepolia 用 Factory 建 MockBTC/MockUSDC 專用池，並由 owner 加流動性（保證 swap 成功率）。
•	min_out demo 可設 0（優先穩定）；若要更專業，用 UI 估算 expectedOut × 0.90。
 
6) 部署與演示前 Checklist（避免翻車）
6.1 部署 Checklist（一次性）
•	Sepolia 帳號/錢包準備好（User + Owner）
•	已部署 MockBTC / MockUSDC / MockPriceOracle / Vault / Adapter
•	已在 JediSwap v2 Factory 建池（MockBTC/MockUSDC）
•	Owner 已 add liquidity（池子深度足夠，swap 不會失敗）
•	User 已持有 MockBTC 並 approve Vault
•	UI config 已填入合約地址 + Router/Factory 地址來源已對照官方文件
6.2 演示 Checklist（每次 demo 前）
•	打開 UI，顯示 Network: Sepolia
•	Router 狀態顯示可用（可讀取 router 地址/鏈接）
•	先用小額 swap 測試池子是否可成交（可在後台腳本或 UI 隱藏按鈕）
•	Oracle 初始價格設 62,000
•	准备好「拉到紅區」的目標價格（例如 45,000）
6.3 Demo 失敗備援（建議）
•	如果 swap 因任何原因 revert：UI 顯示 “Swap failed” 並提示 owner 重新加流動性/降低 amount
（不建議切回 mock swap，會削弱“真 router”的亮點）
 
7) Demo 影片剪輯建議（讓爆點更強）
•	3 分鐘內，畫面停留在 Risk Bar 的時間要夠
•	進紅區時加大視覺效果（紅框 + 震動 + Banner）
•	Auto-Defense 成功時一定要有 大字 toast：LTV 74% → 49%（這是記憶點）
 
8) Roadmap（融資故事版）
•	接入真借貸（例如 Vesu）：loop 不再用 demo-mode debt 記帳，而是 borrow/repay 真實化
•	Oracle 生產化：換成真 feed（取消 owner set price）
•	自動化：keeper network 自動 defend（不用人按）
•	策略商品化：策略市場 + 風控模組訂閱
 
你可以直接交給開發的工作安排（最簡短分派版）
1.	Smart Contract 工作流
•	Deploy mocks（BTC/USDC/Oracle）→ deploy adapter → deploy vault
•	建 JediSwap 池 + 加流動性（必做）
•	完成 5 個 entrypoints + events
2.	Frontend 工作流
•	One-page demo console（profile / position / loop / risk / slider / defend / exit）
•	狀態機 + 動畫 + tx 狀態 + toast（按上面 spec）
3.	Demo Rehearsal
•	按 2–3 分鐘腳本彩排
•	記錄“進紅區價格點”與“auto-defense 回綠”確定值
•	錄影一次成功版本

