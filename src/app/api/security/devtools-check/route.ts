import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export const runtime = "nodejs";

/* فحص الحظر القديم — اتلغى نهائيًا (قرار 2026-12: تفك كل الأجهزة
   المحظورة وإلغاء آلية العقاب الخاصة بأدوات المطوّر بالكامل).

   الرد دايمًا blocked:false — يعني مفيش أي جهاز هيتقفل بشاشة سودة
   مهما كان. وفوق كده النداء الأول بعد النشر بيعمل مسح شامل لحظي:
   1) DELETE FROM DeviceBan — كل أجهزة اتحظرت بترجع تشتغل فورًا
      (تنفيذًا لطلب المستر: «تفك لي كل الأجهزة اللي اتحظرت»).
   2) الحسابات اللي الحارس القديم قفلها (status='banned' — قيمة
      بيتكتبها من الحارس فقط، رفض الأدمن العادي 'rejected' مش متأثر)
      بترجع 'approved' تلقائيًا.
   3) علامة تغيير كلمة السر القديمة (mustResetPassword) بتتشال.
   المسح بيحصل مرة واحدة بس (علامة siteConfig) والسجل القديم
   (AuditLog) بيفضل موجود للمراجعة — مفيش أي حاجة بتتمسح منه. */

var cleanupChecked = false;

async function unbanOnce() {
  if (cleanupChecked) return;
  cleanupChecked = true;
  try {
    var flag = null;
    try {
      flag = await db.$queryRawUnsafe(
        "SELECT value FROM SiteConfig WHERE key = 'device_unban_v1' LIMIT 1"
      );
    } catch (e0) {}
    if (flag && flag.length && String(flag[0].value) === "1") return;
    try {
      await db.$executeRawUnsafe("DELETE FROM DeviceBan");
    } catch (e1) {}
    try {
      await db.$executeRawUnsafe(
        "UPDATE Student SET status = 'approved', updatedAt = CURRENT_TIMESTAMP WHERE status = 'banned'"
      );
    } catch (e2) {}
    try {
      await db.$executeRawUnsafe(
        "UPDATE Student SET mustResetPassword = 0 WHERE mustResetPassword = 1"
      );
    } catch (e3) {}
    try {
      await db.siteConfig.upsert({
        where: { key: "device_unban_v1" },
        update: { value: "1" },
        create: { key: "device_unban_v1", value: "1" },
      });
    } catch (e4) {}
  } catch (e) {}
}

export async function POST() {
  try {
    await unbanOnce();
  } catch (e) {}
  return NextResponse.json({ ok: true, blocked: false });
}
