// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { ensureArenaTables } from "@/lib/arena";
import { bumpXpStreak } from "@/lib/xp-streak";
export const runtime = "nodejs";
export async function GET(request) {
  try {
    await ensureArenaTables();
    /* (و137) الاسم مرة واحدة في الترتيب بطلب المستر — أفضل محاولة لكل طالب */
    var rows = await db.$queryRawUnsafe(
      "SELECT name, score, correctCount, totalQuestions, timeMs, createdAt FROM (" +
      "SELECT *, ROW_NUMBER() OVER (PARTITION BY COALESCE(NULLIF(studentId,''), 'n:'||name) ORDER BY score DESC, timeMs ASC, createdAt ASC) AS rn FROM ChallengeAttempt" +
      ") WHERE rn = 1 ORDER BY score DESC, timeMs ASC, createdAt ASC LIMIT 30"
    );
    var board = (rows || []).map(function(r, i) {
      return {
        rank: i + 1,
        name: String(r.name || "Student"),
        score: Number(r.score || 0),
        correctCount: Number(r.correctCount || 0),
        totalQuestions: Number(r.totalQuestions || 10),
        timeMs: Number(r.timeMs || 0),
        createdAt: String(r.createdAt || "")
      };
    });
    return NextResponse.json({ ok: true, board });
  } catch (e) {
    console.error("[challenges/attempt GET] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u0631\u062A\u064A\u0628" }, { status: 500 });
  }
}
export async function POST(request) {
  try {
    await ensureArenaTables();
    var body = await request.json().catch(function() {
      return {};
    });
    var name = String(body.name || "").trim().slice(0, 40);
    var studentId = String(body.studentId || "").slice(0, 80);
    var answers = Array.isArray(body.answers) ? body.answers.slice(0, 30) : [];
    if (!name) return NextResponse.json({ ok: false, error: "\u0627\u0643\u062A\u0628 \u0627\u0633\u0645\u0643 \u0627\u0644\u0623\u0648\u0644" }, { status: 400 });
    if (answers.length === 0) return NextResponse.json({ ok: false, error: "\u0645\u0641\u064A\u0634 \u0625\u062C\u0627\u0628\u0627\u062A" }, { status: 400 });
    var ids = [];
    for (var i = 0; i < answers.length; i++) {
      var aid = String(answers[i] && answers[i].id ? answers[i].id : "");
      if (aid && ids.indexOf(aid) === -1) ids.push(aid);
    }
    if (ids.length === 0) return NextResponse.json({ ok: false, error: "\u0645\u0641\u064A\u0634 \u0623\u0633\u0626\u0644\u0629 \u0635\u0627\u0644\u062D\u0629" }, { status: 400 });
    var placeholders = ids.map(function() {
      return "?";
    }).join(",");
    var rows = await db.$queryRawUnsafe("SELECT id, correctIndex FROM ChallengeBankQuestion WHERE id IN (" + placeholders + ")", ...ids);
    var correctMap = {};
    for (var r = 0; r < (rows || []).length; r++) {
      correctMap[String(rows[r].id)] = Number(rows[r].correctIndex || 0);
    }
    var correctCount = 0;
    var totalMs = 0;
    var speedBonus = 0;
    var total = 0;
    for (var a = 0; a < answers.length; a++) {
      var an = answers[a] || {};
      var qid = String(an.id || "");
      if (!(qid in correctMap)) continue;
      total++;
      var ms = Math.max(0, Math.min(Number(an.ms) || 0, 10 * 60 * 1e3));
      totalMs += ms;
      var choice = Number(an.choice);
      if (choice === correctMap[qid]) {
        correctCount++;
        var secs = Math.floor(ms / 1e3);
        speedBonus += Math.max(0, 8 - secs);
      }
    }
    if (total === 0) return NextResponse.json({ ok: false, error: "\u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629 \u0641\u064A \u0627\u0644\u0628\u0646\u0643" }, { status: 422 });
    var score = correctCount * 10 + speedBonus;
    var id = "cat_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await safeWrite(function() {
      return db.$executeRawUnsafe(
        "INSERT INTO ChallengeAttempt (id, studentId, name, score, correctCount, totalQuestions, timeMs, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)",
        id,
        studentId,
        name,
        score,
        correctCount,
        total,
        totalMs
      );
    });
    /* (وN17) تحدي الإكس بي اليومي — المحاولة دي بتعد حل سؤال النهاردة */
    try {
      await bumpXpStreak(studentId);
    } catch (eXp) {
    }
    return NextResponse.json({ ok: true, score, correctCount, total, timeMs: totalMs });
  } catch (e) {
    console.error("[challenges/attempt POST] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629" }, { status: 500 });
  }
}
