import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export async function GET(request) {
  try {
    /* التحصين v2: الإحصائيات للأدمن بس — أي حد تاني 401 من غير أي داتا */
    var statsAdmin = await verifyAdminRequest();
    if (!statsAdmin) {
      return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
    }
    var statsBlocked = rateLimitRequest(request, {
      key: "stats:ip:" + clientIp(request),
      limit: 30,
      message: "طلبات كتيرة أوي — استنى دقيقة"
    });
    if (statsBlocked) return statsBlocked;
    var coreStats = await Promise.all([
      /* (2026-ز12) المرفوض اتحذف من المنصة — مش بيعد في الإجمالي */
      db.student.count({ where: { status: { notIn: ["rejected", "refused"] } } }),
      db.student.count({ where: { status: "pending" } }),
      db.student.count({ where: { status: "approved" } }),
      db.video.count(),
      db.homework.count(),
      db.exam.count(),
      db.announcement.count(),
      db.discussion.count()
    ]);
    var result = {
      totalStudents: coreStats[0],
      pendingStudents: coreStats[1],
      approvedStudents: coreStats[2],
      totalVideos: coreStats[3],
      totalHomework: coreStats[4],
      totalExams: coreStats[5],
      totalAnnouncements: coreStats[6],
      totalDiscussions: coreStats[7],
      pendingPayments: 0
    };
    try {
      result.pendingPayments = await db.payment.count({ where: { status: "pending" } });
    } catch (e) {
      result.pendingPayments = 0;
    }
    try {
      var studentGrades = await db.student.findMany({
        select: { grade: true },
        distinct: ["grade"]
      });
      result.grades = studentGrades.map(function(s) {
        return s.grade;
      });
    } catch (e) {
      result.grades = [];
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("Stats error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
