import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { matches, matchState, players } from "@/db/schema";
import { engineFor } from "@/lib/games/registry";
import { addressSchema } from "@/lib/validation";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { opponent } = await req.json();
  const opp = addressSchema.parse(opponent);
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || m.status !== "open") return NextResponse.json({ error: "bad state" }, { status: 400 });

  const engine = engineFor(m.gameType);
  const state = engine.init(id);                  // seed = match id
  await db.insert(players).values({ wallet: opp }).onConflictDoNothing();
  await db.update(matches).set({ opponent: opp, status: "in_progress", updatedAt: new Date() }).where(eq(matches.id, id));
  await db.insert(matchState).values({ matchId: id, state }).onConflictDoUpdate({ target: matchState.matchId, set: { state } });
  return NextResponse.json({ ok: true });
}
