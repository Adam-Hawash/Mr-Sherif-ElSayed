// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getXpChallenge, updateXpChallenge, xpLeaderboard } from "@/lib/gamify";
import { notifyStudents } from "@/lib/notify";
import { isAdmin } from "@/lib/video-guard-server";
async function guardAdmin(req, body) {
  var adminId = body && body.adminId || new URL(req.url).searchParams.get("adminId") || "";
  return isAdmin(adminId);
}
export async function GET(req) {
  try {
    if (!await guardAdmin(req)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    var challenge = await getXpChallenge();
    var top = await xpLeaderboard(10);
    var participants = 0;
    try {
      var cnt = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM GamifyProfile gp INNER JOIN Student s ON s.id = gp.studentId WHERE s.status IN ('approved','paid') AND gp.xp > 0"
      ) || [];
      participants = Number(cnt && cnt.length ? cnt[0].c : 0) || 0;
    } catch (e) {
      participants = 0;
    }
    return NextResponse.json({ challenge, top, participants });
  } catch (error) {
    console.error("gamify admin xp-challenge GET error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u062A\u062D\u062F\u064A \u0627\u0644\u0640XP" }, { status: 500 });
  }
}
export async function PUT(req) {
  try {
    var body = await req.json();
    if (!await guardAdmin(req, body)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    var action = String(body.action || "update");
    if (action === "update") {
      await updateXpChallenge({
        title: body.title,
        prize: body.prize,
        prizeNote: body.prizeNote,
        targetXp: body.targetXp,
        endsAt: body.endsAt,
        active: body.active
      });
      var after = await getXpChallenge();
      return NextResponse.json({ ok: true, challenge: after });
    }
    if (action === "announce") {
      var ch = await getXpChallenge();
      await notifyStudents({
        type: "gamify_challenge",
        title: "\u{1F3C6} \u062A\u062D\u062F\u064A \u0646\u0642\u0627\u0637 \u0627\u0644\u0640XP \u0646\u0632\u0644 \u2014 \u0627\u0644\u062C\u0627\u064A\u0632\u0629 " + ch.prize + " " + ch.prizeNote.replace("\u{1F4B0}", "").trim(),
        body: "\u0627\u0644\u0644\u064A \u064A\u062C\u0645\u0639 \u0623\u0639\u0644\u0649 \u0646\u0642\u0627\u0637 XP \u0641\u064A \u063A\u0631\u0641\u0629 \u0627\u0644\u062A\u062D\u062F\u064A \u064A\u0643\u0633\u0628 \u062C\u0627\u064A\u0632\u0629 " + ch.prize + " \u062C\u0646\u064A\u0647 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F \u{1F4B0} \u2014 \u0627\u0643\u0633\u0628 XP \u0645\u0646 \u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645 \u26A1 \u0648\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0643\u0646\u0632 \u{1F48E} \u0648\u0636\u0627\u0639\u0641 \u0646\u0642\u0627\u0637\u0643 \u{1F3AF}. \u0627\u0644\u062A\u062D\u062F\u064A \u0628\u064A\u0642\u0641\u0644 " + (ch.endsAt ? "\u064A\u0648\u0645 " + ch.endsAt : "\u0644\u0645\u0627 \u0627\u0644\u0645\u0633\u062A\u0631 \u064A\u0639\u0644\u0646 \u0627\u0644\u0641\u0627\u064A\u0632") + ". \u062D\u0638 \u0633\u0639\u064A\u062F! \u{1F525}"
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "crown") {
      var top1 = await xpLeaderboard(1);
      if (!top1.length) {
        return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0623\u064A \u0637\u0627\u0644\u0628 \u0639\u0646\u062F\u0647 XP \u0644\u0633\u0647 \u2014 \u0627\u0633\u062A\u0646\u0649 \u0645\u0627 \u064A\u0628\u0642\u0649 \u0641\u064A\u0647 \u0645\u0634\u0627\u0631\u0643\u064A\u0646" }, { status: 400 });
      }
      var winner = top1[0];
      var ch2 = await getXpChallenge();
      try {
        await db.$executeRawUnsafe(
          "UPDATE XpChallenge SET winnerName = ?, crownedAt = CURRENT_TIMESTAMP WHERE id = 'main'",
          String(winner.name || "").slice(0, 120)
        );
      } catch (e) {
        console.error("[gamify] crown save fail", e);
      }
      await notifyStudents({
        type: "gamify_challenge",
        title: "\u{1F3C6} \u0627\u062A\u0639\u0631\u0641 \u0641\u0627\u064A\u0632 \u062A\u062D\u062F\u064A \u0627\u0644\u0640XP!",
        body: "\u0627\u0644\u0641 \u0645\u0628\u0631\u0648\u0643 \u0644\u0640 \xAB" + String(winner.name || "") + "\xBB \u2014 \u0643\u0633\u0628 \u062C\u0627\u064A\u0632\u0629 " + ch2.prize + " \u062C\u0646\u064A\u0647 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F \u{1F4B0} \u0628\u0623\u0639\u0644\u0649 \u0631\u0635\u064A\u062F XP (" + String(winner.xp) + " \u0646\u0642\u0637\u0629). \u062A\u062D\u062F\u064A \u062C\u062F\u064A\u062F \u0628\u064A\u0628\u062F\u0623 \u0645\u0646 \u062F\u0644\u0648\u0642\u062A\u064A \u2014 \u062C\u064A\u0628 \u0623\u0646\u062A \u0627\u0644\u062C\u0627\u064A\u0632\u0629 \u0627\u0644\u062C\u0627\u064A\u0629! \u{1F525}"
      });
      return NextResponse.json({ ok: true, winner });
    }
    return NextResponse.json({ error: "\u0623\u0645\u0631 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641" }, { status: 400 });
  } catch (error) {
    console.error("gamify admin xp-challenge PUT error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u0646\u0641\u064A\u0630 \u0623\u0645\u0631 \u062A\u062D\u062F\u064A \u0627\u0644\u0640XP" }, { status: 500 });
  }
}
