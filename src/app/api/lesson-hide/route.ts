// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
export const runtime = "nodejs";
export const maxDuration = 30;
var _lessonHideReady = null;
async function ensureTable() {
  if (!_lessonHideReady) {
    _lessonHideReady = (async function() {
      try {
        await db.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS LessonHide (
            id TEXT PRIMARY KEY,
            groupKey TEXT NOT NULL,
            grade TEXT DEFAULT '',
            studentIds TEXT DEFAULT '',
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);
        try {
          await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS LessonHide_groupKey_idx ON LessonHide(groupKey)");
        } catch (e) {
        }
      } catch (e) {
        console.error("Ensure LessonHide table error:", e);
      }
    })();
  }
  await _lessonHideReady;
}
export async function GET(request) {
  try {
    await ensureTable();
    var searchParams = new URL(request.url).searchParams;
    var studentId = searchParams.get("studentId");
    var groupKey = searchParams.get("groupKey");
    if (studentId) {
      var allRows = await db.$queryRawUnsafe("SELECT * FROM LessonHide ORDER BY createdAt DESC");
      var hiddenGroupKeys = [];
      for (var s of allRows || []) {
        var ids = [];
        try {
          ids = JSON.parse(s.studentIds || "[]");
        } catch (e) {
        }
        if (ids.includes(studentId)) hiddenGroupKeys.push(s.groupKey);
      }
      return NextResponse.json({ hiddenGroupKeys });
    }
    if (groupKey) {
      var rows = await db.$queryRawUnsafe(
        "SELECT * FROM LessonHide WHERE groupKey = ? ORDER BY createdAt DESC",
        groupKey
      );
      var first = (rows || [])[0];
      var studentIds = [];
      if (first) {
        try {
          studentIds = JSON.parse(first.studentIds || "[]");
        } catch (e) {
        }
      }
      return NextResponse.json({ studentIds });
    }
    return NextResponse.json({ hiddenGroupKeys: [] });
  } catch (error) {
    console.error("LessonHide GET error:", error);
    return NextResponse.json({ hiddenGroupKeys: [] });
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
    var groupKey = body.groupKey;
    var grade = body.grade || "";
    var studentIds = body.studentIds || [];
    if (!groupKey) {
      return NextResponse.json({ error: "groupKey \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    }
    try {
      await db.$executeRawUnsafe("DELETE FROM LessonHide WHERE groupKey = ?", groupKey);
    } catch (e) {
    }
    if (studentIds.length > 0) {
      var id = "lh_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
      await db.$executeRawUnsafe(
        "INSERT INTO LessonHide (id, groupKey, grade, studentIds) VALUES (?, ?, ?, ?)",
        id,
        groupKey,
        grade,
        JSON.stringify(studentIds)
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("LessonHide POST error:", error);
    return NextResponse.json({ error: "\u0641\u0634\u0644 \u0627\u0644\u062D\u0641\u0638" }, { status: 500 });
  }
}
