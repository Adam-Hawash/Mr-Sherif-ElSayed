// @ts-nocheck
import { NextResponse } from "next/server";
import { dismissPopup } from "@/lib/gamify";
export async function POST(req) {
  try {
    var body = await req.json();
    var studentId = String(body.studentId || "");
    var seriesId = String(body.seriesId || "");
    var day = Number(body.day) || 1;
    if (!studentId || !seriesId) return NextResponse.json({ ok: false, error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629" }, { status: 400 });
    var ok = await dismissPopup(studentId, seriesId, day);
    return NextResponse.json({ ok });
  } catch (error) {
    console.error("gamify popup-dismiss error:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
