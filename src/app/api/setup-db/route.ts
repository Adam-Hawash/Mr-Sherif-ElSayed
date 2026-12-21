import { NextResponse } from "next/server";
import { makeLibsqlClient, ensureSchema } from "@/lib/ensure-schema";
import { verifyAdminRequest } from "@/lib/admin-session";
export async function GET() {
  /* (و149 التحصين) بوابة الأدمن — العملية دي إدارية: من غير جلسة أدمن حقيقية (كوكي موقّع) مرفوضة فورًا. كانت مفتوحة لحد ما المستر بلّغ إن صاحبه فتح لوحة الأدمن من الكونسول */
  try {
    var _aidAdmin = await verifyAdminRequest();
    if (!_aidAdmin) return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  } catch (_eGate) {
    return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  }

  try {
    var client = makeLibsqlClient();
    if (!client) return NextResponse.json({ ok: false, error: "DATABASE_URL not set" }, { status: 500 });
    var outcome = await ensureSchema(client, { force: true });
    try {
      await client.close();
    } catch (e) {
    }
    return NextResponse.json({ ok: true, missing: outcome.missing, results: outcome.results });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error.message || String(error) }, { status: 500 });
  }
}
export async function POST() {
  /* (و149 التحصين) بوابة الأدمن — العملية دي إدارية: من غير جلسة أدمن حقيقية (كوكي موقّع) مرفوضة فورًا. كانت مفتوحة لحد ما المستر بلّغ إن صاحبه فتح لوحة الأدمن من الكونسول */
  try {
    var _aidAdmin = await verifyAdminRequest();
    if (!_aidAdmin) return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  } catch (_eGate) {
    return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  }

  return GET();
}
