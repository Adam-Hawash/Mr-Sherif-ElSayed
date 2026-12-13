// @ts-nocheck
import { NextResponse } from "next/server";
import { ensureGamifyTables, nagUnsolvedStudents } from "@/lib/gamify";
import { isAdmin } from "@/lib/video-guard-server";
export async function POST(req) {
  try {
    var body = await req.json().catch(() => ({}));
    var adminId = body && body.adminId || new URL(req.url).searchParams.get("adminId") || "";
    if (!await isAdmin(adminId)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureGamifyTables();
    var grade = String(body.grade || "") || void 0;
    var msg = String(body.message || "") || void 0;
    var result = await nagUnsolvedStudents(grade, msg);
    return NextResponse.json({ ok: true, notified: result.notified });
  } catch (error) {
    console.error("gamify nag error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u062A\u0646\u0628\u064A\u0647" }, { status: 500 });
  }
}
