// @ts-nocheck
import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { regradeExamResult, regradeHomeworkResult, gradesLookPending, questionsHaveWriting } from "@/lib/regrade-core";
import { resolveQuestionsForStudent } from "@/lib/exam-models";
import { normalizeCorrectKey } from "@/lib/correct-key";
function parseJsonCol(col) {
  try {
    if (!col) return null;
    if (typeof col === "string") return JSON.parse(col);
    return col;
  } catch (e) {
    return null;
  }
}
function applyOverride(item, overrides) {
  if (!overrides || typeof overrides !== "object") return;
  var key = String(item.origIdx);
  if (overrides[key] === true || overrides[key] === false) {
    item.isCorrect = overrides[key] === true;
    item.overridden = true;
    if (item.type === "writing") {
      item.aiIsCorrect = overrides[key] === true;
      item.needsGrading = false;
      item.awardedPoints = overrides[key] === true ? item.points || item.aiAwardedPoints || 0 : 0;
    }
  }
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
async function ensureTables() {
  try {
    try {
      await db.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS HomeworkResult (id TEXT PRIMARY KEY, homeworkId TEXT NOT NULL, studentId TEXT NOT NULL, score REAL DEFAULT 0, maxScore REAL DEFAULT 100, answers TEXT DEFAULT '', submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    } catch (e) {
    }
    var hwNeedsRebuild = false;
    try {
      var hwCols = await db.$queryRawUnsafe("PRAGMA table_info(HomeworkResult)");
      var hwHasSubmittedAt = (hwCols || []).some(function(c) {
        return c.name === "submittedAt";
      });
      if (!hwHasSubmittedAt) {
        hwNeedsRebuild = true;
      }
    } catch (e) {
    }
    if (hwNeedsRebuild) {
      try {
        await db.$executeRawUnsafe("ALTER TABLE HomeworkResult RENAME TO HomeworkResult_old");
        await db.$executeRawUnsafe(`CREATE TABLE HomeworkResult (id TEXT PRIMARY KEY, homeworkId TEXT NOT NULL, studentId TEXT NOT NULL, score REAL DEFAULT 0, maxScore REAL DEFAULT 100, answers TEXT DEFAULT '', submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP)`);
        try {
          await db.$executeRawUnsafe(`INSERT INTO HomeworkResult (id, homeworkId, studentId, score, maxScore, answers, submittedAt) SELECT id, homeworkId, studentId, score, maxScore, CASE WHEN answers IS NULL OR answers = '' THEN '' ELSE answers END, CURRENT_TIMESTAMP FROM HomeworkResult_old`);
        } catch (copyErr) {
          try {
            await db.$executeRawUnsafe(`INSERT INTO HomeworkResult (id, homeworkId, studentId, score, maxScore, answers, submittedAt) SELECT id, homeworkId, studentId, score, maxScore, '', CURRENT_TIMESTAMP FROM HomeworkResult_old`);
          } catch (copyErr2) {
            console.error("Copy old HomeworkResult data error:", copyErr2);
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
      await db.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS ExamResult (id TEXT PRIMARY KEY, examId TEXT NOT NULL, studentId TEXT NOT NULL, score REAL DEFAULT 0, maxScore REAL DEFAULT 100, answers TEXT DEFAULT '', submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    } catch (e) {
    }
    var exNeedsRebuild = false;
    try {
      var exCols = await db.$queryRawUnsafe("PRAGMA table_info(ExamResult)");
      var exHasSubmittedAt = (exCols || []).some(function(c) {
        return c.name === "submittedAt";
      });
      if (!exHasSubmittedAt) {
        exNeedsRebuild = true;
      }
    } catch (e) {
    }
    if (exNeedsRebuild) {
      try {
        await db.$executeRawUnsafe("ALTER TABLE ExamResult RENAME TO ExamResult_old");
        await db.$executeRawUnsafe(`CREATE TABLE ExamResult (id TEXT PRIMARY KEY, examId TEXT NOT NULL, studentId TEXT NOT NULL, score REAL DEFAULT 0, maxScore REAL DEFAULT 100, answers TEXT DEFAULT '', submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP)`);
        try {
          await db.$executeRawUnsafe(`INSERT INTO ExamResult (id, examId, studentId, score, maxScore, answers, submittedAt) SELECT id, examId, studentId, score, maxScore, CASE WHEN answers IS NULL OR answers = '' THEN '' ELSE answers END, CURRENT_TIMESTAMP FROM ExamResult_old`);
        } catch (copyErr) {
          try {
            await db.$executeRawUnsafe(`INSERT INTO ExamResult (id, examId, studentId, score, maxScore, answers, submittedAt) SELECT id, examId, studentId, score, maxScore, '', CURRENT_TIMESTAMP FROM ExamResult_old`);
          } catch (copyErr2) {
            console.error("Copy old ExamResult data error:", copyErr2);
          }
        }
        await db.$executeRawUnsafe("DROP TABLE ExamResult_old");
      } catch (rebuildErr) {
        console.error("Rebuild ExamResult error:", rebuildErr);
        try {
          await db.$executeRawUnsafe("ALTER TABLE ExamResult_old RENAME TO ExamResult");
        } catch (e) {
        }
      }
    }
  } catch (e) {
    console.error("Ensure tables error:", e);
  }
}
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    await ensureTables();
    try {
      await db.$executeRawUnsafe("DELETE FROM HomeworkResult WHERE homeworkId NOT IN (SELECT id FROM Homework)");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("DELETE FROM ExamResult WHERE examId NOT IN (SELECT id FROM Exam)");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("DELETE FROM VideoProgress WHERE videoId NOT IN (SELECT id FROM Video)");
    } catch (e) {
    }
    var student = null;
    try {
      var studentRows = await db.$queryRawUnsafe("SELECT id, name, grade FROM Student WHERE id = ? LIMIT 1", id);
      student = studentRows && studentRows.length > 0 ? studentRows[0] : null;
    } catch (e) {
      console.error("Student lookup raw SQL error, trying Prisma:", e);
      try {
        student = await db.student.findUnique({ where: { id }, select: { id: true, name: true, grade: true } });
      } catch (e2) {
      }
    }
    if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });
    var videoProgress = [];
    try {
      videoProgress = await db.$queryRawUnsafe(
        "SELECT * FROM VideoProgress WHERE studentId = ? ORDER BY lastWatchedAt DESC",
        id
      ) || [];
    } catch (e) {
      console.error("VideoProgress raw SQL error, trying Prisma:", e);
      try {
        videoProgress = await db.videoProgress.findMany({ where: { studentId: id }, orderBy: { lastWatchedAt: "desc" } });
      } catch (e2) {
        videoProgress = [];
      }
    }
    const videoIds = [...new Set(videoProgress.map((vp) => vp.videoId))];
    var videoMap = {};
    try {
      if (videoIds.length > 0) {
        var placeholders = videoIds.map(function() {
          return "?";
        }).join(",");
        var videos = await db.$queryRawUnsafe(
          "SELECT id, title, grade FROM Video WHERE id IN (" + placeholders + ")",
          ...videoIds
        ) || [];
        videoMap = Object.fromEntries(videos.map((v) => [v.id, v]));
      }
    } catch (e) {
      console.error("Video lookup error:", e);
    }
    const videoProgressEnriched = videoProgress.map((vp) => ({
      id: vp.id,
      studentId: vp.studentId,
      videoId: vp.videoId,
      watchedSeconds: vp.watchedSeconds || 0,
      totalSeconds: vp.totalSeconds || 0,
      completed: !!vp.completed,
      lastWatchedAt: vp.lastWatchedAt,
      percent: vp.totalSeconds > 0 ? Math.min(100, Math.round(vp.watchedSeconds / vp.totalSeconds * 100)) : 0,
      videoTitle: videoMap[vp.videoId]?.title || "\u0641\u064A\u062F\u064A\u0648 \u0645\u062D\u0630\u0648\u0641",
      videoGrade: videoMap[vp.videoId]?.grade || ""
    }));
    try {
      await db.$executeRawUnsafe("ALTER TABLE ExamResult ADD COLUMN writingResults TEXT DEFAULT ''");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("ALTER TABLE ExamResult ADD COLUMN gradeOverrides TEXT DEFAULT ''");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN gradeOverrides TEXT DEFAULT ''");
    } catch (e) {
    }
    var examResultsEnriched = [];
    var healExamIds = [];
    try {
      var examRows = await db.$queryRawUnsafe(
        // (2026-و16) INNER JOIN: نتيجة مالهاش امتحان أصلاً (اتمسح والداتابيز قديمة)
        // مبتظهرش خالص — نفس دلالات تنظيف اليتيم اللي فوق
        "SELECT er.id, er.examId, er.studentId, er.score, er.maxScore, er.submittedAt, er.answers, er.writingResults, er.writingGrades, er.gradeOverrides, e.title, e.questions, e.models, e.modelMode, e.fixedModel, e.passScore FROM ExamResult er INNER JOIN Exam e ON er.examId = e.id WHERE er.studentId = ? ORDER BY er.submittedAt DESC",
        id
      );
      for (var i = 0; i < (examRows || []).length; i++) {
        var row = examRows[i];
        var wrongQuestions = [];
        try {
          if (healExamIds.length < 8 && questionsHaveWriting(row.questions) && gradesLookPending(row.writingResults)) healExamIds.push(row.id);
        } catch (he) {
        }
        try {
          let lookupExamAnswer = function(ans, idx) {
            try {
              if (Array.isArray(ans)) return ans[idx];
              if (ans !== null && typeof ans === "object") {
                return ans[idx] !== void 0 ? ans[idx] : ans[String(idx)];
              }
            } catch (e) {
            }
            return void 0;
          };
          var mcq = resolveQuestionsForStudent(row, row.studentId, row.examId);
          var studentAnswers = {};
          if (row.answers) {
            studentAnswers = typeof row.answers === "string" ? JSON.parse(row.answers) : row.answers;
          }
          if (mcq.length > 0 && (Array.isArray(studentAnswers) ? studentAnswers.length > 0 : Object.keys(studentAnswers).length > 0)) {
            mcq.forEach(function(q, qi) {
              var qText = q.question || q.q || "";
              var opts = Array.isArray(q.options) ? q.options : [];
              var correctIdx = normalizeCorrectKey(q, opts);
              if (correctIdx < 0 || correctIdx >= opts.length) correctIdx = 0;
              var ans = lookupExamAnswer(studentAnswers, qi);
              if (ans === void 0 || ans === null || Number(ans) !== correctIdx) {
                wrongQuestions.push({
                  question: qText,
                  studentAnswer: typeof ans === "number" && opts[ans] ? String.fromCharCode(65 + ans) + ") " + opts[ans] : "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629",
                  correctAnswer: opts[correctIdx] ? String.fromCharCode(65 + correctIdx) + ") " + opts[correctIdx] : ""
                });
              }
            });
          }
        } catch (gradeErr) {
          console.error("Re-grade error for exam", row.examId, ":", gradeErr);
        }
        var passScore = row.passScore || 50;
        var allExamQuestions = [];
        try {
          let lookupExamAns = function(ans, idx) {
            try {
              if (Array.isArray(ans)) return ans[idx];
              if (ans !== null && typeof ans === "object") {
                return ans[idx] !== void 0 ? ans[idx] : ans[String(idx)];
              }
            } catch (e) {
            }
            return void 0;
          };
          var mcqAll = [];
          var writingAllExam = [];
          var rawAll = resolveQuestionsForStudent(row, row.studentId, row.examId);
          if (rawAll.length > 0) {
            rawAll.forEach(function(q, idx) {
              var isW = q.type === "writing" || q.type === "essay";
              if (!isW && Array.isArray(q.options)) {
                var allNA = q.options.length > 0 && q.options.every(function(o) {
                  return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
                });
                if (allNA) isW = true;
              }
              if (!isW && (!q.options || q.options.length === 0)) isW = true;
              if (isW) writingAllExam.push({ q, origIdx: idx });
              else mcqAll.push({ q, origIdx: idx });
            });
          }
          var studentAnsAll = {};
          if (row.answers) {
            studentAnsAll = typeof row.answers === "string" ? JSON.parse(row.answers) : row.answers;
          }
          var storedExamVerdicts = [];
          try {
            var parsedExam = parseJsonCol(row.writingResults);
            if (Array.isArray(parsedExam) && parsedExam.length > 0) storedExamVerdicts = parsedExam;
          } catch (e) {
          }
          if (storedExamVerdicts.length === 0) {
            try {
              var parsedExamGrades = parseJsonCol(row.writingGrades);
              if (Array.isArray(parsedExamGrades) && parsedExamGrades.length > 0) storedExamVerdicts = parsedExamGrades;
            } catch (e) {
            }
          }
          var examOverrides = parseJsonCol(row.gradeOverrides);
          mcqAll.forEach(function(item) {
            var q = item.q;
            var origIdx = item.origIdx;
            var qText = q.question || q.q || "";
            var opts = Array.isArray(q.options) ? q.options : [];
            var realOpts = opts.filter(function(o) {
              return o && o !== "N/A" && o !== "\u0644\u0627 \u064A\u0648\u062C\u062F" && String(o).trim() !== "";
            });
            var correctIdx = normalizeCorrectKey(q, opts);
            if (correctIdx < 0 || correctIdx >= opts.length) correctIdx = 0;
            var ans = lookupExamAns(studentAnsAll, origIdx);
            var isCorrect = ans !== void 0 && ans !== null && Number(ans) === correctIdx;
            var studentAnswerText = typeof ans === "number" && opts[ans] && opts[ans] !== "N/A" ? String.fromCharCode(65 + ans) + ") " + opts[ans] : "Not answered";
            var correctAnswerText = opts[correctIdx] && opts[correctIdx] !== "N/A" ? String.fromCharCode(65 + correctIdx) + ") " + opts[correctIdx] : q.modelAnswer || "No correct answer stored";
            var mcqItem = {
              type: "mcq",
              origIdx,
              points: typeof q.points === "number" && q.points > 0 ? q.points : 1,
              question: qText,
              studentAnswer: studentAnswerText,
              correctAnswer: correctAnswerText,
              isCorrect
            };
            applyOverride(mcqItem, examOverrides);
            allExamQuestions.push(mcqItem);
          });
          for (var ewi = 0; ewi < writingAllExam.length; ewi++) {
            var eItem = writingAllExam[ewi];
            var ewq = eItem.q;
            var eOrigIdx = eItem.origIdx;
            var eqText = ewq.question || ewq.q || "";
            var estudentText = "";
            var lookedUp = lookupExamAns(studentAnsAll, eOrigIdx);
            estudentText = lookedUp !== void 0 && lookedUp !== null ? String(lookedUp) : "";
            estudentText = typeof estudentText === "string" ? estudentText : String(estudentText || "");
            var eaiExtracted = "";
            var eaiIsCorrect = false;
            var eaiFeedback = "";
            var eImageGraded = false;
            var eawarded = 0;
            var epoints = typeof ewq.points === "number" && ewq.points > 0 ? ewq.points : 5;
            var eneedsGrading = false;
            var storedExam = storedExamVerdicts.find(function(sv) {
              return sv && (sv.origIdx === eOrigIdx || (sv.question || "") === eqText);
            }) || null;
            if (storedExam) {
              eaiExtracted = storedExam.aiExtractedAnswer || storedExam.extractedAnswer || "";
              eaiIsCorrect = storedExam.aiIsCorrect === true || storedExam.isCorrect === true;
              eaiFeedback = storedExam.aiFeedback || storedExam.feedback || "";
              eawarded = storedExam.awardedPoints || 0;
              eImageGraded = eaiExtracted !== "" || storedExam.gradingStatus === "graded";
              eneedsGrading = storedExam.needsGrading === true || storedExam.gradingStatus === "pending";
              if (eneedsGrading) eaiFeedback = eaiFeedback || "\u062C\u0627\u0631\u064A \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A...";
            } else if (estudentText && estudentText !== "[\u{1F4F7} \u0635\u0648\u0631\u0629 \u0645\u0631\u0641\u0642\u0629]") {
              eneedsGrading = true;
              eaiFeedback = "\u0628\u064A\u062A\u0635\u062D\u062D \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A\u2026 \u062D\u062F\u0651\u062B \u0627\u0644\u0635\u0641\u062D\u0629 \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A";
            }
            var examQItem = {
              type: "writing",
              origIdx: eOrigIdx,
              points: epoints,
              question: eqText,
              studentAnswer: estudentText,
              correctAnswer: ewq.modelAnswer || ewq.answer || "No model answer",
              isCorrect: eaiIsCorrect,
              aiExtractedAnswer: eaiExtracted,
              aiIsCorrect: eaiIsCorrect,
              aiFeedback: eaiFeedback,
              awardedPoints: eawarded,
              imageGraded: eImageGraded,
              needsGrading: eneedsGrading
            };
            applyOverride(examQItem, examOverrides);
            allExamQuestions.push(examQItem);
          }
        } catch (e) {
        }
        examResultsEnriched.push({
          id: row.id,
          examId: row.examId,
          examTitle: row.title || "\u0627\u0645\u062A\u062D\u0627\u0646 \u0645\u062D\u0630\u0648\u0641",
          examGrade: "",
          passScore,
          passed: (row.score || 0) >= passScore,
          score: row.score || 0,
          maxScore: row.maxScore || 100,
          submittedAt: row.submittedAt,
          wrongQuestions,
          allQuestions: allExamQuestions
        });
      }
    } catch (e) {
      console.error("Exam results fetch error (progress):", e);
      try {
        const examResults = await db.examResult.findMany({ where: { studentId: id }, orderBy: { submittedAt: "desc" } });
        const examIds = [...new Set(examResults.map((er) => er.examId))];
        const exams = examIds.length > 0 ? await db.exam.findMany({ where: { id: { in: examIds } }, select: { id: true, title: true, grade: true, passScore: true } }) : [];
        const examMap = Object.fromEntries(exams.map((e2) => [e2.id, e2]));
        examResultsEnriched = examResults.map((er) => ({
          ...er,
          examTitle: examMap[er.examId]?.title || "\u0627\u0645\u062A\u062D\u0627\u0646 \u0645\u062D\u0630\u0648\u0641",
          examGrade: examMap[er.examId]?.grade || "",
          passScore: examMap[er.examId]?.passScore || 50,
          passed: er.score >= (examMap[er.examId]?.passScore || 50),
          wrongQuestions: []
        }));
      } catch (e2) {
        examResultsEnriched = [];
      }
    }
    if (examResultsEnriched.length === 0) {
      try {
        var simpleExamRows = await db.$queryRawUnsafe(
          "SELECT id, examId, score, maxScore, submittedAt, answers FROM ExamResult WHERE studentId = ? ORDER BY submittedAt DESC",
          id
        );
        for (var sei = 0; sei < (simpleExamRows || []).length; sei++) {
          var ser = simpleExamRows[sei];
          var examTitle2 = "\u0627\u0645\u062A\u062D\u0627\u0646";
          var passScore2 = 50;
          try {
            var examInfo = await db.$queryRawUnsafe("SELECT title, passScore FROM Exam WHERE id = ? LIMIT 1", ser.examId);
            if (examInfo && examInfo.length > 0) {
              examTitle2 = examInfo[0].title || "\u0627\u0645\u062A\u062D\u0627\u0646";
              passScore2 = examInfo[0].passScore || 50;
            }
          } catch (e3) {
          }
          examResultsEnriched.push({
            id: ser.id,
            examId: ser.examId,
            examTitle: examTitle2,
            examGrade: "",
            passScore: passScore2,
            passed: (ser.score || 0) >= passScore2,
            score: ser.score || 0,
            maxScore: ser.maxScore || 100,
            submittedAt: ser.submittedAt,
            wrongQuestions: [],
            allQuestions: []
          });
        }
      } catch (e4) {
        console.error("Simple exam fetch error:", e4);
      }
    }
    var homeworkResults = [];
    var healHwIds = [];
    try {
      try {
        await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN writingResults TEXT DEFAULT ''");
      } catch (e) {
      }
      var hwRows = await db.$queryRawUnsafe(
        // (2026-و16) INNER JOIN: تسليم مالوش واجب أصلاً (اتمسح) مبيظهرش خالص
        "SELECT hr.id, hr.homeworkId, hr.score, hr.maxScore, hr.submittedAt, hr.answers, hr.writingResults, hr.gradeOverrides, h.title, h.questions FROM HomeworkResult hr INNER JOIN Homework h ON hr.homeworkId = h.id WHERE hr.studentId = ? ORDER BY hr.submittedAt DESC",
        id
      );
      for (var i = 0; i < (hwRows || []).length; i++) {
        var row = hwRows[i];
        var wrongQuestions = [];
        var writingAnswers = [];
        var allHwQuestions = [];
        try {
          if (healHwIds.length < 8 && questionsHaveWriting(row.questions) && gradesLookPending(row.writingResults)) healHwIds.push(row.id);
        } catch (he2) {
        }
        try {
          var mcq = [];
          var writingQs = [];
          if (row.questions) {
            var raw = typeof row.questions === "string" ? JSON.parse(row.questions) : row.questions;
            if (Array.isArray(raw)) {
              raw.forEach(function(q, qOrigIdx) {
                var isWriting = q.type === "writing" || q.type === "essay";
                if (!isWriting && Array.isArray(q.options)) {
                  var allNA = q.options.length > 0 && q.options.every(function(o) {
                    return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
                  });
                  if (allNA) isWriting = true;
                }
                if (!isWriting && (!q.options || q.options.length === 0)) {
                  isWriting = true;
                }
                if (isWriting) {
                  writingQs.push({ q, origIdx: qOrigIdx });
                } else {
                  mcq.push({ q, origIdx: qOrigIdx });
                }
              });
            }
          }
          var studentAnswers = {};
          if (row.answers) {
            studentAnswers = typeof row.answers === "string" ? JSON.parse(row.answers) : row.answers;
          }
          mcq.forEach(function(item) {
            var q = item.q;
            var qText = q.question || q.q || "";
            var opts = Array.isArray(q.options) ? q.options : [];
            var correctIdx = normalizeCorrectKey(q, opts);
            if (correctIdx < 0 || correctIdx >= opts.length) correctIdx = 0;
            var ans = lookupByOrigIdx(studentAnswers, item.origIdx);
            if (ans === void 0 || ans === null || Number(ans) !== correctIdx) {
              wrongQuestions.push({
                question: qText,
                studentAnswer: typeof ans === "number" && opts[ans] ? String.fromCharCode(65 + ans) + ") " + opts[ans] : "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629",
                correctAnswer: opts[correctIdx] ? String.fromCharCode(65 + correctIdx) + ") " + opts[correctIdx] : ""
              });
            }
          });
          writingQs.forEach(function(item) {
            var q = item.q;
            var qText = q.question || q.q || "";
            var pts = typeof q.points === "number" && q.points > 0 ? q.points : 1;
            var studentText = "";
            try {
              var lookedUp2 = lookupByOrigIdx(studentAnswers, item.origIdx);
              studentText = lookedUp2 !== void 0 && lookedUp2 !== null ? String(lookedUp2) : "";
            } catch (e) {
            }
            writingAnswers.push({
              origIdx: item.origIdx,
              question: qText,
              answer: typeof studentText === "string" ? studentText : String(studentText || ""),
              points: pts,
              modelAnswer: q.modelAnswer || q.answer || "",
              acceptedAnswers: Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers : [],
              needsGrading: true
            });
          });
        } catch (gradeErr) {
          console.error("Re-grade error for hw", row.homeworkId, ":", gradeErr);
        }
        var storedWritingHw = [];
        try {
          if (row.writingResults) {
            var parsedHW = typeof row.writingResults === "string" ? JSON.parse(row.writingResults) : row.writingResults;
            if (Array.isArray(parsedHW)) storedWritingHw = parsedHW;
          }
        } catch (e) {
        }
        for (var wai = 0; wai < writingAnswers.length; wai++) {
          var waItem = writingAnswers[wai];
          var ansText = waItem.answer || "";
          if (!ansText || ansText === "[\u{1F4F7} \u0635\u0648\u0631\u0629 \u0645\u0631\u0641\u0642\u0629]") {
            writingAnswers[wai].needsGrading = false;
            writingAnswers[wai].isCorrect = false;
            writingAnswers[wai].awardedPoints = 0;
            writingAnswers[wai].aiExtractedAnswer = "";
            writingAnswers[wai].aiIsCorrect = false;
            writingAnswers[wai].aiFeedback = "\u0644\u0645 \u064A\u062C\u0628 \u0627\u0644\u0637\u0627\u0644\u0628";
            writingAnswers[wai].aiAwardedPoints = 0;
            continue;
          }
          var storedHw = storedWritingHw.find(function(sw) {
            return sw && waItem.origIdx !== void 0 && sw.origIdx === waItem.origIdx;
          }) || storedWritingHw.find(function(sw) {
            return sw && (sw.question || "") === waItem.question;
          }) || storedWritingHw[wai] || null;
          if (storedHw && storedHw.gradingStatus === "pending") {
            writingAnswers[wai].needsGrading = true;
            writingAnswers[wai].aiFeedback = "\u062C\u0627\u0631\u064A \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A...";
            continue;
          }
          if (storedHw) {
            writingAnswers[wai].aiExtractedAnswer = storedHw.aiExtractedAnswer || "";
            writingAnswers[wai].aiIsCorrect = storedHw.aiIsCorrect === true || storedHw.isCorrect === true;
            writingAnswers[wai].aiFeedback = storedHw.aiFeedback || storedHw.feedback || "";
            writingAnswers[wai].aiAwardedPoints = storedHw.aiAwardedPoints || storedHw.awardedPoints || 0;
            writingAnswers[wai].needsGrading = storedHw.needsGrading === true || storedHw.gradingStatus === "manual";
            writingAnswers[wai].isCorrect = writingAnswers[wai].aiIsCorrect;
            writingAnswers[wai].awardedPoints = storedHw.awardedPoints || 0;
            continue;
          }
          if (!waItem.modelAnswer) continue;
          var cleanedStudent = (ansText || "").toLowerCase().replace(/\s+/g, " ").trim();
          var cleanedModel = (waItem.modelAnswer || "").toLowerCase().replace(/\s+/g, " ").trim();
          var quickMatched = false;
          if (waItem.acceptedAnswers && waItem.acceptedAnswers.length > 0) {
            for (var qai = 0; qai < waItem.acceptedAnswers.length; qai++) {
              var accAns = (waItem.acceptedAnswers[qai] || "").trim().toLowerCase().replace(/\s+/g, " ");
              if (accAns && (cleanedStudent === accAns || cleanedStudent.includes(accAns) || accAns.includes(cleanedStudent))) {
                quickMatched = true;
                break;
              }
            }
          }
          if (!quickMatched && cleanedModel) {
            var mParts = cleanedModel.split("=");
            var sParts = cleanedStudent.split("=");
            var mFinal = (mParts[mParts.length - 1] || "").trim();
            var sFinal = (sParts[sParts.length - 1] || "").trim();
            if (mFinal && sFinal && (mFinal === sFinal || mFinal.includes(sFinal) || sFinal.includes(mFinal))) quickMatched = true;
          }
          if (quickMatched) {
            writingAnswers[wai].needsGrading = false;
            writingAnswers[wai].isCorrect = true;
            writingAnswers[wai].awardedPoints = waItem.points;
            writingAnswers[wai].aiExtractedAnswer = ansText;
            writingAnswers[wai].aiIsCorrect = true;
            writingAnswers[wai].aiFeedback = "\u0635\u062D (\u062A\u0637\u0627\u0628\u0642 \u0646\u0635\u064A)";
            writingAnswers[wai].aiAwardedPoints = waItem.points;
          }
        }
        try {
          var mcqAll2 = [];
          var writingAll2 = [];
          var hwOverrides = parseJsonCol(row.gradeOverrides);
          if (row.questions) {
            var rawAll2 = typeof row.questions === "string" ? JSON.parse(row.questions) : row.questions;
            if (Array.isArray(rawAll2)) {
              rawAll2.forEach(function(q, qOrigIdx) {
                q.__origIdx = qOrigIdx;
                var isW = q.type === "writing" || q.type === "essay";
                if (!isW && Array.isArray(q.options)) {
                  var allNA2 = q.options.length > 0 && q.options.every(function(o) {
                    return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
                  });
                  if (allNA2) isW = true;
                }
                if (!isW && (!q.options || q.options.length === 0)) isW = true;
                if (isW) writingAll2.push(q);
                else mcqAll2.push(q);
              });
            }
          }
          var studentAnsAll2 = {};
          if (row.answers) {
            studentAnsAll2 = typeof row.answers === "string" ? JSON.parse(row.answers) : row.answers;
          }
          mcqAll2.forEach(function(q) {
            var qText = q.question || q.q || "";
            var opts = Array.isArray(q.options) ? q.options : [];
            var correctIdx = normalizeCorrectKey(q, opts);
            if (correctIdx < 0 || correctIdx >= opts.length) correctIdx = 0;
            var mcqOrig = typeof q.__origIdx === "number" ? q.__origIdx : 0;
            var ans = lookupByOrigIdx(studentAnsAll2, mcqOrig);
            var isCorrect = ans !== void 0 && ans !== null && Number(ans) === correctIdx;
            var studentAnswerText = typeof ans === "number" && opts[ans] ? String.fromCharCode(65 + ans) + ") " + opts[ans] : "Not answered";
            var correctAnswerText = opts[correctIdx] ? String.fromCharCode(65 + correctIdx) + ") " + opts[correctIdx] : "";
            var hwMcqItem = {
              type: "mcq",
              origIdx: q.__origIdx,
              points: typeof q.points === "number" && q.points > 0 ? q.points : 1,
              question: qText,
              studentAnswer: studentAnswerText,
              correctAnswer: correctAnswerText,
              isCorrect
            };
            applyOverride(hwMcqItem, hwOverrides);
            allHwQuestions.push(hwMcqItem);
          });
          writingAll2.forEach(function(q) {
            var qText = q.question || q.q || "";
            var studentText = "";
            var wrOrig = typeof q.__origIdx === "number" ? q.__origIdx : 0;
            try {
              var lookedUpW = lookupByOrigIdx(studentAnsAll2, wrOrig);
              studentText = lookedUpW !== void 0 && lookedUpW !== null ? String(lookedUpW) : "";
            } catch (e) {
            }
            var hwWrItem = {
              type: "writing",
              origIdx: q.__origIdx,
              points: typeof q.points === "number" && q.points > 0 ? q.points : 5,
              question: qText,
              studentAnswer: typeof studentText === "string" ? studentText : String(studentText || ""),
              correctAnswer: q.modelAnswer || q.answer || "",
              isCorrect: false,
              // Augment with stored AI grading verdict (if any)
              aiExtractedAnswer: writingAnswers[wai] && writingAnswers[wai].aiExtractedAnswer,
              aiIsCorrect: writingAnswers[wai] && writingAnswers[wai].aiIsCorrect === true,
              aiFeedback: writingAnswers[wai] && writingAnswers[wai].aiFeedback,
              awardedPoints: writingAnswers[wai] && writingAnswers[wai].aiAwardedPoints || 0,
              imageGraded: !!(writingAnswers[wai] && writingAnswers[wai].aiExtractedAnswer !== void 0),
              needsGrading: !!(writingAnswers[wai] && writingAnswers[wai].needsGrading)
            };
            if (hwWrItem.aiIsCorrect === true) hwWrItem.isCorrect = true;
            applyOverride(hwWrItem, hwOverrides);
            allHwQuestions.push(hwWrItem);
          });
        } catch (e) {
        }
        homeworkResults.push({
          id: row.id,
          homeworkId: row.homeworkId,
          homeworkTitle: row.title || "\u0648\u0627\u062C\u0628 \u0645\u062D\u0630\u0648\u0641",
          score: row.score || 0,
          maxScore: row.maxScore || 100,
          submittedAt: row.submittedAt,
          wrongQuestions,
          writingAnswers,
          hasWritingAnswers: writingAnswers.length > 0,
          allQuestions: allHwQuestions
        });
      }
    } catch (e) {
      console.error("Homework results fetch error (progress):", e);
      homeworkResults = [];
    }
    if (homeworkResults.length === 0) {
      try {
        var simpleHwRows = await db.$queryRawUnsafe(
          "SELECT id, homeworkId, score, maxScore, submittedAt, answers, gradeOverrides FROM HomeworkResult WHERE studentId = ? ORDER BY submittedAt DESC",
          id
        );
        var simpleOverrides = {};
        try {
          simpleOverrides = parseJsonCol(simpleHwRows && simpleHwRows[0] ? simpleHwRows[0].gradeOverrides || "" : "") || {};
        } catch (e) {
          simpleOverrides = {};
        }
        for (var shi = 0; shi < (simpleHwRows || []).length; shi++) {
          var shr = simpleHwRows[shi];
          var hwTitle2 = "\u0648\u0627\u062C\u0628";
          var hwQuestions2 = "";
          try {
            var hwInfo = await db.$queryRawUnsafe("SELECT title, questions FROM Homework WHERE id = ? LIMIT 1", shr.homeworkId);
            if (hwInfo && hwInfo.length > 0) {
              hwTitle2 = hwInfo[0].title || "\u0648\u0627\u062C\u0628";
              hwQuestions2 = hwInfo[0].questions || "";
            }
          } catch (e5) {
          }
          var simpleAllQs = [];
          try {
            var rawQs = hwQuestions2 ? typeof hwQuestions2 === "string" ? JSON.parse(hwQuestions2) : hwQuestions2 : [];
            var studentAnsSimple = {};
            if (shr.answers) {
              studentAnsSimple = typeof shr.answers === "string" ? JSON.parse(shr.answers) : shr.answers;
            }
            if (Array.isArray(rawQs)) {
              rawQs.forEach(function(q, qi) {
                var isW = q.type === "writing" || q.type === "essay" || (!q.options || q.options.length === 0) || Array.isArray(q.options) && q.options.length > 0 && q.options.every(function(o) {
                  return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
                });
                if (isW) {
                  var studentText2 = "";
                  try {
                    if (Array.isArray(studentAnsSimple)) {
                      studentText2 = studentAnsSimple[qi] || "";
                    } else if (studentAnsSimple && typeof studentAnsSimple === "object") {
                      studentText2 = studentAnsSimple[qi] || studentAnsSimple[String(qi)] || "";
                    }
                  } catch (e6) {
                  }
                  var sWrItem = {
                    type: "writing",
                    origIdx: qi,
                    points: typeof q.points === "number" && q.points > 0 ? q.points : 5,
                    question: q.question || q.q || "",
                    studentAnswer: typeof studentText2 === "string" ? studentText2 : String(studentText2 || ""),
                    correctAnswer: q.modelAnswer || q.answer || "",
                    isCorrect: false
                  };
                  applyOverride(sWrItem, simpleOverrides);
                  simpleAllQs.push(sWrItem);
                } else {
                  var opts2 = Array.isArray(q.options) ? q.options : [];
                  var correctIdx2 = normalizeCorrectKey(q, opts2);
                  if (correctIdx2 < 0 || correctIdx2 >= opts2.length) correctIdx2 = 0;
                  var ans2 = void 0;
                  try {
                    if (Array.isArray(studentAnsSimple)) {
                      ans2 = studentAnsSimple[qi];
                    } else if (studentAnsSimple && typeof studentAnsSimple === "object") {
                      ans2 = studentAnsSimple[qi] !== void 0 ? studentAnsSimple[qi] : studentAnsSimple[String(qi)];
                    }
                  } catch (e7) {
                  }
                  var isCorrect2 = ans2 !== void 0 && ans2 !== null && Number(ans2) === correctIdx2;
                  var sMcqItem = {
                    type: "mcq",
                    origIdx: qi,
                    points: typeof q.points === "number" && q.points > 0 ? q.points : 1,
                    question: q.question || q.q || "",
                    studentAnswer: typeof ans2 === "number" && opts2[ans2] ? String.fromCharCode(65 + ans2) + ") " + opts2[ans2] : "Not answered",
                    correctAnswer: opts2[correctIdx2] ? String.fromCharCode(65 + correctIdx2) + ") " + opts2[correctIdx2] : "",
                    isCorrect: isCorrect2
                  };
                  applyOverride(sMcqItem, simpleOverrides);
                  simpleAllQs.push(sMcqItem);
                }
              });
            }
          } catch (e8) {
          }
          homeworkResults.push({
            id: shr.id,
            homeworkId: shr.homeworkId,
            homeworkTitle: hwTitle2,
            score: shr.score || 0,
            maxScore: shr.maxScore || 100,
            submittedAt: shr.submittedAt,
            wrongQuestions: [],
            writingAnswers: [],
            hasWritingAnswers: false,
            allQuestions: simpleAllQs
          });
        }
      } catch (e9) {
        console.error("Simple homework fetch error:", e9);
      }
    }
    try {
      if (healExamIds.length > 0 || healHwIds.length > 0) {
        var examHealBatch = healExamIds.slice(0, 8);
        var hwHealBatch = healHwIds.slice(0, 8);
        after(async function() {
          for (var ei = 0; ei < examHealBatch.length; ei++) {
            try {
              await regradeExamResult(examHealBatch[ei]);
            } catch (e) {
            }
          }
          for (var hi = 0; hi < hwHealBatch.length; hi++) {
            try {
              await regradeHomeworkResult(hwHealBatch[hi]);
            } catch (e) {
            }
          }
        });
      }
    } catch (e) {
    }
    const totalVideosWatched = videoProgress.length;
    const completedVideos = videoProgress.filter((vp) => vp.completed).length;
    const avgWatchPercent = videoProgress.length > 0 ? Math.min(100, Math.round(videoProgress.reduce((sum, vp) => sum + Math.min(100, vp.totalSeconds > 0 ? vp.watchedSeconds / vp.totalSeconds * 100 : 0), 0) / videoProgress.length)) : 0;
    const avgExamScore = examResultsEnriched.length > 0 ? Math.round(examResultsEnriched.reduce(function(s, er) {
      return s + er.score;
    }, 0) / examResultsEnriched.length) : 0;
    const examsPassed = examResultsEnriched.filter(function(er) {
      return er.passed;
    }).length;
    const avgHwScore = homeworkResults.length > 0 ? Math.round(homeworkResults.reduce(function(s, r) {
      return s + r.score;
    }, 0) / homeworkResults.length) : 0;
    return NextResponse.json({
      student: { id: student.id, name: student.name, grade: student.grade },
      videoProgress: videoProgressEnriched,
      examResults: examResultsEnriched,
      homeworkResults,
      summary: {
        totalVideosWatched,
        completedVideos,
        avgWatchPercent,
        totalExamsTaken: examResultsEnriched.length,
        examsPassed,
        avgExamScore,
        totalHomeworkDone: homeworkResults.length,
        avgHwScore
      }
    });
  } catch (error) {
    console.error("Student progress error:", error);
    return NextResponse.json({ error: "Failed to fetch progress" }, { status: 500 });
  }
}
