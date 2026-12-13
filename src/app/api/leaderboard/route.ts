// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncLedger } from "@/lib/points-ledger";
import { getLastLeaderboardReset } from "@/lib/gamify";
var CACHE_TTL_MS = 6e4;
var cachedAt = 0;
var cachedRows = null;
var cachedResetAt = null;
export async function GET() {
  try {
    var lastReset = await getLastLeaderboardReset();
    if (cachedRows && lastReset === cachedResetAt && Date.now() - cachedAt < CACHE_TTL_MS) {
      return NextResponse.json({ leaderboard: cachedRows });
    }
  } catch (e) {
  }
  try {
    await syncLedger();
    var rows = await db.$queryRawUnsafe(
      "SELECT s.id, s.name, s.grade, COALESCE(SUM(pl.points), 0) AS totalPoints FROM PointsLedger pl INNER JOIN Student s ON s.id = pl.studentId WHERE s.status IN ('approved', 'paid') AND COALESCE(pl.preReset, 0) = 0 GROUP BY s.id, s.name, s.grade HAVING totalPoints > 0 ORDER BY totalPoints DESC, s.name ASC LIMIT 3"
    ) || [];
    var leaderboard = (rows || []).map(function(r) {
      var displayName = String(r.name || "\u0637\u0627\u0644\u0628").trim().replace(/\s+/g, " ") || "\u0637\u0627\u0644\u0628";
      var total = Number(r.totalPoints) || 0;
      var totalClean = Math.round(total * 10) / 10;
      if (totalClean % 1 === 0) totalClean = Math.round(totalClean);
      return {
        name: displayName,
        grade: String(r.grade || ""),
        totalPoints: totalClean
      };
    });
    cachedRows = leaderboard;
    cachedAt = Date.now();
    try {
      cachedResetAt = await getLastLeaderboardReset();
    } catch (e) {
      cachedResetAt = null;
    }
    return NextResponse.json({ leaderboard });
  } catch (error) {
    console.error("Leaderboard error:", error);
    return NextResponse.json({ leaderboard: [] });
  }
}
