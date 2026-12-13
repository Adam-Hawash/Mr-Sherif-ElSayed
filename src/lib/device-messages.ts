// @ts-nocheck
import { db } from "@/lib/db";
var ensured = false;
export async function ensureDeviceMessageTables() {
  if (ensured) return;
  try {
    await db.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS DeviceMessage (
      id TEXT PRIMARY KEY,
      deviceId TEXT NOT NULL DEFAULT '',
      title TEXT DEFAULT '',
      body TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'unread',
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
    try {
      await db.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_devicemessage_device ON DeviceMessage(deviceId, status)`);
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe(`ALTER TABLE Complaint ADD COLUMN deviceId TEXT DEFAULT ''`);
    } catch (e) {
    }
    ensured = true;
  } catch (e) {
    console.error("[DeviceMessages] ensure tables failed:", String(e && e.message || e));
  }
}
export async function insertDeviceMessage(deviceId, title, body, phone) {
  try {
    var dev = String(deviceId || "").trim().slice(0, 80);
    if (dev.length < 8) return;
    await ensureDeviceMessageTables();
    var id = "dvm_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await db.$executeRawUnsafe(
      `INSERT INTO DeviceMessage (id, deviceId, title, body, phone, status, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, 'unread', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      id,
      dev,
      String(title || "").slice(0, 300),
      String(body || "").slice(0, 2e3),
      String(phone || "").slice(0, 20)
    );
  } catch (e) {
    console.error("[DeviceMessages] insert failed:", String(e && e.message || e));
  }
}
