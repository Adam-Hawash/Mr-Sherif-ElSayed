// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
import { normPhone } from "@/lib/validate";

export async function GET(request) {
  try {
    /* التحصين v3 (الملكية): الراوت ده كان بيرجّع وصول أي طالب لأي حد
       عنده الـ studentId — بقى لازم هوية مؤكدة: إما رقم تليفون مطابق
       لسجل الطالب نفسه (زي قاعدة /api/payments و my-payments)
       أو جلسة أدمن موقعة من السيرفر. وأقل عدد حقول في الرد. */
    var blocked = rateLimitRequest(request, {
      key: "video-access:ip:" + clientIp(request),
      limit: 30,
      message: "طلبات كتيرة — استنى دقيقة"
    });
    if (blocked) return blocked;

    var adminSess = false;
    try {
      var adm = await verifyAdminRequest();
      if (adm) adminSess = true;
    } catch (eA) {
      adminSess = false;
    }

    const { searchParams } = new URL(request.url);
    const studentId = String(searchParams.get("studentId") || "").slice(0, 64);
    const videoId = String(searchParams.get("videoId") || "").slice(0, 64);
    const ownPhone = normPhone(searchParams.get("phone") || "");

    if (!studentId) {
      return NextResponse.json({ error: "studentId required" }, { status: 400 });
    }

    var student = null;
    try {
      student = await db.student.findUnique({
        where: { id: studentId },
        select: { id: true, phone: true }
      });
    } catch (eS) {
      student = null;
    }

    var allowed = false;
    if (adminSess) {
      allowed = true;
    } else if (student && ownPhone && normPhone(student.phone) === ownPhone) {
      allowed = true;
    }
    if (!allowed) {
      return NextResponse.json(
        { error: "غير مصرح — تأكد إنك بتفتح بياناتك بنفسك" },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (videoId) {
      const video = await db.video.findUnique({ where: { id: videoId } });
      if (!video) return NextResponse.json({ error: "Video not found" }, { status: 404 });
      if (!video.price || video.price === 0) {
        return NextResponse.json({ hasAccess: true, reason: "free" }, { headers: { "Cache-Control": "no-store" } });
      }
      const access = await db.videoAccess.findUnique({
        where: { videoId_studentId: { videoId, studentId } }
      });
      return NextResponse.json(
        { hasAccess: Boolean(access), reason: access ? "granted" : "payment_required" },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const accesses = await db.videoAccess.findMany({
      where: { studentId },
      orderBy: { createdAt: "desc" },
      select: { id: true, videoId: true, createdAt: true }
    });
    return NextResponse.json({ accesses }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Video access error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
