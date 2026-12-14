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
/* التحصين v2: نفس هيدرات الأمان على أي رد من الـ middleware
   — من غير استثناء، حتى الردود 403 نفسها */
function secure(res) {
  res.headers.set("Cache-Control", "no-store");
  /* HSTS — المتصفح بعد أول زيارة بيفضل HTTPS إجباري سنتين */
  res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return res;
}
function forbidden() {
  return secure(NextResponse.json({ error: "forbidden" }, { status: 403 }));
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
    return forbidden();
  }
  var admin = hasAdmin(req);
  if (!admin) {
    if (p === "/api/users" || p.indexOf("/api/users/") === 0) return forbidden();
    if ((p === "/api/admin" || p.indexOf("/api/admin/") === 0) && p !== "/api/admin/login" && p !== "/api/admin/gate") return forbidden();
    if (p === "/api/students" && (m === "GET" || m === "HEAD") && !req.nextUrl.searchParams.has("phone")) return forbidden();
    if (p === "/api/students/login" && m !== "POST") return forbidden();
    if (p === "/api/students/analytics") return forbidden();
    if (p.indexOf("/api/students/") === 0 && p !== "/api/students/track-login" && p !== "/api/students/login") return forbidden();
    if (p === "/api/video-progress/admin") return forbidden();
    if (p === "/api/video-access/grant") return forbidden();
    if (p === "/api/stats") return forbidden();
    if ((p === "/api/config" || p.indexOf("/api/site-config") === 0) && m !== "GET" && m !== "HEAD") return forbidden();
  }
  return secure(NextResponse.next());
}
export const config = {
  matcher: ["/api/:path*"]
};
