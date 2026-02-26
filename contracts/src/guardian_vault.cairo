/// GuardianVault – core risk engine for BTC Guardian
///
/// Risk profiles (basis points):
///   SAFE      → target 3000, max 4000
///   BALANCED  → target 5000, max 6000
///   MAX       → target 6500, max 7500
///
/// Key math:
///   collateral_value_usdc = collateral_btc × price_e8 / 1e10
///   ltv_bps              = debt_usdc × 10 000 / collateral_value_usdc
///   liq_price_e8         = debt_usdc × 1e10 × 10 000 / (collateral_btc × max_bps)
#[starknet::contract]
mod GuardianVault {
    use starknet::ContractAddress;
    use starknet::get_caller_address;
    use starknet::get_contract_address;
    use starknet::storage::Map;
    use starknet::storage::StoragePointerReadAccess;
    use starknet::storage::StoragePointerWriteAccess;
    use starknet::storage::StorageMapReadAccess;
    use starknet::storage::StorageMapWriteAccess;

    use super::super::interfaces::{
        IERC20Dispatcher, IERC20DispatcherTrait,
        IMockPriceOracleDispatcher, IMockPriceOracleDispatcherTrait,
        IJediSwapAdapterDispatcher, IJediSwapAdapterDispatcherTrait,
    };

    // ── Risk profile constants (bps) ─────────────────────────
    const SAFE_TARGET: u256 = 3000;
    const SAFE_MAX: u256 = 4000;
    const BALANCED_TARGET: u256 = 5000;
    const BALANCED_MAX: u256 = 6000;
    const MAX_TARGET: u256 = 6500;
    const MAX_MAX: u256 = 7500;
    // Precision helpers
    const BPS: u256 = 10000;
    const PRICE_SCALE: u256 = 10_000_000_000; // 1e10

    // ── Storage ──────────────────────────────────────────────
    #[storage]
    struct Storage {
        s_btc_token: ContractAddress,
        s_usdc_token: ContractAddress,
        s_oracle: ContractAddress,
        s_adapter: ContractAddress,
        s_owner: ContractAddress,
        // Per-user position data
        s_collateral: Map<ContractAddress, u256>,
        s_debt: Map<ContractAddress, u256>,
        s_profile: Map<ContractAddress, u8>,
        s_is_open: Map<ContractAddress, bool>,
    }

