// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
export const runtime = "nodejs";
var _columnsHealed = false;
async function healVideoColumns() {
  if (_columnsHealed) return;
  try {
    var cols = [
      ["price", "REAL", "DEFAULT 0"],
      ["groupKey", "TEXT", "DEFAULT ''"],
      ["orderIndex", "INTEGER", "DEFAULT 0"],
      ["sortIndex", "INTEGER", "DEFAULT 0"]
    ];
    for (var i = 0; i < cols.length; i++) {
      try {
        await db.$executeRawUnsafe("ALTER TABLE Video ADD COLUMN " + cols[i][0] + " " + cols[i][1] + " " + cols[i][2]);
      } catch (eCol) {
      }
    }
    _columnsHealed = true;
  } catch (eHeal) {
  }
}
export async function POST(request) {
  /* (و149 التحصين) بوابة الأدمن — العملية دي إدارية: من غير جلسة أدمن حقيقية (كوكي موقّع) مرفوضة فورًا. كانت مفتوحة لحد ما المستر بلّغ إن صاحبه فتح لوحة الأدمن من الكونسول */
  try {
    var _aidAdmin = await verifyAdminRequest();
    if (!_aidAdmin) return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  } catch (_eGate) {
    return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const groupKey = String(body.groupKey || "");
    const videoId = String(body.videoId || "");
    const price = Math.max(0, Number(body.price) || 0);
    if (!groupKey && !videoId) {
      return NextResponse.json({ error: "groupKey or videoId required" }, { status: 400 });
    }
    await healVideoColumns();
    var updated = 0;
    if (groupKey) {
      const res = await db.video.updateMany({ where: { groupKey }, data: { price } });
      updated = res.count;
    } else {
      const res = await db.video.updateMany({ where: { id: videoId }, data: { price } });
      updated = res.count;
      if (updated === 0) {
        return NextResponse.json({ error: "Video not found" }, { status: 404 });
      }
    }
    return NextResponse.json({ ok: true, updated, price });
  } catch (error) {
    console.error("Lesson price error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
