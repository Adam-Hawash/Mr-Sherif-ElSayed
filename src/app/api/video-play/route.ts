import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json(
    {
      error: "\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u062F\u064A \u0627\u062A\u0642\u0641\u0644\u062A \u0646\u0647\u0627\u0626\u064A\u064B\u0627 \u2014 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0628\u064A\u062A\u0645 \u0639\u0646 \u0637\u0631\u064A\u0642 \u062A\u0630\u0643\u0631\u0629 \u0622\u0645\u0646\u0629 \u0645\u0646 /api/video-ticket",
      gone: true
    },
    { status: 410 }
  );
}
export async function POST() {
  return NextResponse.json({ error: "\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u062F\u064A \u0627\u062A\u0642\u0641\u0644\u062A \u0646\u0647\u0627\u0626\u064A\u064B\u0627", gone: true }, { status: 410 });
}
