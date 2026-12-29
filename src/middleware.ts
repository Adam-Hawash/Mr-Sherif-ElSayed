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
  /* (و155) مسح إعلان HTTP/3 الميت نهائيًا — القصة الكاملة:
     البروكسي فوقنا على السيرفر (Caddy) بيكتب alt-svc: h3=":443"; ma=2592000
     على كل رد مع إن UDP/443 مقفول (QUIC ميت — قياسات حية من 10 دول) —
     كروم اللي كاشح الإعلان القديم (كاش 30 يوم وبيرجع يتجدد من كل رد)
     بيجرب QUIC الميت فيقع في «This page couldn't load / Reload».
     (و154-ب) جربنا Alt-Svc: clear وما نفعش — لأن البروكسي بيمسك هيدره
     جنبه فالقيمة بتبقى «h3=..., clear» ودي تركيبة باطلة RFC 7838 §4.1
     وكروم بيتجاهلها فالكاش القديم بيفضل شغال.
     الحل (و155): بنعلن h3 تاني بصلاحية ma=0 — آخر إعلان لنفس الخدمة
     هو اللي بيسود في كاش المتصفح، فالكاش بيتصفّر فورًا وبيرجع TCP
     الشغال من غير أي محاولة QUIC — على كل الأجهزة من أول رد. */
  try {
    res.headers.set("Alt-Svc", 'h3=":443"; ma=0');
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
    if ((p === "/api/admin" || p.indexOf("/api/admin/") === 0) && p !== "/api/admin/login" && p !== "/api/admin/gate" && p !== "/api/admin/tcode-view") return forbidden();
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
  /* (و155) شفاء الأجهزة العالقة مرة واحدة لكل جهاز — القصة:
     الأجهزة اللي لسه شايلة SW قديم بايظ (النسخ اللي قبل و152 كانت بترجع
     Response.error() على فشل الشبكة = صفحة كروم الخام «This page couldn't
     load / Reload») عايشة في دولاب مقفول: الصفحة ما بتفتحش ⇒ الـ SW
     الجديد عمره ما بينزل ⇒ الـ SW البايظ بيفضل يعترض كل التنقلات.
     Clear-Site-Data: "cache", "storage" بيلغي تسجيل الـ SW القديم فورًا
     من أول تحميل ناجح ويصفي كاش HTML/الداتا المحلية القديمة —
     وبكده الجهاز يتعافى نهائيًا من أول زيارة.
     الأمان: الكوكيز مش متلمسة (الجلسات HttpOnly للطالب والأدمن بتفضل
     شغالة زي ما هي) — والإشعارات بتتسجل من جديد أوتوماتيك لما الطالب
     يفتح البورتال (ensureSWReady بيعيد التسجيل لو مفيش SW).
     مرة واحدة لكل جهاز عبر كوكيز علامة — بعدها مفيش أي مسح تاني خالص. */
  var HEAL_COOKIE = "mg_sw_heal_2026_v3";
  var healedAlready = false;
  try {
    healedAlready = !!req.cookies.get(HEAL_COOKIE);
  } catch (eH1) {}
  if (!healedAlready && p !== "/offline.html") {
    response.headers.set("Clear-Site-Data", '"cache", "storage"');
    try {
      response.cookies.set({
        name: HEAL_COOKIE,
        value: "1",
        path: "/",
        maxAge: 365 * 24 * 60 * 60,
        sameSite: "lax",
        httpOnly: true,
        secure: isHttps
      });
    } catch (eH2) {}
  }
  return response;
}
export const config = {
  matcher: ["/api/:path*", "/((?!api|_next/static|_next/image|favicon.ico|sw.js|images|files|icons|manifest).*)"]
};
