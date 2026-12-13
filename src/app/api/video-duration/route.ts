import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureVideoTable } from "@/lib/video-guard-server";
export const dynamic = "force-dynamic";
export async function POST(request) {
  try {
    await ensureVideoTable();
    const body = await request.json().catch(function() {
      return null;
    });
    const videoId = String(body && body.videoId || "").trim();
    const durationSec = Math.round(Number(body && body.durationSec || 0));
    if (!videoId || !isFinite(durationSec) || durationSec < 5 || durationSec > 36e3) {
      return NextResponse.json({ ok: false, error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629 \u0623\u0648 \u0645\u062F\u0629 \u063A\u064A\u0631 \u0645\u0646\u0637\u0642\u064A\u0629" }, { status: 400 });
    }
    const r = await db.video.updateMany({
      where: { id: videoId, durationSec: { lt: durationSec } },
      data: { durationSec }
    });
    return NextResponse.json({ ok: true, updated: r.count });
  } catch (e) {
    console.error("video-duration POST error:", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
