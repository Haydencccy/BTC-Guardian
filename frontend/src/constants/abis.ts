import type { Abi } from 'starknet';

/* ─────────────────────────────────────────────────────────────
 * Simplified ABIs for starknet.js Contract class.
 * Only the functions the UI actually calls are listed.
 * ───────────────────────────────────────────────────────────── */

export const ERC20_ABI: Abi = [
  {
    type: 'function',
    name: 'balance_of',
    inputs: [{ name: 'account', type: 'core::starknet::contract_address::ContractAddress' }],
    outputs: [{ type: 'core::integer::u256' }],
    state_mutability: 'view',
  },
  {
    type: 'function',
    name: 'allowance',
    inputs: [
      { name: 'owner', type: 'core::starknet::contract_address::ContractAddress' },
      { name: 'spender', type: 'core::starknet::contract_address::ContractAddress' },
    ],
    outputs: [{ type: 'core::integer::u256' }],
    state_mutability: 'view',
  },
  {
    type: 'function',
    name: 'approve',
    inputs: [
      { name: 'spender', type: 'core::starknet::contract_address::ContractAddress' },
      { name: 'amount', type: 'core::integer::u256' },
    ],
    outputs: [{ type: 'core::bool' }],
    state_mutability: 'external',
  },
  {
    type: 'function',
    name: 'transfer',
    inputs: [
      { name: 'recipient', type: 'core::starknet::contract_address::ContractAddress' },
      { name: 'amount', type: 'core::integer::u256' },
    ],
    outputs: [{ type: 'core::bool' }],
    state_mutability: 'external',
  },
  {
    type: 'function',
    name: 'decimals',
    inputs: [],
    outputs: [{ type: 'core::integer::u8' }],
    state_mutability: 'view',
  },
];

export const VAULT_ABI: Abi = [
  {
    type: 'function',
    name: 'open_position',
    inputs: [
      { name: 'profile', type: 'core::integer::u8' },
      { name: 'deposit_btc', type: 'core::integer::u256' },
    ],
    outputs: [],
    state_mutability: 'external',
  },
  {
    type: 'function',
    name: 'loop_once',
    inputs: [],
    outputs: [],
    state_mutability: 'external',
  },
  {
    type: 'function',
    name: 'get_health',
    inputs: [{ name: 'user', type: 'core::starknet::contract_address::ContractAddress' }],
    outputs: [
      { type: '(core::integer::u256, core::integer::u256, core::integer::u256)' },
    ],
    state_mutability: 'view',
  },
  {
    type: 'function',
    name: 'get_position',
    inputs: [{ name: 'user', type: 'core::starknet::contract_address::ContractAddress' }],
    outputs: [
      { type: '(core::integer::u256, core::integer::u256, core::integer::u8, core::bool)' },
    ],
    state_mutability: 'view',
  },
  {
    type: 'function',
    name: 'get_profile_params',
    inputs: [{ name: 'profile', type: 'core::integer::u8' }],
    outputs: [
      { type: '(core::integer::u256, core::integer::u256)' },
    ],
    state_mutability: 'view',
  },
  {
    type: 'function',
    name: 'maybe_defend',
    inputs: [],
    outputs: [],
    state_mutability: 'external',
  },
  {
    type: 'function',
    name: 'safe_exit',
    inputs: [],
    outputs: [],
    state_mutability: 'external',
  },
];

export const ORACLE_ABI: Abi = [
  {
    type: 'function',
    name: 'get_price_e8',
    inputs: [],
    outputs: [{ type: 'core::integer::u256' }],
    state_mutability: 'view',
  },
  {
    type: 'function',
    name: 'set_price_e8',
    inputs: [{ name: 'new_price', type: 'core::integer::u256' }],
    outputs: [],
    state_mutability: 'external',
  },
];
