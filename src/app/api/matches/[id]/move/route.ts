import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { matches, matchState, moves } from "@/db/schema";
import { engineFor } from "@/lib/games/registry";
import { moveSchema } from "@/lib/validation";
import { settleAndRecord } from "@/lib/settle";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = moveSchema.parse(await req.json());
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || m.status !== "in_progress") return NextResponse.json({ error: "bad state" }, { status: 400 });

  const slot = body.player === m.creator ? "creator" : body.player === m.opponent ? "opponent" : null;
  if (!slot) return NextResponse.json({ error: "not a participant" }, { status: 403 });
  if (!m.opponent) return NextResponse.json({ error: "match has no opponent" }, { status: 400 });

  const [st] = await db.select().from(matchState).where(eq(matchState.matchId, id));
  const engine = engineFor(m.gameType);
  let next: any;
  try {
    next = engine.applyMove(st!.state, slot, body.pick);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }

  await db.insert(moves).values({
    id: crypto.randomUUID(), matchId: id, player: body.player,
    round: (st!.state as any).round ?? (st!.state as any).current ?? 0, pick: body.pick,
  });
  await db.update(matchState).set({ state: next, updatedAt: new Date() }).where(eq(matchState.matchId, id));

  if (engine.isOver(next)) {
    const slotWinner = engine.winner(next)!;
    const winnerAddr = slotWinner === "creator" ? m.creator : m.opponent!;
    await settleAndRecord(m, winnerAddr);
  }
  return NextResponse.json({ ok: true });
}
