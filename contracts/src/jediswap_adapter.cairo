/// JediSwapAdapter – MOCK swap for hackathon demo.
///
/// Instead of calling the real JediSwap V2 Router (which requires a deployed
/// liquidity pool for our mock tokens), this adapter simulates swaps using
/// the MockPriceOracle price and mints the output token directly.
///
/// Flow (swap_usdc_to_btc):
///   1. transferFrom(caller → self) USDC
///   2. Calculate BTC output using oracle price
///   3. Mint BTC to caller
///
/// Decimal math:
///   BTC = 8 decimals, USDC = 6 decimals, price_e8 = USD × 1e8
///   USDC → BTC:  btc_out = usdc_in × 1e10 / price_e8
///   BTC → USDC:  usdc_out = btc_in × price_e8 / 1e10
#[starknet::contract]
mod JediSwapAdapter {
    use starknet::ContractAddress;
    use starknet::get_caller_address;
    use starknet::get_contract_address;
    use starknet::storage::StoragePointerReadAccess;
    use starknet::storage::StoragePointerWriteAccess;
    use super::super::interfaces::{
        IERC20Dispatcher, IERC20DispatcherTrait,
        IMintableDispatcher, IMintableDispatcherTrait,
        IMockPriceOracleDispatcher, IMockPriceOracleDispatcherTrait,
    };

    const PRICE_SCALE: u256 = 10_000_000_000; // 1e10

    #[storage]
    struct Storage {
        s_oracle: ContractAddress,
        s_btc_token: ContractAddress,
        s_usdc_token: ContractAddress,
        s_owner: ContractAddress,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        SwapExecuted: SwapExecuted,
    }

    #[derive(Drop, starknet::Event)]
    struct SwapExecuted {
        #[key]
        sender: ContractAddress,
        token_in: ContractAddress,
        token_out: ContractAddress,
        amount_in: u256,
        amount_out: u256,
    }

    #[constructor]
    fn constructor(
        ref self: ContractState,
        oracle: ContractAddress,
        btc_token: ContractAddress,
        usdc_token: ContractAddress,
        owner: ContractAddress,
    ) {
        self.s_oracle.write(oracle);
        self.s_btc_token.write(btc_token);
        self.s_usdc_token.write(usdc_token);
        self.s_owner.write(owner);
    }

    #[abi(embed_v0)]
    impl AdapterImpl of super::super::interfaces::IJediSwapAdapter<ContractState> {
        /// Mock swap: USDC → BTC using oracle price
        fn swap_usdc_to_btc(
            ref self: ContractState, amount_in: u256, min_out: u256,
        ) -> u256 {
            let caller = get_caller_address();
            let self_addr = get_contract_address();
            let usdc_addr = self.s_usdc_token.read();
            let btc_addr = self.s_btc_token.read();

            // 1. Pull USDC from caller (vault)
            let usdc = IERC20Dispatcher { contract_address: usdc_addr };
            usdc.transfer_from(caller, self_addr, amount_in);

            // 2. Calculate BTC output: btc = usdc × 1e10 / price_e8
            let oracle = IMockPriceOracleDispatcher { contract_address: self.s_oracle.read() };
            let price = oracle.get_price_e8();
            assert(price > 0, 'Oracle price is zero');
            let btc_out = amount_in * PRICE_SCALE / price;
            assert(btc_out >= min_out, 'Slippage exceeded');

            // 3. Mint BTC to caller (mock tokens have public mint)
            let btc_mint = IMintableDispatcher { contract_address: btc_addr };
            btc_mint.mint(caller, btc_out);

            self.emit(SwapExecuted {
                sender: caller,
                token_in: usdc_addr,
                token_out: btc_addr,
                amount_in,
                amount_out: btc_out,
            });

            btc_out
        }

        /// Mock swap: BTC → USDC using oracle price
        fn swap_btc_to_usdc(
            ref self: ContractState, amount_in: u256, min_out: u256,
        ) -> u256 {
            let caller = get_caller_address();
            let self_addr = get_contract_address();
            let btc_addr = self.s_btc_token.read();
            let usdc_addr = self.s_usdc_token.read();

            // 1. Pull BTC from caller (vault)
            let btc = IERC20Dispatcher { contract_address: btc_addr };
            btc.transfer_from(caller, self_addr, amount_in);

            // 2. Calculate USDC output: usdc = btc × price_e8 / 1e10
            let oracle = IMockPriceOracleDispatcher { contract_address: self.s_oracle.read() };
            let price = oracle.get_price_e8();
            assert(price > 0, 'Oracle price is zero');
            let usdc_out = amount_in * price / PRICE_SCALE;
            assert(usdc_out >= min_out, 'Slippage exceeded');

            // 3. Mint USDC to caller (mock tokens have public mint)
            let usdc_mint = IMintableDispatcher { contract_address: usdc_addr };
            usdc_mint.mint(caller, usdc_out);

            self.emit(SwapExecuted {
                sender: caller,
                token_in: btc_addr,
                token_out: usdc_addr,
                amount_in,
                amount_out: usdc_out,
            });

            usdc_out
        }
    }
}
