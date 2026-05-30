import escrowArtifact from "./abis/ECardEscrow.json";
import tokenArtifact from "./abis/RewardToken.json";
import distArtifact from "./abis/MerkleDistributor.json";

export const ESCROW_ABI = escrowArtifact.abi;
export const TOKEN_ABI = tokenArtifact.abi;
export const DISTRIBUTOR_ABI = distArtifact.abi;

export const ESCROW_ADDRESS = process.env.NEXT_PUBLIC_ESCROW_ADDRESS as `0x${string}`;
export const TOKEN_ADDRESS = process.env.NEXT_PUBLIC_REWARD_TOKEN_ADDRESS as `0x${string}`;
export const DISTRIBUTOR_ADDRESS = process.env.NEXT_PUBLIC_DISTRIBUTOR_ADDRESS as `0x${string}`;

export const GAME_TYPE_ID: Record<"ecard" | "rps", number> = { ecard: 0, rps: 1 };

// top-N rewarded per game per week, and token amounts (wei strings) by rank
export const REWARD_TOP_N = 10;
export const REWARD_AMOUNTS_WEI: string[] = [
  "500000000000000000000", "300000000000000000000", "200000000000000000000",
  "100000000000000000000", "100000000000000000000", "50000000000000000000",
  "50000000000000000000", "50000000000000000000", "25000000000000000000",
  "25000000000000000000",
];
