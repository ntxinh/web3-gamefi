import { NextRequest, NextResponse } from "next/server";
import { eq, or, desc } from "drizzle-orm";
import { db } from "@/db/client";
import { matches, elo } from "@/db/schema";
import { addressSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const me = addressSchema.parse(req.nextUrl.searchParams.get("viewer"));
  const myMatches = await db.select().from(matches)
    .where(or(eq(matches.creator, me), eq(matches.opponent, me)))
    .orderBy(desc(matches.createdAt)).limit(50);
  const myElo = await db.select().from(elo).where(eq(elo.wallet, me));
  return NextResponse.json({
    matches: myMatches.map((m) => ({ ...m, stakeWei: m.stakeWei.toString() })),
    elo: myElo,
  });
}
