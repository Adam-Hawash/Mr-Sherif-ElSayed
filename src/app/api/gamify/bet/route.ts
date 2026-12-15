// @ts-nocheck
import { NextResponse } from "next/server";
import { placeBet, getStudentBets, getOrCreateProfile, deriveTargetQuestionCount, syncStudentXpBalance } from "@/lib/gamify";
import { db } from "@/lib/db";
import { checkHwSequential, checkExamSequential } from "@/lib/sequential-guard";
function safeParse(raw, fallback) {
  try {
    if (raw == null || raw === "") return fallback;
    if (typeof raw === "object") return raw;
    return JSON.parse(String(raw));
  } catch (e) {
    return fallback;
  }
}
function normalizeGrade(grade) {
  if (!grade) return "";
  var g = String(grade).trim();
  g = g.replace(/^الصف\s+/i, "");
  g = g.replace(/الاعدادي/gi, "\u0625\u0639\u062F\u0627\u062F\u064A");
  g = g.replace(/الإعدادي/gi, "\u0625\u0639\u062F\u0627\u062F\u064A");
  g = g.replace(/البكالوريا/gi, "\u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627");
  g = g.replace(/بكالوريا/gi, "\u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627");
  if (g.indexOf("\u0623\u0648\u0644\u0649") !== -1 || g.indexOf("\u0627\u0648\u0644\u0649") !== -1 || g.indexOf("\u0627\u0644\u0623\u0648\u0644") !== -1) g = "\u0623\u0648\u0644\u0649";
  if (g.indexOf("\u062A\u0627\u0646\u064A\u0629") !== -1 || g.indexOf("\u0627\u0644\u062B\u0627\u0646\u064A") !== -1) g = "\u062A\u0627\u0646\u064A\u0629";
  if (g.indexOf("\u062A\u0627\u0644\u062A\u0629") !== -1 || g.indexOf("\u0627\u0644\u062B\u0627\u0644\u062B") !== -1) g = "\u062A\u0627\u0644\u062A\u0629";
  if (g.indexOf("\u0627\u0644\u0631\u0627\u0628\u0639") !== -1) g = "\u0627\u0644\u0631\u0627\u0628\u0639";
  if (g.indexOf("\u0627\u0644\u062E\u0627\u0645\u0633") !== -1) g = "\u0627\u0644\u062E\u0627\u0645\u0633";
  if (g.indexOf("\u0627\u0644\u0633\u0627\u062F\u0633") !== -1) g = "\u0627\u0644\u0633\u0627\u062F\u0633";
  if (g === "\u0623\u0648\u0644\u0649" && grade.indexOf("\u0639\u062F\u0627\u062F") !== -1) g = "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u062A\u0627\u0646\u064A\u0629" && grade.indexOf("\u0639\u062F\u0627\u062F") !== -1) g = "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u062A\u0627\u0644\u062A\u0629" && grade.indexOf("\u0639\u062F\u0627\u062F") !== -1) g = "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u0623\u0648\u0644\u0649" && grade.indexOf("\u0643\u0627\u0644\u0648\u0631") !== -1) g = "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627";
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
export async function GET(req) {
  try {
    var studentId = new URL(req.url).searchParams.get("studentId") || "";
    if (!studentId) return NextResponse.json({ error: "studentId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    var grade = "";
    var studentGroup = "";
    try {
      var st = await db.$queryRawUnsafe("SELECT grade, groupId FROM Student WHERE id = ? LIMIT 1", studentId);
      if (st && st.length) {
        grade = String(st[0].grade || "");
        studentGroup = String(st[0].groupId || "");
      }
    } catch (e) {
    }
    var profile = await getOrCreateProfile(studentId, grade);
    var bets = await getStudentBets(studentId);
    var available = [];
    try {
      var gNorm = normalizeGrade(grade);
      var gFirst = gNorm ? String(gNorm).split(" ")[0] : "";
      var exams = await db.$queryRawUnsafe(
        "SELECT * FROM Exam WHERE (grade = ? OR grade = ? OR (? <> '' AND grade LIKE ?)) AND (scheduledAt IS NULL OR scheduledAt <= ?) AND (endsAt IS NULL OR endsAt > ?) ORDER BY createdAt DESC LIMIT 20",
        grade,
        gNorm,
        gFirst,
        "%" + gFirst + "%",
        new Date(),
        new Date()
      ) || [];
      for (var i = 0; i < exams.length; i++) {
        var ex = exams[i];
        var exT = parseTargetIds(ex.targetStudentIds);
        var exG = parseTargetIds(ex.targetGroupIds);
        if (exT.length > 0 || exG.length > 0) {
          if (exT.indexOf(studentId) === -1 && !(studentGroup && exG.indexOf(studentGroup) !== -1)) continue;
        }
        var done = [];
        try {
          done = await db.$queryRawUnsafe("SELECT id FROM ExamResult WHERE examId = ? AND studentId = ? LIMIT 1", String(ex.id), studentId) || [];
        } catch (eD) {
        }
        if (done.length) continue;
        try {
          var exSeq = await checkExamSequential(String(ex.id), studentId);
          if (exSeq && !exSeq.ok) continue;
        } catch (eSq) {
        }
        var betted = [];
        try {
          betted = await db.$queryRawUnsafe("SELECT id FROM XpBet WHERE examId = ? AND studentId = ? AND status = 'locked' AND targetType IN ('exam','') LIMIT 1", String(ex.id), studentId) || [];
        } catch (eB) {
        }
        if (betted.length) continue;
        var cnt = await deriveTargetQuestionCount("exam", String(ex.id));
        available.push({
          id: String(ex.id),
          title: String(ex.title || "\u0627\u0645\u062A\u062D\u0627\u0646"),
          totalQuestions: cnt.count,
          type: "exam"
        });
      }
    } catch (e) {
    }
    try {
      var gNorm2 = normalizeGrade(grade);
      var gFirst2 = gNorm2 ? String(gNorm2).split(" ")[0] : "";
      var hws = await db.$queryRawUnsafe(
        "SELECT id, title, questions, targetStudentIds, targetGroupIds, scheduledAt, createdAt FROM Homework WHERE (grade = ? OR grade = ? OR (? <> '' AND grade LIKE ?)) AND (scheduledAt IS NULL OR scheduledAt <= ?) ORDER BY createdAt DESC LIMIT 200",
        grade,
        gNorm2,
        gFirst2,
        "%" + gFirst2 + "%",
        /* @__PURE__ */ new Date()
      ) || [];
      var groupPlansByHw = {};
      try {
        var hgsRows = await db.$queryRawUnsafe("SELECT homeworkId, groupId, unlockAt FROM HomeworkGroupSchedule") || [];
        for (var hi = 0; hi < hgsRows.length; hi++) {
          var hRow = hgsRows[hi];
          var hwId = String(hRow.homeworkId || "");
          if (!groupPlansByHw[hwId]) groupPlansByHw[hwId] = [];
          groupPlansByHw[hwId].push({ groupId: String(hRow.groupId || ""), unlockAt: hRow.unlockAt || null });
        }
      } catch (e2) {
      }
      var nowMs = Date.now();
      for (var j = 0; j < hws.length; j++) {
        var hw = hws[j];
        var hPlans = groupPlansByHw[String(hw.id)];
        if (hPlans && hPlans.length > 0) {
          if (!studentGroup) continue;
          var planHit = false;
          for (var pi = 0; pi < hPlans.length; pi++) {
            if (hPlans[pi].groupId !== studentGroup) continue;
            if (!hPlans[pi].unlockAt) {
              planHit = true;
              break;
            }
            var t = new Date(hPlans[pi].unlockAt).getTime();
            if (isNaN(t)) {
              planHit = true;
              break;
            }
            planHit = nowMs >= t;
            break;
          }
          if (!planHit) continue;
        } else {
          var tIds = parseTargetIds(hw.targetStudentIds);
          var gIds = parseTargetIds(hw.targetGroupIds);
          if (tIds.length > 0 || gIds.length > 0) {
            var byStudent = tIds.indexOf(studentId) !== -1;
            var byGroup = !!studentGroup && gIds.indexOf(studentGroup) !== -1;
            if (!byStudent && !byGroup) continue;
          }
        }
        var hwDone = [];
        try {
          hwDone = await db.$queryRawUnsafe("SELECT id FROM HomeworkResult WHERE homeworkId = ? AND studentId = ? LIMIT 1", String(hw.id), studentId) || [];
        } catch (eHd) {
        }
        if (hwDone.length) continue;
        try {
          var hwSeq = await checkHwSequential(String(hw.id), studentId);
          if (hwSeq && !hwSeq.ok) continue;
        } catch (eHs) {
        }
        var hwBetted = [];
        try {
          hwBetted = await db.$queryRawUnsafe("SELECT id FROM XpBet WHERE examId = ? AND studentId = ? AND status = 'locked' AND targetType = 'homework' LIMIT 1", String(hw.id), studentId) || [];
        } catch (eHb) {
        }
        if (hwBetted.length) continue;
        var hwCnt = await deriveTargetQuestionCount("homework", String(hw.id));
        available.push({
          id: String(hw.id),
          title: String(hw.title || "\u0648\u0627\u062C\u0628"),
          totalQuestions: hwCnt.count,
          type: "homework"
        });
      }
    } catch (e3) {
    }
    var xp = 0;
    try {
      xp = await syncStudentXpBalance(studentId);
    } catch (e4) {
      xp = Number(profile.xp) || 0;
    }
    return NextResponse.json({ bets, available, xp });
  } catch (error) {
    console.error("gamify bet GET error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u062A\u0648\u0642\u0639\u0627\u062A" }, { status: 500 });
  }
}
export async function POST(req) {
  try {
    var body = await req.json();
    var result = await placeBet({
      studentId: String(body.studentId || ""),
      grade: String(body.grade || ""),
      examId: String(body.targetId || body.examId || ""),
      targetType: String(body.targetType || "exam"),
      stake: Number(body.stake) || 0,
      prediction: Number(body.prediction) || 0
    });
    if (!result.ok) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (error) {
    console.error("gamify bet POST error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062A\u0648\u0642\u0639" }, { status: 500 });
  }
}
