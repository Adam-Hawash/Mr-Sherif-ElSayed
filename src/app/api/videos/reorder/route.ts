import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { isAdmin, ensureVideoTable } from "@/lib/video-guard-server";
export const dynamic = "force-dynamic";
export async function POST(request) {
  try {
    const body = await request.json();
    const { adminId, orders, mode, units } = body;
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D" }, { status: 401 });
    }
    if (mode === "lessons") {
      if (!Array.isArray(units) || units.length === 0) {
        return NextResponse.json({ error: "\u0644\u0627\u0632\u0645 \u062A\u0628\u0639\u062A \u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u062F\u0631\u0648\u0633" }, { status: 400 });
      }
      await ensureVideoTable();
      const writes = [];
      for (let i = 0; i < units.length; i++) {
        const ids2 = (Array.isArray(units[i]) ? units[i] : []).map((x) => String(x || "")).filter(Boolean);
        if (!ids2.length) continue;
        writes.push(db.video.updateMany({ where: { id: { in: ids2 } }, data: { sortIndex: i + 1 } }));
      }
      if (!writes.length) return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A \u0641\u064A \u0627\u0644\u062A\u0631\u062A\u064A\u0628" }, { status: 400 });
      /* (و144) تنفيذ بالتتابع — $transaction الدفعي كان بيرجّع نجاح بدون تنفيذ مع libsql */
      await safeWrite(async function() {
        for (var w = 0; w < writes.length; w++) {
          await writes[w];
        }
        return true;
      });
      return NextResponse.json({ success: true });
    }
    if (!Array.isArray(orders) || orders.length === 0) {
      return NextResponse.json({ error: "\u0644\u0627\u0632\u0645 \u062A\u0628\u0639\u062A \u0627\u0644\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u062C\u062F\u064A\u062F" }, { status: 400 });
    }
    const ids = orders.map((o) => String(o.id || ""));
    const rows = await db.video.findMany({
      where: { id: { in: ids } },
      select: { id: true, groupKey: true }
    });
    const keys = new Set(rows.map((r) => r.groupKey));
    if (keys.size > 1) {
      return NextResponse.json({ error: "\u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A \u062F\u064A \u0645\u0634 \u0623\u062C\u0632\u0627\u0621 \u0646\u0641\u0633 \u0627\u0644\u062F\u0631\u0633" }, { status: 400 });
    }
    await safeWrite(async function() {
      /* (و144) تنفيذ بالتتابع بدل الدفعة الصامتة */
      const updates = orders.map(
        (o) => db.video.update({ where: { id: String(o.id) }, data: { orderIndex: Math.max(0, Number(o.orderIndex) || 0) } })
      );
      for (var u2 = 0; u2 < updates.length; u2++) {
        await updates[u2];
      }
      return true;
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "\u0641\u0634\u0644 \u062D\u0641\u0638 \u0627\u0644\u062A\u0631\u062A\u064A\u0628: " + String(error && error.message || error).slice(0, 160) }, { status: 500 });
  }
}
