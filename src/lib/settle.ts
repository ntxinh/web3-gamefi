import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { matches, elo } from "@/db/schema";
import { settleMatch } from "./oracle";
import { updateElo } from "./elo";

type MatchRow = typeof matches.$inferSelect;

export async function settleAndRecord(m: MatchRow, winner: string) {
  if (m.status === "settled" || m.status === "refunded") return;
  const loser = winner === m.creator ? m.opponent! : m.creator;

  // On-chain payout only for real staked PvP (not bot, stake>0)
  let txHash: string | null = null;
  if (!m.isBot && m.stakeWei > 0n) {
    txHash = await settleMatch(m.id as `0x${string}`, winner as `0x${string}`);
  }

  await db.update(matches).set({
    status: "settled", winner, txSettle: txHash, updatedAt: new Date(),
  }).where(eq(matches.id, m.id));

  // ELO only for real PvP (exclude bot)
  if (!m.isBot) {
    const ratings = await db.select().from(elo).where(eq(elo.gameType, m.gameType));
    const get = (w: string) => ratings.find((r) => r.wallet === w)?.rating ?? 1200;
    const [nw, nl] = updateElo(get(winner), get(loser));
    for (const [wallet, rating] of [[winner, nw], [loser, nl]] as const) {
      await db.insert(elo).values({ wallet, gameType: m.gameType, rating })
        .onConflictDoUpdate({ target: [elo.wallet, elo.gameType], set: { rating, updatedAt: new Date() } });
    }
  }
}
