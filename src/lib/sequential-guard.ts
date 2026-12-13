import { db, withRetry } from "@/lib/db";
function hasQuestions(questionsJson) {
  try {
    var qs = JSON.parse(String(questionsJson || "[]"));
    return Array.isArray(qs) && qs.length > 0;
  } catch (e) {
    return false;
  }
}
async function rowExists(table, studentId, itemId) {
  var col = table === "ExamResult" ? "examId" : "homeworkId";
  try {
    var rows = await withRetry(function() {
      return db.$queryRawUnsafe(
        "SELECT id FROM " + table + " WHERE studentId = ? AND " + col + " = ? LIMIT 1",
        studentId,
        itemId
      );
    }, 3, 300);
    return Array.isArray(rows) && rows.length > 0;
  } catch (e) {
    console.warn("[SequentialGuard] rowExists failed \u2014 failing OPEN (" + table + " " + itemId + "):", e);
    return true;
  }
}
function normalizeGradeSeq(grade) {
  if (!grade) return "";
  var g = grade.trim();
  g = g.replace(/^الصف\s+/i, "");
  g = g.replace(/الاعدادي/gi, "\u0625\u0639\u062F\u0627\u062F\u064A");
  g = g.replace(/الإعدادي/gi, "\u0625\u0639\u062F\u0627\u062F\u064A");
  g = g.replace(/البكالوريا/gi, "\u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627");
  g = g.replace(/بكالوريا/gi, "\u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627");
  if (g.includes("\u0623\u0648\u0644\u0649") || g.includes("\u0627\u0648\u0644\u0649") || g.includes("\u0627\u0644\u0623\u0648\u0644")) g = "\u0623\u0648\u0644\u0649";
  if (g.includes("\u062A\u0627\u0646\u064A\u0629") || g.includes("\u0627\u0644\u062B\u0627\u0646\u064A")) g = "\u062A\u0627\u0646\u064A\u0629";
  if (g.includes("\u062A\u0627\u0644\u062A\u0629") || g.includes("\u0627\u0644\u062B\u0627\u0644\u062B")) g = "\u062A\u0627\u0644\u062A\u0629";
  if (g.includes("\u0627\u0644\u0631\u0627\u0628\u0639")) g = "\u0627\u0644\u0631\u0627\u0628\u0639";
  if (g.includes("\u0627\u0644\u062E\u0627\u0645\u0633")) g = "\u0627\u0644\u062E\u0627\u0645\u0633";
  if (g.includes("\u0627\u0644\u0633\u0627\u062F\u0633")) g = "\u0627\u0644\u0633\u0627\u062F\u0633";
  if (g === "\u0623\u0648\u0644\u0649" && grade.includes("\u0639\u062F\u0627\u062F")) g = "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u062A\u0627\u0646\u064A\u0629" && grade.includes("\u0639\u062F\u0627\u062F")) g = "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u062A\u0627\u0644\u062A\u0629" && grade.includes("\u0639\u062F\u0627\u062F")) g = "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u0623\u0648\u0644\u0649" && grade.includes("\u0643\u0627\u0644\u0648\u0631")) g = "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627";
  return g;
}
function parseTargetIds(raw) {
  try {
    var p = JSON.parse(String(raw || "[]"));
    return Array.isArray(p) ? p : [];
  } catch (e) {
    return [];
  }
}
async function studentGroupOf(studentId) {
  try {
    var rows = await db.$queryRawUnsafe("SELECT groupId FROM Student WHERE id = ? LIMIT 1", studentId);
    if (rows && rows.length > 0) return String(rows[0].groupId || "");
  } catch (e) {
  }
  return "";
}
function isVisibleToStudent(item, studentId, groupId) {
  var t = parseTargetIds(item && item.targetStudentIds);
  var g = parseTargetIds(item && item.targetGroupIds);
  if (t.length === 0 && g.length === 0) return true;
  var byStudent = !!studentId && t.indexOf(studentId) !== -1;
  var byGroup = !!groupId && g.indexOf(groupId) !== -1;
  return byStudent || byGroup;
}
function isScheduledAhead(item) {
  try {
    var s = item && item.scheduledAt ? new Date(item.scheduledAt).getTime() : 0;
    return !!s && s > Date.now();
  } catch (e) {
    return false;
  }
}
async function loadVisibleChain(kind, grade, studentId) {
  var table = kind === "homework" ? "Homework" : "Exam";
  var normalized = normalizeGradeSeq(grade);
  var firstWord = String(normalized || grade || "").trim().split(" ")[0] || "";
  var rows = [];
  try {
    rows = await withRetry(function() {
      return db.$queryRawUnsafe(
        "SELECT id, title, questions, scheduledAt, targetStudentIds, targetGroupIds FROM " + table + " WHERE grade = ? OR grade = ? OR grade LIKE ? ORDER BY createdAt ASC",
        grade,
        normalized,
        "%" + firstWord + "%"
      );
    }, 3, 300);
  } catch (e) {
    console.warn("[SequentialGuard] chain load failed \u2014 failing OPEN (" + table + "):", e);
    return [];
  }
  if (!Array.isArray(rows)) return [];
  var groupId = await studentGroupOf(studentId);
  return rows.filter(function(item) {
    if (isScheduledAhead(item)) return false;
    if (!isVisibleToStudent(item, studentId, groupId)) return false;
    if (!hasQuestions(item.questions)) return false;
    return true;
  });
}
export async function checkHwSequential(homeworkId, studentId) {
  if (!studentId) return { ok: true };
  try {
    var hw = null;
    try {
      var hwRows = await withRetry(function() {
        return db.$queryRawUnsafe("SELECT id, title, grade FROM Homework WHERE id = ? LIMIT 1", homeworkId);
      }, 3, 300);
      hw = hwRows && hwRows.length > 0 ? hwRows[0] : null;
    } catch (e) {
      console.warn("[SequentialGuard] target homework load failed \u2014 failing OPEN:", e);
      return { ok: true };
    }
    if (!hw) return { ok: true };
    var chain = await loadVisibleChain("homework", String(hw.grade || ""), studentId);
    var idx = chain.findIndex(function(h) {
      return h.id === homeworkId;
    });
    if (idx <= 0) return { ok: true };
    for (var i = idx - 1; i >= 0; i--) {
      var prev = chain[i];
      var done = await rowExists("HomeworkResult", studentId, prev.id);
      if (!done) {
        return {
          ok: false,
          code: 423,
          reason: "\u0627\u0644\u0648\u0627\u062C\u0628 \u062F\u0647 \u0647\u064A\u062A\u0641\u062A\u062D \u0623\u0648\u0644 \u0645\u0627 \u062A\u0633\u0644\u0651\u0645 \u0627\u0644\u0648\u0627\u062C\u0628 \u0627\u0644\u0644\u064A \u0642\u0628\u0644\u0647" + (prev.title ? ' \u2014 "' + prev.title + '"' : "")
        };
      }
      break;
    }
    return { ok: true };
  } catch (e) {
    console.warn("[SequentialGuard] checkHwSequential failed \u2014 failing OPEN:", e);
    return { ok: true };
  }
}
export async function checkExamSequential(examId, studentId) {
  if (!studentId) return { ok: true };
  try {
    var exam = null;
    try {
      var examRows = await withRetry(function() {
        return db.$queryRawUnsafe("SELECT id, title, grade FROM Exam WHERE id = ? LIMIT 1", examId);
      }, 3, 300);
      exam = examRows && examRows.length > 0 ? examRows[0] : null;
    } catch (e) {
      console.warn("[SequentialGuard] target exam load failed \u2014 failing OPEN:", e);
      return { ok: true };
    }
    if (!exam) return { ok: true };
    var chain = await loadVisibleChain("exam", String(exam.grade || ""), studentId);
    var idx = chain.findIndex(function(e2) {
      return e2.id === examId;
    });
    if (idx <= 0) return { ok: true };
    for (var i = idx - 1; i >= 0; i--) {
      var prev = chain[i];
      var done = await rowExists("ExamResult", studentId, prev.id);
      if (!done) {
        return {
          ok: false,
          code: 423,
          reason: "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u062F\u0647 \u0647\u064A\u062A\u0641\u062A\u062D \u0623\u0648\u0644 \u0645\u0627 \u062A\u0627\u062E\u062F \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0627\u0644\u0644\u064A \u0642\u0628\u0644\u0647" + (prev.title ? ' \u2014 "' + prev.title + '"' : "")
        };
      }
      break;
    }
    return { ok: true };
  } catch (e) {
    console.warn("[SequentialGuard] checkExamSequential failed \u2014 failing OPEN:", e);
    return { ok: true };
  }
}
