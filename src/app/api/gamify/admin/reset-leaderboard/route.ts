// @ts-nocheck
import { NextResponse } from "next/server";
import { ensureGamifyTables, resetAcademicLeaderboard, xpLeaderboard } from "@/lib/gamify";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
async function guardAdmin(req, body) {
  var adminId = body && body.adminId || new URL(req.url).searchParams.get("adminId") || "";
  return isAdmin(adminId);
}
export async function POST(req) {
  try {
    var body = await req.json().catch(() => ({}));
    if (!await guardAdmin(req, body)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureGamifyTables();
    var result = await resetAcademicLeaderboard();
    return NextResponse.json({ ok: true, frozen: result.frozen });
  } catch (error) {
    console.error("gamify reset-leaderboard error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062A\u0635\u0641\u064A\u0631" }, { status: 500 });
  }
}
export async function GET(req) {
  try {
    if (!await guardAdmin(req)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureGamifyTables();
    var academic = [];
    try {
      academic = await db.$queryRawUnsafe(
        "SELECT s.name, s.grade, COALESCE(SUM(pl.points), 0) AS totalPoints FROM PointsLedger pl INNER JOIN Student s ON s.id = pl.studentId WHERE s.status IN ('approved','paid') AND COALESCE(pl.preReset, 0) = 0 GROUP BY s.id, s.name, s.grade HAVING totalPoints > 0 ORDER BY totalPoints DESC LIMIT 10"
      ) || [];
    } catch (e) {
      academic = [];
    }
    var xp = await xpLeaderboard(10);
    return NextResponse.json({ academic, xp });
  } catch (error) {
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0644\u0648\u062D\u0629" }, { status: 500 });
  }
}
