import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
import { normPhone } from "@/lib/validate";
export const runtime = "nodejs";
export async function POST(request) {
  try {
    /* التحصين v2: إرسال إيصال دفع = راوت كتابة — 10 طلبات/دقيقة لكل IP
       ومفيش طلب يعدّي من غير صورة إيصال صحيحة */
    var payBlocked = rateLimitRequest(request, {
      key: "payments-post:ip:" + clientIp(request),
      limit: 10,
      message: "طلبات دفع كتيرة أوي — استنى دقيقة وجرّب تاني"
    });
    if (payBlocked) return payBlocked;
    var contentType = request.headers.get("content-type") || "";
    if (contentType.indexOf("multipart/form-data") === -1) {
      return NextResponse.json({ error: "\u0635\u0648\u0631\u0629 \u0648\u0635\u0644 \u0627\u0644\u062F\u0641\u0639 \u0625\u062C\u0628\u0627\u0631\u064A\u0629 \u2014 \u0627\u0628\u0639\u062A \u0627\u0644\u0637\u0644\u0628 \u0645\u0646 \u063A\u064A\u0631 \u0635\u0648\u0631\u0629 \u0645\u0634 \u0647\u064A\u062A\u0642\u0628\u0644" }, { status: 400 });
    }
    var formData = await request.formData();
    var videoId = String(formData.get("videoId") || "");
    var videoTitle = String(formData.get("videoTitle") || "");
    var amount = parseFloat(String(formData.get("amount") || "0")) || 0;
    var paymentMethod = String(formData.get("paymentMethod") || formData.get("method") || "");
    var notes = String(formData.get("notes") || formData.get("note") || "");
    var studentId = String(formData.get("studentId") || "");
    var studentName = String(formData.get("studentName") || "");
    var studentPhone = String(formData.get("studentPhone") || "");
    var studentGrade = String(formData.get("studentGrade") || "");
    if (!videoId || !paymentMethod) {
      return NextResponse.json({ error: "videoId and paymentMethod are required" }, { status: 400 });
    }
    /* التحصين v2: حقول مقيدة (نوع + طول) — مفيش mass-assignment:
       السيرفر هو اللي بياخد الحقول دي بالاسم، مش body كله */
    if (String(videoId).length > 80 || String(paymentMethod).length > 60 || String(videoTitle).length > 200) {
      return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });
    }
    if (!(amount >= 0 && amount <= 100000)) {
      return NextResponse.json({ error: "قيمة غير صالحة" }, { status: 400 });
    }
    if (String(notes).length > 500 || String(studentName).length > 120 || String(studentPhone).length > 20 || String(studentGrade).length > 60 || String(studentId).length > 64) {
      return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });
    }
    var receiptFile = formData.get("receipt") || formData.get("file");
    if (!receiptFile || typeof receiptFile === "string") {
      return NextResponse.json({ error: "\u0635\u0648\u0631\u0629 \u0648\u0635\u0644 \u0627\u0644\u062F\u0641\u0639 \u0625\u062C\u0628\u0627\u0631\u064A\u0629 \u2014 \u0627\u0631\u0641\u0639 \u0633\u0643\u0631\u064A\u0646 \u0634\u0648\u062A \u0631\u0633\u0627\u0644\u0629 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062A\u062D\u0648\u064A\u0644" }, { status: 400 });
    }
    var mime = String(receiptFile.type || "");
    if (mime.indexOf("image/") !== 0) {
      return NextResponse.json({ error: "\u0627\u0644\u0625\u064A\u0635\u0627\u0644 \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 \u0635\u0648\u0631\u0629 (\u0633\u0643\u0631\u064A\u0646 \u0634\u0648\u062A \u0631\u0633\u0627\u0644\u0629 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062A\u062D\u0648\u064A\u0644)" }, { status: 400 });
    }
    var MAX_RECEIPT_BYTES = 10 * 1024 * 1024;
    if (Number(receiptFile.size || 0) > MAX_RECEIPT_BYTES) {
      return NextResponse.json({ error: "\u0627\u0644\u0635\u0648\u0631\u0629 \u0643\u0628\u064A\u0631\u0629 \u0623\u0648\u064A \u2014 \u0623\u0642\u0635\u0649 \u062D\u062F 10 \u0645\u064A\u062C\u0627" }, { status: 400 });
    }
    var buf = Buffer.from(await receiptFile.arrayBuffer());
    if (!buf.length) {
      return NextResponse.json({ error: "\u0635\u0648\u0631\u0629 \u0627\u0644\u0648\u0635\u0644 \u0641\u0627\u0636\u064A\u0629 \u2014 \u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A" }, { status: 400 });
    }
    var receiptMedia = await db.media.create({
      data: {
        filename: String(receiptFile.name || "payment-receipt.jpg").slice(0, 120),
        filePath: "",
        fileType: mime,
        fileSize: String(buf.length),
        data: buf.toString("base64"),
        category: "payment-receipt"
      }
    });
    var receiptPath = "/api/files/" + receiptMedia.id;
    var resolvedStudent = null;
    if (studentId && studentId.indexOf("temp-") !== 0) {
      try {
        resolvedStudent = await db.student.findUnique({ where: { id: studentId } });
      } catch (e) {
        resolvedStudent = null;
      }
    }
    if (!resolvedStudent && studentPhone) {
      try {
        resolvedStudent = await db.student.findUnique({ where: { phone: studentPhone.trim() } });
      } catch (e) {
        resolvedStudent = null;
      }
    }
    if (!resolvedStudent) {
      try {
        await db.media.delete({ where: { id: receiptMedia.id } });
      } catch (e) {
      }
      return NextResponse.json({ error: "\u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u0645\u0634 \u0645\u0633\u062C\u0644 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0627\u0639\u0645\u0644 \u062D\u0633\u0627\u0628 \u0627\u0644\u0623\u0648\u0644 \u0623\u0648 \u0627\u062A\u0623\u0643\u062F \u0645\u0646 \u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0643" }, { status: 400 });
    }
    var payment = await db.payment.create({
      data: {
        studentId: resolvedStudent.id,
        studentName: studentName || resolvedStudent.name,
        studentPhone: studentPhone || resolvedStudent.phone,
        studentGrade: studentGrade || resolvedStudent.grade,
        method: paymentMethod,
        amount,
        videoId,
        videoTitle,
        receiptPath,
        receiptType: mime,
        note: notes,
        status: "pending"
      }
    });
    return NextResponse.json({ message: "Payment submitted", payment }, { status: 201 });
  } catch (error) {
    console.error("Payment submit error:", error);
    return NextResponse.json({ error: "Server error: " + (error.message || String(error)) }, { status: 500 });
  }
}
export async function GET(request) {
  try {
    var url = new URL(request.url);
    var status = url.searchParams.get("status") || "";
    var studentId = url.searchParams.get("studentId") || "";
    var phone = url.searchParams.get("phone") || "";
    var pageSize = parseInt(url.searchParams.get("pageSize") || "100") || 100;
    if (pageSize < 1 || pageSize > 500) pageSize = 100;
    var noStoreH = { "Cache-Control": "no-store" };
    var adminId = await verifyAdminRequest();
    if (studentId && !adminId) {
      /* التحصين v2 (الملكية): الطالب يشوف دفعاته هو بس —
         لازم رقم تليفون مطابق للدفع، وأقل عدد حقول، ومفيش أسماء
         ولا تليفونات ولا وصولات ولا روشتة أي حد تاني */
      var ownBlocked = rateLimitRequest(request, {
        key: "payments-own:ip:" + clientIp(request),
        limit: 10,
        message: "طلبات كتيرة أوي — استنى دقيقة"
      });
      if (ownBlocked) return ownBlocked;
      var cleanSid = String(studentId).slice(0, 64);
      var ownPhone = normPhone(phone);
      if (!ownPhone) {
        return NextResponse.json({ error: "غير مصرح — مفيش هوية طالب" }, { status: 401, headers: noStoreH });
      }
      var ownRows = await db.payment.findMany({
        where: { studentId: cleanSid },
        orderBy: { createdAt: "desc" },
        take: Math.min(pageSize, 200),
        select: { id: true, videoId: true, videoTitle: true, amount: true, status: true, createdAt: true, updatedAt: true, studentPhone: true }
      });
      var filtered = [];
      for (var oi = 0; oi < ownRows.length; oi++) {
        if (normPhone(ownRows[oi].studentPhone) === ownPhone) {
          filtered.push({
            id: ownRows[oi].id,
            videoId: ownRows[oi].videoId,
            videoTitle: ownRows[oi].videoTitle,
            amount: ownRows[oi].amount,
            status: ownRows[oi].status,
            createdAt: ownRows[oi].createdAt,
            updatedAt: ownRows[oi].updatedAt
          });
        }
      }
      if (status && status !== "all") {
        filtered = filtered.filter(function(p) {
          return p.status === status;
        });
      }
      var approvedCount = 0;
      for (var fi = 0; fi < filtered.length; fi++) {
        if (filtered[fi].status === "approved") approvedCount++;
      }
      return NextResponse.json({
        payments: filtered,
        counts: { total: filtered.length, pending: 0, approved: approvedCount, rejected: 0 }
      }, { headers: noStoreH });
    }
    if (!adminId) {
      /* التحصين v2: لسّة الدفعات كلها للأدمن بس — أي حد تاني 401
         من غير أي حاجة ترجع من القاعدة */
      return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401, headers: noStoreH });
    }
    var where = {};
    if (status && status !== "all") {
      where.status = status;
    }
    if (studentId) {
      where.studentId = studentId;
    }
    var payments = await db.payment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: pageSize
    });
    var counts = await db.payment.groupBy({
      by: ["status"],
      _count: { status: true }
    });
    var countMap = {};
    for (var c of counts) {
      countMap[c.status] = c._count.status;
    }
    return NextResponse.json({
      payments,
      counts: {
        total: countMap["pending"] + (countMap["approved"] || 0) + (countMap["rejected"] || 0),
        pending: countMap["pending"] || 0,
        approved: countMap["approved"] || 0,
        rejected: countMap["rejected"] || 0
      }
    }, { headers: noStoreH });
  } catch (error) {
    console.error("Payments list error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
