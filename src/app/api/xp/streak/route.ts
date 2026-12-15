// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getXpState, bumpXpStreak } from "@/lib/xp-streak";
import { ensureChallenge } from "@/lib/xp-challenge";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

/* (وN17) تحدي الإكس بي اليومي — تحديد هوية الطالب سيرفريًا بنفس
   قواعد الملكية: رقم التليفون لازم يطابق سجل طالب فعلي في المنصة.
   GET = حالة السلسلة (عرض بس من غير أي كتابة على السلسلة)
   POST = تسجيل حل سؤال النهاردة (بيتسناد من مسارات الحل نفسها) */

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
  return v === "approved" || v === "paid";
}

export async function GET(request) {
  try {
    /* (و138) الإقلاع الآلي للتحدي الجديد — أول نداء بعد النشر بيشغّل
       المسح والبدء من يوم 1 والإشعارات، مرة واحدة بس بعلم في SiteConfig */
    try {
      await ensureChallenge();
    } catch (eBoot) {
    }
    var blocked = rateLimitRequest(request, { key: "xp:get:" + clientIp(request), limit: 30, message: "طلبات كتير — استنى ثانية وجرّب" });
    if (blocked) return blocked;
    var url = new URL(request.url);
    var st = await findStudentByPhone(url.searchParams.get("phone"));
    if (!st || !statusOk(st)) {
      return NextResponse.json({ ok: false, streak: 0, best: 0, solvedToday: false }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    var state = await getXpState(String(st.id));
    return NextResponse.json({ ok: true, streak: state.streak, best: state.best, lastDay: state.lastDay, solvedToday: state.solvedToday, exemptToday: state.exemptToday, exemptActive: state.exemptActive, exemptDay: state.exemptDay, name: st.name }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[xp/streak GET] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, streak: 0, best: 0, solvedToday: false }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request) {
  try {
    var blocked = rateLimitRequest(request, { key: "xp:post:" + clientIp(request), limit: 30, message: "طلبات كتير — استنى ثانية وجرّب" });
    if (blocked) return blocked;
    var body = {};
    try {
      body = await request.json();
    } catch (e0) {
    }
    var st = await findStudentByPhone(body.phone);
    if (!st || !statusOk(st)) {
      return NextResponse.json({ ok: false }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    var res = await bumpXpStreak(String(st.id));
    if (!res) return NextResponse.json({ ok: false }, { status: 200, headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ ok: true, streak: res.streak, best: res.best, solvedToday: res.solvedToday, countedNow: res.countedNow }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[xp/streak POST] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}
