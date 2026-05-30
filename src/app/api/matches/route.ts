import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { matches, players } from "@/db/schema";
import { createMatchSchema, gameTypeSchema, matchIdFromUuid } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const game = gameTypeSchema.parse(req.nextUrl.searchParams.get("game"));
  const rows = await db.select().from(matches)
    .where(and(eq(matches.gameType, game), eq(matches.status, "open")));
  return NextResponse.json(rows.map((r) => ({ ...r, stakeWei: r.stakeWei.toString() })));
}

export async function POST(req: NextRequest) {
  const body = createMatchSchema.parse(await req.json());
  const uuid = crypto.randomUUID();
  const id = matchIdFromUuid(uuid);
  await db.insert(players).values({ wallet: body.creator }).onConflictDoNothing();
  await db.insert(matches).values({
    id,
    gameType: body.gameType,
    creator: body.creator,
    stakeWei: BigInt(body.stakeWei),
    status: "open",
    txCreate: body.txCreate,
  });
  return NextResponse.json({ id });
}
