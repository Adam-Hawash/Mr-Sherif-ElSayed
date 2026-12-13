import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
export const runtime = "nodejs";
var strikeLog = {};
var auditTableChecked = false;
var banTableChecked = false;
async function ensureAuditLog() {
  if (auditTableChecked) return;
  auditTableChecked = true;
  try {
    await db.$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS AuditLog (id TEXT PRIMARY KEY, actor TEXT DEFAULT '', actorId TEXT DEFAULT '', action TEXT DEFAULT '', target TEXT DEFAULT '', ip TEXT DEFAULT '', details TEXT DEFAULT '', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    );
  } catch (e) {
  }
}
async function ensureDeviceBanTable() {
  if (banTableChecked) return;
  banTableChecked = true;
  try {
    await db.$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS DeviceBan (id TEXT PRIMARY KEY, deviceId TEXT DEFAULT '', deviceFp TEXT DEFAULT '', reason TEXT DEFAULT '', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    );
  } catch (e) {
  }
}
async function insertDeviceBan(identity, reason) {
  var idv = String(identity || "").slice(0, 160);
  if (!idv) return;
  try {
    var exists = await db.$queryRawUnsafe(
      "SELECT id FROM DeviceBan WHERE deviceId = ? OR deviceFp = ? LIMIT 1",
      idv,
      idv
    );
    if (exists && exists.length) return;
    await db.$executeRawUnsafe(
      "INSERT INTO DeviceBan (id, deviceId, deviceFp, reason, createdAt) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)",
      require("node:crypto").randomBytes(16).toString("hex"),
      idv,
      idv,
      String(reason || "devtools").slice(0, 60)
    );
  } catch (e) {
  }
}
function clientIp(request) {
  try {
    var xf = request.headers.get("x-forwarded-for") || "";
    if (xf) return String(xf.split(",")[0] || "").trim() || "local";
  } catch (e) {
  }
  return "local";
}
function rateLimited(ip) {
  var now = Date.now();
  var arr = (strikeLog[ip] || []).filter(function(t) {
    return now - t < 6e4;
  });
  if (arr.length >= 6) {
    strikeLog[ip] = arr;
    return true;
  }
  arr.push(now);
  strikeLog[ip] = arr;
  return false;
}
export async function POST(request) {
  try {
    /* جلسة أدمن موقعة = جهاز المستر — ما بيتسجل عليه أي بلاغ ولا حظر:
       العدّاد بيظهر له زي الكل بس المخالفة مسامحة داخل الجلسة */
    try {
      var adm = await verifyAdminRequest();
      if (adm) return NextResponse.json({ ok: true, admin: true });
    } catch (eAdm) {}
    await ensureAuditLog();
    var ip = clientIp(request);
    if (rateLimited(ip)) {
      return NextResponse.json({ ok: false, error: "\u0637\u0644\u0628\u0627\u062A \u0643\u062B\u064A\u0631\u0629" }, { status: 429 });
    }
    var body = {};
    try {
      body = await request.json();
    } catch (e) {
      body = {};
    }
    var studentId = String(body.studentId || "");
    var offense = Number(body.offense || 0);
    var sentPre = [];
    try {
      if (body.deviceId) sentPre.push(String(body.deviceId));
      if (Array.isArray(body.candidates)) {
        for (var i0 = 0; i0 < body.candidates.length; i0++) {
          if (body.candidates[i0]) sentPre.push(String(body.candidates[i0]));
        }
      }
    } catch (ePre) {
    }
    sentPre = sentPre.filter(function (x, idx) {
      return x && sentPre.indexOf(x) === idx;
    });
    /* المخالفة التانية = حظر الجهاز على السيرفر في كل الأحوال — بالطالب
       أو من غيره (الشاشة السودة الدائمة مش محتاجة حساب) */
    if (offense === 2 && sentPre.length) {
      await ensureDeviceBanTable();
      for (var d0 = 0; d0 < sentPre.length; d0++) {
        await insertDeviceBan(sentPre[d0], "devtools");
      }
    }
    if (!studentId || studentId.indexOf("temp-") === 0) {
      return NextResponse.json({ ok: true, deleted: false });
    }
    var student = null;
    try {
      student = await db.student.findUnique({ where: { id: studentId } });
    } catch (e) {
      student = null;
    }
    if (!student) return NextResponse.json({ ok: true, deleted: false });
    var sent = sentPre;
    var owned = [student.deviceId, student.deviceFp, student.creationDeviceId, student.creationDeviceFp].filter(Boolean).map(function(x) {
      return String(x);
    });
    var deviceMatch = false;
    for (var s2 = 0; s2 < sent.length; s2++) {
      if (sent[s2] && owned.indexOf(sent[s2]) !== -1) {
        deviceMatch = true;
        break;
      }
    }
    try {
      await db.$executeRawUnsafe(
        "INSERT INTO AuditLog (id, actor, actorId, action, target, ip, details, createdAt) VALUES (?, 'guard', ?, ?, '', ?, ?, CURRENT_TIMESTAMP)",
        require("node:crypto").randomBytes(16).toString("hex"),
        String(studentId).slice(0, 64),
        offense === 2 ? "devtools_second_strike" : "devtools_first_strike",
        ip.slice(0, 60),
        ("name=" + String(student.name || "").slice(0, 60)).slice(0, 500)
      );
    } catch (eA) {
    }
    if (offense !== 2) {
      return NextResponse.json({ ok: true, deleted: false, warned: true });
    }
    if (!deviceMatch) {
      try {
        await db.$executeRawUnsafe(
          "UPDATE Student SET mustResetPassword = 1, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
          studentId
        );
      } catch (e) {
      }
      return NextResponse.json({ ok: true, deleted: false, reason: "device-mismatch" });
    }
    try {
      await db.$executeRawUnsafe(
        "UPDATE Student SET status = 'banned', mustResetPassword = 1, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
        studentId
      );
    } catch (e) {
    }
    /* حظر الجهاز نفسه على السيرفر — الشاشة السودة الدائمة حتى لو مسح الطالب
       بيانات المتصفح (طلب المستر الحرفي: «كل ما يفتح المنصة من على الجهاز
       يجي له الشاشة السودة») */
    await ensureDeviceBanTable();
    for (var d = 0; d < sent.length; d++) {
      await insertDeviceBan(sent[d], "devtools");
    }
    try {
      await db.$executeRawUnsafe(
        "INSERT INTO AuditLog (id, actor, actorId, action, target, ip, details, createdAt) VALUES (?, 'guard', ?, 'devtools_device_banned', '', ?, ?, CURRENT_TIMESTAMP)",
        require("node:crypto").randomBytes(16).toString("hex"),
        String(studentId).slice(0, 64),
        ip.slice(0, 60),
        "second devtools strike — account banned (reversible by admin), device black screen".slice(0, 500)
      );
    } catch (eA2) {
    }
    return NextResponse.json({ ok: true, banned: true });
  } catch (error) {
    console.error("devtools-strike error:", error);
    return NextResponse.json({ ok: false, error: error.message || "Server error" }, { status: 200 });
  }
}
