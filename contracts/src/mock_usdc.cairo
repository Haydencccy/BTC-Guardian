/// MockUSDC – ERC-20 token with public mint (6 decimals, testnet only)
#[starknet::contract]
mod MockUSDC {
    use starknet::ContractAddress;
    use starknet::get_caller_address;
    use starknet::contract_address_const;
    use starknet::storage::Map;
    use starknet::storage::StoragePointerReadAccess;
    use starknet::storage::StoragePointerWriteAccess;
    use starknet::storage::StorageMapReadAccess;
    use starknet::storage::StorageMapWriteAccess;

    // ── Storage ──────────────────────────────────────────────
    #[storage]
    struct Storage {
        s_name: felt252,
        s_symbol: felt252,
        s_decimals: u8,
        s_total_supply: u256,
        s_balances: Map<ContractAddress, u256>,
        s_allowances: Map<(ContractAddress, ContractAddress), u256>,
        s_owner: ContractAddress,
    }

    // ── Events ───────────────────────────────────────────────
    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        Transfer: Transfer,
        Approval: Approval,
    }

    #[derive(Drop, starknet::Event)]
    struct Transfer {
        #[key]
        from: ContractAddress,
        #[key]
        to: ContractAddress,
        value: u256,
    }

    #[derive(Drop, starknet::Event)]
    struct Approval {
        #[key]
        owner: ContractAddress,
        #[key]
        spender: ContractAddress,
        value: u256,
    }

    // ── Constructor ──────────────────────────────────────────
    #[constructor]
    fn constructor(ref self: ContractState, owner: ContractAddress) {
        self.s_name.write('MockUSDC');
        self.s_symbol.write('mUSDC');
        self.s_decimals.write(6);
        self.s_owner.write(owner);
    }

    // ── ERC-20 Implementation ────────────────────────────────
    #[abi(embed_v0)]
    impl ERC20Impl of super::super::interfaces::IERC20<ContractState> {
        fn name(self: @ContractState) -> felt252 {
            self.s_name.read()
        }
        fn symbol(self: @ContractState) -> felt252 {
            self.s_symbol.read()
        }
        fn decimals(self: @ContractState) -> u8 {
            self.s_decimals.read()
        }
        fn total_supply(self: @ContractState) -> u256 {
            self.s_total_supply.read()
        }
        fn balance_of(self: @ContractState, account: ContractAddress) -> u256 {
            self.s_balances.read(account)
        }
        fn allowance(
            self: @ContractState, owner: ContractAddress, spender: ContractAddress,
        ) -> u256 {
            self.s_allowances.read((owner, spender))
        }
        fn transfer(ref self: ContractState, recipient: ContractAddress, amount: u256) -> bool {
            let sender = get_caller_address();
            InternalImpl::_transfer(ref self, sender, recipient, amount);
            true
        }
        fn transfer_from(
            ref self: ContractState,
            sender: ContractAddress,
            recipient: ContractAddress,
            amount: u256,
        ) -> bool {
            let caller = get_caller_address();
            let current_allowance = self.s_allowances.read((sender, caller));
            assert(current_allowance >= amount, 'ERC20: insufficient allowance');
            self.s_allowances.write((sender, caller), current_allowance - amount);
            InternalImpl::_transfer(ref self, sender, recipient, amount);
            true
        }
        fn approve(ref self: ContractState, spender: ContractAddress, amount: u256) -> bool {
            let owner = get_caller_address();
            self.s_allowances.write((owner, spender), amount);
            self.emit(Approval { owner, spender, value: amount });
            true
        }
    }

    // ── camelCase compatibility (Argent X / wallets) ─────────
    #[abi(embed_v0)]
    impl ERC20CamelImpl of super::super::interfaces::IERC20Camel<ContractState> {
        fn totalSupply(self: @ContractState) -> u256 {
            self.s_total_supply.read()
        }
        fn balanceOf(self: @ContractState, account: ContractAddress) -> u256 {
            self.s_balances.read(account)
        }
        fn transferFrom(
            ref self: ContractState,
            sender: ContractAddress,
            recipient: ContractAddress,
            amount: u256,
        ) -> bool {
            let caller = get_caller_address();
            let current_allowance = self.s_allowances.read((sender, caller));
            assert(current_allowance >= amount, 'ERC20: insufficient allowance');
            self.s_allowances.write((sender, caller), current_allowance - amount);
            InternalImpl::_transfer(ref self, sender, recipient, amount);
            true
        }
    }

    // ── Mintable Implementation ──────────────────────────────
    #[abi(embed_v0)]
    impl MintableImpl of super::super::interfaces::IMintable<ContractState> {
        fn mint(ref self: ContractState, to: ContractAddress, amount: u256) {
            // Public mint for Sepolia testnet / hackathon demo
            self.s_balances.write(to, self.s_balances.read(to) + amount);
            self.s_total_supply.write(self.s_total_supply.read() + amount);
            self.emit(Transfer { from: contract_address_const::<0>(), to, value: amount });
        }
    }

    // ── Internal helpers ─────────────────────────────────────
    #[generate_trait]
    impl InternalImpl of InternalTrait {
        fn _transfer(
            ref self: ContractState,
            from: ContractAddress,
            to: ContractAddress,
            amount: u256,
        ) {
            let from_balance = self.s_balances.read(from);
            assert(from_balance >= amount, 'ERC20: insufficient balance');
            self.s_balances.write(from, from_balance - amount);
            self.s_balances.write(to, self.s_balances.read(to) + amount);
            self.emit(Transfer { from, to, value: amount });
        }
    }
}
