import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { pruneStudentActivity } from "@/lib/auto-clean";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export async function POST(request) {
  /* (و149 التحصين) حد معدل ضد السبام — 30 طلب/دقيقة لكل IP */
  var _spamBlocked = rateLimitRequest(request, { key: "spam:" + clientIp(request), limit: 30, message: "طلبات كتيرة — استنى دقيقة وجرّب تاني" });
  if (_spamBlocked) return _spamBlocked;

  try {
    const body = await request.json();
    const { studentId } = body;
    if (!studentId) {
      return NextResponse.json({ error: "studentId required" }, { status: 400 });
    }
    const student = await db.student.update({
      where: { id: studentId },
      data: {
        loginCount: { increment: 1 },
        lastLogin: /* @__PURE__ */ new Date()
      }
    });
    await db.studentActivity.create({
      data: { studentId, action: "login", details: `Login #${student.loginCount}` }
    });
    try {
      await pruneStudentActivity();
    } catch (e) {
    }
    return NextResponse.json({ message: "Login tracked" });
  } catch (error) {
    console.error("Track login error:", error);
    return NextResponse.json({ error: "Failed to track login" }, { status: 500 });
  }
}
