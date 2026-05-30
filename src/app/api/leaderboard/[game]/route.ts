import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { elo } from "@/db/schema";
import { gameTypeSchema } from "@/lib/validation";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  const g = gameTypeSchema.parse(game);
  const rows = await db.select().from(elo).where(eq(elo.gameType, g)).orderBy(desc(elo.rating)).limit(50);
  return NextResponse.json(rows);
}
