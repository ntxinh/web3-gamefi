import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { rewardClaims } from "@/db/schema";
import { buildTree, proofFor } from "@/lib/merkle";
import { gameTypeSchema, addressSchema } from "@/lib/validation";

export async function GET(req: NextRequest, { params }: { params: Promise<{ game: string; week: string }> }) {
  const { game, week } = await params;
  const g = gameTypeSchema.parse(game);
  const w = Number(week);
  const viewer = addressSchema.parse(req.nextUrl.searchParams.get("viewer"));

  const rows = await db.select().from(rewardClaims)
    .where(and(eq(rewardClaims.gameType, g), eq(rewardClaims.week, w)));
  if (rows.length === 0) return NextResponse.json({ eligible: false });

  const tree = buildTree(rows.map((r) => ({ index: r.idx, account: r.wallet as `0x${string}`, amount: r.amount })));
  const p = proofFor(tree, viewer as `0x${string}`);
  if (!p) return NextResponse.json({ eligible: false });
  return NextResponse.json({ eligible: true, ...p });
}
