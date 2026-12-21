// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { notifyStudent } from "@/lib/notify";
import { insertDeviceMessage } from "@/lib/device-messages";
import { verifyAdminRequest } from "@/lib/admin-session";
export var maxDuration = 10;
function cleanText(v, max) {
  return String(v == null ? "" : v).trim().slice(0, max);
}
export async function PATCH(request, ctx) {
  /* (و149 التحصين) بوابة الأدمن — العملية دي إدارية: من غير جلسة أدمن حقيقية (كوكي موقّع) مرفوضة فورًا. كانت مفتوحة لحد ما المستر بلّغ إن صاحبه فتح لوحة الأدمن من الكونسول */
  try {
    var _aidAdmin = await verifyAdminRequest();
    if (!_aidAdmin) return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  } catch (_eGate) {
    return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  }

  try {
    var id = "";
    try {
      var p = ctx && ctx.params && typeof ctx.params.then === "function" ? await ctx.params : ctx.params;
      id = cleanText(p && p.id, 64);
    } catch (e) {
    }
    if (!id) return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0631\u0642\u0645 \u0634\u0643\u0648\u0649" }, { status: 400 });
    var body = {};
    try {
      body = await request.json();
    } catch (e) {
    }
    var status = cleanText(body.status, 20);
    var reply = cleanText(body.reply, 2e3);
    if (status && status !== "new" && status !== "resolved") status = "";
    var sets = [];
    var vals = [];
    if (status) {
      sets.push("status = ?");
      vals.push(status);
    }
    if (body.reply !== void 0) {
      sets.push("reply = ?");
      vals.push(reply);
    }
    if (!sets.length) return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u062A\u063A\u064A\u064A\u0631\u0627\u062A" }, { status: 400 });
    sets.push("reviewedAt = CURRENT_TIMESTAMP");
    sets.push("updatedAt = CURRENT_TIMESTAMP");
    vals.push(id);
    await safeWrite(function() {
      return db.$executeRawUnsafe("UPDATE Complaint SET " + sets.join(", ") + " WHERE id = ?", ...vals);
    });
    var rows = await db.$queryRawUnsafe("SELECT * FROM Complaint WHERE id = ? LIMIT 1", id) || [];
    if (!rows.length) return NextResponse.json({ error: "\u0627\u0644\u0634\u0643\u0648\u0649 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629" }, { status: 404 });
    try {
      var cid = String(rows[0].studentId || "");
      if (cid && (body.reply !== void 0 || status === "resolved")) {
        var nTitle = status === "resolved" ? "\u2705 \u0627\u0644\u0645\u0633\u062A\u0631 \u0631\u062F \u0639\u0644\u0649 \u0634\u0643\u0648\u0627\u0643 \u2014 \u0648\u0627\u062A\u062D\u0644\u062A" : "\u{1F4AC} \u0627\u0644\u0645\u0633\u062A\u0631 \u0631\u062F \u0639\u0644\u0649 \u0634\u0643\u0648\u0627\u0643";
        try {
          await notifyStudent(cid, "complaint_reply", nTitle, String(reply || "").slice(0, 240) || "\u0627\u0641\u062A\u062D \u062A\u0627\u0628 \u0627\u0644\u0634\u0643\u0627\u0648\u0649 \u0648\u0634\u0648\u0641 \u0627\u0644\u0631\u062F");
        } catch (nE2) {
        }
      }
    } catch (nErr) {
    }
    try {
      var devId = String(rows[0].deviceId || "").trim();
      if (status === "resolved" && devId.length >= 8) {
        var dTitle = "\u2705 \u0627\u0644\u0645\u0633\u062A\u0631 \u062D\u0644\u0651 \u0634\u0643\u0648\u0649 \u0628\u062A\u0627\u0639\u062A\u0643";
        var dBody = String(reply || "").trim() || "\u062A\u0645 \u062D\u0644 \u0627\u0644\u0634\u0643\u0648\u0649 \u0627\u0644\u0644\u064A \u0628\u0639\u062A\u0651\u0647\u0627 \u2014 \u0644\u0648 \u0645\u062D\u062A\u0627\u062C \u0623\u064A \u062D\u0627\u062C\u0629 \u062A\u0627\u0646\u064A\u0629 \u0627\u0628\u0639\u062A \u0634\u0643\u0648\u0649 \u062C\u062F\u064A\u062F\u0629.";
        await insertDeviceMessage(devId, dTitle, dBody, String(rows[0].phone || ""));
      }
    } catch (dErr) {
    }
    var deleted = false;
    if (status === "resolved") {
      try {
        await safeWrite(function() {
          return db.$executeRawUnsafe("DELETE FROM Complaint WHERE id = ?", id);
        });
        deleted = true;
      } catch (dErr) {
        console.error("[Complaints] \u062D\u0630\u0641 \u0627\u0644\u0634\u0643\u0648\u0649 \u0627\u0644\u0645\u062D\u0644\u0648\u0644\u0629 \u0641\u0634\u0644:", dErr);
      }
    }
    return NextResponse.json({
      complaint: rows[0],
      deleted,
      message: deleted ? "\u062A\u0645 \u062D\u0644 \u0627\u0644\u0634\u0643\u0648\u0649 \u0648\u062A\u0645\u0633\u062D \u0645\u0646 \u0627\u0644\u0642\u0627\u064A\u0645\u0629 \u2705" : "\u062A\u0645 \u0627\u0644\u062D\u0641\u0638 \u2705"
    });
  } catch (error) {
    console.error("[Complaints] PATCH error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
