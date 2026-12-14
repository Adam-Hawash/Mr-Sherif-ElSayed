// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { ensureDeviceMessageTables } from "@/lib/device-messages";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export var maxDuration = 10;
function cleanText(v, max) {
  return String(v == null ? "" : v).trim().slice(0, max);
}
export async function GET(request) {
  try {
    /* التحصين v2: رسايل الجهاز (قفل التليفون) — سماح عالي للجهاز الشاطر
       بس مع حد أعلى يمنع السحب الجماعي */
    var dmBlocked = rateLimitRequest(request, { key: "dev-msg-g:ip:" + clientIp(request), limit: 60, message: "طلبات كتيرة أوي" });
    if (dmBlocked) return dmBlocked;
    await ensureDeviceMessageTables();
    var url = new URL(request.url);
    var deviceId = cleanText(url.searchParams.get("deviceId"), 80);
    if (deviceId.length < 8) return NextResponse.json({ messages: [] });
    var rows = await db.$queryRawUnsafe(
      "SELECT id, title, body, createdAt FROM DeviceMessage WHERE deviceId = ? AND status = 'unread' ORDER BY createdAt DESC LIMIT 5",
      deviceId
    ) || [];
    return NextResponse.json({ messages: rows });
  } catch (error) {
    console.error("[DeviceMessages] GET error:", error);
    return NextResponse.json({ messages: [] });
  }
}
export async function POST(request) {
  try {
    var dmBlocked2 = rateLimitRequest(request, { key: "dev-msg-p:ip:" + clientIp(request), limit: 30, message: "طلبات كتيرة أوي" });
    if (dmBlocked2) return dmBlocked2;
    await ensureDeviceMessageTables();
    var body = {};
    try {
      body = await request.json();
    } catch (e) {
    }
    var deviceId = cleanText(body.deviceId, 80);
    if (deviceId.length < 8) return NextResponse.json({ ok: false }, { status: 400 });
    var ids = Array.isArray(body.ids) ? body.ids.map(function(x) {
      return cleanText(x, 64);
    }).filter(Boolean).slice(0, 10) : [];
    if (ids.length) {
      var ph = ids.map(function() {
        return "?";
      }).join(",");
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "UPDATE DeviceMessage SET status = 'read', updatedAt = CURRENT_TIMESTAMP WHERE deviceId = ? AND id IN (" + ph + ")",
          deviceId,
          ...ids
        );
      });
    } else {
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "UPDATE DeviceMessage SET status = 'read', updatedAt = CURRENT_TIMESTAMP WHERE deviceId = ?",
          deviceId
        );
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DeviceMessages] POST error:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
