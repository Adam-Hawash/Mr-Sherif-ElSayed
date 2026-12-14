import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isOwnedStudent } from "@/lib/ownership";
export async function GET(request) {
  try {
    /* التحصين v3 (الملكية): تقدم المشاهدة بيانات خاصة — بيتفتح بملكية
       مؤكدة (رقم مطابق لسجل الطالب) أو جلسة أدمن، مش بأي studentId يتيجي */
    const studentId = request.nextUrl.searchParams.get("studentId");
    if (!studentId) return NextResponse.json({ error: "studentId required" }, { status: 400 });
    const videoId = request.nextUrl.searchParams.get("videoId");
    const phone = request.nextUrl.searchParams.get("phone") || "";
    var owned = false;
    try {
      owned = await isOwnedStudent(studentId, phone);
    } catch (eO) {
      owned = false;
    }
    if (!owned) {
      return NextResponse.json(
        { error: "غير مصرح — تأكد إنك بتفتح بياناتك بنفسك" },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }
    const progress = await db.videoProgress.findMany({
      where: videoId ? { studentId, videoId } : { studentId },
      orderBy: { lastWatchedAt: "desc" }
    });
    for (var i = 0; i < progress.length; i++) {
      var row = progress[i];
      if (row && row.totalSeconds > 0 && row.watchedSeconds < row.totalSeconds && row.watchedSeconds / row.totalSeconds >= 0.97) {
        row.watchedSeconds = row.totalSeconds;
        row.completed = true;
        db.videoProgress.update({
          where: { id: row.id },
          data: { watchedSeconds: row.totalSeconds, completed: true }
        }).catch(function() {
        });
      }
    }
    return NextResponse.json({ progress }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Video progress fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch progress" }, { status: 500 });
  }
}
export async function POST(request) {
  try {
    const body = await request.json();
    const studentId = body.studentId;
    const videoId = body.videoId;
    const watchedSeconds = body.watchedSeconds;
    const totalSeconds = body.totalSeconds;
    if (!studentId || !videoId) {
      return NextResponse.json({ error: "studentId and videoId required" }, { status: 400 });
    }
    var ownedPost = false;
    try {
      ownedPost = await isOwnedStudent(studentId, body.phone || "");
    } catch (eO) {
      ownedPost = false;
    }
    if (!ownedPost) {
      return NextResponse.json(
        { error: "غير مصرح — تأكد إنك بتفتح بياناتك بنفسك" },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }
    var safeTotal = Math.max(Number(totalSeconds) || 0, 0);
    var safeWatched = Math.max(Number(watchedSeconds) || 0, 0);
    var endedMarker = safeWatched >= 999e3;
    if (safeTotal > 86400) safeTotal = 86400;
    if (safeTotal > 0 && safeWatched > safeTotal) safeWatched = safeTotal;
    var existing = null;
    try {
      existing = await db.videoProgress.findUnique({
        where: { studentId_videoId: { studentId, videoId } }
      });
    } catch (e) {
      existing = null;
    }
    var finalTotal = Math.max(existing?.totalSeconds || 0, safeTotal);
    var finalWatched = Math.max(existing?.watchedSeconds || 0, safeWatched);
    if (finalTotal > 0 && finalWatched > finalTotal) finalWatched = finalTotal;
    if (endedMarker && finalTotal > 0) finalWatched = finalTotal;
    if (endedMarker && finalTotal === 0) {
      finalTotal = 1;
      finalWatched = 1;
    }
    if (!endedMarker && finalTotal > 0 && finalWatched / finalTotal >= 0.97) {
      finalWatched = finalTotal;
    }
    const completed = finalTotal > 0 && finalWatched / finalTotal >= 0.9;
    const progress = await db.videoProgress.upsert({
      where: { studentId_videoId: { studentId, videoId } },
      update: {
        watchedSeconds: finalWatched,
        totalSeconds: finalTotal,
        completed,
        lastWatchedAt: /* @__PURE__ */ new Date()
      },
      create: {
        studentId,
        videoId,
        watchedSeconds: finalWatched,
        totalSeconds: finalTotal,
        completed
      }
    });
    return NextResponse.json({ progress, completed }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Video progress save error:", error);
    return NextResponse.json({ error: "Failed to save progress" }, { status: 500 });
  }
}
export async function ADMIN_GET(request) {
  return GET(request);
}
