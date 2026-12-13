import { NextResponse } from "next/server";
import { deleteParentPushSubscription, deleteStudentPushSubscription } from "@/lib/push";
export async function POST(request) {
  try {
    var body = null;
    try {
      body = await request.json();
    } catch (e) {
      body = null;
    }
    var endpoint = body ? String(body.endpoint || "") : "";
    if (!endpoint) return NextResponse.json({ ok: false, error: "\u0637\u0644\u0628 \u0646\u0627\u0642\u0635" }, { status: 400 });
    await deleteParentPushSubscription(endpoint);
    await deleteStudentPushSubscription(endpoint);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[push] unsubscribe error:", e);
    return NextResponse.json({ ok: false, error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A" }, { status: 500 });
  }
}
