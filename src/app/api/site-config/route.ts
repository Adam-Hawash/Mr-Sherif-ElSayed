// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
const PUBLIC_KEYS = ["grades_data", "schedule_data", "video_sequence_lock", "wm_enabled", "wm_opacity", "wm_interval"];
export async function GET(request) {
  try {
    var sp = new URL(request.url).searchParams;
    if (sp.get("all") === "1" && await isAdmin(sp.get("adminId"))) {
      const all = await db.siteConfig.findMany({ orderBy: { updatedAt: "desc" } });
      return NextResponse.json(all);
    }
    const rows = await db.siteConfig.findMany({
      where: { key: { in: PUBLIC_KEYS } },
      orderBy: { updatedAt: "desc" }
    });
    return NextResponse.json(rows.map(function(r) {
      return { key: r.key, value: r.value, updatedAt: r.updatedAt };
    }));
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch configs" }, { status: 500 });
  }
}
export async function PUT(request) {
  try {
    /* التحصين v2: كتابة إعدادات الحماية — 10/دقيقة (الصلاحية موجودة قبل كده) */
    var scBlocked = rateLimitRequest(request, { key: "site-config-w:ip:" + clientIp(request), limit: 10, message: "طلبات كتابة كتيرة أوي — استنى دقيقة" });
    if (scBlocked) return scBlocked;
    const { key, value } = await request.json();
    if (typeof key !== "string" || key.length === 0 || key.length > 120) {
      return NextResponse.json({ error: "\u0645\u0641\u062A\u0627\u062D \u063A\u064A\u0631 \u0635\u0627\u0644\u062D" }, { status: 400 });
    }
    if (key === "session_secret") {
      return NextResponse.json({ error: "\u0645\u0641\u062A\u0627\u062D \u0645\u062D\u0645\u064A" }, { status: 403 });
    }
    const adminId = new URL(request.url).searchParams.get("adminId");
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    /* (و144ب) نفس درس upsert اللي بيفشل صامت في الإنشاء — SQL خام موثوق */
    await safeWrite(function() {
      return db.$executeRawUnsafe(
        "INSERT INTO SiteConfig (key, value, \"updatedAt\") VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, \"updatedAt\" = CURRENT_TIMESTAMP",
        String(key),
        String(value)
      );
    });
    const updated = await db.siteConfig.findUnique({ where: { key } });
    return NextResponse.json(updated || { key, value: String(value) });
  } catch (error) {
    return NextResponse.json({ error: "Failed to update config" }, { status: 500 });
  }
}
export async function POST(request) {
  return PUT(request);
}
