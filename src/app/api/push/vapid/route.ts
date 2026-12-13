import { NextResponse } from "next/server";
import { getParentPushPublicKey } from "@/lib/push";
export async function GET() {
  try {
    var key = getParentPushPublicKey();
    if (!key) return NextResponse.json({ ok: false, error: "push keys missing" }, { status: 500 });
    return NextResponse.json({ ok: true, publicKey: key });
  } catch (e) {
    return NextResponse.json({ ok: false, error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A" }, { status: 500 });
  }
}
