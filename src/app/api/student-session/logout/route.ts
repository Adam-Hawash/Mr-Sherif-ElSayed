import { NextResponse } from "next/server";
import { STUDENT_COOKIE } from "@/lib/student-session";
export const dynamic = "force-dynamic";
/* (و152) خروج الطالب: بيمسح كوكي الجلسة الموقعة عشان الأجهزة المشتركة
   ما تفضلش شايفة جلسة الطالب بعد الخروج. الخروج من الواجهة بينادي هنا
   fire-and-forget — والفشل ما بيأثرش على الخروج نفسه. */
export async function POST(request) {
  try {
    var proto = String(request.headers.get("x-forwarded-proto") || "");
    var res = NextResponse.json({ ok: true });
    res.cookies.set({
      name: STUDENT_COOKIE,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: proto.indexOf("https") !== -1,
      path: "/",
      maxAge: 0
    });
    return res;
  } catch (e) {
    return NextResponse.json({ ok: true });
  }
}
