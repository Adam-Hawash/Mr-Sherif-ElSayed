import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  STUDENT_COOKIE,
  getStudentSessionSecret,
  createStudentToken,
  verifyStudentSession,
} from "@/lib/student-session";
export const dynamic = "force-dynamic";
/* (و154) تحديث هوية الطالب من الجلسة الموقعة — قفل آخر حالة كانت
   بتطلّع «غير مصرح — تأكد إنك بتفتح بياناتك بنفسك»:
   طالب دخل قبل نشر و152 (مفيش كوكي) أو هوية العميل اتقدمت (الأدمن
   عدّل الرقم/سجل الطالب من جديد فالـ ID القديم بقى ميت) — فحص
   الملكية بالرقم/الـ ID بيفشل مع إن الطالب نفسه حقيقي ومسجل.
   الحل: النداء ده بياخد الكوكي الموقّع (الإثبات الرسمي الوحيد)،
   يرجّع سجل الطالب الحالي طازة من القاعدة، ويعيد زرع الكوكي —
   والواجهة بتستخدم الهوية الجديدة وتعيد المحاولة مرة واحدة.
   أمنيًا: من غير كوكي صالح = 401 ومسح للكوكي، مفيش أي بديل بالرقم لوحده. */
export async function POST(request) {
  try {
    var sid = "";
    try {
      sid = await verifyStudentSession("");
    } catch (eV) {
      sid = "";
    }
    var proto0 = String(request.headers.get("x-forwarded-proto") || "");
    if (!sid) {
      var res401 = NextResponse.json({ ok: false, error: "no_session" }, { status: 401 });
      res401.cookies.set({
        name: STUDENT_COOKIE,
        value: "",
        httpOnly: true,
        sameSite: "lax",
        secure: proto0.indexOf("https") !== -1,
        path: "/",
        maxAge: 0
      });
      return res401;
    }
    var st = null;
    try {
      st = await db.student.findUnique({ where: { id: sid } });
    } catch (eD) {
      st = null;
    }
    if (!st) {
      var resGone = NextResponse.json({ ok: false, error: "student_gone" }, { status: 401 });
      resGone.cookies.set({
        name: STUDENT_COOKIE,
        value: "",
        httpOnly: true,
        sameSite: "lax",
        secure: proto0.indexOf("https") !== -1,
        path: "/",
        maxAge: 0
      });
      return resGone;
    }
    /* الرد بنفس شكل safeStudentOut بالحرف — الواجهة تخزنه زي ما هي */
    var fresh = {
      id: st.id,
      name: st.name,
      phone: st.phone,
      grade: st.grade,
      status: st.status,
      parentName: st.parentName || "",
      parentPhone: st.parentPhone || "",
      isPaidAccess: !!st.isPaidAccess,
      loginCount: st.loginCount || 0,
      lastLogin: st.lastLogin || null,
      deviceType: st.deviceType || "",
      createdAt: st.createdAt,
      updatedAt: st.updatedAt,
      watchedVideoCount: st.watchedVideoCount || 0
    };
    var res = NextResponse.json({ ok: true, student: fresh });
    try {
      var secret = await getStudentSessionSecret();
      var token = createStudentToken(st.id, secret);
      res.cookies.set({
        name: STUDENT_COOKIE,
        value: token,
        httpOnly: true,
        sameSite: "lax",
        secure: proto0.indexOf("https") !== -1,
        path: "/",
        maxAge: 90 * 24 * 60 * 60
      });
    } catch (eS) {
    }
    return res;
  } catch (error) {
    console.error("student-session refresh error:", error);
    return NextResponse.json({ ok: false, error: "Server error" }, { status: 500 });
  }
}
