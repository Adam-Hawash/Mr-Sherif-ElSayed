// @ts-nocheck
import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { gradeImageAnswer, gradeTextAnswer, extractImageMediaIds } from "@/lib/ai-image-grader";
import { regradeExamResult, gradesLookPending, questionsHaveWriting } from "@/lib/regrade-core";
import { resolveQuestionsForStudent, splitForDisplay } from "@/lib/exam-models";
import { gradeFallbackDecisive, quickSmartMatch } from "@/lib/smart-grader";
import { normalizeCorrectKey } from "@/lib/correct-key";
import { verifyAdminRequest } from "@/lib/admin-session";
import { isOwnedStudent } from "@/lib/ownership";
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const examId = searchParams.get("examId");
  const studentId = searchParams.get("studentId");
  /* التحصين v3 (الملكية): نتايج الطالب بيانات خاصة — مفيش قراءة بأي
     studentId من غير هوية مؤكدة (رقم مطابق أو جلسة أدمن) */
  if (studentId) {
    var ownedExamRes = false;
    try {
      ownedExamRes = await isOwnedStudent(studentId, searchParams.get("phone") || "");
    } catch (eOwn) {
      ownedExamRes = false;
    }
    if (!ownedExamRes) {
      return NextResponse.json(
        { error: "غير مصرح — تأكد إنك بتفتح بياناتك بنفسك" },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }
  }
  if (studentId && !examId) {
    try {
      try {
        await db.$executeRawUnsafe('ALTER TABLE ExamResult ADD COLUMN writingGrades TEXT DEFAULT ""');
      } catch (e) {
      }
      var rows = await db.$queryRawUnsafe(
        "SELECT id, examId, studentId, score, maxScore, submittedAt, writingGrades FROM ExamResult WHERE studentId = ?",
        studentId
      );
      var examShowMap2 = {};
      try {
        var exIdList2 = [];
        (rows || []).forEach(function(r2) {
          if (r2 && r2.examId && exIdList2.indexOf(r2.examId) === -1) exIdList2.push(r2.examId);
        });
        if (exIdList2.length > 0) {
          try {
            await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN showResult INTEGER DEFAULT 0");
          } catch (eS2) {
          }
          var phS2 = exIdList2.map(function() {
            return "?";
          }).join(",");
          var srRows2 = await db.$queryRawUnsafe("SELECT id, showResult FROM Exam WHERE id IN (" + phS2 + ")", ...exIdList2);
          (srRows2 || []).forEach(function(sr) {
            examShowMap2[sr.id] = sr.showResult === 1 || sr.showResult === true;
          });
        }
      } catch (eMap2) {
      }
      var minimal = (rows || []).map(function(r2) {
        if (examShowMap2[r2.examId] !== true) return { id: r2.id, examId: r2.examId, submittedAt: r2.submittedAt };
        var wgArr3 = [];
        try {
          wgArr3 = r2.writingGrades ? JSON.parse(r2.writingGrades) : [];
        } catch (eW3) {
          wgArr3 = [];
        }
        return { id: r2.id, examId: r2.examId, studentId: r2.studentId, score: r2.score, maxScore: r2.maxScore, submittedAt: r2.submittedAt, writingGrades: wgArr3 };
      });
      try {
        var pendingIds = [];
        var qMap = {};
        try {
          var qRows = await db.$queryRawUnsafe("SELECT er.id AS rid, e.questions AS qs FROM ExamResult er INNER JOIN Exam e ON e.id = er.examId WHERE er.studentId = ?", studentId);
          (qRows || []).forEach(function(qr) {
            qMap[qr.rid] = qr.qs;
          });
        } catch (e) {
        }
        for (var pi = 0; pi < (rows || []).length; pi++) {
          var rid = rows[pi].id;
          if (gradesLookPending(rows[pi].writingGrades) && questionsHaveWriting(qMap[rid])) pendingIds.push(rid);
        }
        if (pendingIds.length > 0) {
          var healIds = pendingIds.slice(0, 10);
          after(async function() {
            for (var hi = 0; hi < healIds.length; hi++) {
              try {
                await regradeExamResult(healIds[hi]);
              } catch (e) {
              }
            }
          });
        }
      } catch (e) {
      }
      return NextResponse.json({ results: minimal });
    } catch (error) {
      console.error("Student exam results error:", error);
      try {
        var rows2 = await db.$queryRawUnsafe(
          "SELECT id, examId, submittedAt FROM ExamResult WHERE studentId = ?",
          studentId
        );
        return NextResponse.json({ results: (rows2 || []).map(function(r2) {
          return { id: r2.id, examId: r2.examId, submittedAt: r2.submittedAt };
        }) });
      } catch (e2) {
        return NextResponse.json({ results: [] });
      }
    }
  }
  if (studentId && examId) {
    try {
      var showResRows = [];
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN showResult INTEGER DEFAULT 0");
      } catch (e) {
      }
      try {
        showResRows = await db.$queryRawUnsafe("SELECT showResult FROM Exam WHERE id = ? LIMIT 1", examId);
      } catch (e) {
      }
      var showOn = !!(showResRows && showResRows.length > 0 && (showResRows[0].showResult === 1 || showResRows[0].showResult === true));
      if (showOn) {
        try {
          await db.$executeRawUnsafe('ALTER TABLE ExamResult ADD COLUMN writingResults TEXT DEFAULT ""');
        } catch (e) {
        }
        var fullRows = await db.$queryRawUnsafe(
          "SELECT id, examId, studentId, score, maxScore, submittedAt, writingGrades FROM ExamResult WHERE studentId = ? AND examId = ? LIMIT 1",
          studentId,
          examId
        );
        var withGrades = [];
        var pendingShowIds = [];
        for (var wi2 = 0; wi2 < (fullRows || []).length; wi2++) {
          var rRow = fullRows[wi2];
          var wgArr = [];
          try {
            wgArr = rRow.writingGrades ? JSON.parse(rRow.writingGrades) : [];
          } catch (e) {
            wgArr = [];
          }
          try {
            if (gradesLookPending(rRow.writingGrades)) pendingShowIds.push(rRow.id);
          } catch (pErr) {
          }
          withGrades.push({
            id: rRow.id,
            examId: rRow.examId,
            studentId: rRow.studentId,
            score: rRow.score,
            maxScore: rRow.maxScore,
            submittedAt: rRow.submittedAt,
            writingGrades: wgArr
          });
        }
        if (pendingShowIds.length > 0) {
          after(async function() {
            for (var hi22 = 0; hi22 < pendingShowIds.length; hi22++) {
              try {
                await regradeExamResult(pendingShowIds[hi22]);
              } catch (e) {
              }
            }
          });
        }
        return NextResponse.json({ results: withGrades });
      }
      var rows = await db.$queryRawUnsafe(
        "SELECT id, examId FROM ExamResult WHERE studentId = ? AND examId = ? LIMIT 1",
        studentId,
        examId
      );
      return NextResponse.json({ results: rows || [] });
    } catch (error) {
      console.error("Exam result check error:", error);
      return NextResponse.json({ results: [] });
    }
  }
  if (!examId) {
    return NextResponse.json({ error: "examId required" }, { status: 400 });
  }
  var admGate = await verifyAdminRequest();
  if (!admGate) {
    return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  }
  try {
    let lookupAnswer = function(studentAns2, origIdx) {
      try {
        if (Array.isArray(studentAns2)) return studentAns2[origIdx];
        if (studentAns2 !== null && typeof studentAns2 === "object") {
          return studentAns2[origIdx] !== void 0 ? studentAns2[origIdx] : studentAns2[String(origIdx)];
        }
      } catch (e) {
      }
      return void 0;
    }, wsReviewFields = function(q, origIdx, studentAns2) {
      var out = { origIdx };
      if (q) {
        if (q.table) out.table = q.table;
        if (q.figure) out.figure = q.figure;
        if (q.srcName) out.srcName = q.srcName;
        if (q.sourcePage !== void 0) out.sourcePage = q.sourcePage;
      }
      try {
        if (studentAns2 && !Array.isArray(studentAns2) && typeof studentAns2 === "object" && studentAns2.__tableAnswers && typeof studentAns2.__tableAnswers === "object") {
          var ta = studentAns2.__tableAnswers[String(origIdx)] !== void 0 ? studentAns2.__tableAnswers[String(origIdx)] : studentAns2.__tableAnswers[origIdx];
          if (ta) out.tableAnswers = ta;
        }
      } catch (e) {
      }
      return out;
    };
    try {
      await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS ExamResult (id TEXT PRIMARY KEY, examId TEXT NOT NULL, studentId TEXT NOT NULL, score REAL DEFAULT 0, maxScore REAL DEFAULT 100, submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP)");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe('ALTER TABLE ExamResult ADD COLUMN answers TEXT DEFAULT ""');
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe('ALTER TABLE ExamResult ADD COLUMN writingGrades TEXT DEFAULT ""');
    } catch (e) {
    }
    var examInfo = null;
    try {
      var examRows = await db.$queryRawUnsafe(
        // (2026-و22) النماذج معانا — كل طالب بيتعرض أسئلة نموذجه هو
        "SELECT id, title, grade, questions, models, modelMode, fixedModel, passScore FROM Exam WHERE id = ? LIMIT 1",
        examId
      );
      examInfo = examRows && examRows.length > 0 ? examRows[0] : null;
    } catch (e) {
      console.error("Exam lookup error:", e);
      try {
        examInfo = await db.exam.findUnique({ where: { id: examId }, select: { id: true, title: true, grade: true, questions: true, models: true, modelMode: true, fixedModel: true, passScore: true } });
      } catch (e2) {
      }
    }
    if (!examInfo) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }
    var rawResults = [];
    try {
      rawResults = await db.$queryRawUnsafe(
        "SELECT id, examId, studentId, score, maxScore, submittedAt, answers, writingGrades FROM ExamResult WHERE examId = ? ORDER BY submittedAt DESC",
        examId
      ) || [];
    } catch (e) {
      console.error("Exam results fetch error:", e);
      try {
        var prismaResults = await db.examResult.findMany({
          where: { examId },
          orderBy: { submittedAt: "desc" }
        });
        rawResults = prismaResults.map((r2) => ({ ...r2, answers: "", writingGrades: "" }));
      } catch (e2) {
        rawResults = [];
      }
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
    var examQuestions = [];
    try {
      if (examInfo.questions) {
        var raw = typeof examInfo.questions === "string" ? JSON.parse(examInfo.questions) : examInfo.questions;
        if (Array.isArray(raw)) examQuestions = raw;
      }
    } catch (e) {
    }
    var mcqQs = [];
    var writingQs = [];
    splitForDisplay(examQuestions, mcqQs, writingQs);
    var passScore = examInfo.passScore || 50;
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
      var studentQuestions = resolveQuestionsForStudent(examInfo, r.studentId, examId);
      var mcqQsS = [];
      var writingQsS = [];
      splitForDisplay(studentQuestions, mcqQsS, writingQsS);
      var allQuestions = [];
      var wrongQuestions = [];
      var writingAnswers = [];
      var storedByOrig = {};
      try {
        var storedArr = r.writingGrades ? typeof r.writingGrades === "string" ? JSON.parse(r.writingGrades) : r.writingGrades : [];
        if (Array.isArray(storedArr)) {
          storedArr.forEach(function(sg) {
            if (sg && typeof sg.origIdx === "number") storedByOrig[sg.origIdx] = sg;
          });
        }
      } catch (e) {
      }
      mcqQsS.forEach(function(item, qi) {
        var q = item.q;
        var origIdx = item.origIdx;
        var qText2 = q.question || q.q || "";
        var opts = Array.isArray(q.options) ? q.options : [];
        var correctIdx = normalizeCorrectKey(q, opts);
        var keyless = correctIdx < 0 || correctIdx >= opts.length;
        var ans = lookupAnswer(studentAns, origIdx);
        var isCorrect = ans !== void 0 && ans !== null && Number(ans) === correctIdx;
        var studentAnswerText = typeof ans === "number" && opts[ans] && opts[ans] !== "N/A" ? String.fromCharCode(65 + ans) + ") " + opts[ans] : "Not answered";
        var correctAnswerText = keyless ? "\u26A0 \u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0633\u0624\u0627\u0644 \u0645\u0634 \u0645\u0624\u0643\u062F\u0629 \u0641\u064A \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u2014 \u0645\u062D\u062A\u0627\u062C\u0629 \u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0645\u0633\u062A\u0631" : opts[correctIdx] && opts[correctIdx] !== "N/A" ? String.fromCharCode(65 + correctIdx) + ") " + opts[correctIdx] : q.modelAnswer || "No correct answer stored";
        allQuestions.push(Object.assign({
          type: "mcq",
          question: qText2,
          studentAnswer: studentAnswerText,
          correctAnswer: correctAnswerText,
          isCorrect
        }, wsReviewFields(q, origIdx, studentAns)));
        if (!isCorrect) {
          wrongQuestions.push({
            question: qText2,
            studentAnswer: studentAnswerText,
            correctAnswer: correctAnswerText
          });
        }
      });
      for (var wi = 0; wi < writingQsS.length; wi++) {
        var wItem = writingQsS[wi];
        var wq = wItem.q;
        var wOrigIdx = wItem.origIdx;
        var qText = wq.question || wq.q || "";
        var studentText = "";
        var lookedUp = lookupAnswer(studentAns, wOrigIdx);
        studentText = lookedUp !== void 0 && lookedUp !== null ? String(lookedUp) : "";
        studentText = typeof studentText === "string" ? studentText : String(studentText || "");
        var modelAnswer = wq.modelAnswer || wq.answer || "";
        var acceptedAnswers = Array.isArray(wq.acceptedAnswers) ? wq.acceptedAnswers : [];
        var pts = typeof wq.points === "number" && wq.points > 0 ? wq.points : 5;
        var stored = storedByOrig[wOrigIdx];
        if (stored) {
          var storedNeedsReview = stored.needsGrading === true || stored.gradingStatus === "needsGrading" || stored.gradingStatus === "pending";
          var storedAwarded = storedNeedsReview ? 0 : Math.min(Math.max(Math.round(Number(stored.awardedPoints) || 0), 0), pts);
          var storedIsCorrect = storedNeedsReview ? false : stored.isCorrect === true ? true : stored.isCorrect === false ? false : storedAwarded >= Math.ceil(pts * 0.5) && storedAwarded > 0;
          var storedExtracted = stored.aiExtractedAnswer || (String(stored.answer || "") !== "" ? String(stored.answer) : "");
          var storedFeedback = storedNeedsReview ? stored.feedback || "\u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u0630\u0643\u064A \u0645\u062D\u062A\u0627\u062C \u064A\u062A\u0623\u0643\u062F \u2014 \u0645\u062D\u062A\u0627\u062C\u0629 \u0645\u0631\u0627\u062C\u0639\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641" : stored.feedback || (storedIsCorrect ? "\u0635\u062D" : "\u063A\u0644\u0637");
          var storedAnsText = String(stored.answer || studentText || "");
          allQuestions.push(Object.assign({
            type: "writing",
            question: qText,
            studentAnswer: storedAnsText,
            correctAnswer: stored.modelAnswer || modelAnswer,
            isCorrect: storedIsCorrect,
            aiExtractedAnswer: storedExtracted,
            aiIsCorrect: storedIsCorrect,
            aiFeedback: storedFeedback,
            imageGraded: /\[📷/.test(storedAnsText),
            textGraded: !/\[📷/.test(storedAnsText),
            needsGrading: storedNeedsReview,
            isGraded: !storedNeedsReview,
            awardedPoints: storedAwarded,
            maxPoints: stored.maxPoints || pts
          }, wsReviewFields(wq, wOrigIdx, studentAns)));
          writingAnswers.push({
            question: qText,
            answer: storedAnsText,
            points: pts,
            modelAnswer: stored.modelAnswer || modelAnswer,
            acceptedAnswers,
            needsGrading: storedNeedsReview,
            aiExtractedAnswer: storedExtracted,
            aiIsCorrect: storedIsCorrect,
            aiFeedback: storedFeedback,
            imageGraded: /\[📷/.test(storedAnsText),
            textGraded: !/\[📷/.test(storedAnsText),
            isGraded: !storedNeedsReview,
            isCorrect: storedIsCorrect,
            awardedPoints: storedAwarded,
            maxPoints: stored.maxPoints || pts
          });
          continue;
        }
        var aiExtracted = "";
        var aiIsCorrect = false;
        var aiFeedback = "";
        var imageGraded = false;
        var textGraded = false;
        var needsGrading = false;
        if (!studentText || studentText === "[\u{1F4F7} \u0635\u0648\u0631\u0629 \u0645\u0631\u0641\u0642\u0629]" || studentText.trim() === "") {
          needsGrading = false;
          aiFeedback = "\u0644\u0645 \u064A\u062C\u0628 \u0627\u0644\u0637\u0627\u0644\u0628";
          aiExtracted = "(\u0641\u0627\u0631\u063A)";
        } else if (!modelAnswer) {
          try {
            var fbGrade = gradeFallbackDecisive({ question: qText, answer: studentText, modelAnswer: "", acceptedAnswers, points: pts });
            aiExtracted = studentText || "(\u0641\u0627\u0631\u063A)";
            aiIsCorrect = fbGrade.isCorrect === true;
            aiFeedback = fbGrade.feedback || "\u062A\u0645 \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0622\u0644\u064A\u0627\u064B";
            textGraded = true;
          } catch (e) {
            aiFeedback = "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629";
            aiExtracted = "(\u0641\u0627\u0631\u063A)";
          }
        } else {
          var mediaIds = extractImageMediaIds(studentText);
          if (mediaIds.length > 0) {
            try {
              var gradeData = await gradeImageAnswer({
                mediaId: mediaIds[0],
                question: qText,
                modelAnswer,
                acceptedAnswers,
                maxPoints: pts
              });
              if (gradeData) {
                aiExtracted = gradeData.extractedAnswer || "(\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C)";
                aiIsCorrect = gradeData.isCorrect === true;
                aiFeedback = gradeData.feedback || (gradeData.isCorrect ? "\u0635\u062D" : "\u063A\u0644\u0637");
                imageGraded = true;
              }
            } catch (e) {
              console.error("[Exam Results] AI grade image error:", e);
              aiFeedback = "\u0641\u0634\u0644 \u0627\u0644\u062A\u0635\u062D\u064A\u062D";
              aiExtracted = "(\u0641\u0634\u0644 \u0627\u0644\u0640 AI)";
            }
          } else {
            var qm = quickSmartMatch(studentText, modelAnswer, acceptedAnswers || []);
            if (qm === true) {
              aiExtracted = studentText;
              aiIsCorrect = true;
              aiFeedback = "\u0635\u062D \u2014 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0645\u0637\u0627\u0628\u0642\u0629 \u0628\u0627\u0644\u0642\u064A\u0645\u0629";
              textGraded = true;
            } else {
              try {
                var eTextGrade = await gradeTextAnswer({
                  question: qText,
                  studentAnswer: studentText,
                  modelAnswer,
                  acceptedAnswers,
                  maxPoints: pts
                });
                if (eTextGrade) {
                  aiExtracted = studentText;
                  aiIsCorrect = eTextGrade.isCorrect === true;
                  aiFeedback = eTextGrade.feedback || (eTextGrade.isCorrect ? "\u0635\u062D" : "\u063A\u0644\u0637");
                  textGraded = true;
                }
              } catch (e) {
                console.error("[Exam Results] AI text grading error:", e);
                aiFeedback = "\u0641\u0634\u0644 \u0627\u0644\u062A\u0635\u062D\u064A\u062D";
              }
            }
          }
        }
        var isGraded = imageGraded || textGraded;
        allQuestions.push(Object.assign({
          type: "writing",
          question: qText,
          studentAnswer: studentText,
          correctAnswer: modelAnswer,
          isCorrect: isGraded ? aiIsCorrect : false,
          aiExtractedAnswer: aiExtracted,
          aiIsCorrect,
          aiFeedback,
          imageGraded,
          textGraded,
          needsGrading,
          isGraded
        }, wsReviewFields(wq, wOrigIdx, studentAns)));
        writingAnswers.push({
          question: qText,
          answer: typeof studentText === "string" ? studentText : String(studentText || ""),
          points: pts,
          modelAnswer,
          acceptedAnswers,
          needsGrading,
          aiExtractedAnswer: aiExtracted,
          aiIsCorrect,
          aiFeedback,
          imageGraded,
          textGraded,
          isGraded,
          isCorrect: isGraded ? aiIsCorrect : false,
          awardedPoints: isGraded ? aiIsCorrect ? pts : 0 : 0
        });
      }
      results.push({
        id: r.id,
        studentId: r.studentId,
        student: {
          name: student.name || "\u0637\u0627\u0644\u0628 \u0645\u062D\u0630\u0648\u0641",
          phone: student.phone || "",
          grade: student.grade || examInfo.grade || ""
        },
        score: r.score || 0,
        maxScore: r.maxScore || 100,
        submittedAt: r.submittedAt,
        passed: (r.score || 0) >= passScore,
        allQuestions,
        wrongQuestions,
        writingAnswers,
        hasWritingAnswers: writingAnswers.length > 0
      });
    }
    var notTaken = [];
    try {
      var submittedIds = rawResults.map(function(r2) {
        return r2.studentId;
      });
      if (submittedIds.length > 0) {
        var notPlaceholders = submittedIds.map(function() {
          return "?";
        }).join(",");
        notTaken = await db.$queryRawUnsafe(
          "SELECT id, name, phone FROM Student WHERE grade = ? AND status = ? AND id NOT IN (" + notPlaceholders + ")",
          examInfo.grade,
          "approved",
          ...submittedIds
        ) || [];
      } else {
        notTaken = await db.$queryRawUnsafe(
          "SELECT id, name, phone FROM Student WHERE grade = ? AND status = ?",
          examInfo.grade,
          "approved"
        ) || [];
      }
    } catch (e) {
      console.error("Not-taken lookup error:", e);
      try {
        var submittedSet = new Set(submittedIds);
        notTaken = await db.student.findMany({
          where: { grade: examInfo.grade, status: "approved", id: { not: { in: Array.from(submittedSet) } } },
          select: { id: true, name: true, phone: true }
        });
      } catch (e2) {
        notTaken = [];
      }
    }
    var questionMisses = {};
    results.forEach(function(r2) {
      r2.allQuestions.forEach(function(aq) {
        var qKey = String(aq.question || "");
        if (!questionMisses[qKey]) {
          questionMisses[qKey] = { question: aq.question, total: 0, wrong: 0 };
        }
        if (aq.type === "mcq") {
          questionMisses[qKey].total++;
          if (!aq.isCorrect) questionMisses[qKey].wrong++;
        }
      });
    });
    var mostMissed = Object.values(questionMisses).filter(function(q) {
      return q.wrong > 0;
    }).sort(function(a, b) {
      return b.wrong - a.wrong;
    });
    var avgScore = results.length > 0 ? (results.reduce(function(sum, r2) {
      return sum + r2.score;
    }, 0) / results.length).toFixed(1) : "\u2014";
    try {
      var healIds2 = [];
      var examHasWritingQs = questionsHaveWriting(examInfo.questions);
      for (var hi2 = 0; hi2 < rawResults.length; hi2++) {
        if (examHasWritingQs && gradesLookPending(rawResults[hi2].writingGrades)) healIds2.push(rawResults[hi2].id);
      }
      if (healIds2.length > 0) {
        var healBatch = healIds2.slice(0, 10);
        after(async function() {
          for (var hi3 = 0; hi3 < healBatch.length; hi3++) {
            try {
              await regradeExamResult(healBatch[hi3]);
            } catch (e) {
            }
          }
        });
      }
    } catch (e) {
    }
    return NextResponse.json({
      results,
      notTaken,
      mostMissed,
      avgScore,
      examInfo: {
        id: examInfo.id,
        title: examInfo.title,
        grade: examInfo.grade,
        passScore,
        totalMcq: mcqQs.length,
        totalWriting: writingQs.length
      }
    });
  } catch (error) {
    console.error("Exam results error:", error);
    return NextResponse.json({ error: "Failed to fetch results" }, { status: 500 });
  }
}
