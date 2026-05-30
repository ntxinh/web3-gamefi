import "server-only";
import { createWalletClient, createPublicClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import { ESCROW_ABI, ESCROW_ADDRESS, DISTRIBUTOR_ABI, DISTRIBUTOR_ADDRESS } from "./contracts";

function getWalletClient() {
  const account = privateKeyToAccount(process.env.ORACLE_PRIVATE_KEY as `0x${string}`);
  const transport = http(process.env.NEXT_PUBLIC_RPC_URL);
  return createWalletClient({ account, chain: sepolia, transport });
}

export function getPublicClient() {
  const transport = http(process.env.NEXT_PUBLIC_RPC_URL);
  return createPublicClient({ chain: sepolia, transport });
}

export async function settleMatch(matchId: `0x${string}`, winner: `0x${string}`) {
  const wallet = getWalletClient();
  return wallet.writeContract({
    address: ESCROW_ADDRESS,
    abi: ESCROW_ABI,
    functionName: "settleMatch",
    args: [matchId, winner],
  });
}

export async function setRewardRoot(gameTypeId: number, week: number, root: `0x${string}`) {
  const wallet = getWalletClient();
  return wallet.writeContract({
    address: DISTRIBUTOR_ADDRESS,
    abi: DISTRIBUTOR_ABI,
    functionName: "setRoot",
    args: [gameTypeId, week, root],
  });
}
