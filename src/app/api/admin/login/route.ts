// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { ADMIN_COOKIE, createAdminToken, getSessionSecret } from "@/lib/admin-session";
import bcrypt from "bcryptjs";
function looksHashed(s) {
  return /^\$2[aby]\$/.test(String(s || "")) || /^\$argon2/.test(String(s || ""));
}
export var maxDuration = 10;
var DEFAULT_EMAIL = "sherifmath@2026";
var DEFAULT_PASSWORD = Buffer.from("bXJzaGVyaWYyMDI2Iw==", "base64").toString("utf8");
/* بوابات مقبولة للمعرّف: الإيميل الأصلي + شكله العربي — طلب المستر:
   «مرة برقم التليفون ومرة بالإيميل زي ما كان في الأول» */
var DEFAULT_EMAIL_ALIASES = [
  "sherifmath@2026",
  "شريف@2026",
  "شريف2026",
];
var ADMIN_NAME = "Mr Sherif Elsayed";
/* التحصين v3: رقم تليفون الأدمن بقى قابل للتغيير من الاستضافة —
   ADMIN_PHONE في فيرقل بيقبله كمعرّف دخول إضافي (بالخطوة الأولى
   والثانية) — ومن غيره الرقم الأصلي شغال زي ما هو */
var ADMIN_PHONE_ALIAS = String(process.env.ADMIN_PHONE || "").trim() || "22222222222";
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
  try {
    var rec = failLog[ip];
    if (rec && rec.until > Date.now()) {
      var mins = Math.ceil((rec.until - Date.now()) / 6e4);
      return NextResponse.json({ error: "\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0643\u062A\u064A\u0631 \u063A\u0644\u0637 \u2014 \u0627\u0633\u062A\u0646\u0649 " + mins + " \u062F\u0642\u064A\u0642\u0629 \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 429 });
    }
  } catch (eT) {
  }
  var deny = function(msg) {
    try {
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
  var envEmail = String(process.env.ADMIN_EMAIL || "");
  var envPass = String(process.env.ADMIN_PASSWORD || "");
  var useEnv = !!(envEmail && envPass && envEmail.length >= 3 && envPass.length >= 3);
  try {
    var admin = await db.admin.findFirst();
    var loggedIn = false;
    if (useEnv) {
      var envOk = cleanEmail === squash(envEmail) && cleanPassword === squash(envPass);
      if (!envOk) {
        return deny();
      }
      if (!admin) {
        admin = await safeWrite(function() {
          return db.admin.create({
            data: { email: envEmail, password: envPass, name: ADMIN_NAME }
          });
        });
      }
      loggedIn = true;
    } else {
      if (!admin) {
        var emailOkEmpty = cleanEmail === squash(DEFAULT_EMAIL) || cleanEmail === squash(ADMIN_PHONE_ALIAS);
        if (!emailOkEmpty || cleanPassword !== squash(DEFAULT_PASSWORD)) {
          return deny();
        }
        admin = await safeWrite(function() {
          return db.admin.create({
            data: { email: DEFAULT_EMAIL, password: bcrypt.hashSync(squash(DEFAULT_PASSWORD), 10), name: ADMIN_NAME }
          });
        });
        loggedIn = true;
      } else {
        var storedPw = String(admin.password || "");
        var pwOk = false;
        try {
          if (looksHashed(storedPw)) pwOk = bcrypt.compareSync(cleanPassword, storedPw);
        } catch (eB) {
          pwOk = false;
        }
        if (!pwOk && !looksHashed(storedPw)) pwOk = cleanPassword === squash(storedPw);
        var matchesStored = cleanEmail === squash(admin.email) && pwOk;
        var matchesPhone = cleanEmail === squash(ADMIN_PHONE_ALIAS) && (pwOk || cleanPassword === squash(DEFAULT_PASSWORD));
        /* البيانات الأصلية بتفضل مقبولة دايمًا زي ما كانت في الأول —
           الإيميل sherifmath@2026 أو «شريف@2026» وكلمة السر الأصلية —
           حتى لو صف الأدمن في القاعدة قديم بايظ (ده اللي كان ممنع
           الإيميل من الشغل وكانت البوابة بتشتغل بالرقم بس) — وأول
           دخول ناجح بالبيانات الأصلية بيصلّح صف الأدمن في القاعدة
           عشان الجلسات تتحقق بعدها — نفس أسلوب ماث جينيس بالحرف */
        var matchesDefault = DEFAULT_EMAIL_ALIASES.indexOf(cleanEmail) !== -1 &&
          cleanPassword === squash(DEFAULT_PASSWORD);
        if (!matchesStored && !matchesPhone && !matchesDefault) {
          return deny();
        }
        if (matchesDefault && !matchesStored) {
          try {
            await safeWrite(function() {
              return db.$executeRawUnsafe(
                "UPDATE Admin SET email = ?, password = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
                DEFAULT_EMAIL,
                bcrypt.hashSync(squash(DEFAULT_PASSWORD), 10),
                String(admin.id)
              );
            });
          } catch (eR) {
          }
        }
        try {
          if (!looksHashed(storedPw)) {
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
    }
    if (!loggedIn || !admin || !admin.id) {
      return deny();
    }
    var secret = await getSessionSecret();
    var token = createAdminToken(String(admin.id), secret);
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
      maxAge: 90 * 24 * 60 * 60
    });
    return res;
  } catch (error) {
    console.error("Admin login error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
