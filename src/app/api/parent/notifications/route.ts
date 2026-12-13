import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { ensureParentNotificationsTable, normalizeParentPhone, resolveParentPushIcon } from "@/lib/parent-notify";
import { sweepAssignmentNotifications } from "@/lib/assignment-notify";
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
async function resolveParent(parentId) {
  try {
    await ensureParentTable();
  } catch (e) {
  }
  try {
    await ensureParentNotificationsTable();
  } catch (e) {
  }
  var parent = null;
  try {
    parent = await db.parent.findUnique({ where: { id: parentId } });
  } catch (e) {
  }
  return parent;
}
export async function GET(request) {
  try {
    var parentId = new URL(request.url).searchParams.get("parentId") || "";
    if (!parentId) {
      return NextResponse.json({ error: "\u0637\u0644\u0628 \u0646\u0627\u0642\u0635" }, { status: 400 });
    }
    var parent = await resolveParent(parentId);
    if (!parent) {
      return NextResponse.json({ error: "\u062C\u0644\u0633\u0629 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0645\u0646\u062A\u0647\u064A\u0629 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A" }, { status: 401 });
    }
    var phone = normalizeParentPhone(String(parent.phone || ""));
    try {
      after(async function() {
        try {
          await sweepAssignmentNotifications();
        } catch (sE) {
          console.error("[parent-notif] sweep error (ignored):", sE);
        }
      });
    } catch (sE2) {
    }
    var rows = [];
    try {
      rows = await db.$queryRawUnsafe(
        "SELECT id, parent_id, student_name, message, is_read, created_at FROM parent_notifications WHERE parent_id = ? OR parent_id = ? ORDER BY id DESC LIMIT 50",
        phone,
        String(parent.id)
      );
    } catch (qErr) {
      console.error("Parent notifications query error (ignored):", qErr);
      rows = [];
    }
    var list = [];
    var arr = rows || [];
    for (var i = 0; i < arr.length; i++) {
      var r = arr[i];
      var dObj = r.created_at;
      var d;
      if (dObj instanceof Date) d = dObj;
      else {
        var sC = String(dObj || "");
        if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(sC)) d = /* @__PURE__ */ new Date(sC.replace(" ", "T") + "Z");
        else d = new Date(sC);
      }
      var iso = isNaN(d.getTime()) ? "" : d.toISOString();
      list.push({
        id: Number(r.id),
        studentName: String(r.student_name || ""),
        message: String(r.message || ""),
        isRead: Number(r.is_read) ? 1 : 0,
        createdAt: iso
      });
    }
    var unread = 0;
    for (var u = 0; u < list.length; u++) {
      if (!list[u].isRead) unread++;
    }
    var siteIcon = "/push-icon.png";
    try {
      siteIcon = await resolveParentPushIcon();
    } catch (siE) {
    }
    return NextResponse.json({ ok: true, notifications: list, unread, site: { icon: siteIcon } });
  } catch (err) {
    console.error("Parent notifications GET error:", err);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" }, { status: 500 });
  }
}
export async function PATCH(request) {
  try {
    var body = null;
    try {
      body = await request.json();
    } catch (e) {
      body = null;
    }
    var parentId = body ? String(body.parentId || "") : "";
    if (!parentId) {
      return NextResponse.json({ error: "\u0637\u0644\u0628 \u0646\u0627\u0642\u0635" }, { status: 400 });
    }
    var parent = await resolveParent(parentId);
    if (!parent) {
      return NextResponse.json({ error: "\u062C\u0644\u0633\u0629 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0645\u0646\u062A\u0647\u064A\u0629 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A" }, { status: 401 });
    }
    var phone = normalizeParentPhone(String(parent.phone || ""));
    var oneId = body && body.id !== void 0 && body.id !== null ? Number(body.id) : 0;
    if (oneId > 0) {
      await db.$executeRawUnsafe(
        "UPDATE parent_notifications SET is_read = 1 WHERE id = ? AND (parent_id = ? OR parent_id = ?)",
        oneId,
        phone,
        String(parent.id)
      );
    } else {
      await db.$executeRawUnsafe(
        "UPDATE parent_notifications SET is_read = 1 WHERE (parent_id = ? OR parent_id = ?) AND is_read = 0",
        phone,
        String(parent.id)
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Parent notifications PATCH error:", err);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" }, { status: 500 });
  }
}
