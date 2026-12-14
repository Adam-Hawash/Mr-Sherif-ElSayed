import { NextResponse } from "next/server";
import { notifyStudent } from "@/lib/notify";
import { notifyParentsOfPayment } from "@/lib/parent-notify";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export async function PUT(request, { params }) {
  var id = (await params).id;
  try {
    /* التحصين v2: اعتماد/رفض الدفع = أقوى عملية في المنصة — للأدمن بس.
       من غير الكده أي طالب يقدر يعتمد دفعه بنفسه ويفتح الفيديو ببلاش */
    var payAdmin = await verifyAdminRequest();
    if (!payAdmin) {
      return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
    }
    var paywBlocked = rateLimitRequest(request, { key: "payments-review:ip:" + clientIp(request), limit: 10, message: "طلبات كتابة كتيرة أوي — استنى دقيقة" });
    if (paywBlocked) return paywBlocked;
    var body = await request.json();
    var status = body.status || "";
    var adminNotes = body.adminNotes || "";
    var adminId = body.adminId || "admin";
    if (!status || !["approved", "rejected"].includes(status)) {
      return NextResponse.json({ error: "Invalid status. Use approved or rejected" }, { status: 400 });
    }
    var payment = await db.payment.findUnique({ where: { id } });
    if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    if (payment.status !== "pending") {
      return NextResponse.json({ error: "\u062A\u0645 \u0645\u0631\u0627\u062C\u0639\u0629 \u0647\u0630\u0627 \u0627\u0644\u062F\u0641\u0639 \u0628\u0627\u0644\u0641\u0639\u0644" }, { status: 400 });
    }
    var updated = await db.payment.update({
      where: { id },
      data: {
        status,
        reviewedAt: /* @__PURE__ */ new Date(),
        reviewedBy: adminId,
        note: adminNotes ? payment.note ? payment.note + " | \u0631\u0641\u0636: " + adminNotes : adminNotes : payment.note
      }
    });
    if (status === "approved" && payment.videoId) {
      try {
        var paidVideo = await db.video.findUnique({ where: { id: payment.videoId } });
        var accessTargets = [{ id: payment.videoId }];
        if (paidVideo && paidVideo.groupKey) {
          var groupParts = await db.video.findMany({ where: { groupKey: paidVideo.groupKey, grade: paidVideo.grade }, select: { id: true } });
          if (groupParts && groupParts.length > 0) accessTargets = groupParts;
        }
        for (var ti = 0; ti < accessTargets.length; ti++) {
          await db.videoAccess.upsert({
            where: {
              videoId_studentId: {
                videoId: accessTargets[ti].id,
                studentId: payment.studentId
              }
            },
            create: {
              videoId: accessTargets[ti].id,
              studentId: payment.studentId,
              grantedBy: adminId
            },
            update: {}
          });
        }
      } catch (err) {
        console.error("Error granting video access:", err);
      }
      try {
        await db.studentActivity.create({
          data: {
            studentId: payment.studentId,
            action: "payment_approved",
            details: "\u062A\u0645 \u0642\u0628\u0648\u0644 \u0627\u0644\u062F\u0641\u0639 (" + payment.amount + " \u062C\u0646\u064A\u0647) - \u062A\u0645 \u0641\u062A\u062D \u0627\u0644\u0641\u064A\u062F\u064A\u0648: " + payment.videoTitle
          }
        });
      } catch (e) {
      }
    }
    if (status === "rejected") {
      try {
        await db.studentActivity.create({
          data: {
            studentId: payment.studentId,
            action: "payment_rejected",
            details: "\u062A\u0645 \u0631\u0641\u0636 \u0627\u0644\u062F\u0641\u0639 (" + payment.amount + " \u062C\u0646\u064A\u0647) \u0639\u0646 \u0637\u0631\u064A\u0642 " + payment.method
          }
        });
      } catch (e) {
      }
    }
    try {
      const amount = String(payment.amount || "");
      const method = String(payment.method || "");
      if (status === "approved") {
        await notifyStudent(payment.studentId, "payment", "\u2705 \u0627\u0644\u062F\u0641\u0639 \u0628\u062A\u0627\u0639\u0643 \u0627\u062A\u0642\u0628\u0644 \u2014 " + amount + " \u062C\u0646\u064A\u0647", "\u062A\u0645 \u0642\u0628\u0648\u0644 \u062F\u0641\u0639\u0643 \u0628\u0645\u0628\u0644\u063A " + amount + " \u062C\u0646\u064A\u0647" + (method ? " \u0639\u0646 \u0637\u0631\u064A\u0642 " + method : "") + " \u2014 \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0645\u062F\u0641\u0648\u0639 \u0628\u0642\u0649 \u0645\u062A\u0627\u062D \u0644\u062D\u0633\u0627\u0628\u0643. \u062A\u062D\u064A\u0627 \u0627\u0644\u0645\u0646\u0635\u0629 \u{1F4AA}");
      } else {
        await notifyStudent(payment.studentId, "payment", "\u274C \u0627\u0644\u062F\u0641\u0639 \u0627\u062A\u0631\u0641\u0636 \u2014 " + amount + " \u062C\u0646\u064A\u0647", "\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u062F\u0641\u0639 \u0628\u0645\u0628\u0644\u063A " + amount + " \u062C\u0646\u064A\u0647 \u0627\u062A\u0631\u0641\u0636\u062A \u2014 \u0643\u0644\u0645 \u0627\u0644\u0645\u0633\u062A\u0631 \u0644\u0648 \u062D\u0627\u0628\u0628 \u062A\u0631\u0627\u062C\u0639 \u0645\u0639\u0627\u0647.");
      }
      await notifyParentsOfPayment({ studentId: payment.studentId, approved: status === "approved", amount, method });
    } catch (nE) {
    }
    return NextResponse.json({ payment: updated });
  } catch (error) {
    console.error("Payment update error:", error);
    return NextResponse.json({ error: "Failed to update payment" }, { status: 500 });
  }
}
export async function DELETE(request, { params }) {
  var id = (await params).id;
  try {
    /* التحصين v2: حذف الدفع للأدمن بس */
    var payAdminD = await verifyAdminRequest();
    if (!payAdminD) {
      return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
    }
    await db.payment.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Payment delete error:", error);
    return NextResponse.json({ error: "Failed to delete payment" }, { status: 500 });
  }
}
