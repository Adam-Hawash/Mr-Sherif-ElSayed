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
export async function GET(request) {
  try {
    const adminId = await verifyAdminRequest();
    if (!adminId) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0627\u0644\u0623\u062F\u0645\u0646 \u0645\u0637\u0644\u0648\u0628" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const grade = searchParams.get("grade");
    if (!grade) {
      return NextResponse.json({ error: "Grade is required" }, { status: 400 });
    }
    const normalizedGrade = normalizeGrade(grade);
    const students = await db.student.findMany({
      where: {
        OR: [
          { grade },
          { grade: normalizedGrade },
          { grade: { contains: normalizedGrade.split(" ")[0] } }
        ],
        status: { in: ["approved", "paid"] }
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true, grade: true, loginCount: true, lastLogin: true, createdAt: true }
    });
    if (students.length === 0) {
      return NextResponse.json({ students: [], gradeSummary: null });
    }
    const studentIds = students.map((s) => s.id);
    const allVideoProgress = await db.videoProgress.findMany({
      where: { studentId: { in: studentIds } }
    });
    const gradeVideos = await db.video.findMany({
      where: {
        OR: [
          { grade },
          { grade: normalizedGrade },
          { grade: { contains: normalizedGrade.split(" ")[0] } }
        ]
      },
      select: { id: true, title: true }
    });
    const totalGradeVideos = gradeVideos.length;
    const gradeVideoIds = new Set(gradeVideos.map((v) => v.id));
    const gradeExams = await db.exam.findMany({
      where: {
        OR: [
          { grade },
          { grade: normalizedGrade },
          { grade: { contains: normalizedGrade.split(" ")[0] } }
        ]
      },
      select: { id: true, title: true, passScore: true }
    });
    const totalGradeExams = gradeExams.length;
    const gradeHomework = await db.homework.findMany({
      where: {
        OR: [
          { grade },
          { grade: normalizedGrade },
          { grade: { contains: normalizedGrade.split(" ")[0] } }
        ]
      },
      select: { id: true, title: true }
    });
    const totalGradeHomework = gradeHomework.length;
    const gradeHwIds = new Set(gradeHomework.map((h) => h.id));
    const allExamResults = await db.examResult.findMany({
      where: { studentId: { in: studentIds } }
    });
    var allHwResults = [];
    try {
      if (studentIds.length > 0) {
        var placeholders = studentIds.map(function() {
          return "?";
        }).join(",");
        allHwResults = await db.$queryRawUnsafe(
          "SELECT studentId, homeworkId, score, maxScore FROM HomeworkResult WHERE studentId IN (" + placeholders + ")",
          ...studentIds
        ) || [];
      }
    } catch (e) {
      console.error("Homework results fetch error (analytics):", e);
      allHwResults = [];
    }
    const studentAnalytics = students.map((student) => {
      const vp = allVideoProgress.filter((p) => p.studentId === student.id);
      const gradeVp = vp.filter((p) => gradeVideoIds.has(p.videoId));
      const watchedCount = gradeVp.length;
      const completedCount = gradeVp.filter((p) => p.completed).length;
      const avgWatchPercent = gradeVp.length > 0 ? Math.min(100, Math.round(gradeVp.reduce((sum, p) => sum + Math.min(100, p.totalSeconds > 0 ? p.watchedSeconds / p.totalSeconds * 100 : 0), 0) / gradeVp.length)) : 0;
      const gradeExamIds = new Set(gradeExams.map((e) => e.id));
      const er = allExamResults.filter((r) => r.studentId === student.id && gradeExamIds.has(r.examId));
      const examsTaken = er.length;
      const avgScore = er.length > 0 ? Math.round(er.reduce((s, r) => s + r.score, 0) / er.length) : 0;
      const examsPassed = er.filter((r) => {
        const exam = gradeExams.find((e) => e.id === r.examId);
        return r.score >= (exam?.passScore || 50);
      }).length;
      const submittedTs = er.map((r) => r.submittedAt ? new Date(r.submittedAt).getTime() : 0).filter((t) => t > 0);
      const firstExamAt = submittedTs.length > 0 ? Math.min.apply(null, submittedTs) : null;
      const lastExamAt = submittedTs.length > 0 ? Math.max.apply(null, submittedTs) : null;
      const bestExamScore = er.length > 0 ? Math.max.apply(null, er.map((r) => r.score)) : 0;
      const hw = allHwResults.filter(function(r) {
        return r.studentId === student.id && gradeHwIds.has(r.homeworkId);
      });
      const hwDone = hw.length;
      const avgHwScore = hw.length > 0 ? Math.round(hw.reduce(function(s, r) {
        return s + (r.score || 0);
      }, 0) / hw.length) : 0;
      const videoScore = totalGradeVideos > 0 ? watchedCount / totalGradeVideos * 30 : 0;
      const examScore = totalGradeExams > 0 ? examsTaken / totalGradeExams * 25 : 0;
      const hwScore = totalGradeHomework > 0 ? hwDone / totalGradeHomework * 15 : 0;
      const qualityScore = examsTaken > 0 ? avgScore / 100 * 15 : 0;
      const hwQualityScore = hwDone > 0 ? avgHwScore / 100 * 10 : 0;
      const loginScore = Math.min(student.loginCount, 10) * 0.5;
      const activityScore = Math.round(videoScore + examScore + hwScore + qualityScore + hwQualityScore + loginScore);
      return {
        ...student,
        watchedVideos: watchedCount,
        completedVideos: completedCount,
        totalVideos: totalGradeVideos,
        avgWatchPercent,
        examsTaken,
        examsPassed,
        totalExams: totalGradeExams,
        avgExamScore: avgScore,
        firstExamAt,
        lastExamAt,
        bestExamScore,
        homeworkDone: hwDone,
        totalHomework: totalGradeHomework,
        avgHwScore,
        activityScore: Math.min(activityScore, 100)
      };
    });
    const gradeSummary = {
      totalStudents: students.length,
      totalVideos: totalGradeVideos,
      totalExams: totalGradeExams,
      totalHomework: totalGradeHomework,
      avgWatchPercent: studentAnalytics.length > 0 ? Math.round(studentAnalytics.reduce((s, a) => s + a.avgWatchPercent, 0) / studentAnalytics.length) : 0,
      avgExamScore: studentAnalytics.length > 0 ? Math.round(studentAnalytics.reduce((s, a) => s + a.avgExamScore, 0) / studentAnalytics.length) : 0,
      avgHwScore: studentAnalytics.length > 0 ? Math.round(studentAnalytics.reduce((s, a) => s + (a.avgHwScore || 0), 0) / studentAnalytics.length) : 0,
      avgActivity: studentAnalytics.length > 0 ? Math.round(studentAnalytics.reduce((s, a) => s + a.activityScore, 0) / studentAnalytics.length) : 0
    };
    studentAnalytics.sort((a, b) => b.activityScore - a.activityScore);
    return NextResponse.json({ students: studentAnalytics, gradeSummary });
  } catch (error) {
    console.error("Students analytics error:", error);
    return NextResponse.json({ error: "Failed to fetch analytics" }, { status: 500 });
  }
}
