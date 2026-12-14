// @ts-nocheck
import { NextResponse, after } from "next/server";
import { db, withRetry } from "@/lib/db";
import { regradeHomeworkResult, gradesLookPending, questionsHaveWriting } from "@/lib/regrade-core";
import { normalizeCorrectKey } from "@/lib/correct-key";
import { verifyAdminRequest } from "@/lib/admin-session";
import { isOwnedStudent } from "@/lib/ownership";
function wsReviewFields(q, origIdx, studentAns) {
  var out = { origIdx };
  if (q) {
    if (q.table) out.table = q.table;
    if (q.figure) out.figure = q.figure;
    if (q.srcName) out.srcName = q.srcName;
    if (q.sourcePage !== void 0) out.sourcePage = q.sourcePage;
  }
  try {
    if (studentAns && !Array.isArray(studentAns) && typeof studentAns === "object" && studentAns.__tableAnswers && typeof studentAns.__tableAnswers === "object") {
      var ta = studentAns.__tableAnswers[String(origIdx)] !== void 0 ? studentAns.__tableAnswers[String(origIdx)] : studentAns.__tableAnswers[origIdx];
      if (ta) out.tableAnswers = ta;
    }
  } catch (e) {
  }
  return out;
}
function lookupByOrigIdx(ans, idx) {
  try {
    if (Array.isArray(ans)) return ans[idx];
    if (ans !== null && typeof ans === "object") {
      return ans[idx] !== void 0 ? ans[idx] : ans[String(idx)];
    }
  } catch (e) {
  }
  return void 0;
}
export async function GET(request) {
  try {
    var url = new URL(request.url);
    var studentId = url.searchParams.get("studentId");
    var homeworkId = url.searchParams.get("homeworkId");
    /* التحصين v3 (الملكية): نتايج الواجبات بيانات خاصة — أي قراءة
       بـ studentId لازم هوية مؤكدة (رقم مطابق أو جلسة أدمن) */
    if (studentId) {
      var ownedHwRes = false;
      try {
        ownedHwRes = await isOwnedStudent(studentId, url.searchParams.get("phone") || "");
      } catch (eOwn) {
        ownedHwRes = false;
      }
      if (!ownedHwRes) {
        return NextResponse.json(
          { error: "غير مصرح — تأكد إنك بتفتح بياناتك بنفسك" },
          { status: 403, headers: { "Cache-Control": "no-store" } }
        );
      }
    }
    if (homeworkId) {
      if (!studentId) {
        var admGateHw = await verifyAdminRequest();
        if (!admGateHw) {
          return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
        }
      }
      try {
        await db.$executeRawUnsafe('CREATE TABLE IF NOT EXISTS HomeworkResult (id TEXT PRIMARY KEY, homeworkId TEXT NOT NULL, studentId TEXT NOT NULL, score REAL DEFAULT 0, maxScore REAL DEFAULT 100, answers TEXT DEFAULT "", submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP)');
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe('ALTER TABLE HomeworkResult ADD COLUMN answers TEXT DEFAULT ""');
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe('ALTER TABLE HomeworkResult ADD COLUMN writingResults TEXT DEFAULT ""');
      } catch (e) {
      }
      var hwInfo = null;
      try {
        var hwRows = await db.$queryRawUnsafe(
          "SELECT id, title, grade, questions FROM Homework WHERE id = ? LIMIT 1",
          homeworkId
        );
        hwInfo = hwRows && hwRows.length > 0 ? hwRows[0] : null;
      } catch (e) {
        console.error("Homework lookup error:", e);
        try {
          hwInfo = await db.homework.findUnique({ where: { id: homeworkId }, select: { id: true, title: true, grade: true, questions: true } });
        } catch (e2) {
        }
      }
      if (!hwInfo) {
        return NextResponse.json({ error: "Homework not found" }, { status: 404 });
      }
      var rawResults = [];
      try {
        rawResults = await db.$queryRawUnsafe(
          "SELECT id, homeworkId, studentId, score, maxScore, submittedAt, answers, writingResults FROM HomeworkResult WHERE homeworkId = ? ORDER BY submittedAt DESC",
          homeworkId
        ) || [];
      } catch (e) {
        console.error("Homework results fetch error:", e);
        try {
          rawResults = await db.$queryRawUnsafe(
            "SELECT id, homeworkId, studentId, score, maxScore, submittedAt, answers FROM HomeworkResult WHERE homeworkId = ? ORDER BY submittedAt DESC",
            homeworkId
          ) || [];
        } catch (e3) {
          try {
            var prismaResults = await db.homeworkResult.findMany({
              where: { homeworkId },
              orderBy: { submittedAt: "desc" }
            });
            rawResults = prismaResults.map((r2) => ({ ...r2, answers: "" }));
          } catch (e2) {
            rawResults = [];
          }
        }
      }
      var studentCheckMode = false;
      if (studentId) {
        studentCheckMode = true;
        rawResults = (rawResults || []).filter(function(r2) {
          return String(r2.studentId) === String(studentId);
        });
      }
      try {
        if (hwInfo && questionsHaveWriting(hwInfo.questions)) {
          var healIds = [];
          for (var hi = 0; hi < (rawResults || []).length; hi++) {
            if (healIds.length < 10 && gradesLookPending(rawResults[hi].writingResults)) healIds.push(rawResults[hi].id);
          }
          if (healIds.length > 0) {
            var healBatch = healIds.slice(0, 10);
            after(async function() {
              for (var hj = 0; hj < healBatch.length; hj++) {
                try {
                  await regradeHomeworkResult(healBatch[hj]);
                } catch (e) {
                }
              }
            });
          }
        }
      } catch (e) {
      }
      var studentIds = rawResults.map((r2) => r2.studentId).filter(Boolean);
      var studentMap = {};
      if (studentIds.length > 0) {
        try {
          var placeholders = studentIds.map(function() {
            return "?";
          }).join(",");
          var students = await db.$queryRawUnsafe(
            "SELECT id, name, phone, grade FROM Student WHERE id IN (" + placeholders + ")",
            ...studentIds
          ) || [];
          students.forEach(function(s) {
            studentMap[s.id] = s;
          });
        } catch (e) {
          console.error("Student lookup error:", e);
        }
      }
      var hwQuestions = [];
      try {
        if (hwInfo.questions) {
          var raw = typeof hwInfo.questions === "string" ? JSON.parse(hwInfo.questions) : hwInfo.questions;
          if (Array.isArray(raw)) hwQuestions = raw;
        }
      } catch (e) {
      }
      var mcqQs = [];
      var writingQs = [];
      hwQuestions.forEach(function(q, qOrigIdx) {
        var isWriting = q.type === "writing" || q.type === "essay";
        if (!isWriting && Array.isArray(q.options)) {
          var allNA = q.options.length > 0 && q.options.every(function(o) {
            return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
          });
          if (allNA) isWriting = true;
        }
        if (!isWriting && (!q.options || q.options.length === 0)) isWriting = true;
        if (isWriting) writingQs.push({ q, origIdx: qOrigIdx });
        else mcqQs.push({ q, origIdx: qOrigIdx });
      });
      var results = [];
      for (var ri = 0; ri < rawResults.length; ri++) {
        var r = rawResults[ri];
        var student = studentMap[r.studentId] || {};
        var studentAns = {};
        try {
          if (r.answers) {
            studentAns = typeof r.answers === "string" ? JSON.parse(r.answers) : r.answers;
          }
        } catch (e) {
        }
        var allQuestions = [];
        var wrongQuestions = [];
        var writingAnswers = [];
        var storedWriting = [];
        try {
          if (r.writingResults) {
            var parsedStored = typeof r.writingResults === "string" ? JSON.parse(r.writingResults) : r.writingResults;
            if (Array.isArray(parsedStored)) storedWriting = parsedStored;
          }
        } catch (e) {
        }
        mcqQs.forEach(function(item) {
          var q = item.q;
          var qText2 = q.question || q.q || "";
          var opts = Array.isArray(q.options) ? q.options : [];
          var correctIdx = normalizeCorrectKey(q, opts);
          var keylessMcq = correctIdx < 0 || correctIdx >= opts.length;
          var ans = lookupByOrigIdx(studentAns, item.origIdx);
          var isCorrect = !keylessMcq && ans !== void 0 && ans !== null && Number(ans) === correctIdx;
          var studentAnswerText = typeof ans === "number" && opts[ans] && opts[ans] !== "N/A" ? String.fromCharCode(65 + ans) + ") " + opts[ans] : "Not answered";
          var correctAnswerText = keylessMcq ? "\u26A0 \u0645\u062D\u062A\u0627\u062C \u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0645\u0633\u062A\u0631 \u2014 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0645\u0634 \u0645\u0624\u0643\u062F\u0629 \u0641\u064A \u0627\u0644\u0645\u0641\u062A\u0627\u062D" : opts[correctIdx] && opts[correctIdx] !== "N/A" ? String.fromCharCode(65 + correctIdx) + ") " + opts[correctIdx] : q.modelAnswer || "No correct answer stored";
          allQuestions.push(Object.assign({
            type: "mcq",
            question: qText2,
            studentAnswer: studentAnswerText,
            correctAnswer: correctAnswerText,
            isCorrect
          }, wsReviewFields(q, item.origIdx, studentAns)));
          if (!isCorrect) {
            wrongQuestions.push({
              question: qText2,
              studentAnswer: studentAnswerText,
              correctAnswer: correctAnswerText
            });
          }
        });
        for (var wi = 0; wi < writingQs.length; wi++) {
          var wItem = writingQs[wi];
          var wq = wItem.q;
          var wOrigIdx = wItem.origIdx;
          var qText = wq.question || wq.q || "";
          var studentText = "";
          try {
            var lookedUp = lookupByOrigIdx(studentAns, wOrigIdx);
            studentText = lookedUp !== void 0 && lookedUp !== null ? String(lookedUp) : "";
          } catch (e) {
          }
          studentText = typeof studentText === "string" ? studentText : String(studentText || "");
          var modelAnswer = wq.modelAnswer || wq.answer || "";
          var acceptedAnswers = Array.isArray(wq.acceptedAnswers) ? wq.acceptedAnswers : [];
          var pts = typeof wq.points === "number" && wq.points > 0 ? wq.points : 5;
          var stored = storedWriting.find(function(sw) {
            return sw && sw.origIdx === wOrigIdx;
          }) || storedWriting.find(function(sw) {
            return sw && (sw.question || "") === qText;
          }) || storedWriting[wi] || null;
          var isGradedNow = !!stored && stored.gradingStatus !== "pending";
          var aiExtracted = stored ? stored.aiExtractedAnswer || "" : "";
          var aiIsCorrect = stored ? stored.aiIsCorrect === true || stored.isCorrect === true : false;
          var aiFeedback = stored ? stored.aiFeedback || stored.feedback || "" : "";
          var awardedNow = stored ? stored.awardedPoints || 0 : 0;
          allQuestions.push(Object.assign({
            type: "writing",
            question: qText,
            studentAnswer: studentText,
            correctAnswer: modelAnswer,
            isCorrect: isGradedNow ? aiIsCorrect : false,
            aiExtractedAnswer: aiExtracted,
            aiIsCorrect,
            aiFeedback,
            imageGraded: isGradedNow && !!aiExtracted
          }, wsReviewFields(wq, wOrigIdx, studentAns)));
          writingAnswers.push({
            question: qText,
            answer: studentText,
            points: pts,
            modelAnswer,
            acceptedAnswers,
            needsGrading: !isGradedNow,
            gradingStatus: stored ? stored.gradingStatus || (isGradedNow ? "graded" : "pending") : "legacy",
            aiExtractedAnswer: aiExtracted,
            aiIsCorrect,
            aiFeedback,
            imageGraded: isGradedNow && !!aiExtracted,
            isCorrect: isGradedNow ? aiIsCorrect : false,
            awardedPoints: isGradedNow ? awardedNow : 0
          });
        }
        results.push({
          id: r.id,
          studentId: r.studentId,
          student: {
            name: student.name || "\u0637\u0627\u0644\u0628 \u0645\u062D\u0630\u0648\u0641",
            phone: student.phone || "",
            grade: student.grade || hwInfo.grade || ""
          },
          score: r.score || 0,
          maxScore: r.maxScore || 100,
          submittedAt: r.submittedAt,
          passed: (r.score || 0) >= (r.maxScore || 100) / 2,
          allQuestions,
          wrongQuestions,
          writingAnswers,
          hasWritingAnswers: writingAnswers.length > 0
        });
      }
      var notSubmitted = [];
      try {
        if (studentCheckMode) throw new Error("skip-notsubmitted-in-student-check");
        var submittedIds = rawResults.map(function(r2) {
          return r2.studentId;
        });
        if (submittedIds.length > 0) {
          var notPlaceholders = submittedIds.map(function() {
            return "?";
          }).join(",");
          notSubmitted = await db.$queryRawUnsafe(
            "SELECT id, name, phone FROM Student WHERE grade = ? AND status = ? AND id NOT IN (" + notPlaceholders + ")",
            hwInfo.grade,
            "approved",
            ...submittedIds
          ) || [];
        } else {
          notSubmitted = await db.$queryRawUnsafe(
            "SELECT id, name, phone FROM Student WHERE grade = ? AND status = ?",
            hwInfo.grade,
            "approved"
          ) || [];
        }
      } catch (e) {
        console.error("Not-submitted lookup error:", e);
        try {
          var submittedSet = new Set(submittedIds);
          notSubmitted = await db.student.findMany({
            where: { grade: hwInfo.grade, status: "approved", id: { not: { in: Array.from(submittedSet) } } },
            select: { id: true, name: true, phone: true }
          });
        } catch (e2) {
          notSubmitted = [];
        }
      }
      var avgScore = results.length > 0 ? (results.reduce(function(sum, r2) {
        return sum + r2.score;
      }, 0) / results.length).toFixed(1) : "\u2014";
      return NextResponse.json({
        results,
        notSubmitted,
        avgScore,
        hwInfo: {
          id: hwInfo.id,
          title: hwInfo.title,
          grade: hwInfo.grade,
          totalMcq: mcqQs.length,
          totalWriting: writingQs.length
        }
      });
    }
    if (!studentId) return NextResponse.json({ results: [] });
    try {
      await db.$executeRawUnsafe('CREATE TABLE IF NOT EXISTS HomeworkResult (id TEXT PRIMARY KEY, homeworkId TEXT NOT NULL, studentId TEXT NOT NULL, score REAL DEFAULT 0, maxScore REAL DEFAULT 100, answers TEXT DEFAULT "", submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP)');
    } catch (e) {
    }
    var rows = null;
    var lastReadErr = null;
    for (var readAttempt = 0; readAttempt < 2; readAttempt++) {
      try {
        try {
          rows = await withRetry(function() {
            return db.$queryRawUnsafe(
              /* (محاولات 7) + أعمدة المحاولات السبع — رقم المحاولة وخصمها وعلامة التسليم التلقائي */
              "SELECT id, homeworkId, studentId, score, maxScore, attemptNo, attemptPenalty, autoSubmitted FROM HomeworkResult WHERE studentId = ?",
              studentId
            );
          });
        } catch (eCols) {
          rows = await withRetry(function() {
            return db.$queryRawUnsafe(
              "SELECT id, homeworkId, studentId, score, maxScore FROM HomeworkResult WHERE studentId = ?",
              studentId
            );
          });
        }
        break;
      } catch (eR) {
        lastReadErr = eR;
      }
    }
    if (rows === null) {
      console.error("Homework results (student) read failed after retry:", lastReadErr);
      return NextResponse.json({ results: [], error: "retry" });
    }
    var mappedRows = [];
    try {
      var srcRows = rows || [];
      for (var mr = 0; mr < srcRows.length; mr++) {
        var r0 = srcRows[mr];
        mappedRows.push(Object.assign({}, r0, {
          attemptNo: r0.attemptNo === null || r0.attemptNo === void 0 ? 1 : Number(r0.attemptNo) || 1,
          attemptPenalty: r0.attemptPenalty === null || r0.attemptPenalty === void 0 ? 0 : Number(r0.attemptPenalty) || 0,
          autoSubmitted: r0.autoSubmitted === null || r0.autoSubmitted === void 0 ? 0 : Number(r0.autoSubmitted) || 0
        }));
      }
    } catch (eM) {
      mappedRows = rows || [];
    }
    return NextResponse.json({ results: mappedRows });
  } catch (error) {
    console.error("Homework results error:", error);
    return NextResponse.json({ results: [] });
  }
}
