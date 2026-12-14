// @ts-nocheck
import { NextResponse } from "next/server";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";

/* بوابة دخول المشرفين (الخطوة الأولى) — بقى سيرفرية بالكامل.
   (و131) fail-closed بالحرف بطلب المستر: الرقم والكلمة من متغيرات البيئة بس —
   ADMIN_PHONE للرقم و ADMIN_GATE_PASSWORD (أو ADMIN_PASSWORD) للكلمة —
   من غيرهم البوابة بترجّع رسالة عربية واضحة بالمتغيرات الناقصة وما بتفتحش. */

var GATE_PHONE = String(process.env.ADMIN_PHONE || "").trim();
var GATE_PASSWORD =
  (String(process.env.ADMIN_GATE_PASSWORD || "").length >= 4 && String(process.env.ADMIN_GATE_PASSWORD)) ||
  (String(process.env.ADMIN_PASSWORD || "").length >= 4 && String(process.env.ADMIN_PASSWORD)) ||
  "";

function squash(v) {
  return String(v || "").replace(/\s+/g, "").toLowerCase();
}

export async function POST(request) {
  try {
    var blocked = rateLimitRequest(request, {
      key: "admin-gate:ip:" + clientIp(request),
      limit: 10,
      message: "محاولات كتيرة — استنى دقيقة"
    });
    if (blocked) return blocked;
    var body = {};
    try {
      body = await request.json();
    } catch (e) {
      return NextResponse.json({ ok: false, error: "طلب غير صالح" }, { status: 400 });
    }
    var phone = String(body.phone || "");
    var password = String(body.password || "");
    if (!phone || !password) {
      return NextResponse.json({ ok: false, error: "الرقم وكلمة السر مطلوبين" }, { status: 400 });
    }
    if (!GATE_PHONE || !GATE_PASSWORD) {
      return NextResponse.json(
        { ok: false, error: "إعداد الأدمن ناقص — ضيف ADMIN_PHONE و ADMIN_GATE_PASSWORD (أو ADMIN_PASSWORD) في متغيرات البيئة للمنصة ثم انشر من جديد" },
        { status: 503 }
      );
    }
    var ok = squash(phone) === squash(GATE_PHONE) && squash(password) === squash(GATE_PASSWORD);
    if (!ok) {
      return NextResponse.json({ ok: false, error: "بيانات البوابة غلط" }, { status: 401 });
    }
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ ok: false, error: "خطأ في السيرفر" }, { status: 500 });
  }
}
