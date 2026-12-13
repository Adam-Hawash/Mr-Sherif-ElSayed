// @ts-nocheck
import { NextResponse } from "next/server";
import { computeStudentState } from "@/lib/gamify";
import { db } from "@/lib/db";
export async function GET(req) {
  try {
    var studentId = new URL(req.url).searchParams.get("studentId") || "";
    if (!studentId) return NextResponse.json({ error: "studentId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    var grade = "";
    try {
      var st = await db.$queryRawUnsafe("SELECT grade FROM Student WHERE id = ? LIMIT 1", studentId);
      if (st && st.length) grade = String(st[0].grade || "");
    } catch (e) {
    }
    var state = await computeStudentState(studentId, grade);
    return NextResponse.json(state);
  } catch (error) {
    console.error("gamify state error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u062D\u0627\u0644\u0629 \u0627\u0644\u062A\u062D\u062F\u064A" }, { status: 500 });
  }
}
