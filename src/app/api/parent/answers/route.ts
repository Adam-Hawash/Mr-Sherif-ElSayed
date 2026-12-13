import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveQuestionsForStudent } from "@/lib/exam-models";
import { normalizeCorrectKey } from "@/lib/correct-key";
import { resolveParentStudent } from "@/lib/parent-students";
var parentDdlDone = null;
function ensureParentTable() {
  if (!parentDdlDone) {
    parentDdlDone = (async function() {
      try {
        await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS Parent (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL UNIQUE, password TEXT NOT NULL DEFAULT '', studentId TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
        try {
          await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_parent_student ON Parent(studentId)");
        } catch (e) {
        }
      } catch (e) {
        parentDdlDone = null;
      }
    })();
  }
  return parentDdlDone;
}
function parseJson(v) {
  try {
    return typeof v === "string" ? JSON.parse(v) : v;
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
function isWritingQuestion(q) {
  if (!q) return true;
  if (q.type === "writing" || q.type === "essay") return true;
  var opts = Array.isArray(q.options) ? q.options : [];
  if (opts.length === 0) return true;
  var allNA = opts.every(function(o) {
    return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
  });
  return allNA;
}
function mcqAnswerText(ans, opts) {
  if (ans === void 0 || ans === null || ans === "") return "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629";
  if (typeof ans === "number" && opts && opts[ans] !== void 0 && opts[ans] !== null) {
    return String.fromCharCode(65 + ans) + ") " + String(opts[ans]);
  }
  return String(ans);
}
export async function GET(request) {
  try {
    var sp = new URL(request.url).searchParams;
    var parentId = sp.get("parentId") || "";
    var type = String(sp.get("type") || "");
    var resultId = String(sp.get("resultId") || "");
    var studentIdParam = sp.get("studentId") || "";
    if (!parentId || type !== "homework" && type !== "exam" || !resultId) {
      return NextResponse.json({ error: "\u0637\u0644\u0628 \u0646\u0627\u0642\u0635" }, { status: 400 });
    }
    var parent = null;
    try {
      await ensureParentTable();
    } catch (eDdl) {
    }
    try {
      parent = await db.parent.findUnique({ where: { id: parentId } });
    } catch (pErr) {
    }
    if (!parent) {
      return NextResponse.json({ error: "\u062C\u0644\u0633\u0629 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0645\u0646\u062A\u0647\u064A\u0629 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A" }, { status: 401 });
    }
    var resolved = await resolveParentStudent(parent, studentIdParam);
    var student = resolved.selected;
    if (!student) {
      return NextResponse.json({ error: "\u062D\u0633\u0627\u0628 \u0627\u0628\u0646\u0643 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u062D\u0627\u0644\u064A\u064B\u0627" }, { status: 404 });
    }
    var result = null;
    var questions = [];
    var item = null;
    if (type === "homework") {
      try {
        var rows = await db.$queryRawUnsafe("SELECT id, studentId, homeworkId, score, maxScore, answers, writingResults, submittedAt FROM HomeworkResult WHERE id = ?", resultId);
        result = rows && rows.length > 0 ? rows[0] : null;
      } catch (eRaw) {
      }
      if (!result) {
        try {
          var pr = await db.homeworkResult.findUnique({ where: { id: resultId } });
          if (pr) result = { id: pr.id, studentId: pr.studentId, homeworkId: pr.homeworkId, score: pr.score, maxScore: pr.maxScore, answers: "", writingResults: "", submittedAt: pr.submittedAt };
        } catch (ePr) {
        }
      }
      if (!result) return NextResponse.json({ error: "\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629" }, { status: 404 });
      if (String(result.studentId || "") !== String(student.id)) {
        return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u062F\u064A \u0645\u0634 \u0644\u0627\u0628\u0646\u0643" }, { status: 403 });
      }
      try {
        item = await db.homework.findUnique({ where: { id: String(result.homeworkId || "") } });
      } catch (eItem) {
      }
      questions = parseJson(item && item.questions) || [];
    } else {
      try {
        var rows2 = await db.$queryRawUnsafe("SELECT id, studentId, examId, score, maxScore, answers, writingGrades, submittedAt FROM ExamResult WHERE id = ?", resultId);
        result = rows2 && rows2.length > 0 ? rows2[0] : null;
      } catch (eRaw2) {
      }
      if (!result) {
        try {
          var pr2 = await db.examResult.findUnique({ where: { id: resultId } });
          if (pr2) result = { id: pr2.id, studentId: pr2.studentId, examId: pr2.examId, score: pr2.score, maxScore: pr2.maxScore, answers: "", writingGrades: "", submittedAt: pr2.submittedAt };
        } catch (ePr2) {
        }
      }
      if (!result) return NextResponse.json({ error: "\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629" }, { status: 404 });
      if (String(result.studentId || "") !== String(student.id)) {
        return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u062F\u064A \u0645\u0634 \u0644\u0627\u0628\u0646\u0643" }, { status: 403 });
      }
      try {
        item = await db.exam.findUnique({ where: { id: String(result.examId || "") } });
      } catch (eItem2) {
      }
      try {
        questions = resolveQuestionsForStudent(item, student.id, String(result.examId || ""));
      } catch (eQ) {
      }
      if (!questions || questions.length === 0) questions = parseJson(item && item.questions) || [];
    }
    var answers = parseJson(result.answers);
    var writingEntries = [];
    if (type === "homework") writingEntries = parseJson(result.writingResults) || [];
    else writingEntries = parseJson(result.writingGrades) || [];
    var byOrig = {};
    for (var wi = 0; wi < writingEntries.length; wi++) {
      var wEntry = writingEntries[wi];
      if (wEntry && typeof wEntry.origIdx === "number") byOrig[wEntry.origIdx] = wEntry;
    }
    var out = [];
    for (var qi = 0; qi < questions.length; qi++) {
      var q = questions[qi];
      var writing = isWritingQuestion(q);
      var opts = writing ? [] : Array.isArray(q.options) ? q.options.map(function(o) {
        return String(o || "");
      }) : [];
      var correctIdx = writing ? -1 : normalizeCorrectKey(q, opts);
      var keyless = !writing && (correctIdx < 0 || correctIdx >= opts.length);
      var studentAnswer = "";
      var correctAnswer = "";
      var isCorrect = false;
      var awardedPoints = void 0;
      var maxPoints = void 0;
      var feedback = "";
      if (writing) {
        var g = byOrig[qi];
        var rawAns = lookupAnswer(answers, qi);
        studentAnswer = rawAns !== void 0 && rawAns !== null ? String(rawAns) : "";
        if (g) {
          var entryText = String(g.aiExtractedAnswer || g.answer || "").replace(/\[📷[^\]]*\]/g, "").trim();
          if (entryText) studentAnswer = entryText;
          var pts = typeof g.maxPoints === "number" && g.maxPoints > 0 ? g.maxPoints : typeof q.points === "number" && q.points > 0 ? q.points : 1;
          var awarded = typeof g.awardedPoints === "number" ? g.awardedPoints : 0;
          isCorrect = g.isCorrect === true || awarded > 0 && awarded >= Math.ceil(pts * 0.5);
          awardedPoints = awarded;
          maxPoints = pts;
          feedback = String(g.aiFeedback || g.feedback || "").replace(/\[📷[^\]]*\]/g, "").trim();
          if (g.pending === true || g.gradingStatus === "pending") feedback = feedback || "\u0628\u064A\u062A\u0635\u062D\u062D \u062F\u0644\u0648\u0642\u062A\u064A \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A\u2026 \u062D\u062F\u0651\u062B \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A";
        }
        correctAnswer = String(q.modelAnswer || q.answer || "").slice(0, 300);
      } else {
        var ans = lookupAnswer(answers, qi);
        var answered = ans !== void 0 && ans !== null && ans !== "";
        studentAnswer = mcqAnswerText(ans, opts);
        if (!keyless) correctAnswer = String.fromCharCode(65 + correctIdx) + ") " + String(opts[correctIdx] || "");
        isCorrect = answered && Number(ans) === correctIdx;
      }
      out.push({
        idx: qi,
        text: String(q && (q.question || q.q) || ""),
        kind: writing ? "writing" : "mcq",
        options: opts,
        studentAnswer,
        correctAnswer,
        isCorrect,
        awardedPoints,
        maxPoints,
        feedback
      });
    }
    return NextResponse.json({
      title: item && item.title || (type === "homework" ? "\u0648\u0627\u062C\u0628" : "\u0627\u0645\u062A\u062D\u0627\u0646"),
      submittedAt: result.submittedAt,
      score: result.score,
      maxScore: result.maxScore,
      questions: out
    });
  } catch (err) {
    console.error("Parent answers error:", err);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" }, { status: 500 });
  }
}
