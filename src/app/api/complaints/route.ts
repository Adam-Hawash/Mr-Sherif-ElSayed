// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { ensureDeviceMessageTables } from "@/lib/device-messages";
import { verifyAdminRequest } from "@/lib/admin-session";
import { isOwnedStudent } from "@/lib/ownership";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export var maxDuration = 10;
var tableEnsured = false;
async function ensureComplaintTable() {
  if (tableEnsured) return;
  try {
    await db.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS Complaint (
      id TEXT PRIMARY KEY,
      studentId TEXT DEFAULT '',
      studentName TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      grade TEXT DEFAULT '',
      message TEXT NOT NULL,
      summary TEXT DEFAULT '',
      source TEXT NOT NULL DEFAULT 'student',
      status TEXT NOT NULL DEFAULT 'new',
      reply TEXT DEFAULT '',
      reviewedAt DATETIME,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
    tableEnsured = true;
  } catch (e) {
    console.error("[Complaints] ensure table failed:", String(e && e.message || e));
  }
}
function cleanText(v, max) {
  return String(v == null ? "" : v).trim().slice(0, max);
}
export async function POST(request) {
  /* (و149 التحصين) حد معدل ضد السبام — 5 طلب/دقيقة لكل IP */
  var _spamBlocked = rateLimitRequest(request, { key: "spam:" + clientIp(request), limit: 5, message: "طلبات كتيرة — استنى دقيقة وجرّب تاني" });
  if (_spamBlocked) return _spamBlocked;

  try {
    await ensureComplaintTable();
    var body = {};
    try {
      body = await request.json();
    } catch (e) {
    }
    var message = cleanText(body.message, 4e3);
    if (message.length < 3) {
      return NextResponse.json({ error: "\u0627\u0643\u062A\u0628 \u0627\u0644\u0645\u0634\u0643\u0644\u0629 \u0627\u0644\u0623\u0648\u0644 (3 \u062D\u0631\u0648\u0641 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644)" }, { status: 400 });
    }
    var studentId = cleanText(body.studentId, 64);
    var source = body.source === "ai" ? "ai" : body.source === "public" ? "public" : "student";
    var summary = cleanText(body.summary, 300);
    var studentName = cleanText(body.studentName, 120);
    var phone = cleanText(body.phone, 20);
    var grade = cleanText(body.grade, 30);
    var deviceId = cleanText(body.deviceId, 80);
    try {
      await ensureDeviceMessageTables();
    } catch (e) {
    }
    if (studentId) {
      try {
        var rows = await db.$queryRawUnsafe(
          "SELECT id, name, phone, grade FROM Student WHERE id = ? LIMIT 1",
          studentId
        );
        if (rows && rows.length > 0) {
          studentName = String(rows[0].name || studentName);
          phone = String(rows[0].phone || phone);
          grade = String(rows[0].grade || grade);
        }
      } catch (e) {
      }
    }
    if (!studentId && (!studentName || !phone)) {
      return NextResponse.json({ error: "\u0627\u0643\u062A\u0628 \u0627\u0633\u0645\u0643 \u0648\u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0643 \u0639\u0634\u0627\u0646 \u0646\u0642\u062F\u0631 \u0646\u062A\u0648\u0627\u0635\u0644 \u0645\u0639\u0627\u0643" }, { status: 400 });
    }
    if (!studentName && !phone) {
      return NextResponse.json({ error: "\u0644\u0627\u0632\u0645 \u062A\u0643\u0648\u0646 \u0645\u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u0639\u0634\u0627\u0646 \u062A\u0628\u0639\u062A \u0634\u0643\u0648\u0649" }, { status: 401 });
    }
    if (studentId) {
      try {
        var cnt = await db.$queryRawUnsafe(
          "SELECT COUNT(*) as c FROM Complaint WHERE studentId = ? AND createdAt >= datetime('now', '-1 day')",
          studentId
        );
        if (cnt && cnt[0] && Number(cnt[0].c) >= 8) {
          return NextResponse.json({ error: "\u0628\u0639\u062A \u0631\u0633\u0627\u064A\u0644 \u0643\u062A\u064A\u0631 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0643\u0631\u0629 \u0628\u0625\u0630\u0646 \u0627\u0644\u0644\u0647 \u{1F64F}" }, { status: 429 });
        }
      } catch (e) {
      }
    }
    if (!studentId && phone) {
      try {
        var pcnt = await db.$queryRawUnsafe(
          "SELECT COUNT(*) as c FROM Complaint WHERE phone = ? AND createdAt >= datetime('now', '-1 day')",
          phone
        );
        if (pcnt && pcnt[0] && Number(pcnt[0].c) >= 5) {
          return NextResponse.json({ error: "\u0628\u0639\u062A \u0631\u0633\u0627\u064A\u0644 \u0643\u062A\u064A\u0631 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629 \u0645\u0646 \u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0643\u0631\u0629 \u0628\u0625\u0630\u0646 \u0627\u0644\u0644\u0647 \u{1F64F}" }, { status: 429 });
        }
      } catch (e) {
      }
    }
    var id = "cmp_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await safeWrite(function() {
      return db.$executeRawUnsafe(
        `INSERT INTO Complaint (id, studentId, studentName, phone, grade, message, summary, source, status, reply, deviceId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', '', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        id,
        studentId,
        studentName,
        phone,
        grade,
        message,
        summary,
        source,
        deviceId
      );
    });
    var created = await db.$queryRawUnsafe("SELECT * FROM Complaint WHERE id = ? LIMIT 1", id) || [];
    return NextResponse.json({ message: "\u0648\u0635\u0644\u062A \u0634\u0643\u0648\u0627\u0643 \u0644\u0644\u0645\u0633\u062A\u0631 \u2705", complaint: created[0] || null }, { status: 201 });
  } catch (error) {
    console.error("[Complaints] POST error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 500 });
  }
}
export async function GET(request) {
  try {
    await ensureComplaintTable();
    var url = new URL(request.url);
    var studentId = cleanText(url.searchParams.get("studentId"), 64);
    var status = cleanText(url.searchParams.get("status"), 20);
    if (!studentId) {
      var admGate = await verifyAdminRequest();
      if (!admGate) {
        return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
      }
    }
    /* التحصين v3 (الملكية): شكاوي الطالب بيانات خاصة — بملكية مؤكدة */
    if (studentId) {
      var ownedComplaint = false;
      try {
        ownedComplaint = await isOwnedStudent(studentId, url.searchParams.get("phone") || "");
      } catch (eO) {
        ownedComplaint = false;
      }
      if (!ownedComplaint) {
        return NextResponse.json(
          { error: "غير مصرح — تأكد إنك بتفتح بياناتك بنفسك" },
          { status: 403, headers: { "Cache-Control": "no-store" } }
        );
      }
    }
    var rows = [];
    if (studentId) {
      rows = await db.$queryRawUnsafe(
        "SELECT * FROM Complaint WHERE studentId = ? ORDER BY createdAt DESC LIMIT 50",
        studentId
      ) || [];
    } else {
      if (status === "new" || status === "resolved") {
        rows = await db.$queryRawUnsafe(
          "SELECT * FROM Complaint WHERE status = ? ORDER BY createdAt DESC LIMIT 300",
          status
        ) || [];
      } else {
        rows = await db.$queryRawUnsafe("SELECT * FROM Complaint ORDER BY createdAt DESC LIMIT 300") || [];
      }
    }
    if (!studentId) {
      try {
        var needIds = [];
        rows.forEach(function(r) {
          if (r.studentId && (!r.studentName || !r.phone) && needIds.indexOf(r.studentId) === -1) needIds.push(r.studentId);
        });
        if (needIds.length > 0) {
          var ph = needIds.map(function() {
            return "?";
          }).join(",");
          var srows = await db.$queryRawUnsafe(
            "SELECT id, name, phone, grade FROM Student WHERE id IN (" + ph + ")",
            ...needIds
          ) || [];
          var smap = {};
          srows.forEach(function(s) {
            smap[s.id] = s;
          });
          rows.forEach(function(r) {
            var s = smap[r.studentId];
            if (s) {
              if (!r.studentName) r.studentName = String(s.name || "");
              if (!r.phone) r.phone = String(s.phone || "");
              if (!r.grade) r.grade = String(s.grade || "");
            }
          });
        }
      } catch (e) {
      }
    }
    if (!studentId) {
      try {
        var phones = [];
        rows.forEach(function(r) {
          var p = String(r.phone || "").trim();
          if (p && phones.indexOf(p) === -1) phones.push(p);
        });
        if (phones.length > 0) {
          var pph = phones.map(function() {
            return "?";
          }).join(",");
          var mrows = await db.$queryRawUnsafe(
            "SELECT id, name, grade, phone FROM Student WHERE phone IN (" + pph + ") LIMIT 100",
            ...phones
          ) || [];
          var pmap = {};
          mrows.forEach(function(s) {
            pmap[String(s.phone || "").trim()] = s;
          });
          rows.forEach(function(r) {
            var m = pmap[String(r.phone || "").trim()];
            if (m) r.matchedStudent = { id: m.id, name: String(m.name || ""), grade: String(m.grade || "") };
          });
        }
      } catch (e) {
      }
    }
    var newCount = rows.filter(function(r) {
      return r.status === "new";
    }).length;
    return NextResponse.json({ complaints: rows, newCount });
  } catch (error) {
    console.error("[Complaints] GET error:", error);
    return NextResponse.json({ complaints: [], newCount: 0, error: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
