// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @notice Testnet constants, verified on 2026-11-22 (TECH_SPEC §2, T-01). Never mix with mainnet values.
library Constants {
    uint256 internal constant LASNA = 5318007;
    uint256 internal constant ETH_SEPOLIA = 11155111;
    uint256 internal constant BASE_SEPOLIA = 84532;
    uint256 internal constant UNI_SEPOLIA = 1301;

    address internal constant SYSTEM = 0x8888888888888888888888888888888888888888;
    address internal constant CALLBACK_PROXY_BASE_SEPOLIA = 0x476F44b11F5C942c58f4c8E3d0300E5710743585;

    address internal constant USDC_ETH_SEPOLIA = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    address internal constant USDC_BASE_SEPOLIA = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;
    address internal constant USDC_UNI_SEPOLIA = 0x31d0220469e10c4E71834a79b1f276d740d3768F;
}
