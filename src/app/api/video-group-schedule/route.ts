import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
var ddlReady = null;
function ensureTable() {
  if (!ddlReady) {
    ddlReady = (async function() {
      try {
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
      } catch (e) {
        console.error("Ensure VideoGroupSchedule error:", e);
      }
    })();
  }
  return ddlReady;
}
export async function GET(request) {
  try {
    await ensureTable();
    const { searchParams } = new URL(request.url);
    var admin = await isAdmin(searchParams.get("adminId"));
    if (!admin) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    var videoId = searchParams.get("videoId") || "";
    if (!videoId) return NextResponse.json({ plans: [] });
    var rows = await db.$queryRawUnsafe("SELECT id, videoId, groupId, unlockAt, createdAt FROM VideoGroupSchedule WHERE videoId = ? ORDER BY createdAt ASC", videoId);
    return NextResponse.json({ plans: rows || [] });
  } catch (error) {
    console.error("VideoGroupSchedule GET error:", error);
    return NextResponse.json({ plans: [] });
  }
}
export async function POST(request) {
  try {
    await ensureTable();
    var body = await request.json();
    var admin = await isAdmin(body.adminId);
    if (!admin) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    var videoId = String(body.videoId || "");
    var plans = Array.isArray(body.plans) ? body.plans : [];
    if (!videoId) return NextResponse.json({ error: "videoId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    await db.$executeRawUnsafe("DELETE FROM VideoGroupSchedule WHERE videoId = ?", videoId);
    var saved = 0;
    for (var i = 0; i < plans.length; i++) {
      var p = plans[i] || {};
      var groupId = String(p.groupId || "").trim();
      if (!groupId) continue;
      var unlockAt = null;
      if (p.unlockAt) {
        try {
          var d = new Date(String(p.unlockAt));
          if (!isNaN(d.getTime())) unlockAt = d.toISOString();
        } catch (e) {
        }
      }
      var id = "vgs_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9) + "_" + i;
      try {
        await db.$executeRawUnsafe("INSERT INTO VideoGroupSchedule (id, videoId, groupId, unlockAt, createdAt) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)", id, videoId, groupId, unlockAt);
        saved++;
      } catch (e) {
        console.error("[vgs] insert error:", e);
      }
    }
    return NextResponse.json({ message: saved > 0 ? "\u062A\u0645 \u062D\u0641\u0638 \u062C\u062F\u0648\u0644\u0629 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A (" + saved + " \u0645\u062C\u0645\u0648\u0639\u0629)" : "\u062A\u0645 \u0645\u0633\u062D \u062C\u062F\u0648\u0644\u0629 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0638\u0627\u0647\u0631 \u0644\u0644\u0643\u0644", saved });
  } catch (error) {
    console.error("VideoGroupSchedule POST error:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062D\u0641\u0638 \u0627\u0644\u062C\u062F\u0648\u0644\u0629" }, { status: 500 });
  }
}
export async function DELETE(request) {
  try {
    await ensureTable();
    const { searchParams } = new URL(request.url);
    var admin = await isAdmin(searchParams.get("adminId"));
    if (!admin) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    var videoId = searchParams.get("videoId") || "";
    if (!videoId) return NextResponse.json({ error: "videoId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    await db.$executeRawUnsafe("DELETE FROM VideoGroupSchedule WHERE videoId = ?", videoId);
    return NextResponse.json({ message: "\u062A\u0645 \u0645\u0633\u062D \u062C\u062F\u0648\u0644\u0629 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0638\u0627\u0647\u0631 \u0644\u0644\u0643\u0644" });
  } catch (error) {
    console.error("VideoGroupSchedule DELETE error:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0645\u0633\u062D \u0627\u0644\u062C\u062F\u0648\u0644\u0629" }, { status: 500 });
  }
}
