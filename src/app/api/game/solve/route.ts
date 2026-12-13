import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  ensureGameTables,
  getGameConfig,
  getStreakState,
  addXp,
  evaluateBadges,
  parseQuestions,
  cairoDayKey,
  todayCycleDayNumber,
  getDayQuestions,
  xpBalance
} from "@/lib/game";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request) {
  try {
    var body = null;
    try {
      body = await request.json();
    } catch (e) {
    }
    var studentId = String(body && body.studentId || "").trim();
    var grade = String(body && body.grade || "").trim();
    var answers = Array.isArray(body && body.answers) ? (body.answers || []).map(function(a) {
      return Number(a) || -1;
    }) : [];
    if (!studentId) return NextResponse.json({ error: "studentId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    await ensureGameTables();
    try {
      var stRows = await db.$queryRawUnsafe("SELECT grade FROM Student WHERE id = ? LIMIT 1", studentId);
      if (Array.isArray(stRows) && stRows.length > 0 && stRows[0].grade) grade = String(stRows[0].grade);
    } catch (e) {
    }
    if (!grade) return NextResponse.json({ error: "\u0627\u0644\u0635\u0641 \u0645\u0634 \u0645\u0639\u0631\u0648\u0641" }, { status: 400 });
    var cfg = await getGameConfig(grade);
    var streak = await getStreakState(studentId);
    var todayKey = cairoDayKey();
    var rows = await db.$queryRawUnsafe("SELECT * FROM DailySolve WHERE studentId = ? AND dayKey = ? LIMIT 1", studentId, todayKey);
    var row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    if (!row) {
      var dayNumber0 = todayCycleDayNumber(streak.cycleDay, cfg.cycleDays);
      var qs0 = await getDayQuestions(grade, dayNumber0, true);
      var id0 = "ds_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
      try {
        await db.$executeRawUnsafe(
          "INSERT OR IGNORE INTO DailySolve (id, studentId, grade, dayKey, dayNumber, correctCount, totalCount, xpEarned, questions, createdAt) VALUES (?, ?, ?, ?, ?, 0, 0, 0, ?, CURRENT_TIMESTAMP)",
          id0,
          studentId,
          grade,
          todayKey,
          dayNumber0,
          JSON.stringify(qs0)
        );
        rows = await db.$queryRawUnsafe("SELECT * FROM DailySolve WHERE studentId = ? AND dayKey = ? LIMIT 1", studentId, todayKey);
        row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
      } catch (e) {
        console.error("solve assign error:", e);
      }
      if (!row) return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0623\u0633\u0626\u0644\u0629 \u0645\u062A\u0627\u062D\u0629 \u0644\u0644\u062A\u062D\u062F\u064A \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647 \u2014 \u0627\u0644\u0645\u0633\u062A\u0631 \u0645\u0639\u0645\u0644\u0634 \u0623\u0633\u0626\u0644\u0629 \u0644\u0633\u0647" }, { status: 409 });
    }
    if ((Number(row.totalCount) || 0) > 0) {
      return NextResponse.json({ error: "\u062D\u0644\u0644\u062A \u062A\u062D\u062F\u064A \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647 \u0628\u0627\u0644\u0641\u0639\u0644 \u2014 \u064A\u0644\u0627 \u0627\u0633\u062A\u0646\u0649 \u062A\u062D\u062F\u064A \u0628\u0643\u0631\u0629!", solved: true }, { status: 409 });
    }
    var assigned = parseQuestions(row.questions);
    if (assigned.length === 0 && (Number(row.totalCount) || 0) === 0) {
      var dayNumberR = Number(row.dayNumber) || todayCycleDayNumber(streak.cycleDay, cfg.cycleDays);
      assigned = await getDayQuestions(grade, dayNumberR, true);
      if (assigned.length > 0) {
        try {
          await db.$executeRawUnsafe("UPDATE DailySolve SET questions = ? WHERE id = ?", JSON.stringify(assigned), row.id);
        } catch (e) {
          console.error("solve refresh error:", e);
        }
      }
    }
    if (assigned.length === 0) return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0623\u0633\u0626\u0644\u0629 \u0645\u062A\u0627\u062D\u0629 \u0644\u0644\u062A\u062D\u062F\u064A \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647 \u2014 \u0627\u0644\u0645\u0633\u062A\u0631 \u0645\u0639\u0645\u0644\u0634 \u0623\u0633\u0626\u0644\u0629 \u0644\u0633\u0647" }, { status: 409 });
    var correctCount = 0;
    var xpEarned = 0;
    for (var i = 0; i < assigned.length; i++) {
      var q = assigned[i];
      var isCorrect = answers[i] != null && answers[i] === q.correctIndex;
      if (isCorrect) {
        correctCount++;
        xpEarned += q.xp > 0 ? q.xp : cfg.xpPerCorrect;
      }
    }
    var newStreak = streak.currentStreak === 0 ? 1 : streak.currentStreak + 1;
    var newCycleDay = (Number(streak.cycleDay) || 0) + 1;
    var newBest = Math.max(streak.bestStreak, newStreak);
    await db.$executeRawUnsafe(
      "INSERT INTO StreakState (studentId, grade, currentStreak, bestStreak, cycleDay, lastSolveDayKey, shields, cosmetics, equippedCosmetic, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(studentId) DO UPDATE SET grade = excluded.grade, currentStreak = excluded.currentStreak, bestStreak = excluded.bestStreak, cycleDay = excluded.cycleDay, lastSolveDayKey = excluded.lastSolveDayKey, updatedAt = CURRENT_TIMESTAMP",
      studentId,
      grade,
      newStreak,
      newBest,
      newCycleDay,
      todayKey,
      streak.shields,
      JSON.stringify(streak.cosmetics),
      streak.equippedCosmetic
    );
    await db.$executeRawUnsafe(
      "UPDATE DailySolve SET correctCount = ?, totalCount = ?, xpEarned = ? WHERE id = ?",
      correctCount,
      assigned.length,
      xpEarned,
      row.id
    );
    if (xpEarned > 0) {
      await addXp(studentId, "daily", xpEarned, "\u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645 " + todayKey + " \u2014 " + correctCount + "/" + assigned.length + " \u0635\u062D");
    }
    var newBadges = await evaluateBadges(studentId);
    return NextResponse.json({
      ok: true,
      correctCount,
      totalCount: assigned.length,
      xpEarned,
      streak: newStreak,
      cycleDay: newCycleDay,
      cycleDays: cfg.cycleDays,
      startedNewCycle: streak.currentStreak === 0,
      balance: await xpBalance(studentId),
      newBadges,
      // الإجابات الصحيحة للعرض (بعد التصحيح)
      correctIndices: assigned.map(function(q2) {
        return q2.correctIndex;
      })
    });
  } catch (error) {
    console.error("game solve error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u062A\u0633\u0644\u064A\u0645 \u0627\u0644\u062A\u062D\u062F\u064A" }, { status: 500 });
  }
}
