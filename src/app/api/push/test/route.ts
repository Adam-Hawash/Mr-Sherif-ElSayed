import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeParentPhone } from "@/lib/parent-notify";
import { sendParentPush } from "@/lib/push";
export async function POST(request) {
  try {
    var body = null;
    try {
      body = await request.json();
    } catch (e) {
      body = null;
    }
    var parentIdRaw = body ? String(body.parentId || "") : "";
    if (!parentIdRaw) return NextResponse.json({ ok: false, error: "\u0637\u0644\u0628 \u0646\u0627\u0642\u0635" }, { status: 400 });
    var phone = parentIdRaw;
    try {
      var parent = await db.parent.findUnique({ where: { id: parentIdRaw } });
      if (parent && parent.phone) phone = String(parent.phone);
    } catch (e) {
    }
    var normalized = normalizeParentPhone(phone) || parentIdRaw;
    var out = await sendParentPush(normalized, {
      title: "\u{1F514} \u0625\u0634\u0639\u0627\u0631 \u062A\u062C\u0631\u064A\u0628\u064A \u0645\u0646 \u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F",
      body: "\u062A\u0645\u0627\u0645 \u0643\u062F\u0647! \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0648\u0627\u0635\u0644\u0629 \u0644\u0645\u0648\u0628\u0627\u064A\u0644\u0643 \u2014 \u0645\u0646 \u0623\u0648\u0644 \u0645\u0627 \u0627\u0628\u0646\u0643 \u064A\u0633\u0644\u0651\u0645 \u0627\u0645\u062A\u062D\u0627\u0646 \u0623\u0648 \u0648\u0627\u062C\u0628 \u0647\u062A\u0648\u0635\u0644\u0643 \u062F\u0631\u062C\u062A\u0647 \u0647\u0646\u0627 \u0623\u0648\u0644 \u0628\u0623\u0648\u0644.",
      url: "/#parent-login",
      tag: "parent-test-" + Date.now(),
      icon: "/push-icon.png"
    });
    return NextResponse.json({ ok: true, sent: out.sent, failed: out.failed, message: out.sent > 0 ? "\u0627\u062A\u0628\u0639\u062A \u0627\u0644\u0625\u0634\u0639\u0627\u0631 \u2014 \u0628\u0635 \u0639\u0644\u0649 \u0634\u0627\u0634\u0629 \u0645\u0648\u0628\u0627\u064A\u0644\u0643 \u{1F4F1}" : "\u0645\u0641\u064A\u0634 \u0623\u062C\u0647\u0632\u0629 \u0645\u0634\u062A\u0631\u0643\u0629 \u0644\u0633\u0647 \u0639\u0644\u0649 \u0627\u0644\u062D\u0633\u0627\u0628 \u062F\u0647" });
  } catch (e) {
    console.error("[push] test error:", e);
    return NextResponse.json({ ok: false, error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A" }, { status: 500 });
  }
}
