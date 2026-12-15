// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { ensureArenaTables } from "@/lib/arena";
import { bumpXpStreak } from "@/lib/xp-streak";
export const runtime = "nodejs";
export async function POST(request) {
  try {
    await ensureArenaTables();
    var body = await request.json().catch(function() {
      return {};
    });
    var challengeId = String(body.challengeId || "");
    var studentId = String(body.studentId || "");
    var name = String(body.name || "").trim().slice(0, 40);
    var choice = Number(body.choice);
    var timeMs = Math.max(0, Math.min(Number(body.timeMs) || 0, 24 * 60 * 60 * 1e3));
    if (!challengeId || !name || !(choice >= 0)) {
      return NextResponse.json({ ok: false, error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629" }, { status: 400 });
    }
    var rows = await db.$queryRawUnsafe("SELECT * FROM TeacherChallenge WHERE id = ? LIMIT 1", challengeId);
    if (!rows || rows.length === 0) {
      return NextResponse.json({ ok: false, error: "\u0627\u0644\u062A\u062D\u062F\u064A \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    var ch = rows[0];
    if (!Number(ch.active || 0)) {
      return NextResponse.json({ ok: false, error: "\u0627\u0644\u062A\u062D\u062F\u064A \u062F\u0647 \u0627\u062A\u0642\u0641\u0644 \u2014 \u0627\u0633\u062A\u0646\u0649 \u062A\u062D\u062F\u064A \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062C\u062F\u064A\u062F" }, { status: 409 });
    }
    if (ch.closesAt && new Date(String(ch.closesAt)).getTime() <= Date.now()) {
      return NextResponse.json({ ok: false, error: "\u0645\u064A\u0639\u0627\u062F \u0627\u0644\u062A\u062D\u062F\u064A \u062E\u0644\u0635" }, { status: 409 });
    }
    if (studentId) {
      var dup = await db.$queryRawUnsafe("SELECT id FROM ChallengeEntry WHERE challengeId = ? AND studentId = ? LIMIT 1", challengeId, studentId);
      if (dup && dup.length > 0) {
        return NextResponse.json({ ok: false, error: "\u062C\u0627\u0648\u0628\u062A \u0641\u064A \u0627\u0644\u062A\u062D\u062F\u064A \u062F\u0647 \u0642\u0628\u0644 \u0643\u0630\u0627 \u2014 \u0625\u062C\u0627\u0628\u0629 \u0648\u0627\u062D\u062F\u0629 \u0628\u0633" }, { status: 409 });
      }
    }
    var correct = choice === Number(ch.correctIndex || 0) ? 1 : 0;
    var eid = "ent_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await safeWrite(function() {
      return db.$executeRawUnsafe(
        "INSERT INTO ChallengeEntry (id, challengeId, studentId, name, isTeacher, choice, correct, timeMs, createdAt) VALUES (?, ?, ?, ?, 0, ?, ?, ?, CURRENT_TIMESTAMP)",
        eid,
        challengeId,
        studentId,
        name,
        choice,
        correct,
        timeMs
      );
    });
    /* (وN17) تحدي الإكس بي اليومي — المشاركة في تحدي المستر بتعد حل سؤال النهاردة */
    try {
      await bumpXpStreak(studentId);
    } catch (eXp) {
    }
    return NextResponse.json({ ok: true, registered: true });
  } catch (e) {
    console.error("[arena/challenges/entry POST] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u0633\u062C\u064A\u0644 \u0625\u062C\u0627\u0628\u062A\u0643" }, { status: 500 });
  }
}
