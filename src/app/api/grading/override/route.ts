// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveQuestionsForStudent, parseQuestions } from "@/lib/exam-models";
import { normalizeCorrectKey } from "@/lib/correct-key";
import { verifyAdminRequest } from "@/lib/admin-session";
export const runtime = "nodejs";
function parseJsonCol(col) {
  try {
    if (!col) return null;
    if (typeof col === "string") return JSON.parse(col);
    return col;
  } catch (e) {
    return null;
  }
}
function lookupAnswer(ans, idx) {
  try {
    if (Array.isArray(ans)) return ans[idx];
    if (ans !== null && typeof ans === "object") {
      return ans[idx] !== void 0 ? ans[idx] : ans[String(idx)];
    }
  } catch (e) {
  }
  return void 0;
}
export async function POST(request) {
  /* (و149 التحصين) بوابة الأدمن — العملية دي إدارية: من غير جلسة أدمن حقيقية (كوكي موقّع) مرفوضة فورًا. كانت مفتوحة لحد ما المستر بلّغ إن صاحبه فتح لوحة الأدمن من الكونسول */
  try {
    var _aidAdmin = await verifyAdminRequest();
    if (!_aidAdmin) return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  } catch (_eGate) {
    return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  }

  try {
    var body = await request.json();
    var kind = body.kind === "exam" ? "exam" : "homework";
    var resultId = body.resultId;
    var qIndex = body.qIndex;
    var isCorrect = body.isCorrect === true;
    if (!resultId || qIndex === void 0 || qIndex === null) {
      return NextResponse.json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629" }, { status: 400 });
    }
    var table = kind === "exam" ? "ExamResult" : "HomeworkResult";
    var qTable = kind === "exam" ? "Exam" : "Homework";
    var fk = kind === "exam" ? "examId" : "homeworkId";
    try {
      await db.$executeRawUnsafe("ALTER TABLE " + table + " ADD COLUMN gradeOverrides TEXT DEFAULT ''");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("ALTER TABLE " + table + " ADD COLUMN writingResults TEXT DEFAULT ''");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("ALTER TABLE " + table + " ADD COLUMN answers TEXT DEFAULT ''");
    } catch (e) {
    }
    var rows = await db.$queryRawUnsafe(
      "SELECT id, " + fk + " AS parentId, studentId, score, maxScore, answers, gradeOverrides, writingResults FROM " + table + " WHERE id = ? LIMIT 1",
      resultId
    );
    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: "\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629" }, { status: 404 });
    }
    var res = rows[0];
    var qRows = await db.$queryRawUnsafe(
      "SELECT * FROM " + qTable + " WHERE id = ? LIMIT 1",
      res.parentId
    );
    var questions = [];
    if (qRows && qRows.length > 0) {
      try {
        if (kind === "exam" && res.studentId) {
          questions = resolveQuestionsForStudent(qRows[0], res.studentId, String(res.parentId));
        }
      } catch (rqErr) {
        console.error("[override] resolve questions error:", rqErr);
      }
      if (!questions || questions.length === 0) {
        var parsed = parseJsonCol(qRows[0].questions);
        if (Array.isArray(parsed)) questions = parsed;
        if (!questions || questions.length === 0) {
          try {
            questions = parseQuestions(qRows[0].questions);
          } catch (pqErr) {
            questions = [];
          }
        }
      }
    }
    if (questions.length === 0) {
      return NextResponse.json({ error: "\u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629" }, { status: 404 });
    }
    var overrides = parseJsonCol(res.gradeOverrides) || {};
    if (typeof overrides !== "object" || Array.isArray(overrides)) overrides = {};
    overrides[String(qIndex)] = isCorrect;
    var answers = parseJsonCol(res.answers) || [];
    var verdicts = parseJsonCol(res.writingResults) || [];
    if (!Array.isArray(verdicts)) verdicts = [];
    var score = 0;
    var maxScore = 0;
    var writingCounter = 0;
    var mcqTotal = 0;
    for (var qi = 0; qi < questions.length; qi++) {
      var q0 = questions[qi];
      var isW0 = q0.type === "writing" || q0.type === "essay";
      if (!isW0 && Array.isArray(q0.options)) {
        var na0 = q0.options.length > 0 && q0.options.every(function(o) {
          return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
        });
        if (na0) isW0 = true;
      }
      if (!isW0 && (!q0.options || q0.options.length === 0)) isW0 = true;
      if (!isW0) mcqTotal++;
    }
    var mcqSeen = 0;
    for (var qi = 0; qi < questions.length; qi++) {
      var q = questions[qi];
      var isWriting = q.type === "writing" || q.type === "essay";
      if (!isWriting && Array.isArray(q.options)) {
        var allNA = q.options.length > 0 && q.options.every(function(o) {
          return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
        });
        if (allNA) isWriting = true;
      }
      if (!isWriting && (!q.options || q.options.length === 0)) isWriting = true;
      if (isWriting) {
        var pts = typeof q.points === "number" && q.points > 0 ? q.points : 5;
        maxScore += pts;
        var overrideVal = overrides[String(qi)];
        if (overrideVal === true || overrideVal === false) {
          if (overrideVal === true) score += pts;
        } else {
          var stored = verdicts.find(function(sv) {
            return sv && (sv.origIdx === qi || (sv.question || "") === (q.question || q.q || ""));
          }) || verdicts[writingCounter] || null;
          if (stored && (stored.aiIsCorrect === true || stored.isCorrect === true)) {
            score += stored.awardedPoints && stored.awardedPoints > 0 ? stored.awardedPoints : pts;
          }
        }
        writingCounter++;
      } else {
        var mpts = typeof q.points === "number" && q.points > 0 ? q.points : 1;
        maxScore += mpts;
        var opts = Array.isArray(q.options) ? q.options : [];
        var correctIdx = normalizeCorrectKey(q, opts);
        if (correctIdx < 0 || correctIdx >= opts.length) correctIdx = 0;
        var ansIdx = kind === "exam" ? qi : mcqSeen;
        var ans = lookupAnswer(answers, ansIdx);
        var baseCorrect = ans !== void 0 && ans !== null && Number(ans) === correctIdx;
        var overrideVal2 = overrides[String(qi)];
        var finalCorrect = overrideVal2 === true || overrideVal2 === false ? overrideVal2 : baseCorrect;
        if (finalCorrect) score += mpts;
        mcqSeen++;
      }
    }
    if (maxScore === 0) maxScore = res.maxScore || 1;
    await db.$executeRawUnsafe(
      "UPDATE " + table + " SET score = ?, maxScore = ?, gradeOverrides = ? WHERE id = ?",
      score,
      maxScore,
      JSON.stringify(overrides),
      resultId
    );
    return NextResponse.json({
      success: true,
      score,
      maxScore,
      overrides
    });
  } catch (error) {
    console.error("Grading override error:", error);
    return NextResponse.json({ error: "Error: " + (error.message || "Unknown") }, { status: 500 });
  }
}
