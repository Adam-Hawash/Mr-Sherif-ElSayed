import { NextResponse, after } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { notifyStudents } from "@/lib/notify";
import { notifyAssignmentPosted } from "@/lib/assignment-notify";
import { notifyParentsOfNewContent } from "@/lib/parent-notify";
import { isAdmin } from "@/lib/video-guard-server";
import { autoCleanHomework } from "@/lib/stored-questions-clean";
var _hwColsReady = null;
async function ensureHomeworkFeatureColumns() {
  if (!_hwColsReady) {
    _hwColsReady = (async function() {
      try {
        await db.$executeRawUnsafe("ALTER TABLE Homework ADD COLUMN scheduledAt DATETIME");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Homework ADD COLUMN targetStudentIds TEXT DEFAULT ''");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Homework ADD COLUMN targetGroupIds TEXT DEFAULT ''");
      } catch (e) {
      }
    })();
  }
  await _hwColsReady;
}
function parseTargetIds(raw) {
  try {
    var p = JSON.parse(String(raw || "[]"));
    return Array.isArray(p) ? p : [];
  } catch (e) {
    return [];
  }
}
function normalizeGrade(grade) {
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
export async function GET(request) {
  try {
    await ensureHomeworkFeatureColumns();
    const { searchParams } = new URL(request.url);
    const grade = searchParams.get("grade");
    const keyword = searchParams.get("keyword");
    const page = parseInt(searchParams.get("page") || "1");
    const pageSize = parseInt(searchParams.get("pageSize") || "20");
    const adminId = searchParams.get("adminId");
    const admin = await isAdmin(adminId);
    const studentId = searchParams.get("studentId") || "";
    const where = {};
    if (grade) {
      const normalizedGrade = normalizeGrade(grade);
      where.OR = [
        { grade },
        // exact match
        { grade: normalizedGrade },
        // normalized match
        { grade: { contains: normalizedGrade.split(" ")[0] } }
        // contains first word (e.g. "تالتة")
      ];
    }
    if (keyword) {
      where.OR = where.OR ? [...where.OR, { title: { contains: keyword } }] : [{ title: { contains: keyword } }];
    }
    if (!admin) {
      where.AND = [{ OR: [{ scheduledAt: null }, { scheduledAt: { lte: /* @__PURE__ */ new Date() } }] }];
    }
    const [homework, total] = await Promise.all([
      db.homework.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      db.homework.count({ where })
    ]);
    var groupPlansByHw = {};
    try {
      var hgsRows = await db.$queryRawUnsafe("SELECT homeworkId, groupId, unlockAt FROM HomeworkGroupSchedule");
      for (var hri = 0; hri < (hgsRows || []).length; hri++) {
        var hRow = hgsRows[hri];
        var hwId = String(hRow.homeworkId || "");
        if (!groupPlansByHw[hwId]) groupPlansByHw[hwId] = [];
        groupPlansByHw[hwId].push({ groupId: String(hRow.groupId || ""), unlockAt: hRow.unlockAt || null });
      }
    } catch (hgsErr) {
    }
    let visibleHw = homework;
    if (!admin) {
      var studentGroupHw = "";
      if (studentId) {
        try {
          var sgRowsHw = await db.$queryRawUnsafe("SELECT groupId FROM Student WHERE id = ? LIMIT 1", studentId);
          if (sgRowsHw && sgRowsHw.length > 0) studentGroupHw = String(sgRowsHw[0].groupId || "");
        } catch (sgErr) {
        }
      }
      var nowHgsMs = Date.now();
      visibleHw = visibleHw.filter(function(h) {
        var hPlans = groupPlansByHw[String(h && h.id || "")];
        if (hPlans && hPlans.length > 0) {
          if (!studentGroupHw) return false;
          for (var hpi = 0; hpi < hPlans.length; hpi++) {
            if (hPlans[hpi].groupId !== studentGroupHw) continue;
            if (!hPlans[hpi].unlockAt) return true;
            var hT = new Date(hPlans[hpi].unlockAt).getTime();
            if (isNaN(hT)) return true;
            return nowHgsMs >= hT;
          }
          return false;
        }
        var t = parseTargetIds(h && h.targetStudentIds);
        var g = parseTargetIds(h && h.targetGroupIds);
        if (t.length === 0 && g.length === 0) return true;
        var byStudent = !!studentId && t.indexOf(studentId) !== -1;
        var byGroup = !!studentGroupHw && g.indexOf(studentGroupHw) !== -1;
        return byStudent || byGroup;
      });
    }
    const outHomework = admin ? visibleHw.map(function(h) {
      var isScheduled = h && h.scheduledAt ? new Date(h.scheduledAt).getTime() > Date.now() : false;
      var hPlanCount = (groupPlansByHw[String(h && h.id || "")] || []).length;
      return { ...h, scheduled: isScheduled, groupPlansCount: hPlanCount };
    }) : visibleHw;
    var outCleanHwN5 = outHomework.map(function(h) {
      return autoCleanHomework(h && h.id, h);
    });
    return NextResponse.json({ homework: outCleanHwN5, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
  } catch (error) {
    console.error("Homework fetch error:", error);
    return NextResponse.json({ error: "Server error: " + (error.message || String(error)) }, { status: 500 });
  }
}
export async function POST(request) {
  try {
    await ensureHomeworkFeatureColumns();
    const body = await request.json();
    const { title, content, grade, filePath, fileType, answerKeyPath, answerKeyType, thumbnail, questions, scheduledAt, targetStudentIds, targetGroupIds } = body;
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
    var targetIds = "[]";
    if (targetStudentIds !== void 0 && targetStudentIds !== null) {
      var tArr = [];
      if (Array.isArray(targetStudentIds)) tArr = targetStudentIds;
      else {
        try {
          var tp = JSON.parse(String(targetStudentIds));
          if (Array.isArray(tp)) tArr = tp;
        } catch (e) {
        }
      }
      var tClean = tArr.map(function(x) {
        return String(x == null ? "" : x).trim();
      }).filter(Boolean);
      tClean = tClean.filter(function(x, i) {
        return tClean.indexOf(x) === i;
      });
      targetIds = JSON.stringify(tClean);
    }
    var targetGids = "[]";
    if (targetGroupIds !== void 0 && targetGroupIds !== null) {
      var gArr = [];
      if (Array.isArray(targetGroupIds)) gArr = targetGroupIds;
      else {
        try {
          var gp2 = JSON.parse(String(targetGroupIds));
          if (Array.isArray(gp2)) gArr = gp2;
        } catch (e) {
        }
      }
      var gClean = gArr.map(function(x) {
        return String(x == null ? "" : x).trim();
      }).filter(Boolean);
      gClean = gClean.filter(function(x, i) {
        return gClean.indexOf(x) === i;
      });
      targetGids = JSON.stringify(gClean);
    }
    const homework = await safeWrite(function() {
      return db.homework.create({
        data: { title, content: content || "", grade, filePath: filePath || "", fileType: fileType || "", thumbnail: thumbnail || "", answerKeyPath: answerKeyPath || "", answerKeyType: answerKeyType || "", questions: questions || "", scheduledAt: scheduledDate, targetStudentIds: targetIds, targetGroupIds: targetGids }
      });
    });
    var hwScheduledFuture = false;
    try {
      if (scheduledDate && scheduledDate.getTime() > Date.now() + 60 * 1e3) hwScheduledFuture = true;
    } catch (sfE) {
    }
    try {
      if (!hwScheduledFuture) {
        var nIds = [];
        try {
          var tp = JSON.parse(targetIds);
          if (Array.isArray(tp)) nIds = tp.filter(Boolean);
        } catch (e) {
        }
        try {
          await notifyStudents({ studentIds: nIds, grade: String(grade || ""), type: "homework", title: "\u{1F4DA} \u0648\u0627\u062C\u0628 \u062C\u062F\u064A\u062F: " + String(title), body: "\u062F\u062E\u0644 \u0645\u0646 \u062A\u0627\u0628 \u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A \u0648\u0633\u0644\u0651\u0645\u0647 \u0642\u0628\u0644 \u0645\u064A\u0639\u0627\u062F\u0647" });
        } catch (nE) {
        }
        try {
          await notifyParentsOfNewContent({ studentIds: nIds, grade: String(grade || ""), kind: "homework", title: String(title), body: "\u0627\u062A\u0628\u0639\u062A \u0648\u0627\u062C\u0628 \u062C\u062F\u064A\u062F \u2014 \u062A\u0627\u0628\u0639 \u0645\u0639 \u0627\u0628\u0646\u064A/\u0628\u0646\u062A\u064A \u0645\u0646 \u0634\u0627\u0634\u0629 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631" });
        } catch (npE) {
        }
      }
    } catch (nE) {
    }
    try {
      if (!hwScheduledFuture) {
        var hw97 = homework;
        after(async function() {
          try {
            await notifyAssignmentPosted({
              kind: "homework",
              id: String(hw97 && hw97.id || ""),
              title: String(title || ""),
              grade: String(grade || ""),
              endsAt: null,
              targetStudentIds: targetIds,
              targetGroupIds: targetGids
            });
          } catch (e97) {
            console.error("[hw-post] parent posted notify error (ignored):", e97);
          }
        });
      }
    } catch (e97) {
      console.error("[hw-post] after() setup error (ignored):", e97);
    }
    return NextResponse.json({ message: "Homework added", homework }, { status: 201 });
  } catch (error) {
    console.error("Homework create error:", error);
    return NextResponse.json({ error: "Server error: " + (error.message || String(error)) }, { status: 500 });
  }
}
