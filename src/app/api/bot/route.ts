import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { matches, matchState, players } from "@/db/schema";
import { engineFor } from "@/lib/games/registry";
import { gameTypeSchema, addressSchema, matchIdFromUuid } from "@/lib/validation";
import { botMove } from "@/lib/bot";

const BOT = "0x000000000000000000000000000000000000b0t".toLowerCase();

// POST { gameType, player }  -> create a free bot match (stake 0, no chain)
export async function POST(req: NextRequest) {
  const body = await req.json();
  const gameType = gameTypeSchema.parse(body.gameType);
  const player = addressSchema.parse(body.player);
  const id = matchIdFromUuid(crypto.randomUUID());
  const engine = engineFor(gameType);
  const state = engine.init(id);
  await db.insert(players).values({ wallet: player }).onConflictDoNothing();
  await db.insert(matches).values({
    id, gameType, creator: player, opponent: BOT, stakeWei: 0n,
    status: "in_progress", isBot: true,
  });
  await db.insert(matchState).values({ matchId: id, state });
  return NextResponse.json({ id });
}

// PATCH { id }  -> let the bot make its pending move(s) for the current turn
export async function PATCH(req: NextRequest) {
  const { id } = await req.json();
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || !m.isBot || m.status !== "in_progress") {
    return NextResponse.json({ error: "bad state" }, { status: 400 });
  }
  const [st] = await db.select().from(matchState).where(eq(matchState.matchId, id));
  const engine = engineFor(m.gameType);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let state: any = st!.state;
  if (engine.awaitingMove(state).includes("opponent")) {
    const view = engine.serializeStateFor(state, "opponent");
    state = engine.applyMove(state, "opponent", botMove(m.gameType, view));
  }
  await db.update(matchState).set({ state, updatedAt: new Date() }).where(eq(matchState.matchId, id));
  if (engine.isOver(state)) {
    await db.update(matches).set({ status: "settled", winner: engine.winner(state) === "creator" ? m.creator : BOT, updatedAt: new Date() }).where(eq(matches.id, id));
  }
  return NextResponse.json({ ok: true });
}
