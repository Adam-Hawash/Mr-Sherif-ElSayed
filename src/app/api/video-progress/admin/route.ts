import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
export async function GET(request) {
  try {
    var adminVp = await verifyAdminRequest();
    if (!adminVp) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0627\u0644\u0623\u062F\u0645\u0646 \u0645\u0637\u0644\u0648\u0628" }, { status: 401 });
    }
    const grade = request.nextUrl.searchParams.get("grade");
    const where = {};
    if (grade) {
      const vids2 = await db.video.findMany({ where: { grade }, select: { id: true } });
      where.videoId = { in: vids2.map((v) => v.id) };
    }
    const progress = await db.videoProgress.findMany({
      where,
      orderBy: { lastWatchedAt: "desc" },
      take: 200
    });
    const studentIds = [...new Set(progress.map((p) => p.studentId))];
    const videoIdsSet = [...new Set(progress.map((p) => p.videoId))];
    const [students, vids] = await Promise.all([
      db.student.findMany({ where: { id: { in: studentIds } }, select: { id: true, name: true, grade: true } }),
      db.video.findMany({ where: { id: { in: videoIdsSet } }, select: { id: true, title: true, grade: true } })
    ]);
    const studentMap = Object.fromEntries(students.map((s) => [s.id, s]));
    const videoMap = Object.fromEntries(vids.map((v) => [v.id, v]));
    const enriched = progress.map((p) => ({
      ...p,
      student: studentMap[p.studentId] || null,
      video: videoMap[p.videoId] || null,
      percent: p.totalSeconds > 0 ? Math.round(p.watchedSeconds / p.totalSeconds * 100) : 0
    }));
    return NextResponse.json({ progress: enriched });
  } catch (error) {
    console.error("Admin video progress error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
