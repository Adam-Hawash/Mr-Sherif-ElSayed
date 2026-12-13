import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
var ddlReady = null;
function ensureGroupsSchema() {
  if (!ddlReady) {
    ddlReady = (async function() {
      try {
        await db.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS StudentGroup (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            meetingTime TEXT DEFAULT '',
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);
        try {
          await db.$executeRawUnsafe("ALTER TABLE StudentGroup ADD COLUMN meetingTime TEXT DEFAULT ''");
        } catch (e) {
        }
        await db.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS VideoGroupSchedule (
            id TEXT PRIMARY KEY,
            videoId TEXT NOT NULL,
            groupId TEXT NOT NULL,
            unlockAt DATETIME,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);
        try {
          await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_vgs_video ON VideoGroupSchedule(videoId)");
        } catch (e) {
        }
        try {
          await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_vgs_group ON VideoGroupSchedule(groupId)");
        } catch (e) {
        }
        try {
          await db.$executeRawUnsafe("ALTER TABLE Student ADD COLUMN groupId TEXT DEFAULT ''");
        } catch (e) {
        }
        try {
          await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_student_group ON Student(groupId)");
        } catch (e) {
        }
      } catch (e) {
        console.error("Ensure groups schema error:", e);
      }
    })();
  }
  return ddlReady;
}
export async function GET(request) {
  try {
    await ensureGroupsSchema();
    const { searchParams } = new URL(request.url);
    const admin = await isAdmin(searchParams.get("adminId"));
    if (!admin) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    var groupRows = [];
    var studentRows = [];
    try {
      var r1 = await db.$queryRawUnsafe("SELECT id, name, meetingTime, createdAt FROM StudentGroup ORDER BY createdAt ASC");
      groupRows = r1 || [];
    } catch (e) {
    }
    try {
      var r2 = await db.$queryRawUnsafe("SELECT id, name, phone, grade, groupId, status FROM Student WHERE groupId != '' ORDER BY name ASC");
      studentRows = r2 || [];
    } catch (e) {
    }
    var membersByGroup = {};
    for (var si = 0; si < studentRows.length; si++) {
      var st = studentRows[si];
      var g = String(st.groupId || "");
      if (!membersByGroup[g]) membersByGroup[g] = [];
      membersByGroup[g].push({ id: st.id, name: st.name, phone: st.phone, grade: st.grade, status: st.status });
    }
    var mainTime = "";
    try {
      var mtRes = await db.$queryRawUnsafe("SELECT value FROM SiteConfig WHERE key = 'main_group_meeting_time' LIMIT 1");
      if (mtRes && mtRes.length > 0) mainTime = String(mtRes[0].value || "");
    } catch (e) {
    }
    var groups = groupRows.map(function(r) {
      return { id: r.id, name: r.name, meetingTime: String(r.meetingTime || ""), createdAt: r.createdAt, members: membersByGroup[r.id] || [] };
    });
    var unassigned = [];
    try {
      var r3 = await db.$queryRawUnsafe("SELECT id, name, phone, grade, status FROM Student WHERE groupId = '' OR groupId IS NULL ORDER BY name ASC");
      unassigned = r3 || [];
    } catch (e) {
    }
    return NextResponse.json({
      groups,
      mainGroupTime: mainTime,
      unassigned: unassigned.map(function(r) {
        return { id: r.id, name: r.name, phone: r.phone, grade: r.grade, status: r.status };
      })
    });
  } catch (error) {
    console.error("Groups GET error:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A" }, { status: 500 });
  }
}
export async function POST(request) {
  try {
    await ensureGroupsSchema();
    var body = await request.json();
    var admin = await isAdmin(body.adminId);
    if (!admin) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    var name = String(body.name || "").trim();
    var meetingTime = String(body.meetingTime || "").trim();
    if (!name) return NextResponse.json({ error: "\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629" }, { status: 400 });
    if (!meetingTime) return NextResponse.json({ error: "\u0644\u0627\u0632\u0645 \u062A\u062D\u062F\u062F \u0648\u0642\u062A \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u2014 \u0632\u064A: \u0627\u0644\u0633\u0628\u062A 4 \u0639\u0635\u0631\u064B\u0627" }, { status: 400 });
    var dup = [];
    try {
      var dRows = await db.$queryRawUnsafe("SELECT id FROM StudentGroup WHERE name = ? LIMIT 1", name);
      dup = dRows || [];
    } catch (e) {
    }
    if (dup.length > 0) {
      return NextResponse.json({ error: "\u0641\u064A\u0647 \u0645\u062C\u0645\u0648\u0639\u0629 \u0628\u0646\u0641\u0633 \u0627\u0644\u0627\u0633\u0645 \u0628\u0627\u0644\u0641\u0639\u0644" }, { status: 400 });
    }
    var id = "grp_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
    await db.$executeRawUnsafe("INSERT INTO StudentGroup (id, name, meetingTime, createdAt) VALUES (?, ?, ?, CURRENT_TIMESTAMP)", id, name, meetingTime);
    return NextResponse.json({ message: "\u062A\u0645 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629", group: { id, name, meetingTime, members: [] } }, { status: 201 });
  } catch (error) {
    console.error("Groups POST error:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629" }, { status: 500 });
  }
}
export async function PATCH(request) {
  try {
    await ensureGroupsSchema();
    var body = await request.json();
    var admin = await isAdmin(body.adminId);
    if (!admin) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    var id = String(body.id || "");
    var name = String(body.name || "").trim();
    var meetingTime = String(body.meetingTime === void 0 || body.meetingTime === null ? "" : body.meetingTime).trim();
    if (id === "__main__") {
      if (!meetingTime) return NextResponse.json({ error: "\u0627\u0643\u062A\u0628 \u0648\u0642\u062A \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629" }, { status: 400 });
      var exists = [];
      try {
        exists = await db.$queryRawUnsafe("SELECT id FROM SiteConfig WHERE key = 'main_group_meeting_time' LIMIT 1");
      } catch (e) {
      }
      if (exists && exists.length > 0) {
        await db.$executeRawUnsafe("UPDATE SiteConfig SET value = ?, updatedAt = CURRENT_TIMESTAMP WHERE key = 'main_group_meeting_time'", meetingTime);
      } else {
        await db.$executeRawUnsafe("INSERT INTO SiteConfig (id, key, value) VALUES (?, 'main_group_meeting_time', ?)", "cfg_mgt_" + Date.now().toString(36), meetingTime);
      }
      return NextResponse.json({ message: "\u062A\u0645 \u062A\u062D\u062F\u064A\u062F \u0648\u0642\u062A \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629" });
    }
    if (!id) return NextResponse.json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629" }, { status: 400 });
    if (name && meetingTime) {
      await db.$executeRawUnsafe("UPDATE StudentGroup SET name = ?, meetingTime = ? WHERE id = ?", name, meetingTime, id);
      return NextResponse.json({ message: "\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629" });
    }
    if (meetingTime) {
      await db.$executeRawUnsafe("UPDATE StudentGroup SET meetingTime = ? WHERE id = ?", meetingTime, id);
      return NextResponse.json({ message: "\u062A\u0645 \u062A\u062D\u062F\u064A\u062F \u0648\u0642\u062A \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629" });
    }
    if (!name) return NextResponse.json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629" }, { status: 400 });
    await db.$executeRawUnsafe("UPDATE StudentGroup SET name = ? WHERE id = ?", name, id);
    return NextResponse.json({ message: "\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0627\u0633\u0645 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629" });
  } catch (error) {
    console.error("Groups PATCH error:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629" }, { status: 500 });
  }
}
export async function DELETE(request) {
  try {
    await ensureGroupsSchema();
    const { searchParams } = new URL(request.url);
    var admin = await isAdmin(searchParams.get("adminId"));
    if (!admin) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    var id = searchParams.get("id") || "";
    if (!id) return NextResponse.json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629" }, { status: 400 });
    await db.$executeRawUnsafe("UPDATE Student SET groupId = '' WHERE groupId = ?", id);
    await db.$executeRawUnsafe("DELETE FROM VideoGroupSchedule WHERE groupId = ?", id);
    await db.$executeRawUnsafe("DELETE FROM StudentGroup WHERE id = ?", id);
    return NextResponse.json({ message: "\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u2014 \u0627\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0644\u064A \u0643\u0627\u0646\u0648\u0627 \u0641\u064A\u0647\u0627 \u0628\u0642\u0648\u0627 \u0645\u0646 \u063A\u064A\u0631 \u0645\u062C\u0645\u0648\u0639\u0629" });
  } catch (error) {
    console.error("Groups DELETE error:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062D\u0630\u0641 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629" }, { status: 500 });
  }
}
