// @ts-nocheck
import { NextResponse } from "next/server";
import { buyBadge } from "@/lib/gamify";
export async function POST(req) {
  try {
    var body = await req.json();
    var result = await buyBadge({
      studentId: String(body.studentId || ""),
      grade: String(body.grade || ""),
      badgeId: String(body.badgeId || "")
    });
    if (!result.ok) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (error) {
    console.error("gamify badge buy POST error:", error);
    return NextResponse.json({ ok: false, error: "\u062E\u0637\u0623 \u0641\u064A \u0634\u0631\u0627\u0621 \u0627\u0644\u0634\u0627\u0631\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 500 });
  }
}
