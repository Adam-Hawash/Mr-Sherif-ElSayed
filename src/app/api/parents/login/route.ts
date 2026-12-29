import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
import { passwordMatches } from "@/lib/student-auth";
import { checkLock, recordLoginFail, recordLoginSuccess, lockMessage } from "@/lib/login-lockout";
import { encPw } from "@/lib/password-vault";
var parentDdlDone = null;
function ensureParentTable() {
  if (!parentDdlDone) {
    parentDdlDone = (async function() {
      try {
        await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS Parent (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL UNIQUE, password TEXT NOT NULL DEFAULT '', studentId TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
        try {
          await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_parent_student ON Parent(studentId)");
        } catch (e) {
        }
      } catch (e) {
        parentDdlDone = null;
      }
    })();
  }
  return parentDdlDone;
}
export async function POST(request) {
  try {
    /* التحصين v2: دخول ولي الأمر — 10 محاولات/دقيقة لكل IP ولكل رقم */
    var parBlocked = rateLimitRequest(request, {
      key: "parent-login:ip:" + clientIp(request),
      limit: 10,
      message: "محاولات دخول كتير أوي — استنى دقيقة وجرّب تاني"
    });
    if (parBlocked) return parBlocked;
    var body = null;
    try {
      body = await request.json();
    } catch (e) {
      body = null;
    }
    var phone = body ? String(body.phone || "").trim() : "";
    var password = body ? String(body.password || "") : "";
    var normPhone = function(v) {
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
    var phoneNorm = normPhone(phone);
    if (!phoneNorm || !password) {
      return NextResponse.json({ error: "\u0627\u0643\u062A\u0628 \u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0643 \u0648\u0628\u0627\u0633\u0648\u0631\u062F\u0643" }, { status: 400 });
    }
    try {
      await ensureParentTable();
    } catch (eDdl) {
    }
    var parent = null;
    try {
      parent = await safeWrite(function() {
        return db.parent.findFirst({ where: { phone: phoneNorm } });
      });
    } catch (e1) {
      try {
        parent = await db.parent.findFirst({ where: { phone: phoneNorm } });
      } catch (e2) {
      }
    }
    /* (و140) قفل تصاعدي لولي الأمر — 5 غلطات = 5 دقايق ثم 20 ثم 80... */
    try {
      var lockPar = await checkLock(phoneNorm);
      if (lockPar.locked) {
        return NextResponse.json({ error: lockMessage(lockPar) }, { status: 429 });
      }
    } catch (eLP) {
    }
    /* التحصين v2: مقارنة bcrypt-aware + ترقية فورية بعد أول نجاح */
    /* التحصين v2: مقارنة bcrypt-aware — الحاشات القديمة بتتنفّع زي ما هي.
       (و149 التحصين) اتشالت «الترقية للتشفير بعد أول دخول» — كانت بتحوّل
       كلمة السر لحاش مش مقروء في لوحة الأدمن */
    if (!parent || !passwordMatches(parent.password, password)) {
      try {
        var fPar = await recordLoginFail(phoneNorm);
        if (fPar.lockedNow) {
          return NextResponse.json({ error: fPar.message }, { status: 429 });
        }
      } catch (eLF) {
      }
      return NextResponse.json({ error: "\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0623\u0648 \u0627\u0644\u0631\u0642\u0645 \u0628\u062A\u0627\u0639\u0643 \u063A\u0644\u0637" }, { status: 401 });
    }
    try {
      recordLoginSuccess(phoneNorm);
    } catch (eLS) {
    }
    /* (و140) ضمان نسخة الخزنة المشفّرة لولي الأمر — بكلمة السر الصريحة
       اللي دخل بيها لو الحاش قديم نص صريح (زي فلسفة و156) */
    try {
      if (!/^[^.]\$2[aby]\$/.test(String(parent.password || "")) && !/^\$2[aby]\$/.test(String(parent.password || ""))) {
        var pwEncPar = await encPw(password);
        if (pwEncPar && !String(parent.passwordEnc || "")) {
          await safeWrite(function() {
            return db.parent.update({ where: { id: parent.id }, data: { passwordEnc: pwEncPar } });
          });
        }
      }
    } catch (eVE) {
    }
    var student = null;
    try {
      student = await db.student.findUnique({ where: { id: parent.studentId } });
    } catch (sErr) {
    }
    return NextResponse.json({
      success: true,
      parent: {
        id: parent.id,
        name: parent.name,
        phone: parent.phone,
        studentId: parent.studentId,
        student: student ? { id: student.id, name: student.name, grade: student.grade, status: student.status, isPaidAccess: !!student.isPaidAccess } : null
      }
    });
  } catch (err) {
    console.error("Parent login error:", err);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" }, { status: 500 });
  }
}
