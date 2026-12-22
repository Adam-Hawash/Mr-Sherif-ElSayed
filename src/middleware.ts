import { NextResponse } from "next/server";
import { GATE_HEADER, GATE_TOKEN } from "@/lib/gate";
var HSTS = "max-age=63072000; includeSubDomains";
/* (و150) سياسة المحتوى الكاملة — طلب التدقيق الأمني:
   - default-src 'self': أي مورد مش متحدد بيكتب نفسه
   - script-src 'self' 'unsafe-inline': سكربتات المنصة نفسها بس — الـ inline
     ضروري لسكربتات hydration بتاع Next.js (من غيره الصفحة بيفضل بيضا)،
     بس object/embed/base-uri/frame-ancestors مقفولين كده
   - object-src 'none' + base-uri 'self' + form-action 'self': منع
     الفلاش/الإيمبد الخبيث واختطاف الـ base واختطاف الفورمات
   - frame-ancestors 'self': مفيش موقع تاني يقدر يحط المنصة في iframe (كليك جاكينج)
   - img/media/font/connect/frame: مسموح https عشان فيديوهات المستر
     وملفات Drive والخطوط بره، بس http Plain بيتمنع خالص
   ملاحظة: البتاع ده بيتحط على صفحات المنصة لما الطلب https فعلاً —
   نشر Coolify عبر http://IP:PORT بيفضل شغال من غير ما يتقفل بره */
var CSP_STRICT = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https:; media-src 'self' blob: https:; font-src 'self' data: https://fonts.gstatic.com https:; connect-src 'self' https: wss:; frame-src 'self' https:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; upgrade-insecure-requests";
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
  res.headers.set("Strict-Transport-Security", HSTS);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  /* (و154) مسح إعلان HTTP/3 الميت — قياسات حية من 10 دول: UDP/443 مقفول
     تماماً على السيرفر مع إن البروكسي معلن h3 بكاش 30 يوم في المتصفحات
     (alt-svc: h3=":443"; ma=2592000) — كروم بيجرب QUIC الميت فيقع في
     «This page couldn't load». alt-svc: clear بيمسح الكاش القديم من كل
     متصفح مرة واحدة فبترجع TCP فورًا — RFC 7838 §4.1. لو البروكسي
     فوقنا بيكتب هيدر alt-svc بتاعه فده harm-free احتياط. */
  try {
    res.headers.set("Alt-Svc", "clear");
  } catch (eA) {}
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
  var proto = String(req.headers.get("x-forwarded-proto") || "");
  var host = String(req.headers.get("x-forwarded-host") || req.nextUrl.host || "");
  /* (وN17) إصلاح قفل التحميل: على نشر Coolify عبر http://IP:PORT من غير
     شهادة TLS، هيدر CSP «upgrade-insecure-requests» كان بيخلي المتصفح
     يحمّل كل ملفات الجافاسكريبت من https ويفشل كلها = المنصة عالقة على
     «جاري التحميل...» للأبد (= «صفحة الطالب مقفول»). الفرق بيتعمل كده:
     - CSP upgrade بيتحط بس لما الطلب فعلًا https.
     - إجبار https (308) بيبقى للدومينات الحقيقية بس — الوصول عبر IP
       بيفضل شغال http زي ما هو بدل ما يتقفل بره. */
  var hostNoPort = String(host.split(":")[0] || "");
  var isIpHost = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostNoPort) || hostNoPort === "localhost" || hostNoPort === "[::1]";
  var isHttps = proto.indexOf("https") !== -1;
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
  if (p === "/api" || p.indexOf("/api/") === 0) {
    return secure(NextResponse.next());
  }
  if (p.indexOf("/_next/") === 0 || p === "/favicon.ico" || p === "/sw.js" || p === "/manifest.json" || p.indexOf("/images/") === 0 || p.indexOf("/files/") === 0 || p.indexOf("/icons/") === 0) {
    return NextResponse.next();
  }
  if (!isHttps && proto && proto.indexOf("http") !== -1 && !isIpHost) {
    var url = req.nextUrl.clone();
    url.protocol = "https:";
    var redirect = NextResponse.redirect(url, 308);
    redirect.headers.set("Strict-Transport-Security", HSTS);
    return redirect;
  }
  var response = NextResponse.next();
  secure(response);
  if (isHttps) {
    response.headers.set("Content-Security-Policy", CSP_STRICT);
  }
  return response;
}
export const config = {
  matcher: ["/api/:path*", "/((?!api|_next/static|_next/image|favicon.ico|sw.js|images|files|icons|manifest).*)"]
};
