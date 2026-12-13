import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeParentPhone } from "@/lib/parent-notify";
import { saveParentPushSubscription, saveStudentPushSubscription } from "@/lib/push";
export async function POST(request) {
  try {
    var body = null;
    try {
      body = await request.json();
    } catch (e) {
      body = null;
    }
    var kind = body ? String(body.kind || "parent") : "parent";
    var sub = body && body.subscription ? body.subscription : null;
    var endpoint = sub ? String(sub.endpoint || "") : "";
    var p256dh = sub && sub.keys ? String(sub.keys.p256dh || "") : "";
    var auth = sub && sub.keys ? String(sub.keys.auth || "") : "";
    var ua = request.headers.get("user-agent") || "";
    if (kind === "student") {
      var studentId = body ? String(body.studentId || "") : "";
      if (!studentId || !endpoint || !p256dh || !auth) {
        return NextResponse.json({ ok: false, error: "\u0637\u0644\u0628 \u0646\u0627\u0642\u0635" }, { status: 400 });
      }
      var savedSt = await saveStudentPushSubscription(studentId, { endpoint, p256dh, auth }, ua);
      if (!savedSt) return NextResponse.json({ ok: false, error: "\u0645\u0634 \u0642\u0627\u062F\u0631\u064A\u0646 \u0646\u062D\u0641\u0638 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643" }, { status: 500 });
      return NextResponse.json({ ok: true });
    }
    var parentIdRaw = body ? String(body.parentId || "") : "";
    if (!parentIdRaw || !endpoint || !p256dh || !auth) {
      return NextResponse.json({ ok: false, error: "\u0637\u0644\u0628 \u0646\u0627\u0642\u0635" }, { status: 400 });
    }
    var phone = parentIdRaw;
    try {
      var parent = await db.parent.findUnique({ where: { id: parentIdRaw } });
      if (parent && parent.phone) phone = String(parent.phone);
    } catch (e) {
    }
    var normalized = normalizeParentPhone(phone);
    if (!normalized) normalized = parentIdRaw;
    var saved = await saveParentPushSubscription(normalized, { endpoint, p256dh, auth }, ua);
    if (!saved) return NextResponse.json({ ok: false, error: "\u0645\u0634 \u0642\u0627\u062F\u0631\u064A\u0646 \u0646\u062D\u0641\u0638 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643" }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[push] subscribe error:", e);
    return NextResponse.json({ ok: false, error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
