import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  ensureGameTables,
  ensureDailyAssignment,
  getGameConfig,
  getStreakState,
  xpBalance,
  settleOpenBets,
  evaluateBadges,
  BADGE_DEFS,
  cairoDayKey,
  msToCairoMidnight,
  parseDbDate
} from "@/lib/game";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request) {
  try {
    var sp = new URL(request.url).searchParams;
    var studentId = String(sp.get("studentId") || "").trim();
    var grade = String(sp.get("grade") || "").trim();
    if (!studentId) return NextResponse.json({ error: "studentId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    await ensureGameTables();
    if (!grade) {
      try {
        var stRows = await db.$queryRawUnsafe("SELECT grade FROM Student WHERE id = ? LIMIT 1", studentId);
        if (Array.isArray(stRows) && stRows.length > 0) grade = String(stRows[0].grade || "");
      } catch (e) {
      }
    }
    await settleOpenBets(studentId);
    var newBadges = await evaluateBadges(studentId);
    var cfg = await getGameConfig(grade);
    var streak = await getStreakState(studentId);
    var today = await ensureDailyAssignment(studentId, grade);
    var balance = await xpBalance(studentId);
    var ledgerRows = await db.$queryRawUnsafe(
      "SELECT kind, amount, note, createdAt FROM XpLedger WHERE studentId = ? ORDER BY createdAt DESC, rowid DESC LIMIT 12",
      studentId
    );
    var ledger = (ledgerRows || []).map(function(r) {
      return { kind: String(r.kind), amount: Number(r.amount) || 0, note: String(r.note || ""), createdAt: r.createdAt };
    });
    var boxRows = await db.$queryRawUnsafe(
      "SELECT createdAt, rewardType, rewardValue FROM MysteryBoxOpen WHERE studentId = ? ORDER BY createdAt DESC, rowid DESC LIMIT 1",
      studentId
    );
    var lastBoxAt = Array.isArray(boxRows) && boxRows.length > 0 ? String(boxRows[0].createdAt) : null;
    var boxCooldownMs = 0;
    if (lastBoxAt) {
      var lastMs = parseDbDate(lastBoxAt);
      if (isFinite(lastMs)) boxCooldownMs = Math.max(0, 24 * 3600 * 1e3 - (Date.now() - lastMs));
    }
    var boxesOpened = 0;
    try {
      var cntRows = await db.$queryRawUnsafe("SELECT COUNT(*) AS c FROM MysteryBoxOpen WHERE studentId = ?", studentId);
      boxesOpened = Number((cntRows || [{}])[0].c) || 0;
    } catch (e) {
    }
    var badgeRows = await db.$queryRawUnsafe("SELECT code, name, nameEn, description, rarity, icon FROM Badge ORDER BY rarity DESC, code ASC");
    var mineRows = await db.$queryRawUnsafe("SELECT badgeCode, unlockedAt FROM StudentBadge WHERE studentId = ?", studentId);
    var mineMap = {};
    for (var i = 0; i < (mineRows || []).length; i++) mineMap[String(mineRows[i].badgeCode)] = String(mineRows[i].unlockedAt || "");
    var badgeDefs = Array.isArray(badgeRows) && badgeRows.length > 0 ? (badgeRows || []).map(function(r) {
      return { code: String(r.code), name: String(r.name), nameEn: String(r.nameEn || ""), description: String(r.description || ""), rarity: String(r.rarity || "common"), icon: String(r.icon || "Award") };
    }) : BADGE_DEFS;
    var badges = badgeDefs.map(function(b) {
      return { code: b.code, name: b.name, nameEn: b.nameEn, description: b.description, rarity: b.rarity, icon: b.icon, unlocked: !!mineMap[b.code], unlockedAt: mineMap[b.code] || null };
    });
    var betRows = await db.$queryRawUnsafe(
      "SELECT id, targetType, targetId, targetTitle, wageredXp, targetPct, multiplier, status, payout, finalScore, finalMax, settledAt, createdAt FROM XpBet WHERE studentId = ? ORDER BY createdAt DESC LIMIT 20",
      studentId
    );
    var bets = (betRows || []).map(function(r) {
      return {
        id: String(r.id),
        targetType: String(r.targetType),
        targetId: String(r.targetId),
        targetTitle: String(r.targetTitle || ""),
        wageredXp: Number(r.wageredXp) || 0,
        targetPct: Number(r.targetPct) || 70,
        multiplier: Number(r.multiplier) || 2,
        status: String(r.status || "open"),
        payout: Number(r.payout) || 0,
        finalScore: r.finalScore == null ? null : Number(r.finalScore),
        finalMax: r.finalMax == null ? null : Number(r.finalMax),
        settledAt: r.settledAt,
        createdAt: r.createdAt
      };
    });
    return NextResponse.json({
      config: { grade: cfg.grade, cycleDays: cfg.cycleDays, xpPerCorrect: cfg.xpPerCorrect, mysteryEnabled: cfg.mysteryEnabled, bettingEnabled: cfg.bettingEnabled },
      streak,
      today,
      xp: { balance, ledger },
      mysteryBox: { lastOpenedAt: lastBoxAt, cooldownMs: boxCooldownMs, boxesOpened },
      badges,
      newBadges,
      bets,
      betTiers: [{ pct: 50, multiplier: 1.5 }, { pct: 70, multiplier: 2 }, { pct: 90, multiplier: 3 }],
      dayKey: cairoDayKey(),
      msToMidnight: msToCairoMidnight()
    });
  } catch (error) {
    console.error("game state error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0645\u0631\u0643\u0632 \u0627\u0644\u0623\u0644\u0639\u0627\u0628" }, { status: 500 });
  }
}
export async function POST(request) {
  try {
    var body = null;
    try {
      body = await request.json();
    } catch (e) {
    }
    var studentId = String(body && body.studentId || "").trim();
    var action = String(body && body.action || "");
    var key = String(body && body.key || "").trim();
    if (!studentId) return NextResponse.json({ error: "studentId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    if (action !== "equipCosmetic") return NextResponse.json({ error: "\u0623\u0643\u0634\u0646 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641" }, { status: 400 });
    await ensureGameTables();
    var rows = await db.$queryRawUnsafe("SELECT cosmetics FROM StreakState WHERE studentId = ? LIMIT 1", studentId);
    var owned = Array.isArray(rows) && rows.length > 0 ? (function() {
      try {
        var p = JSON.parse(String(rows[0].cosmetics || "[]"));
        return Array.isArray(p) ? p.map(function(x) {
          return String(x);
        }) : [];
      } catch (e) {
        return [];
      }
    })() : [];
    if (key && owned.indexOf(key) === -1) {
      return NextResponse.json({ error: "\u0627\u0644\u0643\u0648\u0632\u0645\u062A\u064A\u0643 \u062F\u0647 \u0645\u0634 \u0645\u0645\u0644\u0648\u0643 \u0644\u064A\u0643" }, { status: 403 });
    }
    await db.$executeRawUnsafe(
      "INSERT INTO StreakState (studentId, equippedCosmetic, updatedAt) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(studentId) DO UPDATE SET equippedCosmetic = excluded.equippedCosmetic, updatedAt = CURRENT_TIMESTAMP",
      studentId,
      key
    );
    return NextResponse.json({ ok: true, equippedCosmetic: key });
  } catch (error) {
    console.error("game state POST error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u062A\u062C\u0647\u064A\u0632 \u0627\u0644\u0634\u0643\u0644" }, { status: 500 });
  }
}
