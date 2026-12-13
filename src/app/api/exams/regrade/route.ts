// @ts-nocheck
import { NextResponse } from "next/server";
import { regradeExamResult } from "@/lib/regrade-core";
export const runtime = "nodejs";
export const maxDuration = 180;
export async function POST(request) {
  try {
    var body = await request.json();
    var resultId = body.resultId;
    if (!resultId) {
      return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 resultId" }, { status: 400 });
    }
    var outcome = await regradeExamResult(resultId);
    if (!outcome) {
      return NextResponse.json({ error: "\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0623\u0648 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    return NextResponse.json({
      success: true,
      score: outcome.score,
      maxScore: outcome.maxScore
    });
  } catch (error) {
    console.error("Exam regrade error:", error);
    return NextResponse.json({ error: "Error: " + (error.message || "Unknown") }, { status: 500 });
  }
}
