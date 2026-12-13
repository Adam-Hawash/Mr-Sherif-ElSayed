import { NextResponse } from "next/server";
import { GATE_HEADER, GATE_TOKEN } from "@/lib/gate";
const ADMIN_COOKIE = "mg_admin_sess";
function hasAdmin(req) {
  try {
    return !!(req.cookies.get(ADMIN_COOKIE) && req.cookies.get(ADMIN_COOKIE).value);
  } catch (e) {
    return false;
  }
}
function forbidden() {
  return NextResponse.json({ error: "forbidden" }, { status: 403 });
}
/* بوابة العملاء: أي نداء API من الكونسول (fetch/XHR يدوي من غير هيدر
   X-App-Gate) بيرجّع forbidden فورًا — طلب المستر الحرفي: كل حاجة
   في أدوات المطوّر تبقى Forbidden وما تجيبش أي معلومات.
   تحميلات الصور/الفيديو/الـ iframe (Sec-Fetch-Dest مش empty) وما يطلع
   من السيرفر نفسه بتعدي عادي — فالمنصة بتشتغل والكونسول بس اللي بيتقفل.
   مسارات الحارس والـ push مستثناة (بتتنادى من سياق مش بيشيل هيدرز). */
function gateOk(req) {
  try {
    if (req.headers.get(GATE_HEADER) === GATE_TOKEN) return true;
  } catch (e) {}
  try {
    var dest = String(req.headers.get("sec-fetch-dest") || "").toLowerCase();
    if (!dest) return true;
    if (dest !== "empty") return true;
  } catch (e2) {
    return true;
  }
  return false;
}
export function middleware(req) {
  var p = req.nextUrl.pathname;
  var m = req.method;
  var gateFree = p.indexOf("/api/security/") === 0 || p.indexOf("/api/push/") === 0;
  if (!gateFree && p.indexOf("/api/") === 0 && !gateOk(req)) {
    var fb = forbidden();
    fb.headers.set("Cache-Control", "no-store");
    return fb;
  }
  var admin = hasAdmin(req);
  if (!admin) {
    if (p === "/api/users" || p.indexOf("/api/users/") === 0) return forbidden();
    if ((p === "/api/admin" || p.indexOf("/api/admin/") === 0) && p !== "/api/admin/login") return forbidden();
    if (p === "/api/students" && (m === "GET" || m === "HEAD") && !req.nextUrl.searchParams.has("phone")) return forbidden();
    if (p === "/api/students/analytics") return forbidden();
    if (p.indexOf("/api/students/") === 0 && p !== "/api/students/track-login") return forbidden();
    if (p === "/api/video-progress/admin") return forbidden();
    if (p === "/api/video-access/grant") return forbidden();
    if (p === "/api/stats") return forbidden();
    if ((p === "/api/config" || p.indexOf("/api/site-config") === 0) && m !== "GET" && m !== "HEAD") return forbidden();
  }
  var res = NextResponse.next();
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  return res;
}
export const config = {
  matcher: ["/api/:path*"]
};