    // ── Events ───────────────────────────────────────────────
    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        PositionOpened: PositionOpened,
        PositionLooped: PositionLooped,
        DefenseTriggered: DefenseTriggered,
        PositionClosed: PositionClosed,
    }

    #[derive(Drop, starknet::Event)]
    struct PositionOpened {
        #[key]
        user: ContractAddress,
        collateral: u256,
        profile: u8,
    }

    #[derive(Drop, starknet::Event)]
    struct PositionLooped {
        #[key]
        user: ContractAddress,
        btc_added: u256,
        debt_added: u256,
    }

    #[derive(Drop, starknet::Event)]
    struct DefenseTriggered {
        #[key]
        user: ContractAddress,
        old_ltv_bps: u256,
        new_ltv_bps: u256,
        btc_sold: u256,
        usdc_repaid: u256,
    }

    #[derive(Drop, starknet::Event)]
    struct PositionClosed {
        #[key]
        user: ContractAddress,
        btc_returned: u256,
    }

    // ── Constructor ──────────────────────────────────────────
    #[constructor]
    fn constructor(
        ref self: ContractState,
        btc_token: ContractAddress,
        usdc_token: ContractAddress,
        oracle: ContractAddress,
        adapter: ContractAddress,
        owner: ContractAddress,
    ) {
        self.s_btc_token.write(btc_token);
        self.s_usdc_token.write(usdc_token);
        self.s_oracle.write(oracle);
        self.s_adapter.write(adapter);
        self.s_owner.write(owner);
    }

    // ── External ─────────────────────────────────────────────
    #[abi(embed_v0)]
    impl VaultImpl of super::super::interfaces::IGuardianVault<ContractState> {
        // ─── Open position ───────────────────────────────────
        fn open_position(ref self: ContractState, profile: u8, deposit_btc: u256) {
            let caller = get_caller_address();
            assert(!self.s_is_open.read(caller), 'Position already open');
            assert(profile <= 2, 'Invalid profile (0-2)');
            assert(deposit_btc > 0, 'Deposit must be > 0');

            // Transfer BTC from user → vault
            let btc = IERC20Dispatcher { contract_address: self.s_btc_token.read() };
            btc.transfer_from(caller, get_contract_address(), deposit_btc);

            self.s_collateral.write(caller, deposit_btc);
            self.s_debt.write(caller, 0);
            self.s_profile.write(caller, profile);
            self.s_is_open.write(caller, true);

            self.emit(PositionOpened { user: caller, collateral: deposit_btc, profile });
        }

        // ─── Loop once (bounded leverage step) ──────────────
        fn loop_once(ref self: ContractState) {
            let caller = get_caller_address();
            assert(self.s_is_open.read(caller), 'No open position');

            let collateral_btc = self.s_collateral.read(caller);
            let current_debt = self.s_debt.read(caller);
            let profile = self.s_profile.read(caller);

            // Fetch price
            let oracle = IMockPriceOracleDispatcher { contract_address: self.s_oracle.read() };
            let price = oracle.get_price_e8();
            assert(price > 0, 'Oracle price is zero');

            // Collateral value in USDC (6-dec raw)
            let col_value = collateral_btc * price / PRICE_SCALE;

            // Compute borrow to reach target LTV
            let target_bps = InternalImpl::_target_bps(profile);
            let target_debt = col_value * target_bps / BPS;
            assert(target_debt > current_debt, 'Already at/above target');
            let borrow = target_debt - current_debt;

            // Update debt FIRST (demo-mode accounting)
            self.s_debt.write(caller, current_debt + borrow);

            // Approve adapter & swap USDC → BTC
            let usdc = IERC20Dispatcher { contract_address: self.s_usdc_token.read() };
            let adapter_addr = self.s_adapter.read();
            usdc.approve(adapter_addr, borrow);

            let adapter = IJediSwapAdapterDispatcher { contract_address: adapter_addr };
            let btc_out = adapter.swap_usdc_to_btc(borrow, 0); // min_out=0 for demo

            // Add BTC to collateral
            self.s_collateral.write(caller, collateral_btc + btc_out);

            self.emit(PositionLooped { user: caller, btc_added: btc_out, debt_added: borrow });
        }

        // ─── Read health metrics ────────────────────────────
        fn get_health(self: @ContractState, user: ContractAddress) -> (u256, u256, u256) {
            if !self.s_is_open.read(user) {
                return (0, 0, 0);
            }

            let col = self.s_collateral.read(user);
            let debt = self.s_debt.read(user);
            let profile = self.s_profile.read(user);

            if debt == 0 || col == 0 {
                return (0, 0, BPS);
            }

            let oracle = IMockPriceOracleDispatcher { contract_address: self.s_oracle.read() };
            let price = oracle.get_price_e8();

            let col_value = col * price / PRICE_SCALE;
            let ltv_bps = debt * BPS / col_value;

            let max_bps = InternalImpl::_max_bps(profile);
            // liq_price_e8 = debt × PRICE_SCALE × BPS / (col × max_bps)
            let liq_price = debt * PRICE_SCALE * BPS / (col * max_bps);

            let buffer = if max_bps > ltv_bps { max_bps - ltv_bps } else { 0 };

            (ltv_bps, liq_price, buffer)
        }

        // ─── Read raw position data ─────────────────────────
        fn get_position(self: @ContractState, user: ContractAddress) -> (u256, u256, u8, bool) {
            (
                self.s_collateral.read(user),
                self.s_debt.read(user),
                self.s_profile.read(user),
                self.s_is_open.read(user),
            )
        }

        // ─── Get profile parameters ─────────────────────────
        fn get_profile_params(self: @ContractState, profile: u8) -> (u256, u256) {
            (InternalImpl::_target_bps(profile), InternalImpl::_max_bps(profile))
        }

        // ─── Auto-Defense (reduce leverage) ─────────────────
        fn maybe_defend(ref self: ContractState) {
            let caller = get_caller_address();
            assert(self.s_is_open.read(caller), 'No open position');

            let col = self.s_collateral.read(caller);
            let debt = self.s_debt.read(caller);
            let profile = self.s_profile.read(caller);

            let oracle = IMockPriceOracleDispatcher { contract_address: self.s_oracle.read() };
            let price = oracle.get_price_e8();

            let col_value = col * price / PRICE_SCALE;
            let ltv_bps = debt * BPS / col_value;
            let max_bps = InternalImpl::_max_bps(profile);
            let target_bps = InternalImpl::_target_bps(profile);

            assert(ltv_bps > max_bps, 'Not in danger zone');

            // Target debt at target LTV
            let target_debt = col_value * target_bps / BPS;
            let repay_needed = debt - target_debt;

            // BTC to sell = repay_needed × PRICE_SCALE / price  (+ 5 % buffer)
            let btc_to_sell = repay_needed * PRICE_SCALE * 105 / (price * 100);
            let actual_sell = if btc_to_sell > col { col } else { btc_to_sell };

            // Approve adapter & swap BTC → USDC
            let btc_tok = IERC20Dispatcher { contract_address: self.s_btc_token.read() };
            let adapter_addr = self.s_adapter.read();
            btc_tok.approve(adapter_addr, actual_sell);

            let adapter = IJediSwapAdapterDispatcher { contract_address: adapter_addr };
            let usdc_out = adapter.swap_btc_to_usdc(actual_sell, 0);

            // Update position
            let new_debt = if usdc_out >= debt { 0 } else { debt - usdc_out };
            let new_col = col - actual_sell;

            let old_ltv = ltv_bps;

            self.s_collateral.write(caller, new_col);
            self.s_debt.write(caller, new_debt);

            // Compute new LTV for event
            let new_col_value = new_col * price / PRICE_SCALE;
            let new_ltv = if new_col_value > 0 && new_debt > 0 {
                new_debt * BPS / new_col_value
            } else {
                0
            };

            self.emit(DefenseTriggered {
                user: caller,
                old_ltv_bps: old_ltv,
                new_ltv_bps: new_ltv,
                btc_sold: actual_sell,
                usdc_repaid: usdc_out,
            });
        }

        // ─── Safe Exit (close position completely) ──────────
        fn safe_exit(ref self: ContractState) {
            let caller = get_caller_address();
            assert(self.s_is_open.read(caller), 'No open position');

            let col = self.s_collateral.read(caller);
            let debt = self.s_debt.read(caller);
            let mut remaining = col;

            // If debt exists, sell BTC to cover it
            if debt > 0 {
                let oracle = IMockPriceOracleDispatcher {
                    contract_address: self.s_oracle.read()
                };
                let price = oracle.get_price_e8();

                // BTC needed = debt × PRICE_SCALE / price  (+ 10 % slippage buffer)
                let btc_needed = debt * PRICE_SCALE * 110 / (price * 100);
                let sell_amount = if btc_needed > col { col } else { btc_needed };

                let btc_tok = IERC20Dispatcher { contract_address: self.s_btc_token.read() };
                let adapter_addr = self.s_adapter.read();
                btc_tok.approve(adapter_addr, sell_amount);

                let adapter = IJediSwapAdapterDispatcher { contract_address: adapter_addr };
                let _usdc_out = adapter.swap_btc_to_usdc(sell_amount, 0);

                remaining = col - sell_amount;
            }

            // Return remaining BTC to user
            if remaining > 0 {
                let btc_tok = IERC20Dispatcher { contract_address: self.s_btc_token.read() };
                btc_tok.transfer(caller, remaining);
            }

            // Zero out position
            self.s_collateral.write(caller, 0);
            self.s_debt.write(caller, 0);
            self.s_is_open.write(caller, false);

            self.emit(PositionClosed { user: caller, btc_returned: remaining });
        }
    }

    // ── Internal helpers ─────────────────────────────────────
    #[generate_trait]
    impl InternalImpl of InternalTrait {
        fn _target_bps(profile: u8) -> u256 {
            if profile == 0 {
                SAFE_TARGET
            } else if profile == 1 {
                BALANCED_TARGET
            } else {
                MAX_TARGET
            }
        }

        fn _max_bps(profile: u8) -> u256 {
            if profile == 0 {
                SAFE_MAX
            } else if profile == 1 {
                BALANCED_MAX
            } else {
                MAX_MAX
            }
        }
    }
}
