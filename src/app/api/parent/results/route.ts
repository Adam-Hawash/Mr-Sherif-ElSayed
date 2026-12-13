import { NextResponse } from "next/server";
import { db } from "@/lib/db";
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
export async function GET(request) {
  try {
    var searchParams = new URL(request.url).searchParams;
    var parentId = searchParams.get("parentId") || "";
    var studentIdParam = searchParams.get("studentId") || "";
    if (!parentId) {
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
    var students = resolved.students;
    var student = resolved.selected;
    var studentsOut = students.map(function(s) {
      return { id: s.id, name: s.name, grade: s.grade, status: s.status, isPaidAccess: !!s.isPaidAccess };
    });
    if (!student) {
      return NextResponse.json({
        parent: { id: parent.id, name: parent.name, phone: parent.phone },
        students: studentsOut,
        student: null,
        homeworks: [],
        exams: [],
        videos: null
      });
    }
    var videos = null;
    try {
      var vp = await db.videoProgress.findMany({ where: { studentId: student.id } });
      var sumW = 0, sumT = 0, done = 0;
      for (var vi = 0; vi < vp.length; vi++) {
        var row = vp[vi];
        var t = Math.max(Number(row.totalSeconds) || 0, 0);
        var w = Math.max(Number(row.watchedSeconds) || 0, 0);
        if (t > 0 && w > t) w = t;
        if (row.completed === true) {
          done++;
          if (t > 0) w = t;
        }
        sumW += w;
        sumT += t;
      }
      videos = { count: vp.length, completed: done, percent: sumT > 0 ? Math.round(sumW / sumT * 100) : done > 0 ? 100 : 0 };
    } catch (vErr) {
      videos = null;
    }
    var hwResults = [];
    var examResults = [];
    try {
      hwResults = await db.homeworkResult.findMany({
        where: { studentId: student.id },
        orderBy: { submittedAt: "desc" },
        take: 100
      });
    } catch (hErr) {
      hwResults = [];
    }
    try {
      examResults = await db.examResult.findMany({
        where: { studentId: student.id },
        orderBy: { submittedAt: "desc" },
        take: 100
      });
    } catch (eErr) {
      examResults = [];
    }
    var hwIds = hwResults.map(function(r) {
      return r.homeworkId;
    });
    var examIds = examResults.map(function(r) {
      return r.examId;
    });
    var hwTitles = {};
    var examTitles = {};
    try {
      if (hwIds.length > 0) {
        var hws = await db.homework.findMany({ where: { id: { in: hwIds } } });
        hws.forEach(function(h) {
          hwTitles[h.id] = h.title || "\u0648\u0627\u062C\u0628";
        });
      }
    } catch (t1) {
    }
    try {
      if (examIds.length > 0) {
        var exs = await db.exam.findMany({ where: { id: { in: examIds } } });
        exs.forEach(function(e) {
          examTitles[e.id] = e.title || "\u0627\u0645\u062A\u062D\u0627\u0646";
        });
      }
    } catch (t2) {
    }
    var homeworks = hwResults.map(function(r) {
      return {
        id: r.id,
        homeworkId: r.homeworkId,
        title: hwTitles[r.homeworkId] || "\u0648\u0627\u062C\u0628",
        score: r.score,
        maxScore: r.maxScore,
        submittedAt: r.submittedAt
      };
    });
    var exams = examResults.map(function(r) {
      return {
        id: r.id,
        examId: r.examId,
        title: examTitles[r.examId] || "\u0627\u0645\u062A\u062D\u0627\u0646",
        score: r.score,
        maxScore: r.maxScore,
        submittedAt: r.submittedAt
      };
    });
    return NextResponse.json({
      parent: { id: parent.id, name: parent.name, phone: parent.phone },
      /* (2026-و79) قايمة كل الأبناء — البورتال بيعرض مبدّل بينهم */
      students: studentsOut,
      student: {
        id: student.id,
        name: student.name,
        grade: student.grade,
        status: student.status,
        isPaidAccess: !!student.isPaidAccess
      },
      homeworks,
      exams,
      videos
    });
  } catch (err) {
    console.error("Parent results error:", err);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" }, { status: 500 });
  }
}
