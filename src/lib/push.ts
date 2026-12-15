import webpush from "web-push";
import { db } from "@/lib/db";
var VAPID_PUBLIC_KEY = "BLO8PJ-WKJGxkqkG6RIhMp3TEBOrTmm-B_EaKKvI9WiCFg_VW7hmpM02VR4V0eSle1tJD4uyVdf90xaCjzsuZ3E";
var VAPID_PRIVATE_KEY = "LR38I_e2--dIJEz712I7yLkU4IPI46M5h0NlPYxkWs0";
var VAPID_SUBJECT = "mailto:sherifelsayed@platform.com";
var _vapidReady = false;
function ensureVapid() {
  if (_vapidReady) return;
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    _vapidReady = true;
  } catch (e) {
    console.error("[push] setVapidDetails failed:", e);
  }
}
export function getParentPushPublicKey() {
  ensureVapid();
  return VAPID_PUBLIC_KEY;
}
var _ppsTableReady = false;
export async function ensureParentPushTable(force) {
  if (_ppsTableReady && !force) return;
  try {
    await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS ParentPushSubscription (id TEXT PRIMARY KEY, parentId TEXT NOT NULL DEFAULT '', endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL DEFAULT '', auth TEXT NOT NULL DEFAULT '', userAgent TEXT NOT NULL DEFAULT '', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    try {
      await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_pps_parent ON ParentPushSubscription(parentId)");
    } catch (e) {
    }
    _ppsTableReady = true;
  } catch (e) {
    console.error("[push] ensure table failed (ignored):", e);
  }
}
export async function saveParentPushSubscription(parentId, sub, userAgent) {
  try {
    await ensureParentPushTable();
    var endpoint = String(sub.endpoint || "");
    if (!parentId || !endpoint) return false;
    var existing = null;
    try {
      existing = await db.parentPushSubscription.findUnique({ where: { endpoint } });
    } catch (e) {
    }
    if (existing && existing.id) {
      await db.parentPushSubscription.update({
        where: { endpoint },
        data: { parentId, p256dh: String(sub.p256dh || ""), auth: String(sub.auth || ""), userAgent: String(userAgent || "").slice(0, 250) }
      });
    } else {
      await db.parentPushSubscription.create({
        data: { parentId, endpoint, p256dh: String(sub.p256dh || ""), auth: String(sub.auth || ""), userAgent: String(userAgent || "").slice(0, 250) }
      });
    }
    return true;
  } catch (e) {
    try {
      await ensureParentPushTable(true);
      await db.parentPushSubscription.create({
        data: { parentId, endpoint: String(sub.endpoint || ""), p256dh: String(sub.p256dh || ""), auth: String(sub.auth || ""), userAgent: String(userAgent || "").slice(0, 250) }
      });
      return true;
    } catch (e2) {
      console.error("[push] save subscription failed (ignored):", e2);
      return false;
    }
  }
}
export async function deleteParentPushSubscription(endpoint) {
  try {
    await ensureParentPushTable();
    await db.parentPushSubscription.deleteMany({ where: { endpoint: String(endpoint || "") } });
  } catch (e) {
    console.error("[push] delete subscription failed (ignored):", e);
  }
}
var _spsTableReady = false;
export async function ensureStudentPushTable(force) {
  if (_spsTableReady && !force) return;
  try {
    await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS StudentPushSubscription (id TEXT PRIMARY KEY, studentId TEXT NOT NULL DEFAULT '', endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL DEFAULT '', auth TEXT NOT NULL DEFAULT '', userAgent TEXT NOT NULL DEFAULT '', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    try {
      await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_sps_student ON StudentPushSubscription(studentId)");
    } catch (e) {
    }
    _spsTableReady = true;
  } catch (e) {
    console.error("[push] ensure student table failed (ignored):", e);
  }
}
export async function saveStudentPushSubscription(studentId, sub, userAgent) {
  try {
    await ensureStudentPushTable();
    var endpoint = String(sub.endpoint || "");
    if (!studentId || !endpoint) return false;
    var existing = null;
    try {
      existing = await db.studentPushSubscription.findUnique({ where: { endpoint } });
    } catch (e) {
    }
    if (existing && existing.id) {
      await db.studentPushSubscription.update({
        where: { endpoint },
        data: { studentId, p256dh: String(sub.p256dh || ""), auth: String(sub.auth || ""), userAgent: String(userAgent || "").slice(0, 250) }
      });
    } else {
      await db.studentPushSubscription.create({
        data: { studentId, endpoint, p256dh: String(sub.p256dh || ""), auth: String(sub.auth || ""), userAgent: String(userAgent || "").slice(0, 250) }
      });
    }
    return true;
  } catch (e) {
    try {
      await ensureStudentPushTable(true);
      await db.$executeRawUnsafe(
        "INSERT INTO StudentPushSubscription (id, studentId, endpoint, p256dh, auth, userAgent) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET studentId = excluded.studentId, p256dh = excluded.p256dh, auth = excluded.auth, userAgent = excluded.userAgent, updatedAt = CURRENT_TIMESTAMP",
        "sps" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        studentId,
        String(sub.endpoint || ""),
        String(sub.p256dh || ""),
        String(sub.auth || ""),
        String(userAgent || "").slice(0, 250)
      );
      return true;
    } catch (e2) {
      console.error("[push] save student subscription failed (ignored):", e2);
      return false;
    }
  }
}
export async function deleteStudentPushSubscription(endpoint) {
  try {
    await ensureStudentPushTable();
    await db.$executeRawUnsafe("DELETE FROM StudentPushSubscription WHERE endpoint = ?", String(endpoint || ""));
  } catch (e) {
    console.error("[push] delete student subscription failed (ignored):", e);
  }
}
export async function sendStudentPush(studentId, payload) {
  var out = { sent: 0, failed: 0 };
  try {
    if (!studentId) return out;
    await ensureStudentPushTable();
    var subs = [];
    try {
      subs = await db.$queryRawUnsafe("SELECT endpoint, p256dh, auth FROM StudentPushSubscription WHERE studentId = ?", String(studentId));
    } catch (e) {
      subs = [];
    }
    if (!subs || !subs.length) return out;
    ensureVapid();
    var body = JSON.stringify(payload || {});
    await Promise.all(subs.map(async function(s) {
      if (!s || !s.endpoint) return;
      try {
        await Promise.race([
          webpush.sendNotification(
            { endpoint: String(s.endpoint), keys: { p256dh: String(s.p256dh || ""), auth: String(s.auth || "") } },
            body,
            { TTL: 86400 }
          ),
          new Promise(function(_, rej) {
            setTimeout(function() {
              rej(new Error("push timeout"));
            }, 8e3);
          })
        ]);
        out.sent++;
      } catch (err) {
        out.failed++;
        var status = err && err.statusCode ? Number(err.statusCode) : 0;
        if (status === 404 || status === 410) {
          try {
            await db.$executeRawUnsafe("DELETE FROM StudentPushSubscription WHERE endpoint = ?", String(s.endpoint));
          } catch (eDel) {
          }
        }
        console.error("[push] student send failed (ignored): status=" + status + " " + String(err && err.message || err).slice(0, 120));
      }
    }));
  } catch (e) {
    console.error("[push] sendStudentPush failed (ignored):", e);
  }
  return out;
}
export async function sendParentPush(parentId, payload) {
  var out = { sent: 0, failed: 0 };
  try {
    if (!parentId) return out;
    await ensureParentPushTable();
    var subs = [];
    try {
      subs = await db.parentPushSubscription.findMany({ where: { parentId: String(parentId) } });
    } catch (e) {
      subs = [];
    }
    if (!subs || !subs.length) return out;
    ensureVapid();
    var body = JSON.stringify(payload || {});
    await Promise.all(subs.map(async function(s) {
      if (!s || !s.endpoint) return;
      try {
        await Promise.race([
          webpush.sendNotification(
            { endpoint: String(s.endpoint), keys: { p256dh: String(s.p256dh || ""), auth: String(s.auth || "") } },
            body,
            { TTL: 86400 }
          ),
          new Promise(function(_, rej) {
            setTimeout(function() {
              rej(new Error("push timeout"));
            }, 8e3);
          })
        ]);
        out.sent++;
      } catch (err) {
        out.failed++;
        var status = err && err.statusCode ? Number(err.statusCode) : 0;
        if (status === 404 || status === 410) {
          try {
            await db.parentPushSubscription.deleteMany({ where: { endpoint: String(s.endpoint) } });
          } catch (eDel) {
          }
        }
        console.error("[push] send failed (ignored): status=" + status + " " + String(err && err.message || err).slice(0, 120));
      }
    }));
  } catch (e) {
    console.error("[push] sendParentPush failed (ignored):", e);
  }
  return out;
}

/* ============================================================
   (و138) بث جماعي لكل الموبايلات — طلاب وأولياء أمور معًا:
   «تبعت رسالة اشعار لكل الموبايلات، سواء بتاعه الطلبه او
   اولياء الامور» — بيستخدم الجدولين مع بعض ويشيل الاشتراكات
   الميتة (404/410) لوحدها.
   ============================================================ */
export async function sendPushToEveryone(payload) {
  var out = { sent: 0, failed: 0 };
  try {
    await ensureStudentPushTable();
    await ensureParentPushTable();
    var subs = [];
    try {
      subs = await db.$queryRawUnsafe("SELECT endpoint, p256dh, auth FROM StudentPushSubscription");
    } catch (e1) {
      subs = [];
    }
    try {
      var parents = await db.parentPushSubscription.findMany({});
      subs = (subs || []).concat((parents || []).map(function(p) {
        return { endpoint: p.endpoint, p256dh: p.p256dh, auth: p.auth };
      }));
    } catch (e2) {
    }
    if (!subs || !subs.length) return out;
    ensureVapid();
    var body = JSON.stringify(payload || {});
    await Promise.all(subs.map(async function(s) {
      if (!s || !s.endpoint) return;
      try {
        await Promise.race([
          webpush.sendNotification(
            { endpoint: String(s.endpoint), keys: { p256dh: String(s.p256dh || ""), auth: String(s.auth || "") } },
            body,
            { TTL: 86400 }
          ),
          new Promise(function(_, rej) {
            setTimeout(function() {
              rej(new Error("push timeout"));
            }, 8e3);
          })
        ]);
        out.sent++;
      } catch (err) {
        out.failed++;
        var status = err && err.statusCode ? Number(err.statusCode) : 0;
        if (status === 404 || status === 410) {
          try {
            await db.$executeRawUnsafe("DELETE FROM StudentPushSubscription WHERE endpoint = ?", String(s.endpoint));
          } catch (eD1) {
          }
          try {
            await db.parentPushSubscription.deleteMany({ where: { endpoint: String(s.endpoint) } });
          } catch (eD2) {
          }
        }
        console.error("[push] everyone send failed (ignored): status=" + status);
      }
    }));
  } catch (e) {
    console.error("[push] sendPushToEveryone failed (ignored):", e);
  }
  return out;
}
