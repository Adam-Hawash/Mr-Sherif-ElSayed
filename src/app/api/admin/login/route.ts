// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { ADMIN_COOKIE, createAdminToken, getSessionSecret } from "@/lib/admin-session";
import { checkLock, recordLoginFail, recordLoginSuccess, lockMessage } from "@/lib/login-lockout";
import bcrypt from "bcryptjs";
function looksHashed(s) {
  return /^\$2[aby]\$/.test(String(s || "")) || /^\$argon2/.test(String(s || ""));
}
export var maxDuration = 10;
/* (و131) بيانات الأدمن من البيئة بس بالحرف بطلب المستر:
   مفيش أي كلمة سر أو base64 في الكود العام — كل الأسرار في متغيرات البيئة.
   - ADMIN_EMAIL + ADMIN_PASSWORD: لإنشاء الحساب أول مرة ولتدوير كلمة السر فورًا
   - ADMIN_PHONE: معرّف دخول إضافي للبوابة وخانة الدخول
   - حساب موجود في القاعدة؟ بيدخل بكلمة سره المتشفرة bcrypt زي ما هو
   - الأسماء القديمة (sherifmath@2026 وأشكاله) بتفضل مقبولة كأسماء دخول بس —
     الكلمة هي اللي بتحدد ومقارنتها bcrypt ضد الحساب المحفوظ */
