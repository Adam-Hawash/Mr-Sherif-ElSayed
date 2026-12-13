// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
var _tablesReady = false;
async function ensureSeenTable() {
  if (_tablesReady) return;
  try {
    await db.$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS DailyInfoView (infoId TEXT NOT NULL, studentId TEXT NOT NULL, seenAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(infoId, studentId))"
    );
    _tablesReady = true;
  } catch (e) {
  }
}
export async function POST(req) {
  try {
    var body = await req.json();
    var studentId = String(body.studentId || "");
    var infoId = String(body.infoId || "");
    if (!studentId || !infoId) return NextResponse.json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629" }, { status: 400 });
    await ensureSeenTable();
    try {
      await db.$executeRawUnsafe(
        "INSERT OR IGNORE INTO DailyInfoView (infoId, studentId) VALUES (?, ?)",
        infoId,
        studentId
      );
    } catch (e) {
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: "\u062E\u0637\u0623" }, { status: 500 });
  }
}
