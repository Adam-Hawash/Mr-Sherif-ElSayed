// @ts-nocheck
import { NextResponse } from "next/server";
import { openMysteryBox } from "@/lib/gamify";
import { db } from "@/lib/db";
export async function POST(req) {
  try {
    var body = await req.json().catch(() => ({}));
    var studentId = String(body.studentId || "");
    if (!studentId) return NextResponse.json({ error: "studentId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    var grade = "";
    try {
      var st = await db.$queryRawUnsafe("SELECT grade FROM Student WHERE id = ? LIMIT 1", studentId);
      if (st && st.length) grade = String(st[0].grade || "");
    } catch (e) {
    }
    var result = await openMysteryBox(studentId, grade);
    if (!result.ok && result.error === "cooldown") {
      return NextResponse.json(result, { status: 429 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("gamify box error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u0641\u062A\u062D \u0627\u0644\u0635\u0646\u062F\u0648\u0642" }, { status: 500 });
  }
}
