// @ts-nocheck
import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { regradeHomeworkResult } from "@/lib/regrade-core";
import { isOwnedStudent } from "@/lib/ownership";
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
    /* التحصين v3 (الملكية): نتيجة واجب بالـ resultId — بتتفتح بس لصاحبها
       (رقم مطابق) أو للأدمن — حتى لو حد عرف الـ resultId مش هيشوف حاجة */
    var ownedHwId = false;
    try {
      var urlHw = new URL(request.url);
      ownedHwId = await isOwnedStudent(row.studentId, urlHw.searchParams.get("phone") || "");
    } catch (eO) {
      ownedHwId = false;
    }
    if (!ownedHwId) {
      return NextResponse.json(
        { ok: false, error: "غير مصرح — تأكد إنك بتفتح بياناتك بنفسك" },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }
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
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Homework result poll error:", error);
    return NextResponse.json({ ok: false, error: "error" }, { status: 500 });
  }
}
