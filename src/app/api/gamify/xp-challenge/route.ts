// @ts-nocheck
import { NextResponse } from "next/server";
import { getXpChallengeView } from "@/lib/gamify";
export async function GET(req) {
  try {
    var studentId = new URL(req.url).searchParams.get("studentId") || "";
    if (!studentId) return NextResponse.json({ error: "studentId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    var view = await getXpChallengeView(studentId);
    return NextResponse.json(view);
  } catch (error) {
    console.error("gamify xp-challenge GET error:", error);
    return NextResponse.json({ challenge: null, myXp: 0, myRank: 0, top: [] });
  }
}
