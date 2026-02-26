/// MockPriceOracle – deterministic price feed for demo
/// Owner calls set_price_e8 to simulate market moves.
/// price_e8 = BTC price in USDC × 1e8  (e.g. $62 000 → 6_200_000_000_000)
#[starknet::contract]
mod MockPriceOracle {
    use starknet::ContractAddress;
    use starknet::get_caller_address;
    use starknet::storage::StoragePointerReadAccess;
    use starknet::storage::StoragePointerWriteAccess;

    #[storage]
    struct Storage {
        s_price_e8: u256,
        s_owner: ContractAddress,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        PriceUpdated: PriceUpdated,
    }

    #[derive(Drop, starknet::Event)]
    struct PriceUpdated {
        old_price: u256,
        new_price: u256,
    }

    #[constructor]
    fn constructor(ref self: ContractState, owner: ContractAddress, initial_price_e8: u256) {
        self.s_owner.write(owner);
        self.s_price_e8.write(initial_price_e8);
    }

    #[abi(embed_v0)]
    impl OracleImpl of super::super::interfaces::IMockPriceOracle<ContractState> {
        fn get_price_e8(self: @ContractState) -> u256 {
            self.s_price_e8.read()
        }

        fn set_price_e8(ref self: ContractState, new_price: u256) {
            // Public for Sepolia testnet / hackathon demo
            let old = self.s_price_e8.read();
            self.s_price_e8.write(new_price);
            self.emit(PriceUpdated { old_price: old, new_price });
        }
    }
}