var ADMIN_NAME = "Mr Sherif Elsayed";
var LEGACY_IDS = ["sherifmath@2026", "شريف@2026", "شريف2026"];
function envAdminEmail() {
  return String(process.env.ADMIN_EMAIL || "").trim();
}
function envAdminPassword() {
  return String(process.env.ADMIN_PASSWORD || "");
}
function envAdminPhone() {
  return String(process.env.ADMIN_PHONE || "").trim();
}
var failLog = {};
var FAIL_WINDOW = 10 * 60 * 1e3;
var FAIL_MAX = 6;
var LOCK_MS = 10 * 60 * 1e3;
function clientIp(request) {
  try {
    var xf = request.headers.get("x-forwarded-for") || "";
    if (xf) return String(xf.split(",")[0] || "").trim() || "local";
  } catch (e) {
  }
  return "local";
}
export async function POST(request) {
  var body;
  try {
    body = await request.json();
  } catch (e) {
    return NextResponse.json({ error: "\u0637\u0644\u0628 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D" }, { status: 400 });
  }
  var email = body.email;
  var password = body.password;
  if (!email || !password) {
    return NextResponse.json({ error: "\u0627\u0644\u0628\u0631\u064A\u062F \u0648\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u0645\u0637\u0644\u0648\u0628\u064A\u0646" }, { status: 400 });
  }
  var squash = function(v) {
    return String(v || "").replace(/\s+/g, "").toLowerCase();
  };
  var cleanEmail = squash(email);
  var cleanPassword = squash(password);
  var ip = clientIp(request);
  /* (و140) قفل تصاعدي في قاعدة البيانات — 5 غلطات = 5 دقايق، وبعد كده
     كل غلطة بتقفل المرحلة التالية (20 د، 80 د...) — الأرقام من اللوحة */
  try {
    var lock = await checkLock(cleanEmail);
    if (lock.locked) {
      return NextResponse.json({ error: lockMessage(lock) }, { status: 429 });
    }
  } catch (eL) {
  }
  try {
    var rec = failLog[ip];
    if (rec && rec.until > Date.now()) {
      var mins = Math.ceil((rec.until - Date.now()) / 6e4);
      return NextResponse.json({ error: "\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0643\u062A\u064A\u0631 \u063A\u0644\u0637 \u2014 \u0627\u0633\u062A\u0646\u0649 " + mins + " \u062F\u0642\u064A\u0642\u0629 \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 429 });
    }
  } catch (eT) {
  }
  var deny = async function(msg) {
    try {
      var f140 = await recordLoginFail(cleanEmail);
      if (f140.lockedNow) {
        return NextResponse.json({ error: f140.message }, { status: 429 });
      }
      var now = Date.now();
      var r = failLog[ip];
      if (!r || now - r.firstAt > FAIL_WINDOW) {
        failLog[ip] = { n: 1, firstAt: now, until: 0 };
      } else {
        r.n++;
        if (r.n >= FAIL_MAX) r.until = now + LOCK_MS;
      }
    } catch (eF) {
    }
    return NextResponse.json({ error: msg || "\u0627\u0644\u0628\u0631\u064A\u062F \u0623\u0648 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u0644\u0637" }, { status: 401 });
  };
  var envEmail = envAdminEmail();
  var envPass = envAdminPassword();
  var useEnv = !!(envEmail && envPass && envEmail.length >= 3 && envPass.length >= 4);
  try {
    var admin = await db.admin.findFirst();
    var loggedIn = false;
    if (useEnv) {
      var envOk = cleanEmail === squash(envEmail) && cleanPassword === squash(envPass);
      if (!envOk) {
        return await deny();
      }
      if (!admin) {
        admin = await safeWrite(function() {
          return db.admin.create({
            data: { email: envEmail, password: bcrypt.hashSync(squash(envPass), 10), name: ADMIN_NAME }
          });
        });
      }
      loggedIn = true;
    } else {
      if (!admin) {
        /* (و131) أول تشغيل: الحساب بيتعمل من البيئة بس — من غير ADMIN_EMAIL/ADMIN_PASSWORD مفيش دخول (fail-closed) */
        return NextResponse.json(
          { error: "إعداد الأدمن ناقص — ضيف ADMIN_EMAIL و ADMIN_PASSWORD في متغيرات البيئة للمنصة ثم انشر من جديد" },
          { status: 503 }
        );
      }
      var storedPw = String(admin.password || "");
      var pwOk = false;
      try {
        if (looksHashed(storedPw)) pwOk = bcrypt.compareSync(cleanPassword, storedPw);
      } catch (eB) {
        pwOk = false;
      }
      if (!pwOk && !looksHashed(storedPw)) pwOk = cleanPassword === squash(storedPw);
      /* (و131) الهويات المقبولة: إيميل الحساب المحفوظ + الأسماء القديمة + رقم البيئة —
         الكلمة بتتقارن bcrypt ضد الحساب المحفوظ، أو كلمة البيئة الجديدة (تدوير فوري) */
      var envPhone = envAdminPhone();
      var idOk = cleanEmail === squash(String(admin.email || "")) ||
        LEGACY_IDS.indexOf(cleanEmail) !== -1 ||
        (!!envPhone && cleanEmail === squash(envPhone));
      var envPwOk = envPass.length >= 4 && cleanPassword === squash(envPass);
      if (!idOk || (!pwOk && !envPwOk)) {
        return await deny();
      }
      try {
        if (!looksHashed(storedPw) || (!pwOk && envPwOk)) {
          await safeWrite(function() {
            return db.$executeRawUnsafe(
              "UPDATE Admin SET password = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
              bcrypt.hashSync(cleanPassword, 10),
              String(admin.id)
            );
          });
        }
      } catch (eH) {
      }
      loggedIn = true;
    }
    if (!loggedIn || !admin || !admin.id) {
      return await deny();
    }
    try {
      recordLoginSuccess(cleanEmail);
    } catch (eLS) {
    }
    var secret = await getSessionSecret();
    var token = await createAdminToken(String(admin.id), secret);
    var isHttps = false;
    try {
      isHttps = (request.headers.get("x-forwarded-proto") || "") === "https" || (new URL(request.url).protocol || "") === "https:";
    } catch (eU) {
    }
    delete failLog[ip];
    var adminWithoutPassword = { id: admin.id, email: admin.email, name: admin.name, createdAt: admin.createdAt, updatedAt: admin.updatedAt };
    var res = NextResponse.json({
      message: "\u062A\u0645 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644",
      admin: adminWithoutPassword
    });
    res.cookies.set({
      name: ADMIN_COOKIE,
      value: token,
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      /* (و140) الجلسة 12 ساعة — بالوقت مش بالجهاز — بعد كده دخول من جديد */
      maxAge: 12 * 60 * 60
    });
    return res;
  } catch (error) {
    console.error("Admin login error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
