import { cookies, headers } from "next/headers";
import crypto from "crypto";
import { db } from "@/lib/db";
export const STUDENT_COOKIE = "mg_student_sess";
const SESSION_DAYS = 90;
/* (و152 التحصين) جلسة الطالب الموقعة على السيرفر — نفس نمط جلسة الأدمن:
   كوكي HttpOnly مش بتتقرا من الجافاسكريبت ولا من الكونسول، والتوقيع HMAC
   بسري من قاعدة البيانات. بتحل مشكلة «غير مصرح — تأكد إنك بتفتح بياناتك
   بنفسك» للطلاب المسجلين: الملكية بتتقرر من الجلسة الموثوقة على السيرفر
   بدل الاعتماد على الرقم المرسل من العميل لوحده — وده أصرم أمنيًا برضه:
   حتى لو العميل قديم أو رقمه اتبوّظ، الجلسة الموقعة كفاية إثبات. */
export async function getStudentSessionSecret() {
  var envSecret = String(process.env.STUDENT_SESSION_SECRET || "");
  if (envSecret.length >= 16) return envSecret;
  try {
    var row = null;
    try {
      row = await db.siteConfig.findUnique({ where: { key: "student_session_secret" } });
    } catch (e0) {
    }
    if (row && row.value && String(row.value).length >= 16) return String(row.value);
    var rnd = crypto.randomBytes(32).toString("hex");
    try {
      await db.siteConfig.create({ data: { key: "student_session_secret", value: rnd } });
    } catch (e1) {
      try {
        await db.siteConfig.update({ where: { key: "student_session_secret" }, data: { value: rnd } });
      } catch (e2) {
      }
    }
    return rnd;
  } catch (e) {
    return crypto.createHash("sha256").update(String(process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || "mg") + ":mg-student-session").digest("hex");
  }
}
export function createStudentToken(studentId, secret) {
  var exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1e3;
  var payload = String(studentId) + "." + exp;
  var sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return payload + "." + sig;
}
function timingEq(a, b) {
  try {
    var ba = Buffer.from(String(a || ""), "utf8");
    var bb = Buffer.from(String(b || ""), "utf8");
    if (ba.length !== bb.length || ba.length === 0) return false;
    return crypto.timingSafeEqual(ba, bb);
  } catch (e) {
    return false;
  }
}
export async function verifyStudentToken(token, expectedStudentId) {
  var t = String(token || "");
  var parts = t.split(".");
  if (parts.length !== 3) return "";
  var sid = parts[0];
  var exp = parseInt(parts[1], 10);
  var sig = parts[2];
  if (!sid || !exp || !isFinite(exp) || exp < Date.now()) return "";
  if (expectedStudentId && sid !== String(expectedStudentId)) return "";
  try {
    var secret = await getStudentSessionSecret();
    var expect = crypto.createHmac("sha256", secret).update(sid + "." + exp).digest("hex");
    if (!timingEq(sig, expect)) return "";
  } catch (e) {
    return "";
  }
  return sid;
}
/* التحقق من جلسة الطالب الحالية — بيرجّع رقم الطالب لو الجلسة صالحة
   وبتطابق الطالب المطلوب (لو متحدد)، وإلا فاضي. بيفحص إن الطالب لسه
   موجود في القاعدة (اتمسح = الجلسة بتموت فورًا). */
export async function verifyStudentSession(expectedStudentId) {
  try {
    var token = "";
    try {
      var c = await cookies();
      token = c.get(STUDENT_COOKIE)?.value || "";
    } catch (e0) {
    }
    if (!token) {
      try {
        var h = await headers();
        token = h.get("x-mg-student-token") || "";
      } catch (e1) {
      }
    }
    if (!token) return "";
    var sid = await verifyStudentToken(token, expectedStudentId);
    if (!sid) return "";
    var st = null;
    try {
      st = await db.student.findUnique({ where: { id: sid }, select: { id: true, status: true } });
    } catch (e2) {
    }
    if (!st) return "";
    return sid;
  } catch (e) {
    return "";
  }
}
export function studentCookieOptions(isHttps) {
  return {
    name: STUDENT_COOKIE,
    httpOnly: true,
    sameSite: "lax",
    secure: !!isHttps,
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60
  };
}
export function isHttpsRequest(req) {
  try {
    var proto = String(req.headers.get("x-forwarded-proto") || "");
    return proto.indexOf("https") !== -1;
  } catch (e) {
    return false;
  }
}
