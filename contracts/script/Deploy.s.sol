// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {ECardEscrow} from "../src/ECardEscrow.sol";
import {RewardToken} from "../src/RewardToken.sol";
import {MerkleDistributor} from "../src/MerkleDistributor.sol";

contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("ORACLE_PRIVATE_KEY");
        address oracle = vm.addr(pk);
        address feeRecipient = vm.envAddress("FEE_RECIPIENT");
        vm.startBroadcast(pk);
        ECardEscrow escrow = new ECardEscrow(oracle, feeRecipient);
        RewardToken token = new RewardToken();
        MerkleDistributor dist = new MerkleDistributor(token);
        vm.stopBroadcast();
        console.log("ESCROW", address(escrow));
        console.log("TOKEN", address(token));
        console.log("DISTRIBUTOR", address(dist));
    }
}
