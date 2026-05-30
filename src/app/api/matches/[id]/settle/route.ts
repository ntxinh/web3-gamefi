import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { matches } from "@/db/schema";
import { addressSchema } from "@/lib/validation";
import { settleAndRecord } from "@/lib/settle";

// Internal: forfeit/timeout resolution. Guarded by CRON_SECRET header.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (req.headers.get("x-cron-secret") !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const { winner } = await req.json();
  const w = addressSchema.parse(winner);
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || m.status !== "in_progress") return NextResponse.json({ error: "bad state" }, { status: 400 });
  if (w !== m.creator && w !== m.opponent) return NextResponse.json({ error: "bad winner" }, { status: 400 });
  await settleAndRecord(m, w);
  return NextResponse.json({ ok: true });
}
