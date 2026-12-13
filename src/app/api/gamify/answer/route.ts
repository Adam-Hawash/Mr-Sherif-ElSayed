// @ts-nocheck
import { NextResponse } from "next/server";
import { answerQuestion } from "@/lib/gamify";
export async function POST(req) {
  try {
    var body = await req.json();
    var studentId = String(body.studentId || "");
    var seriesId = String(body.seriesId || "");
    var questionId = String(body.questionId || "");
    var choiceIndex = Number(body.choiceIndex);
    var answerText = String(body.answerText || "");
    if (!studentId || !seriesId || !questionId) {
      return NextResponse.json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629" }, { status: 400 });
    }
    var result = await answerQuestion({
      studentId,
      seriesId,
      questionId,
      choiceIndex: isNaN(choiceIndex) ? -1 : choiceIndex,
      answerText
    });
    if (!result.ok) return NextResponse.json(result, { status: 404 });
    return NextResponse.json(result);
  } catch (error) {
    console.error("gamify answer error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0625\u062C\u0627\u0628\u0629" }, { status: 500 });
  }
}
