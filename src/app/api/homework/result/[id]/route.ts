// @ts-nocheck
import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { regradeHomeworkResult } from "@/lib/regrade-core";
export const runtime = "nodejs";
export async function GET(request, ctx) {
  try {
    var params = ctx && ctx.params ? ctx.params.then ? await ctx.params : ctx.params : {};
    var resultId = params.id;
    if (!resultId) {
      return NextResponse.json({ ok: false, error: "missing id" }, { status: 400 });
    }
    var rows = [];
    try {
      rows = await db.$queryRawUnsafe(
        "SELECT id, homeworkId, studentId, score, maxScore, writingResults, submittedAt FROM HomeworkResult WHERE id = ? LIMIT 1",
        resultId
      ) || [];
    } catch (e) {
      try {
        rows = await db.$queryRawUnsafe(
          "SELECT id, homeworkId, studentId, score, maxScore, submittedAt FROM HomeworkResult WHERE id = ? LIMIT 1",
          resultId
        ) || [];
      } catch (e2) {
        rows = [];
      }
    }
    if (!rows || rows.length === 0) {
      return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
    }
    var row = rows[0];
    var writingAnswers = [];
    try {
      if (row.writingResults) {
        var parsed = typeof row.writingResults === "string" ? JSON.parse(row.writingResults) : row.writingResults;
        if (Array.isArray(parsed)) writingAnswers = parsed;
      }
    } catch (e) {
    }
    var gradingDone = writingAnswers.every(function(w) {
      return w.gradingStatus !== "pending";
    });
    if (!gradingDone) {
      try {
        after(async function() {
          try {
            await regradeHomeworkResult(resultId);
          } catch (e) {
          }
        });
      } catch (e) {
      }
    }
    return NextResponse.json({
      ok: true,
      result: {
        id: row.id,
        homeworkId: row.homeworkId,
        score: row.score,
        maxScore: row.maxScore,
        submittedAt: row.submittedAt,
        gradingDone,
        writingAnswers,
        writingGraded: gradingDone,
        hasWritingQuestions: writingAnswers.length > 0
      }
    });
  } catch (error) {
    console.error("Homework result poll error:", error);
    return NextResponse.json({ ok: false, error: "error" }, { status: 500 });
  }
}
