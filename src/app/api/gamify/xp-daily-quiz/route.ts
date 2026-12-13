// @ts-nocheck
import { NextResponse } from "next/server";
import { computeXpStreakState, answerXpStreak } from "@/lib/xp-daily-quiz";
export async function GET(req) {
  try {
    var studentId = new URL(req.url).searchParams.get("studentId") || "";
    if (!studentId) return NextResponse.json({ ok: false, error: "studentId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    var state = await computeXpStreakState(studentId);
    return NextResponse.json(state);
  } catch (error) {
    console.error("xp streak state error:", error);
    return NextResponse.json({ ok: false, error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643" }, { status: 500 });
  }
}
export async function POST(req) {
  try {
    var body = await req.json();
    var studentId = String(body.studentId || "");
    var choiceIndex = Number(body.choiceIndex);
    if (!studentId || isNaN(choiceIndex)) {
      return NextResponse.json({ ok: false, error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629" }, { status: 400 });
    }
    var result = await answerXpStreak({ studentId, choiceIndex });
    if (!result.ok && result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (error) {
    console.error("xp streak answer error:", error);
    return NextResponse.json({ ok: false, error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0625\u062C\u0627\u0628\u0629" }, { status: 500 });
  }
}
