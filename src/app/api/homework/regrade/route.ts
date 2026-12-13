// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { regradeHomeworkResult } from "@/lib/regrade-core";
export const runtime = "nodejs";
export const maxDuration = 180;
export async function POST(request) {
  try {
    var body = await request.json();
    var resultId = body.resultId;
    if (!resultId) {
      return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 resultId" }, { status: 400 });
    }
    var outcome = await regradeHomeworkResult(resultId);
    if (!outcome) {
      return NextResponse.json({ error: "\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0623\u0648 \u0627\u0644\u0648\u0627\u062C\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    var graded = [];
    try {
      var rows = await db.$queryRawUnsafe(
        "SELECT writingResults FROM HomeworkResult WHERE id = ? LIMIT 1",
        resultId
      );
      if (rows && rows[0] && rows[0].writingResults) {
        var parsed = JSON.parse(rows[0].writingResults);
        if (Array.isArray(parsed)) graded = parsed;
      }
    } catch (e) {
    }
    return NextResponse.json({
      success: true,
      score: outcome.score,
      maxScore: outcome.maxScore,
      graded
    });
  } catch (error) {
    console.error("Homework regrade error:", error);
    return NextResponse.json({ error: "Error: " + (error.message || "Unknown") }, { status: 500 });
  }
}
