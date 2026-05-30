import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { elo, rewardEpochs, rewardClaims } from "@/db/schema";
import { buildTree } from "@/lib/merkle";
import { setRewardRoot } from "@/lib/oracle";
import { GAME_TYPE_ID, REWARD_TOP_N, REWARD_AMOUNTS_WEI } from "@/lib/contracts";

// current ISO week number (UTC)
function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((t.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
}

export async function POST(req: NextRequest) {
  if (req.headers.get("x-cron-secret") !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const week = isoWeek(new Date());
  const out: Record<string, string> = {};

  for (const game of ["ecard", "rps"] as const) {
    const existing = await db.select().from(rewardEpochs)
      .where(eq(rewardEpochs.gameType, game));
    if (existing.some((e) => e.week === week)) continue;     // idempotent

    const top = await db.select().from(elo)
      .where(eq(elo.gameType, game)).orderBy(desc(elo.rating)).limit(REWARD_TOP_N);
    if (top.length === 0) continue;

    const leaves = top.map((row, i) => ({
      index: i, account: row.wallet as `0x${string}`,
      amount: REWARD_AMOUNTS_WEI[i] ?? REWARD_AMOUNTS_WEI[REWARD_AMOUNTS_WEI.length - 1],
    }));
    const tree = buildTree(leaves);
    const root = tree.root as `0x${string}`;

    await db.insert(rewardEpochs).values({
      gameType: game, week, merkleRoot: root,
      totalPool: leaves.reduce((s, l) => s + BigInt(l.amount), 0n).toString(),
    });
    for (const l of leaves) {
      await db.insert(rewardClaims).values({
        gameType: game, week, idx: l.index, wallet: l.account, amount: l.amount,
      });
    }
    await setRewardRoot(GAME_TYPE_ID[game], week, root);
    out[game] = root;
  }
  return NextResponse.json({ week, roots: out });
}
