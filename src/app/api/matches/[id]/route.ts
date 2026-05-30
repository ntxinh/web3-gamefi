import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { matches, matchState } from "@/db/schema";
import { engineFor } from "@/lib/games/registry";
import { addressSchema } from "@/lib/validation";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = addressSchema.parse(req.nextUrl.searchParams.get("viewer"));
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m) return NextResponse.json({ error: "not found" }, { status: 404 });

  const slot = viewer === m.creator ? "creator" : viewer === m.opponent ? "opponent" : null;
  const base = {
    id: m.id, gameType: m.gameType, status: m.status, creator: m.creator,
    opponent: m.opponent, stakeWei: m.stakeWei.toString(), winner: m.winner, isBot: m.isBot,
  };
  if (m.status === "open" || !slot) return NextResponse.json({ ...base, view: null });

  const [st] = await db.select().from(matchState).where(eq(matchState.matchId, id));
  if (!st) return NextResponse.json({ ...base, view: null });
  const engine = engineFor(m.gameType);
  return NextResponse.json({ ...base, view: engine.serializeStateFor(st.state, slot) });
}
