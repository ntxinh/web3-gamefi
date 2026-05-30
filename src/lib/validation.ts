import { z } from "zod";
import { keccak256, toHex } from "viem";

export const gameTypeSchema = z.enum(["ecard", "rps"]);
export const addressSchema = z.string().regex(/^0x[0-9a-fA-F]{40}$/).transform((s) => s.toLowerCase());

export const createMatchSchema = z.object({
  gameType: gameTypeSchema,
  creator: addressSchema,
  stakeWei: z.string().regex(/^\d+$/),           // decimal string of wei
  txCreate: z.string().regex(/^0x[0-9a-fA-F]{64}$/),
});

export const moveSchema = z.object({
  player: addressSchema,
  pick: z.string().min(1).max(16),
});

// deterministic 0x bytes32 match id from a uuid
export function matchIdFromUuid(uuid: string): `0x${string}` {
  return keccak256(toHex(uuid));
}
