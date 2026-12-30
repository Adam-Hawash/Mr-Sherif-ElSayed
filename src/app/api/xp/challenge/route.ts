// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getChallengeForStudent, answerChallengeQuestion, enterChallenge2, XP_CHALLENGE_TOTAL_DAYS, XP_CHALLENGE2_TOTAL_DAYS, XP_CHALLENGE2_BANK_DAY_OFFSET } from "@/lib/xp-challenge";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

/* ============================================================
   (و138) التحدي الجديد — واجهة الطالب:
   «تبعت رسالة اشعار لكل الموبايلات — طلاب وأولياء أمور — إن
   احنا بدأنا تحدي جديد 15 يوم، والتحدي الأول خلص، وتبدأ من يوم
   واحد، والجائزة 200 جنيه زي ما هي».

   GET  ?phone= — حالة الطالب: واقف في اليوم كام + سؤال النهاردة
                  + هل حلّ اليوم + اكتمل الـ15 ولا لأ
   POST {phone, day, choice} — إجابة سؤال اليوم:
                  الغلط ما بيحتسبش (يعيد)، الصح بيكمل لليوم اللي بعده
   الهوية سيرفريًا بنفس قواعد الملكية: رقم الطالب لازم يطابق
   سجل طالب فعلي معتمد في المنصة.
   ============================================================ */

function normPhone(v) {
  var t = String(v == null ? "" : v);
  t = t.replace(/[\u0660-\u0669]/g, function(d) {
    return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d));
  });
  t = t.replace(/[\u06F0-\u06F9]/g, function(d) {
    return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d));
  });
  var digits = t.replace(/[^0-9]/g, "");
  if (digits.length === 12 && digits.indexOf("20") === 0) digits = "0" + digits.slice(2);
  else if (digits.length > 11) digits = digits.slice(digits.length - 11);
  else if (digits.length === 10 && digits.indexOf("1") === 0) digits = "0" + digits;
  return digits;
}

async function findStudentByPhone(rawPhone) {
  var p = normPhone(rawPhone);
  if (!p) return null;
  var variants = [p];
  if (p.length === 11 && p.indexOf("0") === 0) variants.push("20" + p.slice(1));
  for (var i = 0; i < variants.length; i++) {
    try {
      var rows = await db.$queryRawUnsafe("SELECT id, name, status FROM Student WHERE phone = ? LIMIT 1", variants[i]);
      if (rows && rows.length) return rows[0];
    } catch (e) {
    }
  }
  return null;
}

function statusOk(s) {
  var v = String((s && s.status) || "");
  /* (و159) «active» اتضافت — التسجيل الجديد من صفحة التسجيل بيسجّل الطالب
     «active» وهو بيدخل المنصة عادي، فتحدي الـ XP والإشعار لازم يوصل له
     زي باقي الطلاب (القدام اتحولوا approved من قبل بعلامة
     status_active_migration_v1) */
  return v === "approved" || v === "paid" || v === "active";
}

export async function GET(request) {
  try {
    var blocked = rateLimitRequest(request, { key: "xpc:get:" + clientIp(request), limit: 40, message: "طلبات كتير — استنى ثانية وجرّب" });
    if (blocked) return blocked;
    var url = new URL(request.url);
    var st = await findStudentByPhone(url.searchParams.get("phone"));
    if (!st || !statusOk(st)) {
      return NextResponse.json({ ok: false, error: "غير مسموح" }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    var state = await getChallengeForStudent(String(st.id));
    state.name = String(st.name || "");
    return NextResponse.json(state, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[xp/challenge GET] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "مشكلة في تحميل التحدي" }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request) {
  try {
    var blocked = rateLimitRequest(request, { key: "xpc:post:" + clientIp(request), limit: 40, message: "طلبات كتير — استنى ثانية وجرّب" });
    if (blocked) return blocked;
    var body = {};
    try {
      body = await request.json();
    } catch (e0) {
    }
    var st = await findStudentByPhone(body.phone);
    if (!st || !statusOk(st)) {
      return NextResponse.json({ ok: false, error: "غير مسموح" }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    /* (و158) دخول التحدي التاني والأخير (20 يوم) — للطلاب اللي خلصوا 15/15 بس */
    if (String(body.action || "") === "enter_challenge2") {
      var res2 = await enterChallenge2(String(st.id));
      return NextResponse.json(res2, { headers: { "Cache-Control": "no-store" } });
    }
    var day = Number(body.day) || 0;
    var choice = Number(body.choice);
    /* (و158) أيام التحدي الأول 1..15 — التحدي التاني والأخير 101..120 */
    if (!(choice >= 0) || !((day >= 1 && day <= XP_CHALLENGE_TOTAL_DAYS) || (day >= XP_CHALLENGE2_BANK_DAY_OFFSET + 1 && day <= XP_CHALLENGE2_BANK_DAY_OFFSET + XP_CHALLENGE2_TOTAL_DAYS))) {
      return NextResponse.json({ ok: false, error: "بيانات ناقصة" }, { status: 400 });
    }
    var res = await answerChallengeQuestion(String(st.id), day, choice);
    if (!res.ok) {
      /* (و147) 409 للمحلول قبل كده أو اللي خلص محاولتي النهاردة */
      var conflict = res.solvedToday || res.exhausted || (res.error && (res.error.indexOf("حلّيت") !== -1 || res.error.indexOf("محاولتي") !== -1));
      return NextResponse.json(res, { status: conflict ? 409 : 200, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json(res, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[xp/challenge POST] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "مشكلة في تسجيل الإجابة" }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}
