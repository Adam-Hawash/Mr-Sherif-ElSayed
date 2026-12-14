// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
import { normPhone } from "@/lib/validate";
/* التحصين v2 (الملكية): دفعات الطالب لدخل الطالب بس —
   لازم رقم تليفون مطابق للدفعات، وأقل عدد حقول، ومفيش أسماء
   ولا تليفونات ولا وصولات ولا روشتة أي حد تاني.
   الأدمن بيشوف كل حاجة بجلسته الموقعة (all=1). */
export async function GET(request) {
  try {
    var adminId = await verifyAdminRequest();
    var { searchParams } = new URL(request.url);
    var studentId = String(searchParams.get("studentId") || "").slice(0, 64);
    var phone = String(searchParams.get("phone") || "");
    var ownBlocked = rateLimitRequest(request, {
      key: "my-payments:ip:" + clientIp(request),
      limit: 10,
      message: "طلبات كتيرة أوي — استنى دقيقة"
    });
    if (ownBlocked) return ownBlocked;
    if (!adminId) {
      var ownPhone = normPhone(phone);
      if (!studentId || !ownPhone) {
        return NextResponse.json({ error: "غير مصرح — مفيش هوية طالب" }, { status: 401 });
      }
      var ownRows = await db.payment.findMany({
        where: { studentId },
        orderBy: { createdAt: "desc" },
        select: { id: true, videoId: true, videoTitle: true, amount: true, status: true, createdAt: true, updatedAt: true, studentPhone: true }
      });
      var own = [];
      for (var i = 0; i < ownRows.length; i++) {
        if (normPhone(ownRows[i].studentPhone) !== ownPhone) continue;
        own.push({
          id: ownRows[i].id,
          videoId: ownRows[i].videoId,
          videoTitle: ownRows[i].videoTitle,
          amount: ownRows[i].amount,
          status: ownRows[i].status,
          createdAt: ownRows[i].createdAt,
          updatedAt: ownRows[i].updatedAt
        });
      }
      var res = NextResponse.json({ payments: own });
      res.headers.set("Cache-Control", "no-store");
      return res;
    }
    const payments = await db.payment.findMany({
      where: { studentId: studentId || undefined },
      orderBy: { createdAt: "desc" }
    });
    var res2 = NextResponse.json({ payments });
    res2.headers.set("Cache-Control", "no-store");
    return res2;
  } catch (error) {
    console.error("My payments error:", error);
    return NextResponse.json({ error: "Failed to fetch payments" }, { status: 500 });
  }
}
