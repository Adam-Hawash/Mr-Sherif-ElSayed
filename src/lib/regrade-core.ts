import { db } from "@/lib/db";
import { gradeWritingSmart, gradeFallbackDecisive } from "@/lib/smart-grader";
import { gradeImageAnswer, extractImageMediaIds } from "@/lib/ai-image-grader";
import { resolveQuestionsForStudent } from "@/lib/exam-models";
import { normalizeCorrectKey } from "@/lib/correct-key";
export async function ensureResultColumns() {
  try {
    await db.$executeRawUnsafe('ALTER TABLE ExamResult ADD COLUMN answers TEXT DEFAULT ""');
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe('ALTER TABLE ExamResult ADD COLUMN writingGrades TEXT DEFAULT ""');
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe('ALTER TABLE ExamResult ADD COLUMN writingResults TEXT DEFAULT ""');
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe('ALTER TABLE ExamResult ADD COLUMN gradeOverrides TEXT DEFAULT ""');
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN writingResults TEXT DEFAULT ''");
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN answers TEXT DEFAULT ''");
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN gradeOverrides TEXT DEFAULT ''");
  } catch (e) {
  }
}
export function splitQuestions(rawQuestions) {
  var mcq = [];
  var writing = [];
  var all = Array.isArray(rawQuestions) ? rawQuestions : [];
  all.forEach(function(q, idx) {
    var isWriting = q.type === "writing" || q.type === "essay";
    if (!isWriting && Array.isArray(q.options)) {
      var allNA = q.options.length > 0 && q.options.every(function(o) {
        return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
      });
      if (allNA) isWriting = true;
    }
    if (!isWriting && (!q.options || q.options.length === 0)) isWriting = true;
    if (isWriting) writing.push({ q, origIdx: idx });
    else mcq.push({ q, origIdx: idx });
  });
  return { mcq, writing, all };
}
export function lookupAnswer(ans, idx) {
  try {
    if (Array.isArray(ans)) return ans[idx];
    if (ans !== null && typeof ans === "object") {
      return ans[idx] !== void 0 ? ans[idx] : ans[String(idx)];
    }
  } catch (e) {
  }
  return void 0;
}
export function questionsHaveWriting(qs) {
  try {
    var parsed = typeof qs === "string" ? JSON.parse(qs) : qs;
    if (!Array.isArray(parsed)) return false;
    for (var i = 0; i < parsed.length; i++) {
      var q = parsed[i] || {};
      var isWriting = q.type === "writing" || q.type === "essay";
      if (!isWriting && Array.isArray(q.options)) {
        var allNA = q.options.length > 0 && q.options.every(function(o) {
          return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
        });
        if (allNA) isWriting = true;
      }
      if (!isWriting && (!q.options || q.options.length === 0)) isWriting = true;
      if (isWriting) return true;
    }
  } catch (e) {
  }
  return false;
}
function pointsOf(q, writingDefault) {
  return typeof q.points === "number" && q.points > 0 ? q.points : writingDefault;
}
export function gradesLookPending(jsonText) {
  try {
    if (jsonText === null || jsonText === void 0) return true;
    var s = String(jsonText).trim();
    if (s === "" || s === "[]" || s === "null" || s === '""') return true;
    var arr = JSON.parse(s);
    if (!Array.isArray(arr)) return true;
    if (arr.length === 0) return true;
    for (var i = 0; i < arr.length; i++) {
      var g = arr[i];
      if (!g) return true;
      if (g.needsGrading === true) return true;
      if (g.gradingStatus === "pending" || g.gradingStatus === "manual") return true;
      if (g.awardedPoints === void 0 || g.awardedPoints === null) return true;
    }
    return false;
  } catch (e) {
    return true;
  }
}
async function gradeWritingDecisive(writing, answers) {
  var textWorkload = [];
  var imageWorkload = [];
  writing.forEach(function(item) {
    var q = item.q;
    var pts = pointsOf(q, 5);
    var raw = lookupAnswer(answers, item.origIdx);
    var studentText = raw !== void 0 && raw !== null ? String(raw) : "";
    var entry = {
      origIdx: item.origIdx,
      question: q.question || q.q || "",
      modelAnswer: q.modelAnswer || q.answer || "",
      acceptedAnswers: Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers : [],
      points: pts,
      studentText
    };
    var mediaIds = extractImageMediaIds(studentText);
    if (studentText && mediaIds.length > 0) imageWorkload.push(entry);
    else textWorkload.push(entry);
  });
  var textGraded = [];
  if (textWorkload.length > 0) {
    try {
      var textResult = await gradeWritingSmart(textWorkload.map(function(w) {
        return {
          question: w.question,
          answer: w.studentText,
          modelAnswer: w.modelAnswer,
          acceptedAnswers: w.acceptedAnswers,
          points: w.points
        };
      }));
      textGraded = textResult.graded || [];
    } catch (grErr) {
      console.error("[regrade-core] smart grade error:", grErr);
      textGraded = [];
    }
  }
  textWorkload.forEach(function(w, wi) {
    if (textGraded[wi]) {
      textGraded[wi].gradingStatus = "graded";
      textGraded[wi].needsGrading = false;
      textGraded[wi].aiIsCorrect = textGraded[wi].isCorrect === true;
      textGraded[wi].aiFeedback = textGraded[wi].feedback || "";
      textGraded[wi].aiExtractedAnswer = textGraded[wi].aiExtractedAnswer || (w.studentText ? w.studentText : "(\u0641\u0627\u0631\u063A)");
      return;
    }
    textGraded[wi] = gradeFallbackDecisive({
      question: w.question,
      answer: w.studentText,
      modelAnswer: w.modelAnswer,
      acceptedAnswers: w.acceptedAnswers,
      points: w.points
    });
    textGraded[wi].aiIsCorrect = textGraded[wi].isCorrect === true;
    textGraded[wi].aiFeedback = textGraded[wi].feedback || "";
    textGraded[wi].aiExtractedAnswer = w.studentText ? w.studentText : "(\u0641\u0627\u0631\u063A)";
  });
  var imageGraded = [];
  for (var im = 0; im < imageWorkload.length; im++) {
    var iw = imageWorkload[im];
    var gradeData = null;
    try {
      var mediaIds2 = extractImageMediaIds(iw.studentText);
      gradeData = await gradeImageAnswer({
        mediaId: mediaIds2[0],
        question: iw.question,
        modelAnswer: iw.modelAnswer,
        acceptedAnswers: iw.acceptedAnswers,
        maxPoints: iw.points,
        /* (2026-س1) كل صفحات الحل — أكتر من صورة = الكل يتقرا */
        allMediaIds: mediaIds2
      });
    } catch (imErr) {
      console.error("[regrade-core] image grade error:", imErr);
    }
    if (gradeData) {
      var imRealWork = iw.studentText.replace(/\[📷[^\]]*\]/g, "").trim().length > 0;
      var imUnsure = gradeData.needsGrading === true && gradeData.isCorrect !== true;
      var imAwarded = imUnsure ? imRealWork ? Math.ceil(iw.points / 2) : 0 : Math.min(Math.max(Math.round(Number(gradeData.awardedPoints) || (gradeData.isCorrect ? iw.points : 0)), 0), iw.points);
      imageGraded.push({
        question: iw.question,
        answer: iw.studentText,
        modelAnswer: iw.modelAnswer,
        awardedPoints: imAwarded,
        maxPoints: iw.points,
        isCorrect: imUnsure ? false : imAwarded >= Math.ceil(iw.points * 0.5) && imAwarded > 0,
        feedback: imUnsure ? imRealWork ? "\u0635\u0648\u0631\u0629 \u0627\u0644\u062D\u0644 \u0627\u062A\u0631\u0641\u0639\u062A \u2014 \u062F\u0631\u062C\u0629 \u0645\u0624\u0642\u062A\u0629 \u0644\u062D\u062F \u0645\u0627 \u062A\u0631\u0627\u062C\u0639\u0647\u0627 \u0648\u0639\u062F\u0651\u0644\u0647\u0627 \u0645\u0646 \u0644\u0648\u062D\u062A\u0643" : "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629" : gradeData.feedback || (imAwarded > 0 ? "\u062A\u0645 \u062A\u0635\u062D\u064A\u062D \u0635\u0648\u0631\u0629 \u0627\u0644\u062D\u0644" : "\u0627\u0644\u062D\u0644 \u0645\u0634 \u0645\u0637\u0627\u0628\u0642"),
        gradingStatus: "graded",
        needsGrading: false,
        aiExtractedAnswer: gradeData.extractedAnswer || (imUnsure && imRealWork ? "(\u0635\u0648\u0631\u0629 \u0627\u0644\u062D\u0644 \u0645\u0642\u062F\u0631\u0646\u0627\u0634 \u0646\u0642\u0631\u0627\u0647\u0627 \u0628\u062F\u0642\u0629)" : "")
      });
    } else {
      var hasRealWork = iw.studentText.replace(/\[📷[^\]]*\]/g, "").trim().length > 0;
      imageGraded.push({
        question: iw.question,
        answer: iw.studentText,
        modelAnswer: iw.modelAnswer,
        awardedPoints: hasRealWork ? Math.ceil(iw.points / 2) : 0,
        maxPoints: iw.points,
        isCorrect: hasRealWork,
        feedback: hasRealWork ? "\u0635\u0648\u0631\u0629 \u0627\u0644\u062D\u0644 \u0627\u062A\u0631\u0641\u0639\u062A \u2014 \u0627\u0644\u0645\u0633\u062A\u0631 \u0647\u064A\u0631\u0627\u062C\u0639\u0647\u0627 \u0648\u064A\u0639\u0627\u062F\u0644\u0647\u0627" : "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629",
        gradingStatus: "graded",
        needsGrading: false,
        aiExtractedAnswer: ""
      });
    }
    imageGraded[im].aiIsCorrect = imageGraded[im].isCorrect === true;
    imageGraded[im].aiFeedback = imageGraded[im].feedback || "";
  }
  var byOrig = {};
  var writingScore = 0;
  textWorkload.forEach(function(w, wi) {
    var g = textGraded[wi];
    if (g) {
      writingScore += Number(g.awardedPoints) || 0;
      byOrig[w.origIdx] = g;
    }
  });
  imageWorkload.forEach(function(w, ii) {
    var g = imageGraded[ii];
    if (g) {
      writingScore += Number(g.awardedPoints) || 0;
      byOrig[w.origIdx] = g;
    }
  });
  var verdicts = [];
  writing.forEach(function(item) {
    var g = byOrig[item.origIdx];
    if (!g) {
      g = gradeFallbackDecisive({
        question: item.q.question || item.q.q || "",
        answer: "",
        modelAnswer: item.q.modelAnswer || item.q.answer || "",
        acceptedAnswers: [],
        points: pointsOf(item.q, 5)
      });
    }
    verdicts.push({
      origIdx: item.origIdx,
      question: g.question || item.q.question || item.q.q || "",
      answer: g.answer !== void 0 ? g.answer : lookupAnswer(answers, item.origIdx) || "",
      modelAnswer: g.modelAnswer || item.q.modelAnswer || item.q.answer || "",
      awardedPoints: Math.min(Math.max(Math.round(Number(g.awardedPoints) || 0), 0), pointsOf(item.q, 5)),
      maxPoints: g.maxPoints || pointsOf(item.q, 5),
      points: g.maxPoints || pointsOf(item.q, 5),
      isCorrect: g.isCorrect === true,
      aiIsCorrect: g.isCorrect === true,
      feedback: g.feedback || "",
      aiFeedback: g.feedback || "",
      gradingStatus: "graded",
      needsGrading: false,
      isGraded: true,
      aiExtractedAnswer: g.aiExtractedAnswer || "",
      imageGraded: /\[📷/.test(String(g.answer || "")),
      textGraded: !/\[📷/.test(String(g.answer || ""))
    });
  });
  return { verdicts, writingScore };
}
function applyOverrides(verdicts, overridesJson, all, writingDefault) {
  var overrides = {};
  try {
    overrides = JSON.parse(overridesJson || "{}") || {};
  } catch (e) {
    overrides = {};
  }
  if (typeof overrides !== "object" || Array.isArray(overrides)) overrides = {};
  var overrideContrib = {};
  Object.keys(overrides).forEach(function(k) {
    var ov = overrides[k];
    var q = all[Number(k)];
    if (!q) return;
    var pts = pointsOf(q, writingDefault);
    overrideContrib[String(k)] = ov === true ? pts : 0;
    for (var i = 0; i < verdicts.length; i++) {
      if (verdicts[i].origIdx === Number(k)) {
        verdicts[i].awardedPoints = ov === true ? pts : 0;
        verdicts[i].isCorrect = ov === true;
        verdicts[i].aiIsCorrect = ov === true;
        verdicts[i].overridden = true;
        break;
      }
    }
  });
  return overrideContrib;
}
function mcqContrib(mcq, answers) {
  var contrib = {};
  var mcqScore = 0;
  var maxFromMcq = 0;
  mcq.forEach(function(item) {
    var q = item.q;
    var pts = pointsOf(q, 1);
    maxFromMcq += pts;
    var opts = Array.isArray(q.options) ? q.options : [];
    var correctIdx = normalizeCorrectKey(q, opts);
    if (correctIdx < 0 || correctIdx >= opts.length) {
      contrib[String(item.origIdx)] = 0;
      return;
    }
    var studentAnswer = lookupAnswer(answers, item.origIdx);
    var ok = studentAnswer !== void 0 && studentAnswer !== null && Number(studentAnswer) === correctIdx;
    contrib[String(item.origIdx)] = ok ? pts : 0;
    if (ok) mcqScore += pts;
  });
  return { contrib, mcqScore, maxFromMcq };
}
function sumMax(all, mcqCount, verdicts) {
  var maxScore = 0;
  all.forEach(function(q, idx) {
    var isWriting = q.type === "writing" || q.type === "essay";
    if (!isWriting && Array.isArray(q.options)) {
      var allNA = q.options.length > 0 && q.options.every(function(o) {
        return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
      });
      if (allNA) isWriting = true;
    }
    if (!isWriting && (!q.options || q.options.length === 0)) isWriting = true;
    var pts = pointsOf(q, isWriting ? 5 : 1);
    maxScore += pts;
    void idx;
  });
  return maxScore;
}
export async function regradeExamResult(resultId) {
  await ensureResultColumns();
  var rows = await db.$queryRawUnsafe(
    "SELECT id, examId, studentId, score, maxScore, answers, writingGrades, gradeOverrides FROM ExamResult WHERE id = ? LIMIT 1",
    resultId
  );
  if (!rows || rows.length === 0) return null;
  var res = rows[0];
  var examRows = await db.$queryRawUnsafe(
    "SELECT id, title, questions, passScore, models, modelMode, fixedModel FROM Exam WHERE id = ? LIMIT 1",
    res.examId
  );
  if (!examRows || examRows.length === 0) return null;
  var rawQ = resolveQuestionsForStudent(examRows[0], res.studentId, res.examId);
  var parts = splitQuestions(rawQ);
  if (parts.writing.length === 0 && parts.mcq.length === 0) return null;
  var answers = [];
  try {
    answers = res.answers ? JSON.parse(res.answers) : [];
  } catch (e) {
    answers = [];
  }
  var mcqResult = mcqContrib(parts.mcq, answers);
  var writingResult = await gradeWritingDecisive(parts.writing, answers);
  var overrideContrib = applyOverrides(writingResult.verdicts, res.gradeOverrides, parts.all, 5);
  var contrib = Object.assign({}, mcqResult.contrib);
  writingResult.verdicts.forEach(function(g) {
    if (g.origIdx === void 0) return;
    contrib[String(g.origIdx)] = g.awardedPoints || 0;
  });
  Object.keys(overrideContrib).forEach(function(k) {
    contrib[k] = overrideContrib[k];
  });
  var finalScore = 0;
  Object.keys(contrib).forEach(function(k) {
    finalScore += contrib[k] || 0;
  });
  var maxScore = sumMax(parts.all, parts.mcq.length, writingResult.verdicts);
  if (maxScore === 0) maxScore = res.maxScore || 1;
  var verdictsJson = "";
  try {
    verdictsJson = JSON.stringify(writingResult.verdicts);
  } catch (e) {
  }
  await db.$executeRawUnsafe(
    "UPDATE ExamResult SET score = ?, maxScore = ?, writingGrades = ?, writingResults = ? WHERE id = ?",
    finalScore,
    maxScore,
    verdictsJson,
    verdictsJson,
    resultId
  );
  return { score: finalScore, maxScore };
}
export async function regradeHomeworkResult(resultId) {
  await ensureResultColumns();
  var rows = await db.$queryRawUnsafe(
    "SELECT id, homeworkId, studentId, score, maxScore, answers, writingResults, gradeOverrides FROM HomeworkResult WHERE id = ? LIMIT 1",
    resultId
  );
  if (!rows || rows.length === 0) return null;
  var res = rows[0];
  var hwRows = await db.$queryRawUnsafe(
    "SELECT id, title, questions FROM Homework WHERE id = ? LIMIT 1",
    res.homeworkId
  );
  if (!hwRows || hwRows.length === 0) return null;
  var rawQ = [];
  try {
    var parsed = typeof hwRows[0].questions === "string" ? JSON.parse(hwRows[0].questions) : hwRows[0].questions;
    if (Array.isArray(parsed)) rawQ = parsed;
  } catch (e) {
  }
  var parts = splitQuestions(rawQ);
  if (parts.writing.length === 0 && parts.mcq.length === 0) return null;
  var answers = [];
  try {
    answers = res.answers ? JSON.parse(res.answers) : [];
  } catch (e) {
    answers = [];
  }
  var mcqResult = mcqContrib(parts.mcq, answers);
  var writingResult = await gradeWritingDecisive(parts.writing, answers);
  var overrideContrib = applyOverrides(writingResult.verdicts, res.gradeOverrides, parts.all, 5);
  var contrib = Object.assign({}, mcqResult.contrib);
  writingResult.verdicts.forEach(function(g) {
    if (g.origIdx === void 0) return;
    contrib[String(g.origIdx)] = g.awardedPoints || 0;
  });
  Object.keys(overrideContrib).forEach(function(k) {
    contrib[k] = overrideContrib[k];
  });
  var finalScore = 0;
  Object.keys(contrib).forEach(function(k) {
    finalScore += contrib[k] || 0;
  });
  var maxScore = sumMax(parts.all, parts.mcq.length, writingResult.verdicts);
  if (maxScore === 0) maxScore = res.maxScore || 1;
  var verdictsJson = "";
  try {
    verdictsJson = JSON.stringify(writingResult.verdicts);
  } catch (e) {
  }
  await db.$executeRawUnsafe(
    "UPDATE HomeworkResult SET score = ?, maxScore = ?, writingResults = ? WHERE id = ?",
    finalScore,
    maxScore,
    verdictsJson,
    resultId
  );
  return { score: finalScore, maxScore };
}
export async function cleanupOrphanResults() {
  var homework = 0;
  var exam = 0;
  var video = 0;
  try {
    var r1 = await db.$executeRawUnsafe("DELETE FROM HomeworkResult WHERE homeworkId NOT IN (SELECT id FROM Homework)");
    homework = typeof r1 === "number" ? r1 : 0;
  } catch (e) {
  }
  try {
    var r2 = await db.$executeRawUnsafe("DELETE FROM ExamResult WHERE examId NOT IN (SELECT id FROM Exam)");
    exam = typeof r2 === "number" ? r2 : 0;
  } catch (e) {
  }
  try {
    var r3 = await db.$executeRawUnsafe("DELETE FROM VideoProgress WHERE videoId NOT IN (SELECT id FROM Video)");
    video = typeof r3 === "number" ? r3 : 0;
  } catch (e) {
  }
  return { homework, exam, video };
}
