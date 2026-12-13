import { db } from "@/lib/db";
import { sendParentPush } from "@/lib/push";
import { resolveParentPushIcon, normalizeParentPhone } from "@/lib/parent-notify";
import { notifyStudent } from "@/lib/notify";
var FALLBACK_PLATFORM_NAME = "\u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F";
function nid() {
  return "asg" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function safeDate(v) {
  if (!v) return null;
  try {
    var d = v instanceof Date ? v : new Date(String(v));
    return isNaN(d.getTime()) ? null : d;
  } catch (e) {
    return null;
  }
}
function parseIds(raw) {
  var s = String(raw || "").trim();
  if (!s) return [];
  try {
    var p = JSON.parse(s);
    if (Array.isArray(p)) return p.map(function(x) {
      return String(x == null ? "" : x).trim();
    }).filter(Boolean);
  } catch (e) {
  }
  return s.split(",").map(function(x) {
    return x.trim();
  }).filter(Boolean);
}
var _tablesReady = false;
export async function ensureAssignmentTables(force) {
  if (_tablesReady && !force) return;
  try {
    var pnCols = await db.$queryRawUnsafe("PRAGMA table_info(parent_notifications)");
    var names = (pnCols || []).map(function(c) {
      return String(c && c.name || "").toLowerCase();
    });
    var need = ["id", "parent_id", "student_name", "message", "is_read", "created_at"];
    var shapeOk = need.every(function(n) {
      return names.indexOf(n) !== -1;
    });
    if (names.length > 0 && !shapeOk) {
      console.warn("[assignment-notify] parent_notifications shape mismatch \u2014 rebuilding (cols: " + names.join(",") + ")");
      try {
        await db.$executeRawUnsafe("DROP TABLE parent_notifications");
      } catch (eD) {
      }
    }
    await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS parent_notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, parent_id TEXT NOT NULL DEFAULT '', student_name TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '', is_read INTEGER NOT NULL DEFAULT 0, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    try {
      await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_pn_parent ON parent_notifications(parent_id, is_read)");
    } catch (e) {
    }
  } catch (e1) {
    console.error("[assignment-notify] ensure parent_notifications failed (ignored):", e1);
  }
  try {
    await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS NotifySweepLog (id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    try {
      await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_nsl_created ON NotifySweepLog(createdAt)");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("DELETE FROM NotifySweepLog WHERE createdAt < datetime('now', '-45 days')");
    } catch (eC) {
    }
  } catch (e2) {
    console.error("[assignment-notify] ensure NotifySweepLog failed (ignored):", e2);
  }
  try {
    var ntCols = await db.$queryRawUnsafe("PRAGMA table_info(Notification)");
    var nNames = (ntCols || []).map(function(c) {
      return String(c && c.name || "").toLowerCase();
    });
    var nNeed = ["id", "studentid", "type", "title", "body", "read", "createdat"];
    var nOk = nNeed.every(function(n) {
      return nNames.indexOf(n) !== -1;
    });
    if (nNames.length > 0 && !nOk) {
      console.warn("[assignment-notify] Notification shape mismatch \u2014 rebuilding (cols: " + nNames.join(",") + ")");
      try {
        await db.$executeRawUnsafe("DROP TABLE Notification");
      } catch (eD2) {
      }
    }
    await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS Notification (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'general', title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', read INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  } catch (e3) {
    console.error("[assignment-notify] ensure Notification failed (ignored):", e3);
  }
  _tablesReady = true;
}
var _brandName = "";
var _brandAt = 0;
async function platformName() {
  var now = Date.now();
  if (_brandName && now - _brandAt < 6e5) return _brandName;
  try {
    var rows = await db.$queryRawUnsafe("SELECT value FROM SiteConfig WHERE key IN ('site_name','siteName') LIMIT 1");
    rows = rows || [];
    if (rows.length && String(rows[0].value || "").trim()) _brandName = String(rows[0].value).trim();
  } catch (e) {
  }
  if (!_brandName) _brandName = FALLBACK_PLATFORM_NAME;
  _brandAt = now;
  return _brandName;
}
async function sweepDone(key) {
  try {
    var rows = await db.$queryRawUnsafe("SELECT id FROM NotifySweepLog WHERE key = ? LIMIT 1", key);
    return !!(rows && rows.length);
  } catch (e) {
    return false;
  }
}
async function markSweep(key) {
  try {
    await db.$executeRawUnsafe("INSERT OR IGNORE INTO NotifySweepLog (id, key, createdAt) VALUES (?, ?, CURRENT_TIMESTAMP)", nid(), key);
  } catch (e) {
    console.error("[assignment-notify] markSweep failed (ignored):", e);
  }
}
async function collectParentTargets(studentId, parentPhone) {
  var targets = [];
  var pushTarget = function(raw) {
    var n = normalizeParentPhone(String(raw || ""));
    if (n && targets.indexOf(n) === -1) targets.push(n);
  };
  pushTarget(parentPhone);
  try {
    var p1 = await db.$queryRawUnsafe("SELECT phone FROM Parent WHERE studentId = ?", String(studentId));
    p1 = p1 || [];
    for (var i = 0; i < p1.length; i++) pushTarget(p1[i] && p1[i].phone);
  } catch (e1) {
  }
  try {
    var links = await db.$queryRawUnsafe("SELECT parentId FROM ParentStudent WHERE studentId = ?", String(studentId));
    links = links || [];
    for (var j = 0; j < links.length; j++) {
      var pid = links[j] && links[j].parentId ? String(links[j].parentId) : "";
      if (!pid) continue;
      try {
        var pr = await db.$queryRawUnsafe("SELECT phone FROM Parent WHERE id = ? LIMIT 1", pid);
        pr = pr || [];
        if (pr.length) pushTarget(pr[0] && pr[0].phone);
      } catch (e2) {
      }
    }
  } catch (e3) {
  }
  return targets;
}
async function writeParentNotice(parentId, studentName, message, payload) {
  try {
    await db.$executeRawUnsafe(
      "INSERT INTO parent_notifications (parent_id, student_name, message, is_read, created_at) VALUES (?, ?, ?, 0, CURRENT_TIMESTAMP)",
      String(parentId || ""),
      String(studentName || "").slice(0, 120),
      String(message || "")
    );
  } catch (eIns) {
    try {
      await ensureAssignmentTables(true);
      await db.$executeRawUnsafe(
        "INSERT INTO parent_notifications (parent_id, student_name, message, is_read, created_at) VALUES (?, ?, ?, 0, CURRENT_TIMESTAMP)",
        String(parentId || ""),
        String(studentName || "").slice(0, 120),
        String(message || "")
      );
    } catch (eIns2) {
      console.error("[assignment-notify] parent insert failed (ignored):", eIns2);
    }
  }
  try {
    await sendParentPush(String(parentId || ""), payload).catch(function() {
      return { sent: 0, failed: 0 };
    });
  } catch (eP) {
  }
}
async function writeStudentNotice(studentId, type, title, body) {
  try {
    await notifyStudent(studentId, type, title, body);
  } catch (e) {
  }
}
function fmtAr(d) {
  try {
    return d.toLocaleString("ar-EG", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  } catch (e) {
    return "";
  }
}
var _studentCols = null;
async function studentColumns() {
  if (_studentCols) return _studentCols;
  try {
    var c = await db.$queryRawUnsafe("PRAGMA table_info(Student)");
    _studentCols = (c || []).map(function(x) {
      return String(x && x.name || "");
    });
  } catch (e) {
    _studentCols = [];
  }
  return _studentCols || [];
}
async function assignmentAudience(kind, item) {
  var explicit = parseIds(item.targetStudentIds);
  var groups = parseIds(item.targetGroupIds);
  var rows = [];
  try {
    if (explicit.length > 0 || groups.length > 0) {
      var cols = await studentColumns();
      var hasGroup = cols.indexOf("groupId") !== -1;
      var hasPhone = cols.indexOf("parentPhone") !== -1;
      var conds = [];
      var args = [];
      if (explicit.length > 0) {
        conds.push("id IN (" + explicit.map(function() {
          return "?";
        }).join(",") + ")");
        for (var i = 0; i < explicit.length; i++) args.push(explicit[i]);
      }
      if (groups.length > 0 && hasGroup) {
        conds.push("groupId IN (" + groups.map(function() {
          return "?";
        }).join(",") + ")");
        for (var g = 0; g < groups.length; g++) args.push(groups[g]);
      }
      if (conds.length === 0) conds.push("1=0");
      rows = await db.$queryRawUnsafe("SELECT id, name" + (hasPhone ? ", parentPhone" : ", '' as parentPhone") + " FROM Student WHERE status IN ('approved','paid','active') AND (" + conds.join(" OR ") + ")", ...args);
    } else {
      var cols2 = await studentColumns();
      var hasPhone2 = cols2.indexOf("parentPhone") !== -1;
      rows = await db.$queryRawUnsafe("SELECT id, name" + (hasPhone2 ? ", parentPhone" : ", '' as parentPhone") + " FROM Student WHERE status IN ('approved','paid','active') AND grade = ?", String(item.grade || ""));
    }
  } catch (eQ) {
    console.error("[assignment-notify] audience query failed (ignored):", eQ);
    rows = [];
  }
  return (rows || []).map(function(r) {
    return { id: String(r.id), name: String(r.name || ""), parentPhone: String(r.parentPhone || "") };
  });
}
async function submittedSet(kind, itemId) {
  var out = /* @__PURE__ */ new Set();
  try {
    var tbl = kind === "exam" ? "ExamResult" : "HomeworkResult";
    var fk = kind === "exam" ? "examId" : "homeworkId";
    var rows = await db.$queryRawUnsafe("SELECT studentId FROM " + tbl + " WHERE " + fk + " = ?", String(itemId));
    rows = rows || [];
    for (var i = 0; i < rows.length; i++) out.add(String(rows[i].studentId));
  } catch (e) {
  }
  return out;
}
export async function notifyAssignmentPosted(opts) {
  try {
    if (!opts || !opts.id) return;
    await ensureAssignmentTables();
    var key = "posted:" + opts.kind + ":" + String(opts.id);
    if (await sweepDone(key)) return;
    var audience = await assignmentAudience(opts.kind, {
      grade: opts.grade,
      targetStudentIds: opts.targetStudentIds || "",
      targetGroupIds: opts.targetGroupIds || ""
    });
    if (!audience.length) return;
    var brand = await platformName();
    var icon = "/push-icon.png";
    try {
      icon = await resolveParentPushIcon();
    } catch (eI) {
    }
    var endD = safeDate(opts.endsAt);
    for (var i = 0; i < audience.length; i++) {
      var stu = audience[i];
      var targets = await collectParentTargets(stu.id, stu.parentPhone);
      if (!targets.length) continue;
      var message;
      var pushTitle;
      var pushBody;
      if (opts.kind === "exam") {
        if (endD) {
          message = [
            "\u23F0 \u0627\u0645\u062A\u062D\u0627\u0646 \u062C\u062F\u064A\u062F \u0645\u0646 \u0645\u0646\u0635\u0629 " + brand,
            "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: " + (stu.name || "\u0627\u0628\u0646\u0643"),
            "\u0646\u0632\u0644 \u0627\u0645\u062A\u062D\u0627\u0646 \xAB" + String(opts.title) + "\xBB",
            "\u0645\u062A\u0627\u062D \u0644\u062D\u062F: " + fmtAr(endD),
            "",
            "\u0627\u0641\u062A\u062D \u062D\u0633\u0627\u0628 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0648\u062A\u0627\u0628\u0639 \u0625\u0646 \u0627\u0628\u0646\u0643 \u064A\u062D\u0644 \u0642\u0628\u0644 \u0627\u0644\u0648\u0642\u062A \u064A\u062E\u0644\u0635.",
            brand
          ].join("\n");
          pushTitle = "\u23F0 \u0627\u0645\u062A\u062D\u0627\u0646 \u062C\u062F\u064A\u062F \u2014 " + brand;
          pushBody = "\u0646\u0632\u0644 \u0627\u0645\u062A\u062D\u0627\u0646 \xAB" + String(opts.title) + "\xBB \u0639\u0644\u0649 " + (stu.name || "\u0627\u0628\u0646\u0643") + " \u2014 \u0645\u062A\u0627\u062D \u0644\u062D\u062F " + fmtAr(endD);
        } else {
          message = [
            "\u{1F4DD} \u0627\u0645\u062A\u062D\u0627\u0646 \u062C\u062F\u064A\u062F \u0645\u0646 \u0645\u0646\u0635\u0629 " + brand,
            "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: " + (stu.name || "\u0627\u0628\u0646\u0643"),
            "\u0646\u0632\u0644 \u0627\u0645\u062A\u062D\u0627\u0646 \xAB" + String(opts.title) + "\xBB",
            "",
            "\u064A\u0627 \u0631\u064A\u062A \u0627\u0628\u0646\u0643 \u064A\u062F\u062E\u0644 \u064A\u062D\u0644\u0647 \u0641\u064A \u0623\u0642\u0631\u0628 \u0648\u0642\u062A \u2014 \u062A\u0642\u062F\u0631 \u062A\u062A\u0627\u0628\u0639 \u0645\u0646 \u062D\u0633\u0627\u0628 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631.",
            brand
          ].join("\n");
          pushTitle = "\u{1F4DD} \u0627\u0645\u062A\u062D\u0627\u0646 \u062C\u062F\u064A\u062F \u2014 " + brand;
          pushBody = "\u0646\u0632\u0644 \u0627\u0645\u062A\u062D\u0627\u0646 \xAB" + String(opts.title) + "\xBB \u0639\u0644\u0649 " + (stu.name || "\u0627\u0628\u0646\u0643") + " \u2014 \u064A\u0627 \u0631\u064A\u062A \u064A\u062D\u0644\u0647 \u0641\u064A \u0623\u0642\u0631\u0628 \u0648\u0642\u062A";
        }
      } else {
        message = [
          "\u{1F4DA} \u0648\u0627\u062C\u0628 \u062C\u062F\u064A\u062F \u0645\u0646 \u0645\u0646\u0635\u0629 " + brand,
          "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: " + (stu.name || "\u0627\u0628\u0646\u0643"),
          "\u0646\u0632\u0644 \u0648\u0627\u062C\u0628 \xAB" + String(opts.title) + "\xBB",
          "",
          "\u064A\u0627 \u0631\u064A\u062A \u0627\u0628\u0646\u0643 \u064A\u062F\u062E\u0644 \u064A\u062D\u0644\u0647 \u0648\u064A\u0633\u0644\u0651\u0645\u0647 \u0641\u064A \u0623\u0642\u0631\u0628 \u0648\u0642\u062A \u2014 \u062A\u0642\u062F\u0631 \u062A\u062A\u0627\u0628\u0639 \u0645\u0646 \u062D\u0633\u0627\u0628 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631.",
          brand
        ].join("\n");
        pushTitle = "\u{1F4DA} \u0648\u0627\u062C\u0628 \u062C\u062F\u064A\u062F \u2014 " + brand;
        pushBody = "\u0646\u0632\u0644 \u0648\u0627\u062C\u0628 \xAB" + String(opts.title) + "\xBB \u0639\u0644\u0649 " + (stu.name || "\u0627\u0628\u0646\u0643") + " \u2014 \u064A\u0627 \u0631\u064A\u062A \u064A\u062D\u0644\u0647 \u0648\u064A\u0633\u0644\u0651\u0645\u0647";
      }
      var payload = { title: pushTitle, body: pushBody, url: "/#parent-login", tag: "asg-posted-" + opts.kind, icon };
      for (var t = 0; t < targets.length; t++) {
        await writeParentNotice(targets[t], stu.name, message, payload);
      }
    }
    await markSweep(key);
  } catch (e) {
    console.error("[assignment-notify] posted notify failed (ignored):", e);
  }
}
var _lastSweepAt = 0;
var _sweeping = false;
var SWEEP_MAX_ITEMS = 3;
var SWEEP_MAX_NOTIFS = 120;
export async function sweepAssignmentNotifications(opts) {
  var out = { posted: 0, due24: 0, overdue: 0, skipped: false, budgetReached: false };
  try {
    var now = Date.now();
    if (!opts || !opts.force) {
      if (_sweeping || now - _lastSweepAt < 45e3) {
        out.skipped = true;
        return out;
      }
    }
    _sweeping = true;
    _lastSweepAt = now;
    await ensureAssignmentTables();
    var notifs = 0;
    var budgetHit = function() {
      if (notifs >= SWEEP_MAX_NOTIFS) {
        out.budgetReached = true;
        return true;
      }
      return false;
    };
    var icon = "/push-icon.png";
    try {
      icon = await resolveParentPushIcon();
    } catch (eI) {
    }
    var brand = await platformName();
    var since = new Date(now - 14 * 24 * 3600 * 1e3).toISOString();
    var examHasEndsAt = false;
    var examHasScheduled = false;
    var hwHasScheduled = false;
    var examHasTarget = false;
    var hwHasTarget = false;
    try {
      var ec = await db.$queryRawUnsafe("PRAGMA table_info(Exam)");
      var eNames = (ec || []).map(function(c) {
        return String(c && c.name || "");
      });
      examHasEndsAt = eNames.indexOf("endsAt") !== -1;
      examHasScheduled = eNames.indexOf("scheduledAt") !== -1;
      examHasTarget = eNames.indexOf("targetStudentIds") !== -1;
    } catch (e) {
    }
    try {
      var hc = await db.$queryRawUnsafe("PRAGMA table_info(Homework)");
      var hNames = (hc || []).map(function(c) {
        return String(c && c.name || "");
      });
      hwHasScheduled = hNames.indexOf("scheduledAt") !== -1;
      hwHasTarget = hNames.indexOf("targetStudentIds") !== -1;
    } catch (e) {
    }
    var items = [];
    try {
      var eSel = "id, title, grade, createdAt" + (examHasEndsAt ? ", endsAt" : "") + (examHasScheduled ? ", scheduledAt" : "") + (examHasTarget ? ", targetStudentIds, targetGroupIds" : "");
      var eRows = await db.$queryRawUnsafe("SELECT " + eSel + " FROM Exam WHERE createdAt >= ?", since);
      for (var ei = 0; ei < (eRows || []).length; ei++) items.push(Object.assign({ kind: "exam" }, eRows[ei]));
    } catch (eE) {
      console.error("[assignment-notify] exam sweep query failed (ignored):", eE);
    }
    try {
      var hSel = "id, title, grade, createdAt" + (hwHasScheduled ? ", scheduledAt" : "") + (hwHasTarget ? ", targetStudentIds, targetGroupIds" : "");
      var hRows = await db.$queryRawUnsafe("SELECT " + hSel + " FROM Homework WHERE createdAt >= ?", since);
      for (var hi = 0; hi < (hRows || []).length; hi++) items.push(Object.assign({ kind: "homework" }, hRows[hi]));
    } catch (eH) {
      console.error("[assignment-notify] homework sweep query failed (ignored):", eH);
    }
    items.sort(function(a, b) {
      return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
    });
    if (items.length > 60) items = items.slice(0, 60);
    for (var k = 0; k < items.length && k < SWEEP_MAX_ITEMS; k++) {
      var it = items[k];
      if (!it || !it.id) continue;
      var kind = it.kind === "exam" ? "exam" : "homework";
      var label = kind === "exam" ? "\u0627\u0645\u062A\u062D\u0627\u0646" : "\u0648\u0627\u062C\u0628";
      var emoji = kind === "exam" ? "\u{1F4DD}" : "\u{1F4DA}";
      var created = safeDate(it.createdAt);
      if (!created) continue;
      var scheduled = safeDate(it.scheduledAt);
      if (scheduled && scheduled.getTime() > now) continue;
      var endsAt = safeDate(it.endsAt);
      var endMs = endsAt ? endsAt.getTime() : 0;
      if (now - created.getTime() <= 24 * 3600 * 1e3) {
        var pk = "posted:" + kind + ":" + String(it.id);
        if (!await sweepDone(pk)) {
          await notifyAssignmentPosted({
            kind,
            id: String(it.id),
            title: String(it.title || ""),
            grade: String(it.grade || ""),
            endsAt: it.endsAt || null,
            targetStudentIds: it.targetStudentIds || "",
            targetGroupIds: it.targetGroupIds || ""
          });
          out.posted++;
        }
      }
      var audience = await assignmentAudience(kind, it);
      if (!audience.length) continue;
      var done = await submittedSet(kind, String(it.id));
      if (kind === "exam" && endMs > now && endMs - now <= 24 * 3600 * 1e3) {
        for (var s1 = 0; s1 < audience.length; s1++) {
          var st1 = audience[s1];
          if (done.has(st1.id)) continue;
          var k1 = "due24:exam:" + String(it.id) + ":" + st1.id;
          if (await sweepDone(k1)) continue;
          var msg1 = [
            "\u26A0\uFE0F \u062A\u062D\u0630\u064A\u0631 \u0645\u0646 \u0645\u0646\u0635\u0629 " + brand,
            "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: " + (st1.name || "\u0627\u0628\u0646\u0643"),
            "\u0627\u0645\u062A\u062D\u0627\u0646 \xAB" + String(it.title) + "\xBB \u0641\u0627\u0636\u0644 \u0639\u0644\u064A\u0647 \u0623\u0642\u0644 \u0645\u0646 24 \u0633\u0627\u0639\u0629",
            "\u0627\u0644\u0648\u0642\u062A \u0628\u064A\u062E\u0644\u0635: " + fmtAr(endsAt),
            "",
            "\u0627\u0628\u0646\u0643 \u0644\u0633\u0647 \u0645\u0627 \u062D\u0644\u0647\u0648\u0634 \u2014 \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u064A\u062D\u0644 \u0628\u0633\u0631\u0639\u0629 \u0642\u0628\u0644 \u0627\u0644\u0648\u0642\u062A \u064A\u062E\u0644\u0635.",
            brand
          ].join("\n");
          var pay1 = {
            title: "\u26A0\uFE0F \u0627\u0645\u062A\u062D\u0627\u0646 \u0641\u0627\u0636\u0644 \u0639\u0644\u064A\u0647 24 \u0633\u0627\u0639\u0629 \u2014 " + brand,
            body: "\u0627\u0645\u062A\u062D\u0627\u0646 \xAB" + String(it.title) + "\xBB \u0641\u0627\u0636\u0644 \u0639\u0644\u064A\u0647 \u0623\u0642\u0644 \u0645\u0646 24 \u0633\u0627\u0639\u0629 \u0648" + (st1.name || "\u0627\u0628\u0646\u0643") + " \u0645\u0627 \u062D\u0644\u0647\u0648\u0634 \u2014 \u064A\u0644\u0627 \u064A\u062F\u062E\u0644 \u064A\u062D\u0644 \u0628\u0633\u0631\u0639\u0629",
            url: "/#parent-login",
            tag: "asg-due24-exam",
            icon
          };
          var t1 = await collectParentTargets(st1.id, st1.parentPhone);
          for (var x1 = 0; x1 < t1.length; x1++) await writeParentNotice(t1[x1], st1.name, msg1, pay1);
          await writeStudentNotice(st1.id, "exam", "\u26A0\uFE0F \u0627\u0645\u062A\u062D\u0627\u0646 \xAB" + String(it.title) + "\xBB \u0641\u0627\u0636\u0644 \u0639\u0644\u064A\u0647 \u0623\u0642\u0644 \u0645\u0646 24 \u0633\u0627\u0639\u0629", "\u064A\u0644\u0627 \u0627\u062F\u062E\u0644 \u0648\u062D\u0644 \u0628\u0633\u0631\u0639\u0629 \u0642\u0628\u0644 \u0627\u0644\u0648\u0642\u062A \u064A\u062E\u0644\u0635 (" + fmtAr(endsAt) + ")");
          await markSweep(k1);
          out.due24++;
          notifs++;
          if (budgetHit()) return out;
        }
      }
      if (kind === "exam" && endMs > 0 && now >= endMs) {
        for (var s2 = 0; s2 < audience.length; s2++) {
          var st2 = audience[s2];
          if (done.has(st2.id)) continue;
          var k2 = "overdl:exam:" + String(it.id) + ":" + st2.id;
          if (await sweepDone(k2)) continue;
          var msg2 = [
            "\u26D4 \u062A\u0646\u0628\u064A\u0647 \u0645\u0646 \u0645\u0646\u0635\u0629 " + brand,
            "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: " + (st2.name || "\u0627\u0628\u0646\u0643"),
            "\u0648\u0642\u062A \u0627\u0645\u062A\u062D\u0627\u0646 \xAB" + String(it.title) + "\xBB \u062E\u0644\u0635 \u0648\u0645\u0627 \u062D\u0644\u0647\u0648\u0634",
            "\u0627\u0644\u0648\u0642\u062A \u0643\u0627\u0646 \u0628\u064A\u062E\u0644\u0635: " + fmtAr(endsAt),
            "",
            "\u0643\u0644\u0645\u0646\u064A \u0644\u0648 \u0641\u064A\u0647 \u0638\u0631\u0641 \u0645\u0639\u064A\u0646 \u2014 \u0648\u062A\u0627\u0628\u0639 \u0628\u0627\u0642\u064A \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0642\u0628\u0644 \u0645\u0627 \u0648\u0642\u062A\u0647\u0627 \u064A\u062E\u0644\u0635.",
            brand
          ].join("\n");
          var pay2 = {
            title: "\u26D4 \u0648\u0642\u062A \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u062E\u0644\u0635 \u2014 " + brand,
            body: "\u0648\u0642\u062A \u0627\u0645\u062A\u062D\u0627\u0646 \xAB" + String(it.title) + "\xBB \u062E\u0644\u0635 \u0648" + (st2.name || "\u0627\u0628\u0646\u0643") + " \u0645\u0627 \u062D\u0644\u0647\u0648\u0634",
            url: "/#parent-login",
            tag: "asg-overdl-exam",
            icon
          };
          var t2 = await collectParentTargets(st2.id, st2.parentPhone);
          for (var x2 = 0; x2 < t2.length; x2++) await writeParentNotice(t2[x2], st2.name, msg2, pay2);
          await writeStudentNotice(st2.id, "exam", "\u26D4 \u0648\u0642\u062A \u0627\u0645\u062A\u062D\u0627\u0646 \xAB" + String(it.title) + "\xBB \u062E\u0644\u0635 \u0648\u0645\u0627 \u062D\u0644\u064A\u062A\u0634", "\u0627\u0644\u0645\u0631\u0629 \u0627\u0644\u062C\u0627\u064A\u0629 \u064A\u0644\u0627 \u062A\u062F\u062E\u0644 \u062A\u062D\u0644 \u0642\u0628\u0644 \u0627\u0644\u0648\u0642\u062A \u064A\u062E\u0644\u0635");
          await markSweep(k2);
          out.overdue++;
          notifs++;
          if (budgetHit()) return out;
        }
        continue;
      }
      if (!(kind === "exam" && endMs > 0) && now - created.getTime() >= 24 * 3600 * 1e3) {
        for (var s3 = 0; s3 < audience.length; s3++) {
          var st3 = audience[s3];
          if (done.has(st3.id)) continue;
          var k3 = "over24:" + kind + ":" + String(it.id) + ":" + st3.id;
          if (await sweepDone(k3)) continue;
          var msg3 = [
            "\u23F0 \u062A\u0646\u0628\u064A\u0647 \u0645\u0646 \u0645\u0646\u0635\u0629 " + brand,
            "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: " + (st3.name || "\u0627\u0628\u0646\u0643"),
            label + " \xAB" + String(it.title) + "\xBB \u0646\u0632\u0644 \u0645\u0646 \u0623\u0643\u062A\u0631 \u0645\u0646 24 \u0633\u0627\u0639\u0629",
            "\u0648\u0644\u0633\u0647 \u0645\u0627 \u062D\u0644\u0647\u0648\u0634 \u0644\u062D\u062F \u062F\u0644\u0648\u0642\u062A\u064A",
            "",
            "\u064A\u0627 \u0631\u064A\u062A \u062A\u0641\u062A\u0643\u0631 \u0627\u0628\u0646\u0643 \u064A\u062F\u062E\u0644 \u0627\u0644\u0645\u0646\u0635\u0629 \u064A\u062D\u0644\u0647 \u0641\u064A \u0623\u0642\u0631\u0628 \u0648\u0642\u062A.",
            brand
          ].join("\n");
          var pay3 = {
            title: "\u23F0 " + label + " \u0645\u0627 \u0627\u062A\u062D\u0644\u0634 \u0645\u0646 24 \u0633\u0627\u0639\u0629 \u2014 " + brand,
            body: label + " \xAB" + String(it.title) + "\xBB \u0646\u0632\u0644 \u0645\u0646 \u0623\u0643\u062A\u0631 \u0645\u0646 24 \u0633\u0627\u0639\u0629 \u0648" + (st3.name || "\u0627\u0628\u0646\u0643") + " \u0645\u0627 \u062D\u0644\u0647\u0648\u0634",
            url: "/#parent-login",
            tag: "asg-over24-" + kind,
            icon
          };
          var t3 = await collectParentTargets(st3.id, st3.parentPhone);
          for (var x3 = 0; x3 < t3.length; x3++) await writeParentNotice(t3[x3], st3.name, msg3, pay3);
          await writeStudentNotice(st3.id, kind, emoji + " " + label + " \xAB" + String(it.title) + "\xBB \u0646\u0632\u0644 \u0645\u0646 \u0623\u0643\u062A\u0631 \u0645\u0646 24 \u0633\u0627\u0639\u0629 \u0648\u0645\u0627 \u062D\u0644\u064A\u062A\u0648\u0634", "\u064A\u0644\u0627 \u0627\u062F\u062E\u0644 \u062D\u0644\u0647 \u062F\u0644\u0648\u0642\u062A\u064A \u0642\u0628\u0644 \u0645\u0627 \u062A\u062A\u0631\u0627\u0643\u0645 \u0639\u0644\u064A\u0643");
          await markSweep(k3);
          out.overdue++;
          notifs++;
          if (budgetHit()) return out;
        }
      }
    }
    return out;
  } catch (e) {
    console.error("[assignment-notify] sweep failed (ignored):", e);
    return out;
  } finally {
    _sweeping = false;
  }
}
