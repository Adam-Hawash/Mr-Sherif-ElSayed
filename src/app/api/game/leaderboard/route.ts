import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureGameTables, settleOpenBets } from "@/lib/game";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request) {
  try {
    var sp = new URL(request.url).searchParams;
    var meId = String(sp.get("studentId") || "").trim();
    await ensureGameTables();
    await settleOpenBets();
    var rows = await db.$queryRawUnsafe(
      "SELECT s.id, s.name, s.grade, COALESCE(SUM(xpl.amount), 0) AS xp, COALESCE((SELECT currentStreak FROM StreakState ss WHERE ss.studentId = s.id LIMIT 1), 0) AS streak, COALESCE((SELECT COUNT(*) FROM StudentBadge sb WHERE sb.studentId = s.id), 0) AS badgeCount, COALESCE((SELECT equippedCosmetic FROM StreakState ss2 WHERE ss2.studentId = s.id LIMIT 1), '') AS equipped FROM XpLedger xpl INNER JOIN Student s ON s.id = xpl.studentId WHERE s.status IN ('approved', 'paid') GROUP BY s.id, s.name, s.grade HAVING xp > 0 ORDER BY xp DESC, s.name ASC LIMIT 50"
    ) || [];
    var board = (rows || []).map(function(r, idx) {
      return {
        rank: idx + 1,
        id: String(r.id),
        name: String(r.name || "\u0637\u0627\u0644\u0628").trim().replace(/\s+/g, " ") || "\u0637\u0627\u0644\u0628",
        grade: String(r.grade || ""),
        xp: Math.round(Number(r.xp) || 0),
        streak: Number(r.streak) || 0,
        badgeCount: Number(r.badgeCount) || 0,
        equipped: String(r.equipped || "")
      };
    });
    var meRank = null;
    if (meId) {
      var inBoard = board.find(function(b) {
        return b.id === meId;
      });
      if (inBoard) {
        meRank = { rank: inBoard.rank, xp: inBoard.xp };
      } else {
        try {
          var meRows = await db.$queryRawUnsafe(
            "SELECT COALESCE(SUM(xpl.amount), 0) AS xp FROM XpLedger xpl WHERE xpl.studentId = ? ",
            meId
          ) || [];
          var myXp = Math.round(Number((meRows[0] || {}).xp) || 0);
          if (myXp > 0) {
            var aheadRows = await db.$queryRawUnsafe(
              "SELECT COUNT(DISTINCT xpl.studentId) AS c FROM XpLedger xpl INNER JOIN Student s ON s.id = xpl.studentId WHERE s.status IN ('approved', 'paid') GROUP BY xpl.studentId HAVING COALESCE(SUM(xpl.amount), 0) > ? ",
              myXp
            ) || [];
            meRank = { rank: (aheadRows || []).length + 1, xp: myXp };
          }
        } catch (e) {
          console.error("me rank error:", e);
        }
      }
    }
    return NextResponse.json({ leaderboard: board, me: meRank });
  } catch (error) {
    console.error("game leaderboard error:", error);
    return NextResponse.json({ leaderboard: [], me: null });
  }
}
