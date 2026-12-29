import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { makeLibsqlClient, ensureSchema } from "@/lib/ensure-schema";
import { verifyAdminRequest } from "@/lib/admin-session";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
import { passwordMatches, storePassword, looksHashed, hashPassword } from "@/lib/student-auth";
import { encPw, decPw, adminPasswordOut, kickPasswordVaultBackfill } from "@/lib/password-vault";
import { createStudentToken, getStudentSessionSecret, STUDENT_COOKIE, studentCookieOptions } from "@/lib/student-session";
import { canonicalGrade } from "@/lib/grade-canonical";
import { checkLock, recordLoginFail, recordLoginSuccess, lockMessage } from "@/lib/login-lockout";
var schemaReady = null;
function ensureStudentSchema() {
  if (!schemaReady) {
    schemaReady = (async function() {
      try {
        var client = makeLibsqlClient();
        if (client) {
          try {
            await ensureSchema(client);
          } finally {
            try {
              await client.close();
            } catch (e2) {
            }
          }
        }
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Student ADD COLUMN groupId TEXT DEFAULT ''");
      } catch (e) {
      }
      /* (و156) خزنة كلمات السر — عمود النسخة المتشفّرة + ترميم النصوص الصريحة القديمة */
      try {
        await db.$executeRawUnsafe("ALTER TABLE Student ADD COLUMN passwordEnc TEXT DEFAULT ''");
      } catch (ePw) {
      }
      try {
        kickPasswordVaultBackfill();
      } catch (ePwK) {
      }
      try {
        var flag = null;
        try {
          flag = await db.siteConfig.findUnique({ where: { key: "device_reset_v5" } });
        } catch (e0) {
        }
        if (!flag || flag.value !== "1") {
          try {
            await db.student.updateMany({
              data: { deviceId: "", deviceFp: "", deviceTraits: "", creationDeviceId: "", creationDeviceFp: "", allowAllDevices: false }
            });
            try {
              await db.siteConfig.create({ data: { key: "device_reset_v5", value: "1" } });
            } catch (e1) {
              try {
                await db.siteConfig.update({ where: { key: "device_reset_v5" }, data: { value: "1" } });
              } catch (e2) {
              }
            }
            console.log("[device-reset-v5] \u062A\u0645 \u0641\u0643 \u0631\u0628\u0637 \u0643\u0644 \u0627\u0644\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \u2014 \u0623\u0648\u0644 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0628\u0639\u062F \u0643\u062F\u0647 \u0628\u064A\u0631\u0628\u0637 \u0627\u0644\u062D\u0633\u0627\u0628 \u0628\u062C\u0647\u0627\u0632\u0647 \u0644\u0644\u0623\u0628\u062F");
          } catch (e3) {
            console.error("[device-reset-v5] failed:", e3);
          }
        }
      } catch (eReset) {
      }
      /* (وN17) فك القفل النهائي عن صفحة الطالب — طلب المستر: «صفحة الطالب
         مقفول أمها ليه؟» — الطلاب كانوا بيتقفلوا بره لما الحساب يتربط بجهاز
         قديم (واتساب داخل التطبيق / متصفح تاني / مسح بيانات المتصفح / تليفون
         جديد) ويرجّع 403 «مربوط بجهاز تاني». المسح ده بيتعمل مرة واحدة
         بعلامة siteConfig: كل الحسابات بترجع حرة تفتح من أي جهاز، وسياسة
         الدخول الجديدة (تحت) بقت شافية — الجهاز الجديد بيرتبط تلقائيًا من
         غير أي قفل، مع سجل StudentActivity للمراجعة عند المستر */
      try {
        var flag6 = null;
        try {
          flag6 = await db.siteConfig.findUnique({ where: { key: "device_reset_v6" } });
        } catch (e0x) {
        }
        if (!flag6 || flag6.value !== "1") {
          try {
            await db.student.updateMany({
              data: { deviceId: "", deviceFp: "", deviceTraits: "", creationDeviceId: "", creationDeviceFp: "" }
            });
            try {
              await db.siteConfig.create({ data: { key: "device_reset_v6", value: "1" } });
            } catch (e1x) {
              try {
                await db.siteConfig.update({ where: { key: "device_reset_v6" }, data: { value: "1" } });
              } catch (e2x) {
              }
            }
            console.log("[device-reset-v6] تم فك قفل الجهاز عن كل الحسابات نهائيًا — الدخول بقى شافي من أي جهاز");
          } catch (e3x) {
            console.error("[device-reset-v6] failed:", e3x);
          }
        }
      } catch (eReset6) {
      }
      try {
        var migFlag = null;
        try {
          migFlag = await db.siteConfig.findUnique({ where: { key: "status_active_migration_v1" } });
        } catch (eM0) {
        }
        if (!migFlag || migFlag.value !== "1") {
          var migrated = 0;
          try {
            migrated = await db.$executeRawUnsafe("UPDATE Student SET status = 'approved' WHERE status = 'active'");
          } catch (eM1) {
          }
          try {
            await db.siteConfig.create({ data: { key: "status_active_migration_v1", value: "1" } });
          } catch (eM2) {
            try {
              await db.siteConfig.update({ where: { key: "status_active_migration_v1" }, data: { value: "1" } });
            } catch (eM3) {
            }
          }
          if (migrated > 0) console.log("[status-migration-v1] \u062A\u0645 \u062A\u062D\u0648\u064A\u0644 " + migrated + " \u0637\u0627\u0644\u0628 \u0645\u0646 active \u0625\u0644\u0649 approved \u2014 \u0643\u0644\u0647\u0645 \u0645\u0642\u0628\u0648\u0644\u064A\u0646 \u0632\u064A \u0645\u0627 \u0627\u0644\u0645\u0633\u062A\u0631 \u0639\u0627\u064A\u0632");
        }
      } catch (eMig) {
      }
      /* (و141+و142) توحيد أسماء الصفوف في القاعدة — سبب شكوى المستر: «كان عندي
         طلاب في رابعة وخامسة… حساباتهم اتقفلت… اتمسحوا من صفحة الأدمن» + «خليها
         رابعة ابتدائي وخمسة ابتدائي عشان الفيديوهات والأدوات متسجلة كده —
         بنجي نبحث للصف الرابع الابتدائي بيقول ما فيش».
         الطلاب مش متمسحين — الصف كان متخزن بأشكال قديمة مش متطابقة مع قوائم
         الصفوف. الهيل ده بيحوّل كل الأشكال للاسم الموحد القصير («رابعة
         ابتدائي» / «خمسة ابتدائي») زي ما الفيديوهات والواجبات والكتب متسجلة
         — بعلامة siteConfig مرة واحدة، آيديمبوتنت وآمن: أي قيمة مش متأكد
         منها بتفضل زي ما هي بدون أي تغيير */
      try {
        var gFlag = null;
        try {
          gFlag = await db.siteConfig.findUnique({ where: { key: "grade_canonicalize_v3" } });
        } catch (eG0) {
        }
        if (!gFlag || gFlag.value !== "1") {
          var gFixed = 0;
          /* (و142) التحديث بالـID مش بالقيمة — درس v2: الطالب اللي قيمة صفه
             بايتات UTF-8 بايظة القراءة بترجّعها U+FFFD لكن المطابقة WHERE
             على البايتات الأصلية بتفشل وصفر صفوف بتتحدث — بالـID مفيش
             أي مطابقة نصية فأي قيمة بايظة بتتصحح برضه */
          try {
            var allStudents = await db.student.findMany({ select: { id: true, grade: true } });
            for (var gi = 0; gi < allStudents.length; gi++) {
              var rawGrade = String(allStudents[gi].grade || "");
              if (!rawGrade.trim()) continue;
              var canon = canonicalGrade(rawGrade);
              if (canon && canon !== rawGrade) {
                try {
                  await db.student.update({ where: { id: allStudents[gi].id }, data: { grade: canon } });
                  gFixed++;
                } catch (eG1) {
                }
              }
            }
          } catch (eG2) {
          }
          /* (و142) المحتوى برضه — لو أي فيديو/واجب/امتحان/كتاب اتسجل بالاسم
             الطويل من نسخة قديمة بيرجع للاسم القصير عشان البحث يلاقيه */
          try {
            var longG4 = "الصف الرابع الابتدائي";
            var longG5 = "الصف الخامس الابتدائي";
            var shortG4 = "رابعة ابتدائي";
            var shortG5 = "خمسة ابتدائي";
            var tables = [db.video, db.homework, db.exam, db.book];
            for (var ti = 0; ti < tables.length; ti++) {
              try {
                var t = tables[ti];
                await t.updateMany({ where: { grade: longG4 }, data: { grade: shortG4 } });
                await t.updateMany({ where: { grade: longG5 }, data: { grade: shortG5 } });
              } catch (eT1) {
              }
            }
          } catch (eT0) {
          }
          try {
            await db.siteConfig.create({ data: { key: "grade_canonicalize_v3", value: "1" } });
          } catch (eG3) {
            try {
              await db.siteConfig.update({ where: { key: "grade_canonicalize_v3" }, data: { value: "1" } });
            } catch (eG4) {
            }
          }
          if (gFixed > 0) console.log("[grade-canonicalize-v3] تم توحيد صف " + gFixed + " طالب للأسماء القصيرة زي الفيديوهات والأدوات — حساباتهم والمحتوى بقوا متطابقين");
        }
      } catch (eG) {
      }
    })();
  }
  return schemaReady;
}
function pickDeviceIds(candidates) {
  var uuids = [];
  var dv3 = [];
  var dv2 = [];
  for (var i = 0; i < candidates.length; i++) {
    var c = candidates[i];
    if (!c) continue;
    if (c.indexOf("dev_") === 0) {
      if (uuids.indexOf(c) === -1) uuids.push(c);
    } else if (c.indexOf("dv3_") === 0 || /* (و121) البصمات المستقرة الجديدة dv3g_/dv3s_ بتتحسب عيلة البصمة —
       عشان نفس الجهاز يتعرف عليه حتى لو الكانفس/GPU أو الزوم غيروا
       البصمة الكاملة بعد تحديث المتصفح */
    c.indexOf("dv3g_") === 0 || c.indexOf("dv3s_") === 0) {
      if (dv3.indexOf(c) === -1) dv3.push(c);
    } else if (c.indexOf("dv2_") === 0) {
      if (dv2.indexOf(c) === -1) dv2.push(c);
    }
  }
  return { uuid: uuids[0] || "", fp: dv3[0] || dv2[0] || "", uuids, dv3, dv2 };
}
function parseTraitsJson(s) {
  try {
    if (!s || typeof s !== "string" || s.length < 10 || s.length > 4e3) return null;
    var o = JSON.parse(s);
    if (!o || typeof o !== "object" || Array.isArray(o)) return null;
    return o;
  } catch (e) {
    return null;
  }
}
function dimsPair(t) {
  var a = parseInt(t.sw || "0", 10) || 0;
  var b = parseInt(t.sh || "0", 10) || 0;
  return a < b ? a + "x" + b : b + "x" + a;
}
function traitsMatchSameDevice(stored, fresh) {
  if (!stored || !fresh) return false;
  if (stored.fallback === "1" || fresh.fallback === "1") return false;
  if (dimsPair(stored) !== dimsPair(fresh)) return false;
  var hard = ["platform"];
  for (var i = 0; i < hard.length; i++) {
    if (String(stored[hard[i]] || "") !== String(fresh[hard[i]] || "")) return false;
  }
  var keys = ["ua", "lang", "langs", "cd", "aw", "ah", "cores", "mem", "touch", "tz", "canvas", "webgl"];
  var hit = 0;
  for (var j = 0; j < keys.length; j++) {
    if (String(stored[keys[j]] || "") === String(fresh[keys[j]] || "")) hit++;
  }
  return hit / keys.length >= 0.55;
}
var LEGACY_IDS = ["null", "undefined", "dev_null", "none", ""];
function cleanId(v) {
  var s = String(v || "").trim();
  return LEGACY_IDS.indexOf(s) !== -1 ? "" : s;
}
var DEVICE_TYPES = ["mobile", "tablet", "computer"];
function pickDeviceType(v) {
  return typeof v === "string" && DEVICE_TYPES.indexOf(v) !== -1 ? v : "";
}
function safeStudentOut(s) {
  if (!s) return s;
  return {
    id: s.id,
    name: s.name,
    phone: s.phone,
    grade: s.grade,
    status: s.status,
    parentName: s.parentName || "",
    parentPhone: s.parentPhone || "",
    isPaidAccess: !!s.isPaidAccess,
    loginCount: s.loginCount || 0,
    lastLogin: s.lastLogin || null,
    deviceType: s.deviceType || "",
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    watchedVideoCount: 0,
    _count: s._count
  };
}
export async function GET(request) {
  try {
    await ensureStudentSchema();
    var searchParams = new URL(request.url).searchParams;
    var phone = searchParams.get("phone");
    var grade = searchParams.get("grade");
    var status = searchParams.get("status");
    var keyword = searchParams.get("keyword");
    var page = parseInt(searchParams.get("page") || "1");
    var pageSize = parseInt(searchParams.get("pageSize") || "20");
    if (phone) {
      /* التحصين v2: تسجيل دخول الطالب = راوت حساس — 10 محاولات/دقيقة
         لكل IP ولكل رقم، والمحاولة 11 بترجّع 429 من غير ما تلمس الداتا */
      var loginBlocked = rateLimitRequest(request, {
        key: "stu-login:ip:" + clientIp(request),
        limit: 10,
        message: "محاولات دخول كتير أوي — استنى دقيقة وجرّب تاني"
      });
      if (loginBlocked) return loginBlocked;
      var password = searchParams.get("password") || "";
      var candidates = [];
      try {
        var rawIds = JSON.parse(searchParams.get("deviceIds") || "[]");
        if (Array.isArray(rawIds)) {
          for (var ci = 0; ci < rawIds.length; ci++) {
            if (typeof rawIds[ci] === "string" && rawIds[ci] && candidates.indexOf(rawIds[ci]) === -1) candidates.push(rawIds[ci]);
          }
        }
      } catch (e) {
      }
      var deviceIdParam = searchParams.get("deviceId") || "";
      if (deviceIdParam && candidates.indexOf(deviceIdParam) === -1) candidates.unshift(deviceIdParam);
      var current = pickDeviceIds(candidates);
      var normLoginPhone = function(v) {
        var t = String(v || "");
        t = t.replace(/[٠-٩]/g, function(d) {
          return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d));
        });
        t = t.replace(/[۰-۹]/g, function(d) {
          return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d));
        });
        var digits = t.replace(/[^0-9]/g, "");
        if (digits.length === 12 && digits.indexOf("20") === 0) digits = "0" + digits.slice(2);
        else if (digits.length > 11) digits = digits.slice(digits.length - 11);
        else if (digits.length === 10 && digits.indexOf("1") === 0) digits = "0" + digits;
        return digits;
      };
      var phoneVariants = [phone];
      var phoneNorm = normLoginPhone(phone);
      if (phoneNorm && phoneVariants.indexOf(phoneNorm) === -1) phoneVariants.push(phoneNorm);
      if (phoneNorm.length === 11 && phoneNorm.indexOf("0") === 0) {
        var phoneIntl = "20" + phoneNorm.slice(1);
        if (phoneVariants.indexOf(phoneIntl) === -1) phoneVariants.push(phoneIntl);
      }
      var noStore = { "Cache-Control": "no-store" };
      try {
        var student = null;
        var findByPhone = function(p) {
          return safeWrite(function() {
            return db.student.findFirst({
              where: { phone: p },
              include: { _count: { select: { activities: true } } }
            });
          });
        };
        try {
          student = await findByPhone(phoneVariants[0]);
          if (!student) {
            for (var pvi = 1; pvi < phoneVariants.length; pvi++) {
              student = await findByPhone(phoneVariants[pvi]);
              if (student) break;
            }
          }
        } catch (qErr) {
          await ensureStudentSchema();
          student = await findByPhone(phoneVariants[0]);
          if (!student) {
            for (var pvj = 1; pvj < phoneVariants.length; pvj++) {
              student = await findByPhone(phoneVariants[pvj]);
              if (student) break;
            }
          }
        }
        if (!student) {
          /* (و140) قفل تصاعدي — الرقم الغلط كمان بيعدّ ضمن المحاولات */
          try {
            var lockNF = await checkLock(phoneNorm);
            if (lockNF.locked) {
              return NextResponse.json({ students: [], total: 0, page: 1, pageSize: 1, totalPages: 0, reason: "wrong_password", error: lockMessage(lockNF) }, { status: 429, headers: noStore });
            }
            var nf = await recordLoginFail(phoneNorm);
            if (nf.lockedNow) {
              return NextResponse.json({ students: [], total: 0, page: 1, pageSize: 1, totalPages: 0, reason: "wrong_password", error: nf.message }, { status: 429, headers: noStore });
            }
          } catch (eLNF) {
          }
          /* التحصين v2: الرد بقى 403 Forbidden — مفيش أي بيانات،
             ومن غير حقل error عشان بوابة ولي الأمر في الواجهة تشتغل زي ما هي */
          return NextResponse.json({ students: [], total: 0, page: 1, pageSize: 1, totalPages: 0, reason: "not_found" }, { status: 403, headers: noStore });
        }
        var loginBlockedAcc = rateLimitRequest(request, {
          key: "stu-login:acc:" + normLoginPhone(phone),
          limit: 10,
          message: "محاولات دخول كتير أوي على الرقم ده — استنى دقيقة وجرّب تاني"
        });
        if (loginBlockedAcc) return loginBlockedAcc;
        /* (و140) قفل تصاعدي للرقم ده — 5 غلطات = 5 دقايق ثم 20 ثم 80... */
        try {
          var lockAcc = await checkLock(phoneNorm);
          if (lockAcc.locked) {
            return NextResponse.json({ students: [], total: 0, page: 1, pageSize: 1, totalPages: 0, reason: "wrong_password", error: lockMessage(lockAcc) }, { status: 429, headers: noStore });
          }
        } catch (eLA) {
        }
        var normPwd = function(v) {
          var t = String(v || "");
          t = t.replace(/[٠-٩]/g, function(d) {
            return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d));
          });
          t = t.replace(/[۰-۹]/g, function(d) {
            return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d));
          });
          return t.replace(/\s+/g, "").trim().toLowerCase();
        };
        /* التحصين v2: مقارنة bcrypt-aware — لو المخزّن نص عادي بيتقارن
           مطبّع وبيترقّى لبكريبت فورًا بعد أول دخول ناجح */
        var storedPw = String(student.password || "");
        var pwOk = passwordMatches(storedPw, password);
        if (!password || !pwOk) {
          /* (و140) غلطة الكلمة بتتعدّ في القفل التصاعدي */
          try {
            var fAcc = await recordLoginFail(phoneNorm);
            if (fAcc.lockedNow) {
              return NextResponse.json({ students: [], total: 0, page: 1, pageSize: 1, totalPages: 0, reason: "wrong_password", error: fAcc.message }, { status: 429, headers: noStore });
            }
          } catch (eLF) {
          }
          return NextResponse.json({ students: [], total: 0, page: 1, pageSize: 1, totalPages: 0, reason: "wrong_password" }, { status: 403, headers: noStore });
        }
        /* (و149 التحصين) اتشالت «الترقية لبكريبت بعد أول دخول» — هي كانت اللي
           بتحوّل كلمات سر الطلاب لحاشات bcrypt بتظهر كده في لوحة التحكم
           (الصورة اللي بعتها المستر) وتخلي كلمة السر مش مقروءة. الدخول
           نفسه بيفضل bcrypt-aware للحاشات القديمة الموجودة أصلًا.
           (و156 خزنة كلمات السر) اللي عنده حاش bcrypt من النسخة القديمة:
           أول دخول صح بنمسك النص الصريح من دخوله وبنسجّله متشفّر AES —
           كلمة السر بتظهر للمستر في اللوحة أوتوماتيك من غير أي خطوة يدوية. */
        try {
          if (!String(student.passwordEnc || "")) {
            var vaultPlain = looksHashed(String(student.password || ""))
              ? storePassword(password)
              : String(student.password || "");
            if (vaultPlain) {
              var vaultEnc = await encPw(vaultPlain);
              if (vaultEnc) {
                await db.student.update({ where: { id: student.id }, data: { passwordEnc: vaultEnc } });
                student.passwordEnc = vaultEnc;
              }
            }
          }
        } catch (eVault) {
        }
        /* (و140) الدخول الصح بيمسح القفل — والخزنة و156 بتمسك النص الصريح فوق */
        try {
          recordLoginSuccess(phoneNorm);
        } catch (eLS) {
        }
        var st = student.status;
        if (st === "rejected" || st === "refused") {
          return NextResponse.json(
            { students: [], deviceBlocked: false, error: "\u26D4 \u062D\u0633\u0627\u0628\u0643 \u0627\u062A\u0631\u0641\u0636 \u0645\u0646 \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0644\u0648 \u0639\u0646\u062F\u0643 \u0627\u0633\u062A\u0641\u0633\u0627\u0631 \u0643\u0644\u0645 \u0627\u0644\u0645\u0633\u062A\u0631 \u0648\u0647\u0648 \u0627\u0644\u0644\u064A \u064A\u0642\u062F\u0631 \u064A\u0631\u062C\u0651\u0639 \u062D\u0633\u0627\u0628\u0643 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645" },
            { status: 403 }
          );
        }
        if (st === "banned") {
          return NextResponse.json(
            { students: [], deviceBlocked: false, banned: true, error: "\u26D4 \u0627\u062A\u0642\u0641\u0644 \u0627\u0644\u062D\u0633\u0627\u0628 \u062F\u0647 \u0645\u0646 \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0641\u062A\u062D \u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0645\u0637\u0648\u0651\u0631 \u0628\u0639\u062F \u0627\u0644\u062A\u062D\u0630\u064A\u0631. \u0643\u0644\u0645 \u0627\u0644\u0645\u0633\u062A\u0631 \u0639\u0634\u0627\u0646 \u064A\u0631\u0627\u062C\u0639 \u0627\u0644\u062D\u0627\u0644\u0629 \u0648\u0647\u0648 \u0627\u0644\u0644\u064A \u064A\u0642\u062F\u0631 \u064A\u0641\u062A\u062D\u0647 \u062A\u0627\u0646\u064A" },
            { status: 403 }
          );
        }
        var allowAll = !!student.allowAllDevices;
        if (!allowAll) {
          var storedId = cleanId(student.deviceId);
          var storedFp = cleanId(student.deviceFp);
          if (!storedId) storedId = cleanId(student.creationDeviceId);
          if (!storedFp) storedFp = cleanId(student.creationDeviceFp);
          var freshTraits = parseTraitsJson(searchParams.get("deviceTraits") || "");
          var freshTraitsStr = freshTraits ? JSON.stringify(freshTraits) : "";
          var storedTraits = parseTraitsJson(student.deviceTraits || "");
          var inDeviceType = pickDeviceType(searchParams.get("deviceType"));
          var uuidOk = !!storedId && storedId.indexOf("dev_") === 0 && current.uuids.indexOf(storedId) !== -1;
          var fpOk = !uuidOk && !!storedFp && current.dv3.concat(current.dv2).indexOf(storedFp) !== -1;
          var traitsOk = !uuidOk && !fpOk && traitsMatchSameDevice(storedTraits, freshTraits);
          if (!storedId && !storedFp) {
            var bindId = current.uuid || "";
            var bindFp = current.fp || "";
            if (bindId || bindFp) {
              try {
                await db.student.update({
                  where: { id: student.id },
                  data: {
                    deviceId: bindId,
                    deviceFp: bindFp,
                    creationDeviceId: bindId,
                    creationDeviceFp: bindFp,
                    deviceTraits: freshTraitsStr,
                    deviceType: inDeviceType || student.deviceType || ""
                  }
                });
                student.deviceId = bindId;
                student.deviceFp = bindFp;
                try {
                  await db.studentActivity.create({
                    data: { studentId: student.id, action: "device_bound", details: "\u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u0628\u0642\u0649 \u062C\u0647\u0627\u0632 \u0627\u0644\u062D\u0633\u0627\u0628 \u2014 \u0623\u0648\u0644 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 (\u0646\u0648\u0639 \u0627\u0644\u062C\u0647\u0627\u0632: " + (inDeviceType || "\u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641") + ")" }
                  });
                } catch (aErr) {
                }
              } catch (bErr) {
                console.error("Device bind error:", bErr);
              }
            }
          } else if (!uuidOk && !fpOk && !traitsOk) {
            /* (وN17) فك قفل الجهاز نهائيًا بطلب المستر — «صفحة الطالب مقفول
               أمها ليه؟» — تغيير الجهاز (تليفون جديد / متصفح تاني / واتساب
               داخل التطبيق / مسح بيانات المتصفح) ما بيقفلش الحساب تاني:
               الحساب بيرتبط نفسه بالجهاز الجديد والدخول بيكمل عادي، وكل
               تغيير بيتسجل في StudentActivity عشان المستر يقدر يراجع أي
               مشاركة حسابات من لوحة التحكم من غير ما نمنع أي طالب */
            try {
              var swId = current.uuid || "";
              var swFp = current.fp || "";
              await db.student.update({
                where: { id: student.id },
                data: {
                  deviceId: swId,
                  deviceFp: swFp,
                  creationDeviceId: swId,
                  creationDeviceFp: swFp,
                  deviceTraits: freshTraitsStr || student.deviceTraits || "",
                  deviceType: inDeviceType || student.deviceType || ""
                }
              });
              student.deviceId = swId;
              student.deviceFp = swFp;
            } catch (swErr) {
              console.error("Device self-heal rebind error:", swErr);
            }
            try {
              var swCount = await db.studentActivity.count({
                where: { studentId: student.id, action: "device_switched", createdAt: { gte: new Date(Date.now() - 60 * 60 * 1e3) } }
              });
              if (swCount < 10) {
                await db.studentActivity.create({
                  data: {
                    studentId: student.id,
                    action: "device_switched",
                    details: "\u062F\u062E\u0644 \u0645\u0646 \u062C\u0647\u0627\u0632 \u062C\u062F\u064A\u062F \u0648\u0627\u062A\u0631\u0628\u0637 \u0628\u064A\u0647 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 \u2014 \u0646\u0648\u0639 \u0627\u0644\u062C\u0647\u0627\u0632: " + (inDeviceType || "\u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641")
                  }
                });
              }
            } catch (bErr2) {
            }
          } else {
            var needUpdate = false;
            var upd = {};
            if ((uuidOk || fpOk || traitsOk) && current.uuid && current.uuid !== storedId) {
              upd.deviceId = current.uuid;
              upd.creationDeviceId = current.uuid;
              needUpdate = true;
            }
            if (current.fp && current.fp !== (student.deviceFp || "")) {
              upd.deviceFp = current.fp;
              upd.creationDeviceFp = current.fp;
              needUpdate = true;
            }
            if (freshTraitsStr && freshTraitsStr !== (student.deviceTraits || "")) {
              if (traitsOk || uuidOk || fpOk) {
                upd.deviceTraits = freshTraitsStr;
                needUpdate = true;
              }
            }
            if (traitsOk && !uuidOk && !fpOk) {
              try {
                await db.studentActivity.create({
                  data: { studentId: student.id, action: "device_selfheal", details: "\u0627\u062A\u0639\u0631\u0641\u0646\u0627 \u0639\u0644\u0649 \u0646\u0641\u0633 \u0627\u0644\u062C\u0647\u0627\u0632 \u0628\u0645\u0637\u0627\u0628\u0642\u0629 \u0627\u0644\u0645\u0643\u0648\u0651\u0646\u0627\u062A \u0628\u0639\u062F \u062A\u063A\u064A\u0651\u0631 \u0627\u0644\u0647\u0648\u064A\u0629/\u0627\u0644\u0628\u0635\u0645\u0629 (\u0645\u0633\u062D \u0628\u064A\u0627\u0646\u0627\u062A \u0623\u0648 \u062A\u062D\u062F\u064A\u062B \u0645\u062A\u0635\u0641\u062D) \u2014 \u0648\u0627\u062A\u062C\u062F\u062F \u0627\u0644\u0631\u0628\u0637 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 (\u0646\u0648\u0639 \u0627\u0644\u062C\u0647\u0627\u0632: " + (inDeviceType || "\u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641") + ")" }
                });
              } catch (shErr) {
              }
            }
            if (inDeviceType && !student.deviceType) {
              upd.deviceType = inDeviceType;
              needUpdate = true;
            }
            if (needUpdate) {
              try {
                await db.student.update({ where: { id: student.id }, data: upd });
                if (upd.deviceId) student.deviceId = upd.deviceId;
                if (upd.deviceFp) student.deviceFp = upd.deviceFp;
              } catch (uErr) {
                console.error("Device refresh error:", uErr);
              }
            }
          }
        }
        /* (و152) جلسة الطالب الموقعة: الدخول الناجح بيزرع كوكي HttpOnly
           موقّع على السيرفر — هي هي الإثبات الرسمي للملكية في كل النداءات
           دي بتاعت بيانات الطالب، فمش هيتقالك «غير مصرح» تاني */
        var res = NextResponse.json({ students: [safeStudentOut(student)], total: 1, page: 1, pageSize: 1, totalPages: 1 }, { headers: noStore });
        try {
          var sSecret = await getStudentSessionSecret();
          var sToken = createStudentToken(student.id, sSecret);
          var opts = studentCookieOptions(String(request.headers.get("x-forwarded-proto") || "").indexOf("https") !== -1);
          res.cookies.set({
            name: STUDENT_COOKIE,
            value: sToken,
            httpOnly: true,
            sameSite: "lax",
            secure: !!opts.secure,
            path: "/",
            maxAge: 90 * 24 * 60 * 60
          });
        } catch (eSess) {
        }
        return res;
      } catch (loginErr) {
        console.error("Student login error:", loginErr);
        return NextResponse.json(
          { students: [], total: 0, page: 1, pageSize: 1, totalPages: 0, error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" },
          { status: 500, headers: noStore }
        );
      }
    }
    var listAdmin = await verifyAdminRequest();
    if (!listAdmin) {
      return NextResponse.json(
        { error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0627\u0644\u0623\u062F\u0645\u0646 \u0645\u0637\u0644\u0648\u0628" },
        { status: 401 }
      );
    }
    var where = {};
    /* (و141) الفلتر بيتوحّد برضه — أي شكل مكتوب بيتحوّل للاسم الموحد قبل المطابقة */
    if (grade) where.grade = canonicalGrade(grade);
    if (status) where.status = status;
    else where.status = { notIn: ["rejected", "refused"] };
    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { phone: { contains: keyword } }
      ];
    }
    var [students, total] = await Promise.all([
      db.student.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { _count: { select: { activities: true } } }
      }),
      db.student.count({ where })
    ]);
    var allStudentIds = students.map(function(s) {
      return s.id;
    });
    var watchedVideos = allStudentIds.length > 0 ? await db.studentActivity.groupBy({
      by: ["studentId"],
      where: { studentId: { in: allStudentIds }, action: "watched_video" },
      _count: { id: true }
    }) : [];
    var watchMap = {};
    for (var w = 0; w < watchedVideos.length; w++) {
      watchMap[watchedVideos[w].studentId] = watchedVideos[w]._count.id;
    }
    var blockMap = {};
    if (allStudentIds.length > 0) {
      try {
        var recentBlocks = await db.studentActivity.findMany({
          where: { studentId: { in: allStudentIds }, action: "device_blocked" },
          orderBy: { createdAt: "desc" },
          take: 300
        });
        for (var bi = 0; bi < recentBlocks.length; bi++) {
          var bStu = recentBlocks[bi].studentId;
          if (!blockMap[bStu]) blockMap[bStu] = { details: recentBlocks[bi].details || "", createdAt: recentBlocks[bi].createdAt };
        }
      } catch (bkErr) {
      }
    }
    /* (و156 خزنة كلمات السر) اللوحة بتعرض كلمة السر الصريحة بس للوجة الأدمن:
       الفك بيحصل هنا سيرفريًا بعد ما جلسة الأدمن اتأكدت — والعمود المشفّر
       عمره ما بيطلع في الرد عشان مايتلقطش من أي طرف تاني */
    var studentsWithStats = await Promise.all(students.map(async function(s) {
      var base = { ...s, watchedVideoCount: watchMap[s.id] || 0, lastDeviceBlock: blockMap[s.id] || null };
      var pwOut = await adminPasswordOut(s);
      base.password = pwOut.password;
      base.passwordIsHashed = pwOut.passwordIsHashed;
      delete base.passwordEnc;
      return base;
    }));
    return NextResponse.json({
      students: studentsWithStats,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    });
  } catch (error) {
    console.error("Students fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch students" }, { status: 500 });
  }
}
export async function POST(request) {
  try {
    await ensureStudentSchema();
    var body = await request.json();
    var name = body.name || "";
    var phone = body.phone || "";
    /* (و141) صف الطالب بيتوحّد للاسم الموحد من أول لحظة تسجيله */
    var grade = canonicalGrade(String(body.grade || "").trim());
    /* التحصين v3 (mass-assignment): الحالة بتتقرر من إعدادات المنصة على
       السيرفر بس — أي status مجايي من العميل بيتاهمل تمامًا، عشان
       مفيش حد يقدر يعمل حساب معتمد من عنده */
    var status = "";
    var autoApproved = false;
    try {
      var autoRows = await db.$queryRawUnsafe("SELECT value FROM SiteConfig WHERE key = 'student_auto_approve' LIMIT 1");
      var autoOn = !(autoRows && autoRows.length && String(autoRows[0] && autoRows[0].value) === "0");
      status = autoOn ? "approved" : "pending";
    } catch (eCfg) {
      status = "approved";
    }
    autoApproved = status === "approved";
    var parentName = body.parentName || body.fatherName || "";
    var parentPhone = body.parentPhone || body.motherPhone || "";
    var password = body.password || "";
    var rawDeviceId = typeof body.deviceId === "string" ? body.deviceId : "";
    var deviceId = ["null", "undefined", "dev_null", "none"].indexOf(rawDeviceId) !== -1 ? "" : rawDeviceId;
    var deviceFp = "";
    var deviceTraits = typeof body.deviceTraits === "string" && body.deviceTraits.length <= 4e3 ? body.deviceTraits : "";
    var deviceType = pickDeviceType(body.deviceType);
    var creationDeviceId = deviceId.indexOf("dev_") === 0 ? deviceId : "";
    var creationDeviceFp = "";
    if (Array.isArray(body.deviceIds)) {
      for (var di = 0; di < body.deviceIds.length; di++) {
        var cand = body.deviceIds[di];
        if (typeof cand !== "string" || !cand || ["null", "undefined", "dev_null", "none"].indexOf(cand) !== -1) continue;
        if (!deviceId && cand.indexOf("dev_") === 0) deviceId = cand;
        if (!deviceFp && (cand.indexOf("dv3_") === 0 || cand.indexOf("dv2_") === 0)) deviceFp = cand;
        if (!creationDeviceId && cand.indexOf("dev_") === 0) creationDeviceId = cand;
        if (!creationDeviceFp && (cand.indexOf("dv3_") === 0 || cand.indexOf("dv2_") === 0)) creationDeviceFp = cand;
      }
    }
    if (!deviceId && deviceFp) deviceId = deviceFp;
    if (!name || !phone || !grade) {
      return NextResponse.json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0648\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0648\u0627\u0644\u0635\u0641 \u0645\u0637\u0644\u0648\u0628\u064A\u0646" }, { status: 400 });
    }
    try {
      var dup = await db.student.findFirst({ where: { phone }, select: { id: true, status: true } });
      if (dup) {
        var dupSt = String(dup.status || "");
        if (dupSt === "rejected" || dupSt === "refused") {
          return NextResponse.json(
            { error: "\u274C Your account has been rejected from the platform. If you have any questions, contact the teacher" },
            { status: 403 }
          );
        }
        return NextResponse.json(
          { error: "\u26A0\uFE0F \u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u0645\u062A\u0633\u062C\u0644 \u0642\u0628\u0644 \u0643\u062F\u0647 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0644\u0648 \u0627\u0644\u062D\u0633\u0627\u0628 \u062F\u0647 \u0628\u062A\u0627\u0639\u0643 \u0627\u0639\u0645\u0644 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0639\u0627\u062F\u064A \u0628\u0627\u0644\u0631\u0642\u0645 \u0648\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631\u060C \u0648\u0644\u0648 \u0646\u0633\u064A\u062A \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 \u0623\u0648 \u0642\u0627\u0628\u0644\u062A\u0643 \u0623\u064A \u0645\u0634\u0643\u0644\u0629 \u0627\u0643\u062A\u0628\u0647\u0627 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u064A" },
          { status: 409 }
        );
      }
    } catch (dupErr) {
      console.error("Duplicate phone pre-check error:", dupErr);
    }
    var student = null;
    try {
      student = await db.student.create({
        data: {
          name,
          phone,
          grade,
          status,
          parentName,
          parentPhone,
          /* (و156 خزنة كلمات السر) التخزين الآمن الجديد: حاش bcrypt للمقارنة
             + نسخة AES للعرض للأدمن بس — القاعدة ما فيها نص صريح أبدًا،
             واللوحة بتعرض الكلمة زي ما الطالب كتبها بالظبط */
          password: hashPassword(password),
          passwordEnc: await encPw(storePassword(password)),
          deviceId,
          deviceFp,
          deviceTraits,
          deviceType,
          creationDeviceId,
          creationDeviceFp
        }
      });
    } catch (cErr) {
      var cMsg = String(cErr && (cErr.message || "") || "");
      if (cErr && cErr.code === "P2002" || cMsg.indexOf("UNIQUE constraint failed: Student.phone") !== -1) {
        return NextResponse.json(
          { error: "\u26A0\uFE0F \u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u0645\u062A\u0633\u062C\u0644 \u0642\u0628\u0644 \u0643\u062F\u0647 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0644\u0648 \u0627\u0644\u062D\u0633\u0627\u0628 \u062F\u0647 \u0628\u062A\u0627\u0639\u0643 \u0627\u0639\u0645\u0644 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0639\u0627\u062F\u064A \u0628\u0627\u0644\u0631\u0642\u0645 \u0648\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631\u060C \u0648\u0644\u0648 \u0646\u0633\u064A\u062A \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 \u0623\u0648 \u0642\u0627\u0628\u0644\u062A\u0643 \u0623\u064A \u0645\u0634\u0643\u0644\u0629 \u0627\u0643\u062A\u0628\u0647\u0627 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u064A" },
          { status: 409 }
        );
      }
      throw cErr;
    }
    try {
      await db.studentActivity.create({
        data: { studentId: student.id, action: "registered", details: "Registered as " + grade + (autoApproved ? " \u2014 \u0642\u0628\u0648\u0644 \u062A\u0644\u0642\u0627\u0626\u064A \u0641\u0648\u0631\u064A" : " \u2014 \u0641\u064A \u0627\u0646\u062A\u0638\u0627\u0631 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629") }
      });
    } catch (_) {
    }
    fetch((process.env.NEXT_PUBLIC_BASE_URL || "") + "/api/notify-admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentName: name, studentPhone: phone, studentGrade: grade, parentName, parentPhone })
    }).catch(function() {
    });
    return NextResponse.json({ message: "Student created", student: safeStudentOut(student) }, { status: 201 });
  } catch (error) {
    console.error("Student create error:", error);
    return NextResponse.json({ error: "Failed to create student: " + (error.message || "Unknown error") }, { status: 500 });
  }
}
