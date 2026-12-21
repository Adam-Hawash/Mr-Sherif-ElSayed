import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
export const runtime = "nodejs";
/* (و149 التحصين) المسار ده كان أخطر ثغرة حجب حسابات: أي حد يعرف رقم
   طالب مرفوط أجهزته (أو أصلاً من غير ربط) كان يقدر يرفض حسابه نهائيًا
   بطلب واحد من أي مكان — والحارس القديم اتلغى (قرار 2026-12) فمفيش
   أي عميل شرعي بيناديه أصلًا. بقى إداري صافي: جلسة أدمن حقيقية أو 401. */
export async function POST(request) {
  try {
    var _aidReject = await verifyAdminRequest();
    if (!_aidReject) {
      return NextResponse.json({ ok: false, error: "غير مصرح — المسار ده للأدمن بس" }, { status: 401 });
    }
    var body = {};
    try {
      body = await request.json();
    } catch (e) {
      body = {};
    }
    var studentId = String(body.studentId || "");
    if (!studentId || studentId.indexOf("temp-") === 0) {
      return NextResponse.json({ ok: true, rejected: false });
    }
    var student = null;
    try {
      student = await db.student.findUnique({ where: { id: studentId } });
    } catch (e) {
      student = null;
    }
    if (!student) return NextResponse.json({ ok: true, rejected: false });
    var reason = String(body.reason || "video");
    if (reason !== "devtools" && reason !== "video") reason = "video";
    var curStatus = String(student.status || "");
    if (curStatus === "rejected" || curStatus === "refused") {
      return NextResponse.json({ ok: true, rejected: true, already: true });
    }
    var sent = [];
    try {
      if (body.deviceId) sent.push(String(body.deviceId));
      if (Array.isArray(body.candidates)) {
        for (var i = 0; i < body.candidates.length; i++) {
          if (body.candidates[i]) sent.push(String(body.candidates[i]));
        }
      }
    } catch (e) {
    }
    var owned = [student.deviceId, student.deviceFp, student.creationDeviceId, student.creationDeviceFp].filter(Boolean).map(function(x) {
      return String(x);
    });
    var deviceMatch = false;
    for (var s = 0; s < sent.length; s++) {
      if (sent[s] && owned.indexOf(sent[s]) !== -1) {
        deviceMatch = true;
        break;
      }
    }
    var noBinding = owned.length === 0;
    if (!deviceMatch && !noBinding) {
      return NextResponse.json({ ok: true, rejected: false, reason: "device-mismatch" });
    }
    try {
      await db.student.update({
        where: { id: studentId },
        data: { status: "rejected" }
      });
    } catch (e) {
      return NextResponse.json({ ok: false, error: "reject-failed" }, { status: 200 });
    }
    try {
      var details = reason === "devtools" ? "\u0627\u062A\u0631\u0641\u0636 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627: \u0641\u062A\u062D \u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0645\u0637\u0648\u0651\u0631 (Developer Tools) \u0648\u0627\u0644\u0645\u0647\u0644\u0629 \u062E\u0644\u0635\u062A \u0645\u0646 \u063A\u064A\u0631 \u0642\u0641\u0644 \u2014 \u0628\u064A\u062A\u062D\u0633\u0628 \u0645\u062D\u0627\u0648\u0644\u0629 \u0648\u0635\u0648\u0644 \u0644\u0644\u064A\u0646\u0643\u0627\u062A/\u0627\u0644\u0643\u0648\u062F \u2014 \u0628\u064A\u062A\u0642\u0641\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0644\u062D\u062F \u0645\u0627 \u062A\u0639\u064A\u062F \u062A\u0641\u0639\u064A\u0644\u0647 \u0645\u0646 \u062A\u0627\u0628 \u0627\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0631\u0641\u0648\u0636\u064A\u0646" : "\u0627\u062A\u0631\u0641\u0636 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627: \u062A\u0646\u0628\u064A\u0647 \u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0627 \u0627\u062A\u0642\u0641\u0644\u0634 \u062E\u0644\u0627\u0644 \u0627\u0644\u0645\u0647\u0644\u0629 \u0627\u0644\u0645\u062D\u062F\u062F\u0629 \u2014 \u0628\u064A\u062A\u062D\u0633\u0628 \u0645\u062D\u0627\u0648\u0644\u0629 \u064A\u062C\u064A\u0628 \u0644\u064A\u0646\u0643 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u2014 \u0628\u064A\u062A\u0642\u0641\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0644\u062D\u062F \u0645\u0627 \u062A\u0639\u064A\u062F \u062A\u0641\u0639\u064A\u0644\u0647 \u0645\u0646 \u062A\u0627\u0628 \u0627\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0631\u0641\u0648\u0636\u064A\u0646";
      await db.studentActivity.create({
        data: {
          studentId,
          action: "account_rejected_video",
          details
        }
      });
    } catch (e) {
    }
    return NextResponse.json({ ok: true, rejected: true });
  } catch (error) {
    console.error("reject-account error:", error);
    return NextResponse.json({ ok: false, error: error.message || "Server error" }, { status: 200 });
  }
}
