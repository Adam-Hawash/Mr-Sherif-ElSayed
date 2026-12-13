import { NextResponse, after } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { notifyStudents } from "@/lib/notify";
import { notifyAssignmentPosted } from "@/lib/assignment-notify";
import { notifyParentsOfNewContent } from "@/lib/parent-notify";
import { isAdmin } from "@/lib/video-guard-server";
import { autoCleanExam } from "@/lib/stored-questions-clean";
var _examColsReady = null;
async function ensureExamFeatureColumns() {
  if (!_examColsReady) {
    _examColsReady = (async function() {
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN showResult INTEGER DEFAULT 0");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN timeLimitMin INTEGER DEFAULT 0");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN scheduledAt DATETIME");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Homework ADD COLUMN scheduledAt DATETIME");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN targetStudentIds TEXT DEFAULT ''");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN targetGroupIds TEXT DEFAULT ''");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN endsAt DATETIME");
      } catch (e) {
      }
    })();
  }
  await _examColsReady;
}
function normalizeTargetIds(v) {
  if (v === void 0 || v === null) return void 0;
  var arr = [];
  if (Array.isArray(v)) arr = v;
  else {
    try {
      var p = JSON.parse(String(v));
      if (Array.isArray(p)) arr = p;
    } catch (e) {
      return "[]";
    }
  }
  var clean = arr.map(function(x) {
    return String(x == null ? "" : x).trim();
  }).filter(Boolean);
  clean = clean.filter(function(x, i) {
    return clean.indexOf(x) === i;
  });
  return JSON.stringify(clean);
}
function parseTargetIds(raw) {
  try {
    var p = JSON.parse(String(raw || "[]"));
    return Array.isArray(p) ? p : [];
  } catch (e) {
    return [];
  }
}
var EXAM_END_GRACE_MS = 2 * 24 * 60 * 60 * 1e3;
function normalizeGrade(grade) {
  if (!grade) return "";
  var g = grade.trim();
  g = g.replace(/^الصف\s+/i, "");
  g = g.replace(/الاعدادي/gi, "\u0625\u0639\u062F\u0627\u062F\u064A").replace(/الإعدادي/gi, "\u0625\u0639\u062F\u0627\u062F\u064A");
  g = g.replace(/البكالوريا/gi, "\u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627");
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
function pickModelIdx(examId, studentId, n) {
  var s = String(examId) + "|" + String(studentId);
  var h = 5381;
  for (var i = 0; i < s.length; i++) h = (h << 5) + h + s.charCodeAt(i) >>> 0;
  return n > 0 ? h % n : 0;
}
function applyModelForStudent(exam, studentId) {
  try {
    var models = exam && exam.models ? JSON.parse(exam.models) : [];
    if (!Array.isArray(models) || models.length === 0) return exam;
    var idx = -1;
    if (exam.modelMode === "fixed" && exam.fixedModel) {
      for (var f = 0; f < models.length; f++) {
        if (models[f] && models[f].name === exam.fixedModel) {
          idx = f;
          break;
        }
      }
      if (idx < 0) idx = 0;
    } else {
      idx = pickModelIdx(exam.id, studentId, models.length);
    }
    var m = models[idx];
    if (!m) return exam;
    var out = { ...exam };
    delete out.models;
    return {
      ...out,
      questions: m.questions ? typeof m.questions === "string" ? m.questions : JSON.stringify(m.questions) : exam.questions,
      filePath: m.filePath || "",
      fileType: m.fileType || "",
      modelName: m.name || "\u0627\u0644\u0646\u0645\u0648\u0630\u062C " + (idx + 1),
      modelsCount: models.length
    };
  } catch (e) {
    return exam;
  }
}
export async function GET(request) {
  try {
    await ensureExamFeatureColumns();
    const { searchParams } = new URL(request.url);
    const grade = searchParams.get("grade");
    const keyword = searchParams.get("keyword");
    const studentId = searchParams.get("studentId") || "";
    const adminId = searchParams.get("adminId");
    const admin = await isAdmin(adminId);
    const page = parseInt(searchParams.get("page") || "1");
    const pageSize = parseInt(searchParams.get("pageSize") || "20");
    const where = {};
    if (grade) {
      const normalizedGrade = normalizeGrade(grade);
      where.OR = [
        { grade },
        { grade: normalizedGrade },
        { grade: { contains: normalizedGrade.split(" ")[0] } }
      ];
    }
    if (keyword) {
      where.OR = where.OR ? [...where.OR, { title: { contains: keyword } }] : [{ title: { contains: keyword } }];
    }
    if (!admin) {
      where.AND = [
        { OR: [{ scheduledAt: null }, { scheduledAt: { lte: /* @__PURE__ */ new Date() } }] },
        /* (2026-و115) الامتحان اللي عدت مدته + مهلة اليومين → مش بينزل للطلاب خالص */
        { OR: [{ endsAt: null }, { endsAt: { gt: new Date(Date.now() - EXAM_END_GRACE_MS) } }] }
      ];
    }
    const [exams, total] = await Promise.all([
      db.exam.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      db.exam.count({ where })
    ]);
    let visibleExams = exams;
    if (!admin) {
      var studentGroup = "";
      if (studentId) {
        try {
          var sgRows = await db.$queryRawUnsafe("SELECT groupId FROM Student WHERE id = ? LIMIT 1", studentId);
          if (sgRows && sgRows.length > 0) studentGroup = String(sgRows[0].groupId || "");
        } catch (sgErr) {
        }
      }
      visibleExams = visibleExams.filter(function(e) {
        var t = parseTargetIds(e && e.targetStudentIds);
        var g = parseTargetIds(e && e.targetGroupIds);
        if (t.length === 0 && g.length === 0) return true;
        var byStudent = !!studentId && t.indexOf(studentId) !== -1;
        var byGroup = !!studentGroup && g.indexOf(studentGroup) !== -1;
        return byStudent || byGroup;
      });
    }
    var cleanedVisibleExN5 = visibleExams.map(function(e) {
      return autoCleanExam(e && e.id, e);
    });
    let outExams = studentId ? cleanedVisibleExN5.map(function(e) {
      return applyModelForStudent(e, studentId);
    }) : cleanedVisibleExN5;
    if (!admin) {
      var nowEndMs = Date.now();
      outExams = outExams.map(function(e) {
        if (!e || !e.endsAt) return e;
        var endMs = new Date(e.endsAt).getTime();
        if (isNaN(endMs) || nowEndMs < endMs) return e;
        return Object.assign({}, e, {
          ended: true,
          questions: "",
          models: "",
          filePath: "",
          fileType: "",
          answerKeyPath: "",
          answerKeyType: ""
        });
      });
    }
    if (admin) {
      var nowAdmMs = Date.now();
      outExams = outExams.map(function(e) {
        var isScheduled = e && e.scheduledAt ? new Date(e.scheduledAt).getTime() > nowAdmMs : false;
        var endMsAdm = e && e.endsAt ? new Date(e.endsAt).getTime() : 0;
        var expiredAdm = !!endMsAdm && nowAdmMs >= endMsAdm;
        return { ...e, scheduled: isScheduled, expired: expiredAdm, ended: expiredAdm && nowAdmMs < endMsAdm + EXAM_END_GRACE_MS };
      });
    }
    return NextResponse.json({ exams: outExams, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
  } catch (error) {
    console.error("Exams fetch error:", error);
    return NextResponse.json({ error: "Server error: " + (error.message || String(error)) }, { status: 500 });
  }
}
export async function POST(request) {
  try {
    await ensureExamFeatureColumns();
    const body = await request.json();
    const { title, content, grade, filePath, fileType, questions, models, modelMode, fixedModel, passScore, answerKeyPath, answerKeyType, thumbnail, showResult, timeLimitMin, scheduledAt, endsAt, targetStudentIds, targetGroupIds } = body;
    if (!title || !grade) {
      return NextResponse.json({ error: "Title and grade are required" }, { status: 400 });
    }
    var scheduledDate = null;
    if (scheduledAt) {
      try {
        var d = new Date(String(scheduledAt));
        if (!isNaN(d.getTime())) scheduledDate = d;
      } catch (e) {
      }
    }
    var timeLimit = parseInt(String(timeLimitMin === void 0 || timeLimitMin === null || timeLimitMin === "" ? "0" : timeLimitMin), 10);
    if (isNaN(timeLimit) || timeLimit < 0) timeLimit = 0;
    var endsDate = null;
    if (endsAt) {
      try {
        var ed115 = new Date(String(endsAt));
        if (!isNaN(ed115.getTime())) endsDate = ed115;
      } catch (e) {
      }
    }
    var targetIds = normalizeTargetIds(targetStudentIds);
    if (targetIds === void 0) targetIds = "[]";
    var targetGids = normalizeTargetIds(targetGroupIds);
    if (targetGids === void 0) targetGids = "[]";
    const exam = await safeWrite(function() {
      return db.exam.create({
        data: {
          title,
          content: content || "",
          grade,
          filePath: filePath || "",
          fileType: fileType || "",
          answerKeyPath: answerKeyPath || "",
          answerKeyType: answerKeyType || "",
          thumbnail: thumbnail || "",
          questions: questions || "",
          models: models || "",
          modelMode: modelMode === "fixed" ? "fixed" : "random",
          fixedModel: modelMode === "fixed" && fixedModel ? String(fixedModel) : "",
          passScore: passScore ? parseFloat(passScore) : 50,
          showResult: showResult === true || showResult === "true" || showResult === 1,
          timeLimitMin: timeLimit,
          scheduledAt: scheduledDate,
          endsAt: endsDate,
          targetStudentIds: targetIds,
          targetGroupIds: targetGids
        }
      });
    });
    var exScheduledFuture = false;
    try {
      if (scheduledDate && scheduledDate.getTime() > Date.now() + 60 * 1e3) exScheduledFuture = true;
    } catch (sfE) {
    }
    try {
      if (!exScheduledFuture) {
        var nIds = [];
        try {
          var tp = JSON.parse(targetIds);
          if (Array.isArray(tp)) nIds = tp.filter(Boolean);
        } catch (e) {
        }
        try {
          await notifyStudents({ studentIds: nIds, grade: String(grade || ""), type: "exam", title: "\u{1F4DD} \u0627\u0645\u062A\u062D\u0627\u0646 \u062C\u062F\u064A\u062F: " + String(title), body: "\u062F\u062E\u0644 \u0645\u0646 \u062A\u0627\u0628 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0648\u062D\u0644 \u062F\u0644\u0648\u0642\u062A\u064A" });
        } catch (nE) {
        }
        try {
          await notifyParentsOfNewContent({ studentIds: nIds, grade: String(grade || ""), kind: "exam", title: String(title), body: "\u0627\u062A\u0628\u0639\u062A \u0627\u0645\u062A\u062D\u0627\u0646 \u062C\u062F\u064A\u062F \u2014 \u062A\u0627\u0628\u0639 \u0645\u0639 \u0627\u0628\u0646\u064A/\u0628\u0646\u062A\u064A \u0645\u0646 \u0634\u0627\u0634\u0629 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631" });
        } catch (npE) {
        }
      }
    } catch (nE) {
    }
    try {
      var ex97 = exam;
      after(async function() {
        try {
          await notifyAssignmentPosted({
            kind: "exam",
            id: String(ex97 && ex97.id || ""),
            title: String(title || ""),
            grade: String(grade || ""),
            endsAt: ex97 && ex97.endsAt || null,
            targetStudentIds: targetIds,
            targetGroupIds: targetGids
          });
        } catch (e97) {
          console.error("[exam-post] parent posted notify error (ignored):", e97);
        }
      });
    } catch (e97) {
      console.error("[exam-post] after() setup error (ignored):", e97);
    }
    return NextResponse.json({ message: "Exam added", exam }, { status: 201 });
  } catch (error) {
    console.error("Exam create error:", error);
    return NextResponse.json({ error: "Server error: " + (error.message || String(error)) }, { status: 500 });
  }
}
