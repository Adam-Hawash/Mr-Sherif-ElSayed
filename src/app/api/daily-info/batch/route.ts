// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
var _tablesReady = false;
async function ensureDailyInfoTables() {
  if (_tablesReady) return;
  var DDL = [
    `CREATE TABLE IF NOT EXISTS DailyInfo (id TEXT PRIMARY KEY, dateKey TEXT NOT NULL DEFAULT "", kind TEXT NOT NULL DEFAULT 'info', title TEXT NOT NULL DEFAULT "", body TEXT NOT NULL DEFAULT "", mediaPath TEXT NOT NULL DEFAULT "", mediaName TEXT NOT NULL DEFAULT "", active INTEGER NOT NULL DEFAULT 1, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
    "CREATE TABLE IF NOT EXISTS DailyInfoView (infoId TEXT NOT NULL, studentId TEXT NOT NULL, seenAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(infoId, studentId))",
    "CREATE INDEX IF NOT EXISTS idx_daily_info_date ON DailyInfo(dateKey)"
  ];
  await Promise.all(DDL.map(function(q, i) {
    return db.$executeRawUnsafe(q).catch(function(e) {
      console.error("[daily-info-batch] DDL fail #" + i, e);
    });
  }));
  _tablesReady = true;
}
function nid() {
  return "di" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
export async function POST(req) {
  try {
    var body = await req.json();
    if (!await isAdmin(String(body.adminId || ""))) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureDailyInfoTables();
    var items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0644\u0644\u062D\u0641\u0638" }, { status: 400 });
    if (items.length > 60) return NextResponse.json({ error: "\u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 60 \u0645\u0639\u0644\u0648\u0645\u0629 \u0641\u064A \u0627\u0644\u0645\u0631\u0629 \u0627\u0644\u0648\u0627\u062D\u062F\u0629" }, { status: 400 });
    var kind = String(body.kind || "info") === "wisdom" ? "wisdom" : "info";
    var created = 0;
    var skipped = 0;
    for (var i = 0; i < items.length; i++) {
      var it = items[i] || {};
      var dk = /^\d{4}-\d{2}-\d{2}$/.test(String(it.dateKey || "")) ? String(it.dateKey) : "";
      var title = String(it.title || "").trim().slice(0, 200);
      var text = String(it.body || "").trim().slice(0, 4e3);
      if (!dk || !text && !title) {
        skipped++;
        continue;
      }
      try {
        await db.$executeRawUnsafe(
          "INSERT INTO DailyInfo (id, dateKey, kind, title, body, mediaPath, mediaName, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          nid(),
          dk,
          kind,
          title,
          text,
          "",
          "",
          1
        );
        created++;
      } catch (e) {
        skipped++;
        console.error("[daily-info-batch] insert fail #" + i, e);
      }
    }
    if (!created) return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0635\u0627\u0644\u062D\u0629 \u0644\u0644\u062D\u0641\u0638 \u2014 \u0631\u0627\u062C\u0639 \u0627\u0644\u0646\u0635 \u0648\u0627\u0644\u062A\u0648\u0627\u0631\u064A\u062E" }, { status: 400 });
    return NextResponse.json({ ok: true, created, skipped });
  } catch (error) {
    console.error("daily-info batch POST error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u062F\u0641\u0639\u0629" }, { status: 500 });
  }
}
