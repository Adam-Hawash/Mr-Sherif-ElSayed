import { NextResponse } from "next/server";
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
export function middleware(req) {
  var p = req.nextUrl.pathname;
  var m = req.method;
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
