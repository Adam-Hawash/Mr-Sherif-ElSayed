// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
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
function gradeMatches(itemGrade, studentGrade) {
  if (!itemGrade || !studentGrade) return false;
  if (itemGrade === studentGrade) return true;
  var ni = normalizeGrade(itemGrade);
  var ns = normalizeGrade(studentGrade);
  if (ni === ns) return true;
  var first = ns.split(" ")[0];
  return !!first && itemGrade.indexOf(first) !== -1;
}
function watchPercent(watchedSeconds, totalSeconds, completed) {
  if (totalSeconds > 0) return Math.min(100, Math.round(watchedSeconds / totalSeconds * 100));
  return completed ? 100 : 0;
}
function roundNum(v) {
  return Math.round(Number(v) || 0);
}
function examPassed(score, maxScore, passScore) {
  var eff = passScore > maxScore ? maxScore * 0.5 : passScore;
  return score >= eff;
}
export async function GET(request) {
  try {
    var adminRep = await verifyAdminRequest();
    if (!adminRep) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0627\u0644\u0623\u062F\u0645\u0646 \u0645\u0637\u0644\u0648\u0628" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "student";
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
    if (type === "student") {
      const id = searchParams.get("id") || "";
      if (!id) return NextResponse.json({ error: "Student id is required" }, { status: 400 });
      var studentRows = await db.$queryRawUnsafe(
        "SELECT id, name, phone, grade, status, parentName, parentPhone, createdAt FROM Student WHERE id = ? LIMIT 1",
        id
      );
      if (!studentRows || studentRows.length === 0) {
        return NextResponse.json({ error: "Student not found" }, { status: 404 });
      }
      var st = studentRows[0];
      var examRaw = await db.$queryRawUnsafe(
        `SELECT er.score, er.maxScore, er.submittedAt, e.title AS examTitle, e.passScore, e.id AS examId, e.grade AS examGrade
         FROM ExamResult er INNER JOIN Exam e ON er.examId = e.id
         WHERE er.studentId = ? ORDER BY er.submittedAt DESC`,
        id
      ) || [];
      var hwRaw = await db.$queryRawUnsafe(
        `SELECT hr.score, hr.maxScore, hr.submittedAt, h.title AS hwTitle
         FROM HomeworkResult hr INNER JOIN Homework h ON hr.homeworkId = h.id
         WHERE hr.studentId = ? ORDER BY hr.submittedAt DESC`,
        id
      ) || [];
      var allVideos = await db.$queryRawUnsafe("SELECT id, title, grade FROM Video") || [];
      var hisVideos = allVideos.filter(function(v) {
        return gradeMatches(v.grade, st.grade);
      });
      var progressRows = await db.$queryRawUnsafe(
        "SELECT videoId, watchedSeconds, totalSeconds, completed, lastWatchedAt FROM VideoProgress WHERE studentId = ?",
        id
      ) || [];
      var progressMap = {};
      progressRows.forEach(function(p) {
        progressMap[p.videoId] = p;
      });
      var videos = hisVideos.map(function(v) {
        var p = progressMap[v.id];
        var percent = p ? watchPercent(Number(p.watchedSeconds) || 0, Number(p.totalSeconds) || 0, !!p.completed) : 0;
        return {
          id: v.id,
          title: v.title,
          percent,
          /* عتبة «شافه» = 90% زي عتبة completed في المشغل — Boolean عشان ميرجعش undefined */
          watched: Boolean(percent >= 90 || p && !!p.completed),
          lastWatchedAt: p ? p.lastWatchedAt : null
        };
      });
      videos.sort(function(a, b) {
        return a.percent - b.percent;
      });
      var examRows = examRaw.map(function(r) {
        return {
          title: r.examTitle,
          score: roundNum(r.score),
          maxScore: roundNum(r.maxScore) || 100,
          passed: examPassed(Number(r.score) || 0, roundNum(r.maxScore) || 100, Number(r.passScore) || 50),
          submittedAt: r.submittedAt || null
        };
      });
      var hwRows = hwRaw.map(function(r) {
        return {
          title: r.hwTitle,
          score: roundNum(r.score),
          maxScore: roundNum(r.maxScore) || 100,
          submittedAt: r.submittedAt || null
        };
      });
      var watchedCount = videos.filter(function(v) {
        return v.watched;
      }).length;
      var examTakenMap = {};
      examRaw.forEach(function(r) {
        if (r.examId) examTakenMap[r.examId] = r;
      });
      var allGradeExams = (await db.$queryRawUnsafe("SELECT id, title, grade FROM Exam") || []).filter(function(e) {
        return gradeMatches(e.grade, st.grade);
      });
      var allExams = allGradeExams.map(function(e) {
        var taken = examTakenMap[e.id];
        return {
          id: e.id,
          title: e.title,
          score: taken ? roundNum(taken.score) : null,
          maxScore: taken ? roundNum(taken.maxScore) || 100 : null,
          submittedAt: taken ? taken.submittedAt || null : null
        };
      });
      var allGradeHw = (await db.$queryRawUnsafe("SELECT id, title, grade FROM Homework") || []).filter(function(h) {
        return gradeMatches(h.grade, st.grade);
      });
      var summary = {
        videosWatched: watchedCount,
        totalVideos: videos.length,
        avgPercent: videos.length ? Math.round(videos.reduce(function(s, v) {
          return s + v.percent;
        }, 0) / videos.length) : 0,
        examsTaken: examRows.length,
        examsPassed: examRows.filter(function(e) {
          return e.passed;
        }).length,
        avgExamScore: examRows.length ? Math.round(examRows.reduce(function(s, e) {
          return s + e.score;
        }, 0) / examRows.length) : 0,
        hwDone: hwRows.length,
        avgHwScore: hwRows.length ? Math.round(hwRows.reduce(function(s, h) {
          return s + h.score;
        }, 0) / hwRows.length) : 0
      };
      return NextResponse.json({
        student: st,
        exams: examRows,
        allExams,
        homework: hwRows,
        homeworkTotal: allGradeHw.length,
        videos,
        summary,
        generatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    if (type === "class") {
      const gradeFilter = (searchParams.get("grade") || "").trim();
      var studentsRaw;
      if (gradeFilter) {
        var ng = normalizeGrade(gradeFilter);
        var fw = ng.split(" ")[0];
        studentsRaw = await db.$queryRawUnsafe(
          `SELECT id, name, phone, grade, status FROM Student
           WHERE status IN ('approved','paid') AND (grade = ? OR grade = ? OR grade LIKE ?)
           ORDER BY name`,
          gradeFilter,
          ng,
          "%" + fw + "%"
        ) || [];
      } else {
        studentsRaw = await db.$queryRawUnsafe(
          `SELECT id, name, phone, grade, status FROM Student
           WHERE status IN ('approved','paid')`
        ) || [];
      }
      if (!studentsRaw || studentsRaw.length === 0) {
        return NextResponse.json({ students: [], generatedAt: (/* @__PURE__ */ new Date()).toISOString() });
      }
      var ids = studentsRaw.map(function(s) {
        return s.id;
      });
      var ph = ids.map(function() {
        return "?";
      }).join(",");
      var examAll = await db.$queryRawUnsafe(
        `SELECT er.studentId, er.score, er.maxScore, er.submittedAt, e.title, e.passScore
         FROM ExamResult er INNER JOIN Exam e ON er.examId = e.id
         WHERE er.studentId IN (${ph})`,
        ...ids
      ) || [];
      var hwAll = await db.$queryRawUnsafe(
        `SELECT hr.studentId, hr.score, hr.maxScore, hr.submittedAt, h.title
         FROM HomeworkResult hr INNER JOIN Homework h ON hr.homeworkId = h.id
         WHERE hr.studentId IN (${ph})`,
        ...ids
      ) || [];
      var videosAll = await db.$queryRawUnsafe("SELECT id, title, grade FROM Video") || [];
      var progressAll = await db.$queryRawUnsafe(
        "SELECT studentId, videoId, watchedSeconds, totalSeconds, completed FROM VideoProgress"
      ) || [];
      var progressByStudent = {};
      progressAll.forEach(function(p) {
        if (!progressByStudent[p.studentId]) progressByStudent[p.studentId] = {};
        progressByStudent[p.studentId][p.videoId] = p;
      });
      var out = studentsRaw.map(function(s) {
        var myExams = examAll.filter(function(r) {
          return r.studentId === s.id;
        }).map(function(r) {
          return {
            title: r.title,
            score: roundNum(r.score),
            maxScore: roundNum(r.maxScore) || 100,
            passed: examPassed(Number(r.score) || 0, roundNum(r.maxScore) || 100, Number(r.passScore) || 50)
          };
        });
        var myHw = hwAll.filter(function(r) {
          return r.studentId === s.id;
        }).map(function(r) {
          return {
            title: r.title,
            score: roundNum(r.score),
            maxScore: roundNum(r.maxScore) || 100
          };
        });
        var myGradeVideos = videosAll.filter(function(v) {
          return gradeMatches(v.grade, s.grade);
        });
        var myProg = progressByStudent[s.id] || {};
        var unwatched = [];
        var watched = 0;
        myGradeVideos.forEach(function(v) {
          var p = myProg[v.id];
          var percent = p ? watchPercent(Number(p.watchedSeconds) || 0, Number(p.totalSeconds) || 0, !!p.completed) : 0;
          if (percent >= 90 || p && !!p.completed) watched++;
          else unwatched.push(v.title);
        });
        return {
          id: s.id,
          name: s.name,
          phone: s.phone,
          grade: s.grade,
          exams: myExams,
          avgExam: myExams.length ? Math.round(myExams.reduce(function(acc, e) {
            return acc + e.score;
          }, 0) / myExams.length) : 0,
          hw: myHw,
          videosTotal: myGradeVideos.length,
          videosWatched: watched,
          unwatched
        };
      });
      out.sort(function(a, b) {
        var g = String(a.grade || "").localeCompare(String(b.grade || ""), "ar");
        if (g !== 0) return g;
        return String(a.name || "").localeCompare(String(b.name || ""), "ar");
      });
      return NextResponse.json({
        students: out,
        generatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    return NextResponse.json({ error: "Unknown report type" }, { status: 400 });
  } catch (error) {
    console.error("Reports API error:", error);
    return NextResponse.json({ error: "Failed to build report" }, { status: 500 });
  }
}
