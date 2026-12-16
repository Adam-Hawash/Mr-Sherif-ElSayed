// @ts-nocheck
import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { gradeImageAnswer, gradeTextAnswer, extractImageMediaIds, finalAnswerCandidates } from "@/lib/ai-image-grader";
import { runGradePool } from "@/lib/grade-pool";
import { normalizeCorrectKey } from "@/lib/correct-key";
import { gradeFallbackDecisive, quickSmartMatch } from "@/lib/smart-grader";
import { pruneHomeworkAnswerMedia } from "@/lib/auto-clean";
import { checkHwSequential } from "@/lib/sequential-guard";
import { isWritingQuestion } from "@/lib/question-figures";
import { notifyParentsOfResult, notifyParentsOfSubmission } from "@/lib/parent-notify";
export const runtime = "nodejs";
export const maxDuration = 300;
async function ensureTable() {
  try {
    try {
      await db.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS HomeworkResult (
          id TEXT PRIMARY KEY,
          homeworkId TEXT NOT NULL,
          studentId TEXT NOT NULL,
          score REAL NOT NULL DEFAULT 0,
          maxScore REAL NOT NULL DEFAULT 100,
          answers TEXT DEFAULT '',
          submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
    } catch (e) {
    }
    var needsRebuild = false;
    try {
      var cols = await db.$queryRawUnsafe("PRAGMA table_info(HomeworkResult)");
      var hasSubmittedAt = (cols || []).some(function(c) {
        return c.name === "submittedAt";
      });
      if (!hasSubmittedAt) needsRebuild = true;
    } catch (e) {
    }
    if (needsRebuild) {
      try {
        await db.$executeRawUnsafe("ALTER TABLE HomeworkResult RENAME TO HomeworkResult_old");
        await db.$executeRawUnsafe(`
          CREATE TABLE HomeworkResult (
            id TEXT PRIMARY KEY,
            homeworkId TEXT NOT NULL,
            studentId TEXT NOT NULL,
            score REAL NOT NULL DEFAULT 0,
            maxScore REAL NOT NULL DEFAULT 100,
            answers TEXT DEFAULT '',
            submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);
        try {
          await db.$executeRawUnsafe(`
            INSERT INTO HomeworkResult (id, homeworkId, studentId, score, maxScore, answers, submittedAt)
            SELECT id, homeworkId, studentId, score, maxScore,
                   CASE WHEN answers IS NULL OR answers = '' THEN '' ELSE answers END,
                   CURRENT_TIMESTAMP
            FROM HomeworkResult_old
          `);
        } catch (copyErr) {
          try {
            await db.$executeRawUnsafe(`
              INSERT INTO HomeworkResult (id, homeworkId, studentId, score, maxScore, submittedAt)
              SELECT id, homeworkId, studentId, score, maxScore, CURRENT_TIMESTAMP
              FROM HomeworkResult_old
            `);
          } catch (copyErr2) {
            console.error("Copy old homework data error:", copyErr2);
          }
        }
        await db.$executeRawUnsafe("DROP TABLE HomeworkResult_old");
      } catch (rebuildErr) {
        console.error("Rebuild HomeworkResult error:", rebuildErr);
        try {
          await db.$executeRawUnsafe("ALTER TABLE HomeworkResult_old RENAME TO HomeworkResult");
        } catch (e) {
        }
      }
    }
    try {
      await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN writingResults TEXT DEFAULT ''");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN attemptNo INTEGER DEFAULT 1");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN attemptPenalty REAL DEFAULT 0");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN autoSubmitted INTEGER DEFAULT 0");
    } catch (e) {
    }
  } catch (e) {
    console.error("Ensure HomeworkResult table error:", e);
  }
}
function quickTextMatch(answerText, modelAnswer, acceptedAnswers) {
  return quickSmartMatch(answerText, modelAnswer, acceptedAnswers || []) === true;
}
export async function POST(request) {
  try {
    let lookupAnswer = function(ans, idx) {
      try {
        if (Array.isArray(ans)) return ans[idx];
        if (ans !== null && typeof ans === "object") {
          return ans[idx] !== void 0 ? ans[idx] : ans[String(idx)];
        }
      } catch (e) {
      }
      return void 0;
    };
    var body = await request.json();
    var studentId = body.studentId;
    var homeworkId = body.homeworkId;
    var answers = body.answers;
    if (!studentId || !homeworkId) {
      return NextResponse.json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0645\u0641\u0642\u0648\u062F\u0629" }, { status: 400 });
    }
    await ensureTable();
    var attemptsUsed = 0;
    var prevBest = null;
    try {
      var existing = await db.$queryRawUnsafe(
        "SELECT id, score, maxScore, attemptNo, attemptPenalty, autoSubmitted FROM HomeworkResult WHERE studentId = ? AND homeworkId = ? LIMIT 1",
        studentId,
        homeworkId
      );
      if (existing && existing.length > 0) {
        prevBest = existing[0];
        var exNoRaw = Number(prevBest.attemptNo);
        attemptsUsed = !isNaN(exNoRaw) && exNoRaw > 0 ? exNoRaw : 1;
      }
    } catch (eNoAttemptCols) {
      console.error("Check existing hw (attempt cols missing):", eNoAttemptCols);
      try {
        var existing2 = await db.$queryRawUnsafe(
          "SELECT id, score, maxScore FROM HomeworkResult WHERE studentId = ? AND homeworkId = ? LIMIT 1",
          studentId,
          homeworkId
        );
        if (existing2 && existing2.length > 0) {
          attemptsUsed = 1;
          prevBest = existing2[0];
        }
      } catch (e2) {
        console.error("Check existing hw error:", e2);
      }
    }
    if (attemptsUsed >= 7) {
      return NextResponse.json({
        success: true,
        alreadySubmitted: true,
        exhausted: true,
        attemptsExhausted: true,
        attemptNo: attemptsUsed,
        attemptPenalty: Number(prevBest && prevBest.attemptPenalty || 0) || 0,
        autoSubmitted: Number(prevBest && prevBest.autoSubmitted || 0) || 1,
        note: "\u062E\u0644\u0635\u062A \u0645\u062D\u0627\u0648\u0644\u0627\u062A\u0643 \u0644\u0644\u0648\u0627\u062C\u0628 \u062F\u0647 \u2014 \u0623\u0639\u0644\u0649 \u0646\u062A\u064A\u062C\u0629 \u0627\u062A\u062D\u0641\u0638\u062A \u0644\u064A\u0643 \u0647\u064A \u0627\u0644\u0644\u064A \u0647\u062A\u0638\u0647\u0631",
        result: { id: prevBest.id, score: prevBest.score, maxScore: prevBest.maxScore }
      }, { status: 200 });
    }
    if (attemptsUsed === 6) {
      try {
        await db.$executeRawUnsafe(
          "UPDATE HomeworkResult SET attemptNo = 7, autoSubmitted = 1 WHERE id = ?",
          prevBest.id
        );
      } catch (eAutoCols) {
        try {
          await db.$executeRawUnsafe("UPDATE HomeworkResult SET autoSubmitted = 1 WHERE id = ?", prevBest.id);
        } catch (eAuto2) {
        }
      }
      return NextResponse.json({
        success: true,
        alreadySubmitted: true,
        autoDelivered: true,
        attemptNo: 7,
        attemptPenalty: Number(prevBest.attemptPenalty || 0) || 0,
        autoSubmitted: 1,
        note: "\u062E\u0644\u0635\u062A \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0627\u0644\u0633\u062A\u0629 \u0627\u0644\u0645\u0633\u0645\u0648\u062D\u0629 \u2014 \u0627\u062A\u0633\u0644\u0651\u0645\u062A \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 \u0628\u0623\u0641\u0636\u0644 \u0646\u062A\u064A\u062C\u0629 (\u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0627\u0644\u0633\u0627\u0628\u0639\u0629)",
        result: { id: prevBest.id, score: prevBest.score, maxScore: prevBest.maxScore }
      }, { status: 200 });
    }
    var nextAttemptNo = attemptsUsed + 1;
    var attemptPenalty = 0;
    if (nextAttemptNo >= 5) attemptPenalty = 4;
    else if (nextAttemptNo >= 3) attemptPenalty = 2;
    try {
      var seqCheck = await checkHwSequential(homeworkId, studentId);
      if (!seqCheck.ok) {
        return NextResponse.json({ error: seqCheck.reason, sequentialLocked: true }, { status: seqCheck.code || 423 });
      }
    } catch (e) {
    }
    var homework = null;
    try {
      var hwRows = await db.$queryRawUnsafe(
        "SELECT id, title, questions, targetStudentIds, targetGroupIds FROM Homework WHERE id = ? LIMIT 1",
        homeworkId
      );
      homework = hwRows && hwRows.length > 0 ? hwRows[0] : null;
    } catch (e) {
      console.error("Fetch homework error:", e);
      return NextResponse.json({ error: "\u0627\u0644\u0648\u0627\u062C\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    if (!homework) {
      return NextResponse.json({ error: "\u0627\u0644\u0648\u0627\u062C\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    try {
      var tParsed = JSON.parse(String(homework.targetStudentIds || "[]"));
      var gParsed = [];
      try {
        var gpX = JSON.parse(String(homework.targetGroupIds || "[]"));
        if (Array.isArray(gpX)) gParsed = gpX;
      } catch (e) {
      }
      var allowedHw = true;
      if (Array.isArray(tParsed) && tParsed.length > 0 || gParsed.length > 0) {
        allowedHw = false;
        if (Array.isArray(tParsed) && tParsed.indexOf(String(studentId)) !== -1) allowedHw = true;
        if (!allowedHw && gParsed.length > 0) {
          try {
            var sgRowsHw = await db.$queryRawUnsafe("SELECT groupId FROM Student WHERE id = ? LIMIT 1", studentId);
            if (sgRowsHw && sgRowsHw.length > 0) {
              var sgHw = String(sgRowsHw[0].groupId || "");
              if (sgHw && gParsed.indexOf(sgHw) !== -1) allowedHw = true;
            }
          } catch (sgErr) {
          }
        }
      }
      if (!allowedHw) {
        return NextResponse.json({ error: "\u0627\u0644\u0648\u0627\u062C\u0628 \u062F\u0647 \u0645\u0634 \u0645\u0648\u062C\u0647 \u0644\u064A\u0643 \u2014 \u0643\u0644\u0645\u0646\u064A \u0644\u0648 \u0641\u064A\u0647 \u063A\u0644\u0637" }, { status: 403 });
      }
    } catch (e) {
    }
    var mcq = [];
    var writingQuestions = [];
    if (homework.questions) {
      try {
        var raw = typeof homework.questions === "string" ? JSON.parse(homework.questions) : homework.questions;
        if (Array.isArray(raw)) {
          raw.forEach(function(q, idx) {
            var isWriting = isWritingQuestion(q);
            if (isWriting) {
              writingQuestions.push({ q, origIdx: idx });
            } else {
              mcq.push({ q, origIdx: idx });
            }
          });
        }
      } catch (e) {
        console.error("Parse homework questions error:", e);
      }
    }
    if (mcq.length === 0 && writingQuestions.length === 0) {
      return NextResponse.json({ error: "\u0644\u0627 \u062A\u0648\u062C\u062F \u0623\u0633\u0626\u0644\u0629 \u0641\u064A \u0627\u0644\u0648\u0627\u062C\u0628" }, { status: 400 });
    }
    var score = 0;
    var maxScore = 0;
    var wrongQuestions = [];
    mcq.forEach(function(item) {
      var q = item.q;
      var origIdx = item.origIdx;
      var qText = q.question || q.q || "";
      var pts = typeof q.points === "number" && q.points > 0 ? q.points : 1;
      maxScore += pts;
      var opts = Array.isArray(q.options) ? q.options : [];
      var correctIdx = normalizeCorrectKey(q, opts);
      if (correctIdx < 0 || correctIdx >= opts.length) {
        var saRaw = lookupAnswer(answers, origIdx);
        wrongQuestions.push({
          origIdx,
          question: qText,
          studentAnswer: typeof saRaw === "number" && opts[saRaw] ? String.fromCharCode(65 + saRaw) + ") " + opts[saRaw] : saRaw !== void 0 && saRaw !== null ? String(saRaw) : "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629",
          correctAnswer: "\u26A0 \u0627\u0644\u0633\u0624\u0627\u0644 \u062F\u0647 \u0645\u062D\u062A\u0627\u062C \u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0645\u0633\u062A\u0631 \u2014 \u0625\u062C\u0627\u0628\u062A\u0647 \u0645\u0634 \u0645\u0624\u0643\u062F\u0629 \u0641\u064A \u0645\u0641\u062A\u0627\u062D \u0627\u0644\u062F\u0631\u062C\u0627\u062A",
          needsManualKey: true
        });
        return;
      }
      var studentAnswer = lookupAnswer(answers, origIdx);
      if (studentAnswer !== void 0 && studentAnswer !== null && Number(studentAnswer) === correctIdx) {
        score += pts;
      } else {
        wrongQuestions.push({
          /* (2026-و32) الفهرس الأصلي بيتخزن مع الحكم — شاشة المراجعة بتطابق بيه
             بدل مطابقة نص السؤال (نصين سؤال متكررين كانوا بيخلي السؤال اللي
             اتحل صح يظهر غلط — ده كان سبب شكاوى «بحل صح وبيظهرلي غلط») */
          origIdx,
          question: qText,
          studentAnswer: typeof studentAnswer === "number" && opts[studentAnswer] ? String.fromCharCode(65 + studentAnswer) + ") " + opts[studentAnswer] : "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629",
          correctAnswer: opts[correctIdx] ? String.fromCharCode(65 + correctIdx) + ") " + opts[correctIdx] : ""
        });
      }
    });
    if (maxScore === 0) {
      maxScore = mcq.length;
    }
    var mcqScore = score;
    var writingAnswers = [];
    writingQuestions.forEach(function(item) {
      var q = item.q;
      var pts = typeof q.points === "number" && q.points > 0 ? q.points : 1;
      maxScore += pts;
      var qText = q.question || q.q || "";
      var sa = lookupAnswer(answers, item.origIdx);
      var studentText = sa !== void 0 && sa !== null ? String(sa) : "";
      writingAnswers.push({
        /* (2026-و22) الفهرس الأصلي بيتخزن مع الحكم — شاشات العرض بتطابق بيه
           بدل ما تخمّن بالترتيب (المطابقة الموضعية كانت ببعثر الورق) */
        origIdx: item.origIdx,
        question: qText,
        answer: typeof studentText === "string" ? studentText : String(studentText || ""),
        points: pts,
        maxPoints: pts,
        modelAnswer: q.modelAnswer || q.answer || "",
        acceptedAnswers: Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers : [],
        needsGrading: true,
        gradingStatus: "pending",
        feedback: "\u062C\u0627\u0631\u064A \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A..."
      });
    });
    var resultId = "hwr_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
    var answersJson = "";
    if (answers !== void 0 && answers !== null) {
      var storedAnswers = answers;
      try {
        if (body && body.tableAnswers && typeof body.tableAnswers === "object" && !Array.isArray(body.tableAnswers) && Object.keys(body.tableAnswers).length > 0) {
          storedAnswers = Object.assign({}, answers, { __tableAnswers: body.tableAnswers });
        }
      } catch (eTa) {
      }
      try {
        answersJson = JSON.stringify(storedAnswers);
      } catch (e) {
        answersJson = "";
      }
    }
    var inserted = false;
    if (attemptsUsed === 0) {
      try {
        await db.$executeRawUnsafe(
          "INSERT INTO HomeworkResult (id, studentId, homeworkId, score, maxScore, answers, writingResults, attemptNo, attemptPenalty, autoSubmitted, submittedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP)",
          resultId,
          studentId,
          homeworkId,
          score,
          maxScore,
          answersJson,
          JSON.stringify(writingAnswers),
          nextAttemptNo,
          attemptPenalty
        );
        inserted = true;
      } catch (insertErr) {
        console.error("Insert homework result error:", insertErr);
        try {
          await db.$executeRawUnsafe(
            "INSERT INTO HomeworkResult (id, studentId, homeworkId, score, maxScore, answers, attemptNo, attemptPenalty, autoSubmitted, submittedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP)",
            resultId,
            studentId,
            homeworkId,
            score,
            maxScore,
            answersJson,
            nextAttemptNo,
            attemptPenalty
          );
          inserted = true;
        } catch (retryErr) {
          console.error("Retry insert homework result error:", retryErr);
          return NextResponse.json({ error: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0646\u062A\u064A\u062C\u0629" }, { status: 500 });
        }
      }
    } else {
      resultId = String(prevBest.id);
      try {
        await db.$executeRawUnsafe(
          "UPDATE HomeworkResult SET score = MAX(score, ?), maxScore = ?, answers = ?, writingResults = ?, attemptNo = ?, attemptPenalty = ? WHERE id = ?",
          Math.max(0, score - attemptPenalty),
          maxScore,
          answersJson,
          JSON.stringify(writingAnswers),
          nextAttemptNo,
          attemptPenalty,
          resultId
        );
        inserted = true;
      } catch (updateErr) {
        console.error("Update homework result (retake) error:", updateErr);
        try {
          await db.$executeRawUnsafe(
            "UPDATE HomeworkResult SET score = MAX(score, ?), maxScore = ?, answers = ? WHERE id = ?",
            Math.max(0, score - attemptPenalty),
            maxScore,
            answersJson,
            resultId
          );
          inserted = true;
        } catch (updateErr2) {
          console.error("Retry update homework result (retake) error:", updateErr2);
          return NextResponse.json({ error: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0646\u062A\u064A\u062C\u0629" }, { status: 500 });
        }
      }
    }
    var hasWriting = writingAnswers.length > 0;
    if (inserted && !hasWriting) {
      var requestOrigin = "";
      try {
        requestOrigin = new URL(request.url).origin;
      } catch (roErr) {
      }
      after(async function() {
        try {
          await notifyParentsOfResult({
            studentId,
            kind: "homework",
            title: String(homework.title || "\u0648\u0627\u062C\u0628"),
            score: Number(score) || 0,
            maxScore: Number(maxScore) || 0,
            siteUrl: requestOrigin
          });
        } catch (pnErr) {
          console.error("[hw-submit] parent notify error (ignored):", pnErr);
        }
      });
    }
    if (inserted && hasWriting) {
      var requestOriginSub = "";
      try {
        requestOriginSub = new URL(request.url).origin;
      } catch (roErrSub) {
      }
      after(async function() {
        try {
          await notifyParentsOfSubmission({
            studentId,
            kind: "homework",
            title: String(homework.title || "\u0648\u0627\u062C\u0628"),
            siteUrl: requestOriginSub
          });
        } catch (pnErrSub) {
          console.error("[hw-submit] parent submit notify error (ignored):", pnErrSub);
        }
      });
    }
    var responsePayload = {
      success: true,
      submitted: true,
      pendingGrading: hasWriting,
      attemptNo: nextAttemptNo,
      attemptPenalty,
      result: {
        id: resultId,
        score,
        maxScore,
        submittedAt: (/* @__PURE__ */ new Date()).toISOString(),
        wrongQuestions,
        writingAnswers,
        hasWritingQuestions: hasWriting,
        writingGraded: false,
        writingScore: 0
      }
    };
    var decisiveImageFallback = function(wa) {
      var hasRealWork = (wa.answer || "").replace(/\[📷[^\]]*\]/g, "").trim().length > 0;
      if (!hasRealWork) {
        return Object.assign({}, wa, {
          gradingStatus: "graded",
          needsGrading: false,
          isCorrect: false,
          awardedPoints: 0,
          feedback: "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629"
        });
      }
      return Object.assign({}, wa, {
        gradingStatus: "graded",
        needsGrading: false,
        isCorrect: false,
        awardedPoints: Math.ceil(wa.points / 2),
        aiExtractedAnswer: "(\u0635\u0648\u0631\u0629 \u0627\u0644\u062D\u0644 \u0645\u0642\u062F\u0631\u0646\u0627\u0634 \u0646\u0642\u0631\u0627\u0647\u0627 \u0628\u062F\u0642\u0629)",
        aiIsCorrect: false,
        aiFeedback: "\u0635\u0648\u0631\u0629 \u0627\u0644\u062D\u0644 \u0627\u062A\u0631\u0641\u0639\u062A \u2014 \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u0622\u0644\u064A \u0645\u062D\u062A\u0627\u062C \u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0645\u0633\u062A\u0631 \u0644\u0644\u062F\u0631\u062C\u0629 \u062F\u064A",
        feedback: "\u0635\u0648\u0631\u0629 \u0627\u0644\u062D\u0644 \u0627\u062A\u0631\u0641\u0639\u062A \u2014 \u062F\u0631\u062C\u0629 \u0645\u0624\u0642\u062A\u0629 \u0644\u062D\u062F \u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0645\u0633\u062A\u0631 (\u064A\u0642\u062F\u0631 \u064A\u0639\u062F\u0644\u0647\u0627 \u0645\u0646 \u0644\u0648\u062D\u062A\u0647)"
      });
    };
    var gradeOneWriting = async function(wa) {
      var answerText = (wa.answer || "").trim();
      var mediaIds = extractImageMediaIds(answerText);
      if (mediaIds.length > 0) {
        try {
          var gradeData = await gradeImageAnswer({
            mediaId: mediaIds[0],
            question: wa.question,
            modelAnswer: wa.modelAnswer,
            acceptedAnswers: wa.acceptedAnswers,
            maxPoints: wa.points,
            /* (و44) النص الكامل — الجدول المكتوب بالكيبورد يتحسب مع الرسمة */
            studentText: answerText,
            /* (2026-س1) كل صفحات الحل — لو الطالب صور الحل على كذا صورة الكل يتقرا */
            allMediaIds: mediaIds
          });
          if (gradeData && !gradeData.needsGrading) {
            return Object.assign({}, wa, {
              gradingStatus: "graded",
              needsGrading: false,
              aiExtractedAnswer: gradeData.extractedAnswer || "",
              aiIsCorrect: gradeData.isCorrect === true,
              aiFeedback: gradeData.feedback || "",
              aiAwardedPoints: gradeData.awardedPoints || 0,
              isCorrect: gradeData.isCorrect === true,
              awardedPoints: gradeData.awardedPoints || 0,
              feedback: gradeData.feedback || ""
            });
          }
          return decisiveImageFallback(wa);
        } catch (gradeErr) {
          console.error("[HW BG] AI grade image error:", gradeErr);
          return decisiveImageFallback(wa);
        }
      }
      if (!answerText || answerText === "[\u{1F4F7} \u0635\u0648\u0631\u0629 \u0645\u0631\u0641\u0642\u0629]") {
        return Object.assign({}, wa, {
          gradingStatus: "graded",
          needsGrading: false,
          isCorrect: false,
          awardedPoints: 0,
          feedback: "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629"
        });
      }
      if (!wa.modelAnswer && (!wa.acceptedAnswers || wa.acceptedAnswers.length === 0)) {
        try {
          var noModelGrade = await gradeTextAnswer({
            question: wa.question,
            studentAnswer: answerText,
            modelAnswer: "",
            acceptedAnswers: wa.acceptedAnswers,
            maxPoints: wa.points
          });
          if (noModelGrade) {
            return Object.assign({}, wa, {
              gradingStatus: "graded",
              needsGrading: false,
              aiExtractedAnswer: answerText,
              aiIsCorrect: noModelGrade.isCorrect === true,
              aiFeedback: noModelGrade.feedback || "",
              aiAwardedPoints: noModelGrade.awardedPoints || 0,
              isCorrect: noModelGrade.isCorrect === true,
              awardedPoints: noModelGrade.awardedPoints || 0,
              feedback: noModelGrade.feedback || ""
            });
          }
        } catch (noModelErr) {
          console.error("[HW BG] no-model-answer grade error:", noModelErr);
        }
        var hasWork = answerText.replace(/\[📷[^\]]*\]/g, "").trim().length >= 3;
        return Object.assign({}, wa, {
          gradingStatus: "graded",
          needsGrading: false,
          isCorrect: hasWork,
          awardedPoints: hasWork ? Math.ceil(wa.points / 2) : 0,
          feedback: hasWork ? "\u0625\u062C\u0627\u0628\u0629 \u0645\u0643\u062A\u0648\u0628\u0629 \u2014 \u0627\u0644\u0645\u0633\u062A\u0631 \u0647\u064A\u0638\u0628\u0637 \u0627\u0644\u062F\u0631\u062C\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629" : "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629"
        });
      }
      if (quickTextMatch(answerText, wa.modelAnswer, wa.acceptedAnswers)) {
        var fcNote = (finalAnswerCandidates(answerText)[0] || answerText.trim() || "").slice(0, 40);
        var noteTxt = "\u0628\u0631\u0627\u0641\u0648 \u0639\u0644\u064A\u0643 \u2713 \u0625\u062C\u0627\u0628\u062A\u0643 \u0635\u062D \u2014 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 (" + fcNote + ") \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629";
        return Object.assign({}, wa, {
          gradingStatus: "graded",
          needsGrading: false,
          isCorrect: true,
          awardedPoints: wa.points,
          aiExtractedAnswer: answerText,
          aiIsCorrect: true,
          aiFeedback: noteTxt,
          aiAwardedPoints: wa.points,
          feedback: noteTxt
        });
      }
      try {
        var textGrade = await gradeTextAnswer({
          question: wa.question,
          studentAnswer: answerText,
          modelAnswer: wa.modelAnswer,
          acceptedAnswers: wa.acceptedAnswers,
          maxPoints: wa.points
        });
        if (textGrade && !textGrade.needsGrading) {
          return Object.assign({}, wa, {
            gradingStatus: "graded",
            needsGrading: false,
            isCorrect: textGrade.isCorrect === true,
            awardedPoints: textGrade.awardedPoints || 0,
            aiExtractedAnswer: answerText,
            aiIsCorrect: textGrade.isCorrect === true,
            aiFeedback: textGrade.feedback || "",
            aiAwardedPoints: textGrade.awardedPoints || 0,
            feedback: textGrade.feedback || ""
          });
        }
        var fb1 = gradeFallbackDecisive({
          question: wa.question,
          answer: answerText,
          modelAnswer: wa.modelAnswer || "",
          acceptedAnswers: wa.acceptedAnswers || [],
          points: wa.points
        });
        return Object.assign({}, wa, {
          gradingStatus: "graded",
          needsGrading: false,
          isCorrect: fb1.isCorrect,
          awardedPoints: fb1.awardedPoints,
          feedback: fb1.feedback
        });
      } catch (textGradeErr) {
        console.error("[HW BG] AI text grading error:", textGradeErr);
        var fb2 = gradeFallbackDecisive({
          question: wa.question,
          answer: answerText,
          modelAnswer: wa.modelAnswer || "",
          acceptedAnswers: wa.acceptedAnswers || [],
          points: wa.points
        });
        return Object.assign({}, wa, {
          gradingStatus: "graded",
          needsGrading: false,
          isCorrect: fb2.isCorrect,
          awardedPoints: fb2.awardedPoints,
          feedback: fb2.feedback
        });
      }
    };
    var backgroundGrading = async function() {
      var gradedList = writingAnswers.slice();
      var writingScore = 0;
      var persistPartial = async function() {
        try {
          writingScore = 0;
          for (var s = 0; s < gradedList.length; s++) {
            writingScore += Number(gradedList[s] && gradedList[s].awardedPoints || 0);
          }
          await db.$executeRawUnsafe(
            "UPDATE HomeworkResult SET score = MAX(score, ?), writingResults = ? WHERE id = ?",
            Math.max(0, mcqScore + writingScore - attemptPenalty),
            JSON.stringify(gradedList),
            resultId
          );
        } catch (pErr) {
          console.error("[HW BG] Partial persist error:", pErr);
          try {
            await db.$executeRawUnsafe(
              "UPDATE HomeworkResult SET score = MAX(score, ?) WHERE id = ?",
              Math.max(0, mcqScore + writingScore - attemptPenalty),
              resultId
            );
          } catch (pErr2) {
          }
        }
      };
      var hwTasks = writingAnswers.map(function(wa, gi) {
        return async function() {
          try {
            var gOne = await gradeOneWriting(wa);
            gradedList[gi] = gOne;
          } catch (oneErr) {
            console.error("[HW BG] grade one writing error:", oneErr);
          }
          await persistPartial();
        };
      });
      await runGradePool(hwTasks, 2, 400);
      for (var fi = 0; fi < gradedList.length; fi++) {
        var fg = gradedList[fi];
        if (fg && fg.gradingStatus === "graded") continue;
        var fAns = String(fg && fg.answer || "");
        var fPts = Number(fg && fg.points || 1);
        if (/\[📷/.test(fAns)) {
          var hasWorkF = fAns.replace(/\[📷[^\]]*\]/g, "").trim().length > 0;
          gradedList[fi] = Object.assign({}, fg, {
            gradingStatus: "graded",
            needsGrading: false,
            isCorrect: false,
            awardedPoints: hasWorkF ? Math.ceil(fPts / 2) : 0,
            feedback: hasWorkF ? "\u0635\u0648\u0631\u0629 \u0627\u0644\u062D\u0644 \u0627\u062A\u0631\u0641\u0639\u062A \u2014 \u062F\u0631\u062C\u0629 \u0645\u0624\u0642\u062A\u0629 \u0644\u062D\u062F \u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0645\u0633\u062A\u0631 (\u064A\u0642\u062F\u0631 \u064A\u0639\u062F\u0644\u0647\u0627 \u0645\u0646 \u0644\u0648\u062D\u062A\u0647)" : "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629"
          });
        } else if (!fAns.trim() || fAns.trim() === "[\u{1F4F7} \u0635\u0648\u0631\u0629 \u0645\u0631\u0641\u0642\u0629]") {
          gradedList[fi] = Object.assign({}, fg, {
            gradingStatus: "graded",
            needsGrading: false,
            isCorrect: false,
            awardedPoints: 0,
            feedback: "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629"
          });
        } else {
          var fbF = gradeFallbackDecisive({
            question: fg && fg.question || "",
            answer: fAns,
            modelAnswer: fg && fg.modelAnswer || "",
            acceptedAnswers: fg && fg.acceptedAnswers || [],
            points: fPts
          });
          gradedList[fi] = Object.assign({}, fg, {
            gradingStatus: "graded",
            needsGrading: false,
            isCorrect: fbF.isCorrect,
            awardedPoints: fbF.awardedPoints,
            feedback: fbF.feedback
          });
        }
      }
      await persistPartial();
      try {
        var requestOriginBg = "";
        try {
          requestOriginBg = new URL(request.url).origin;
        } catch (roErr2) {
        }
        await notifyParentsOfResult({
          studentId,
          kind: "homework",
          title: String(homework.title || "\u0648\u0627\u062C\u0628"),
          score: mcqScore + writingScore,
          maxScore: Number(maxScore) || 0,
          siteUrl: requestOriginBg
        });
      } catch (pnErr) {
        console.error("w-submit] parent notify bg error (ignored):", pnErr);
      }
      /* (و137) تسوية توقعات الواجب بعد اكتمال الدرجة النهائية للمقالات */
      try {
        var gfyBg = await import("@/lib/gamify");
        await gfyBg.settleBets(studentId);
      } catch (eSettleBg) {
        console.error("[hw-submit] bet settle bg error (ignored):", eSettleBg);
      }
      console.log("[HW BG] Grading done for", resultId, "\u2014 final score", mcqScore + writingScore + "/" + maxScore);
    };
    if (hasWriting && inserted) {
      after(backgroundGrading);
    }
    try {
      await pruneHomeworkAnswerMedia();
    } catch (e) {
    }
    /* (وN17) تحدي الإكس بي اليومي — تسليم الواجب بيعد حل سؤال النهاردة */
    after(async function() {
      try {
        var mXp = await import("@/lib/xp-streak");
        await mXp.bumpXpStreak(studentId);
      } catch (eXp) {
      }
      /* (و137) تسوية التوقعات فورًا للواجب اللي من غير مقالي — الدرجة نهائية هنا */
      if (!hasWriting) {
        try {
          var gfy = await import("@/lib/gamify");
          await gfy.settleBets(studentId);
        } catch (eSettle) {
          console.error("[hw-submit] bet settle error (ignored):", eSettle);
        }
      }
    });
    /* (و147) نتيجة التوقع فورًا مع رد التسليم — للواجب اللي من غير مقالي
       الدرجة نهائية هنا فبنحسب التوقع دلوقتي ونبعت النتيجة مع الرد
       عشان الطالب يشوف «مبروك كسبت 3 نقاط» أو «اتخصم منك 5 نقاط» حالاً.
       (الواجبات المقالية بتتسوي في الخلفية بعد التصحيح النهائي — فوق) */
    if (!hasWriting && inserted) {
      try {
        var gfySync = await import("@/lib/gamify");
        var settleSync = await gfySync.settleBets(studentId);
        if (settleSync && settleSync.settled && settleSync.settled.length) {
          responsePayload.betResult = settleSync.settled[0];
        }
      } catch (eSettleSync) {
        console.error("[hw-submit] bet settle sync error (ignored):", eSettleSync);
      }
    }
    return NextResponse.json(responsePayload);
  } catch (error) {
    console.error("Homework submit error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u0633\u0644\u064A\u0645 \u0627\u0644\u0648\u0627\u062C\u0628" }, { status: 500 });
  }
}
