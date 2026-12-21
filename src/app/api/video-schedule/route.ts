// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
export const runtime = "nodejs";
export const maxDuration = 30;
var _vScheduleReady = null;
async function ensureTable() {
  if (!_vScheduleReady) {
    _vScheduleReady = (async function() {
      try {
        await db.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS VideoSchedule (
        id TEXT PRIMARY KEY,
        videoId TEXT NOT NULL,
        studentIds TEXT DEFAULT '',
        unlockAt DATETIME,
        hiddenStudentIds TEXT DEFAULT '',
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
        try {
          await db.$executeRawUnsafe('ALTER TABLE VideoSchedule ADD COLUMN hiddenStudentIds TEXT DEFAULT ""');
        } catch (e) {
        }
      } catch (e) {
        console.error("Ensure VideoSchedule table error:", e);
      }
    })();
  }
  await _vScheduleReady;
}
export async function GET(request) {
  try {
    await ensureTable();
    var searchParams = new URL(request.url).searchParams;
    var videoId = searchParams.get("videoId");
    var studentId = searchParams.get("studentId");
    if (videoId) {
      var rows = await db.$queryRawUnsafe(
        "SELECT * FROM VideoSchedule WHERE videoId = ? ORDER BY createdAt DESC",
        videoId
      );
      var schedules = (rows || []).map(function(r) {
        var ids2 = [];
        var hiddenIds2 = [];
        try {
          ids2 = JSON.parse(r.studentIds || "[]");
        } catch (e) {
        }
        try {
          hiddenIds2 = JSON.parse(r.hiddenStudentIds || "[]");
        } catch (e) {
        }
        return { ...r, studentIds: ids2, hiddenStudentIds: hiddenIds2 };
      });
      return NextResponse.json({ schedules });
    }
    if (studentId) {
      var allRows = await db.$queryRawUnsafe("SELECT * FROM VideoSchedule ORDER BY createdAt DESC");
      var studentSchedules = [];
      var hiddenVideoIds = [];
      for (var s of allRows || []) {
        var ids = [];
        var hiddenIds = [];
        try {
          ids = JSON.parse(s.studentIds || "[]");
        } catch (e) {
        }
        try {
          hiddenIds = JSON.parse(s.hiddenStudentIds || "[]");
        } catch (e) {
        }
        if (ids.includes(studentId)) {
          studentSchedules.push({ ...s, studentIds: ids, hiddenStudentIds: hiddenIds });
        }
        if (hiddenIds.includes(studentId)) {
          hiddenVideoIds.push(s.videoId);
        }
      }
      return NextResponse.json({ schedules: studentSchedules, hiddenVideoIds });
    }
    return NextResponse.json({ schedules: [] });
  } catch (error) {
    console.error("VideoSchedule GET error:", error);
    return NextResponse.json({ schedules: [] });
  }
}
export async function POST(request) {
  /* (و149 التحصين) بوابة الأدمن — العملية دي إدارية: من غير جلسة أدمن حقيقية (كوكي موقّع) مرفوضة فورًا. كانت مفتوحة لحد ما المستر بلّغ إن صاحبه فتح لوحة الأدمن من الكونسول */
  try {
    var _aidAdmin = await verifyAdminRequest();
    if (!_aidAdmin) return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  } catch (_eGate) {
    return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  }

  try {
    await ensureTable();
    var body = await request.json();
    var videoId = body.videoId;
    var studentIds = body.studentIds || [];
    var unlockAt = body.unlockAt;
    var hiddenStudentIds = body.hiddenStudentIds || [];
    if (!videoId) {
      return NextResponse.json({ error: "videoId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    }
    var id = "vs_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
    var studentIdsJson = JSON.stringify(studentIds);
    var hiddenStudentIdsJson = JSON.stringify(hiddenStudentIds);
    try {
      await db.$executeRawUnsafe("DELETE FROM VideoSchedule WHERE videoId = ?", videoId);
    } catch (e) {
    }
    await db.$executeRawUnsafe(
      "INSERT INTO VideoSchedule (id, videoId, studentIds, unlockAt, hiddenStudentIds) VALUES (?, ?, ?, ?, ?)",
      id,
      videoId,
      studentIdsJson,
      unlockAt || null,
      hiddenStudentIdsJson
    );
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("VideoSchedule POST error:", error);
    return NextResponse.json({ error: "\u0641\u0634\u0644 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u062C\u062F\u0648\u0644" }, { status: 500 });
  }
}
export async function DELETE(request) {
  /* (و149 التحصين) بوابة الأدمن — العملية دي إدارية: من غير جلسة أدمن حقيقية (كوكي موقّع) مرفوضة فورًا. كانت مفتوحة لحد ما المستر بلّغ إن صاحبه فتح لوحة الأدمن من الكونسول */
  try {
    var _aidAdmin = await verifyAdminRequest();
    if (!_aidAdmin) return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  } catch (_eGate) {
    return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  }

  try {
    await ensureTable();
    var searchParams = new URL(request.url).searchParams;
    var id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    }
    await db.$executeRawUnsafe("DELETE FROM VideoSchedule WHERE id = ?", id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("VideoSchedule DELETE error:", error);
    return NextResponse.json({ error: "\u0641\u0634\u0644 \u0627\u0644\u062D\u0630\u0641" }, { status: 500 });
  }
}
