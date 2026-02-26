use starknet::ContractAddress;

// ────────────────────────────────────────────────────────────────
// ERC-20 minimal interface
// ────────────────────────────────────────────────────────────────
#[starknet::interface]
pub trait IERC20<TContractState> {
    fn name(self: @TContractState) -> felt252;
    fn symbol(self: @TContractState) -> felt252;
    fn decimals(self: @TContractState) -> u8;
    fn total_supply(self: @TContractState) -> u256;
    fn balance_of(self: @TContractState, account: ContractAddress) -> u256;
    fn allowance(self: @TContractState, owner: ContractAddress, spender: ContractAddress) -> u256;
    fn transfer(ref self: TContractState, recipient: ContractAddress, amount: u256) -> bool;
    fn transfer_from(
        ref self: TContractState,
        sender: ContractAddress,
        recipient: ContractAddress,
        amount: u256,
    ) -> bool;
    fn approve(ref self: TContractState, spender: ContractAddress, amount: u256) -> bool;
}

// ────────────────────────────────────────────────────────────────
// ERC-20 camelCase compatibility (for Argent X / wallet display)
// ────────────────────────────────────────────────────────────────
#[starknet::interface]
pub trait IERC20Camel<TContractState> {
    fn totalSupply(self: @TContractState) -> u256;
    fn balanceOf(self: @TContractState, account: ContractAddress) -> u256;
    fn transferFrom(
        ref self: TContractState,
        sender: ContractAddress,
        recipient: ContractAddress,
        amount: u256,
    ) -> bool;
}

// ────────────────────────────────────────────────────────────────
// Mintable extension (owner-only)
// ────────────────────────────────────────────────────────────────
#[starknet::interface]
pub trait IMintable<TContractState> {
    fn mint(ref self: TContractState, to: ContractAddress, amount: u256);
}

// ────────────────────────────────────────────────────────────────
// Mock Price Oracle
// ────────────────────────────────────────────────────────────────
#[starknet::interface]
pub trait IMockPriceOracle<TContractState> {
    fn get_price_e8(self: @TContractState) -> u256;
    fn set_price_e8(ref self: TContractState, new_price: u256);
}

// ────────────────────────────────────────────────────────────────
// JediSwap Adapter
// ────────────────────────────────────────────────────────────────
#[starknet::interface]
pub trait IJediSwapAdapter<TContractState> {
    fn swap_usdc_to_btc(ref self: TContractState, amount_in: u256, min_out: u256) -> u256;
    fn swap_btc_to_usdc(ref self: TContractState, amount_in: u256, min_out: u256) -> u256;
}

// ────────────────────────────────────────────────────────────────
// Guardian Vault
// ────────────────────────────────────────────────────────────────
#[starknet::interface]
pub trait IGuardianVault<TContractState> {
    fn open_position(ref self: TContractState, profile: u8, deposit_btc: u256);
    fn loop_once(ref self: TContractState);
    fn get_health(self: @TContractState, user: ContractAddress) -> (u256, u256, u256);
    fn get_position(self: @TContractState, user: ContractAddress) -> (u256, u256, u8, bool);
    fn get_profile_params(self: @TContractState, profile: u8) -> (u256, u256);
    fn maybe_defend(ref self: TContractState);
    fn safe_exit(ref self: TContractState);
}

// ────────────────────────────────────────────────────────────────
// JediSwap V2 Router — matches official Sepolia ABI exactly
// Swap Router: 0x03c8e56d7f6afccb775160f1ae3b69e3db31b443e544e56bd845d8b3b3a87a21
// ────────────────────────────────────────────────────────────────
#[derive(Drop, Serde)]
pub struct ExactInputSingleParams {
    pub token_in: ContractAddress,
    pub token_out: ContractAddress,
    pub fee: u32,
    pub recipient: ContractAddress,
    pub deadline: u64,
    pub amount_in: u256,
    pub amount_out_minimum: u256,
    pub sqrt_price_limit_X96: u256,
}

#[starknet::interface]
pub trait IJediSwapV2Router<TContractState> {
    fn exact_input_single(
        ref self: TContractState,
        params: ExactInputSingleParams,
    ) -> u256;
}
