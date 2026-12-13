import { db } from "@/lib/db";
import { sendParentPush } from "@/lib/push";
export const PARENT_EXAM_TEMPLATE = [
  "\u{1F393} \u0645\u062A\u0627\u0628\u0639\u0629 \u0645\u0646 \u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F",
  "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: {student}",
  "\u0633\u0644\u0651\u0645 \u0627\u0645\u062A\u062D\u0627\u0646 \xAB{title}\xBB",
  "\u0627\u0644\u062F\u0631\u062C\u0629: {score} \u0645\u0646 {max} \u2014 \u0627\u0644\u0646\u0633\u0628\u0629 {percent}%",
  "",
  "\u062A\u0642\u062F\u0631 \u062A\u0634\u0648\u0641 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644 \u0627\u0644\u0643\u0627\u0645\u0644\u0629 \u0648\u0625\u062C\u0627\u0628\u0627\u062A \u0627\u0628\u0646\u0643 \u0645\u0646 \u062D\u0633\u0627\u0628 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629.",
  "Mr. Sherif ElSayed"
].join("\n");
export const PARENT_HOMEWORK_TEMPLATE = [
  "\u{1F4DD} \u0645\u062A\u0627\u0628\u0639\u0629 \u0645\u0646 \u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F",
  "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: {student}",
  "\u0633\u0644\u0651\u0645 \u0648\u0627\u062C\u0628 \xAB{title}\xBB",
  "\u0627\u0644\u062F\u0631\u062C\u0629: {score} \u0645\u0646 {max} \u2014 \u0627\u0644\u0646\u0633\u0628\u0629 {percent}%",
  "",
  "\u062A\u0642\u062F\u0631 \u062A\u0634\u0648\u0641 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644 \u0627\u0644\u0643\u0627\u0645\u0644\u0629 \u0648\u0625\u062C\u0627\u0628\u0627\u062A \u0627\u0628\u0646\u0643 \u0645\u0646 \u062D\u0633\u0627\u0628 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629.",
  "Mr. Sherif ElSayed"
].join("\n");
export const PARENT_SUBMIT_EXAM_TEMPLATE = [
  "\u{1F4E5} \u062A\u0633\u0644\u064A\u0645 \u062C\u062F\u064A\u062F \u0645\u0646 \u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F",
  "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: {student}",
  "\u0633\u0644\u0651\u0645 \u0627\u0645\u062A\u062D\u0627\u0646 \xAB{title}\xBB \u0644\u0644\u062A\u0648",
  "",
  "\u0627\u0644\u062A\u0635\u062D\u064A\u062D \u062C\u0627\u0631\u064A \u062F\u0644\u0648\u0642\u062A\u064A \u2014 \u0625\u0634\u0639\u0627\u0631 \u0627\u0644\u062F\u0631\u062C\u0629 \u0647\u064A\u0648\u0635\u0644\u0643 \u0641\u064A \u0631\u0633\u0627\u0644\u0629 \u062A\u0627\u0646\u064A\u0629 \u062D\u0627\u0644 \u0645\u0627 \u064A\u062E\u0644\u0635.",
  "Mr. Sherif ElSayed"
].join("\n");
export const PARENT_SUBMIT_HOMEWORK_TEMPLATE = [
  "\u{1F4E5} \u062A\u0633\u0644\u064A\u0645 \u062C\u062F\u064A\u062F \u0645\u0646 \u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F",
  "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: {student}",
  "\u0633\u0644\u0651\u0645 \u0648\u0627\u062C\u0628 \xAB{title}\xBB \u0644\u0644\u062A\u0648",
  "",
  "\u0627\u0644\u062A\u0635\u062D\u064A\u062D \u062C\u0627\u0631\u064A \u062F\u0644\u0648\u0642\u062A\u064A \u2014 \u0625\u0634\u0639\u0627\u0631 \u0627\u0644\u062F\u0631\u062C\u0629 \u0647\u064A\u0648\u0635\u0644\u0643 \u0641\u064A \u0631\u0633\u0627\u0644\u0629 \u062A\u0627\u0646\u064A\u0629 \u062D\u0627\u0644 \u0645\u0627 \u064A\u062E\u0644\u0635.",
  "Mr. Sherif ElSayed"
].join("\n");
export const PARENT_PUSH_EXAM_TITLE = "\u{1F514} \u0645\u062A\u0627\u0628\u0639\u0629 \u0645\u0646 \u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F";
export const PARENT_PUSH_HOMEWORK_TITLE = "\u{1F4DD} \u0645\u062A\u0627\u0628\u0639\u0629 \u0645\u0646 \u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F";
export const PARENT_PUSH_EXAM_BODY = "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629 {student} \u0633\u0644\u0651\u0645 \u0627\u0645\u062A\u062D\u0627\u0646 \xAB{title}\xBB \u2014 \u0627\u0644\u062F\u0631\u062C\u0629: {score} \u0645\u0646 {max} ({percent}%)";
export const PARENT_PUSH_HOMEWORK_BODY = "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629 {student} \u0633\u0644\u0651\u0645 \u0648\u0627\u062C\u0628 \xAB{title}\xBB \u2014 \u0627\u0644\u062F\u0631\u062C\u0629: {score} \u0645\u0646 {max} ({percent}%)";
export const PARENT_PUSH_SUBMIT_EXAM_TITLE = "\u{1F4E5} \u062A\u0633\u0644\u064A\u0645 \u062C\u062F\u064A\u062F \u2014 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F";
export const PARENT_PUSH_SUBMIT_HOMEWORK_TITLE = "\u{1F4E5} \u062A\u0633\u0644\u064A\u0645 \u062C\u062F\u064A\u062F \u2014 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F";
export const PARENT_PUSH_SUBMIT_EXAM_BODY = "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629 {student} \u0633\u0644\u0651\u0645 \u0627\u0645\u062A\u062D\u0627\u0646 \xAB{title}\xBB \u2014 \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u062C\u0627\u0631\u064A \u0648\u0625\u0634\u0639\u0627\u0631 \u0627\u0644\u062F\u0631\u062C\u0629 \u062C\u0627\u064A";
export const PARENT_PUSH_SUBMIT_HOMEWORK_BODY = "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629 {student} \u0633\u0644\u0651\u0645 \u0648\u0627\u062C\u0628 \xAB{title}\xBB \u2014 \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u062C\u0627\u0631\u064A \u0648\u0625\u0634\u0639\u0627\u0631 \u0627\u0644\u062F\u0631\u062C\u0629 \u062C\u0627\u064A";
function isValidNotifIcon(p) {
  if (!p) return false;
  if (/\.svg(\?.*)?$/i.test(p)) return false;
  return /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(p);
}
var _pushIcon = "";
export async function resolveParentPushIcon() {
  if (_pushIcon) return _pushIcon;
  try {
    var rowsIcon = await db.$queryRawUnsafe("SELECT key, value FROM SiteConfig WHERE key IN ('favicon_url','site_logo')");
    rowsIcon = rowsIcon || [];
    var vIcon = "";
    for (var ri = 0; ri < rowsIcon.length; ri++) {
      if (String(rowsIcon[ri] && rowsIcon[ri].key) === "favicon_url") {
        vIcon = String(rowsIcon[ri] && rowsIcon[ri].value || "");
        break;
      }
    }
    if (!isValidNotifIcon(vIcon)) {
      vIcon = "";
      for (var rj = 0; rj < rowsIcon.length; rj++) {
        if (String(rowsIcon[rj] && rowsIcon[rj].key) === "site_logo") {
          vIcon = String(rowsIcon[rj] && rowsIcon[rj].value || "");
          break;
        }
      }
    }
    if (isValidNotifIcon(vIcon)) _pushIcon = vIcon;
  } catch (e) {
  }
  if (!_pushIcon) _pushIcon = "/push-icon.png";
  return _pushIcon;
}
export async function buildParentSubmitPushPayload(kind, studentName, title) {
  var t = kind === "exam" ? PARENT_PUSH_SUBMIT_EXAM_TITLE : PARENT_PUSH_SUBMIT_HOMEWORK_TITLE;
  var b = kind === "exam" ? PARENT_PUSH_SUBMIT_EXAM_BODY : PARENT_PUSH_SUBMIT_HOMEWORK_BODY;
  var body = String(b).split("{student}").join(String(studentName || "\u0627\u0644\u0637\u0627\u0644\u0628")).split("{title}").join(String(title || ""));
  var icon = "/push-icon.png";
  try {
    icon = await resolveParentPushIcon();
  } catch (e) {
  }
  return {
    title: String(t),
    body,
    url: "/#parent-login",
    tag: "parent-" + kind + "-sub",
    icon
  };
}
export async function buildParentPushPayload(kind, studentName, title, score, maxScore) {
  var s = Number(score) || 0;
  var m = Number(maxScore) || 0;
  var pct = m > 0 ? Math.round(s / m * 100) : 0;
  var t = kind === "exam" ? PARENT_PUSH_EXAM_TITLE : PARENT_PUSH_HOMEWORK_TITLE;
  var b = kind === "exam" ? PARENT_PUSH_EXAM_BODY : PARENT_PUSH_HOMEWORK_BODY;
  var body = String(b).split("{student}").join(String(studentName || "\u0627\u0644\u0637\u0627\u0644\u0628")).split("{title}").join(String(title || "")).split("{score}").join(String(s)).split("{max}").join(String(m)).split("{percent}").join(String(pct));
  var icon = "/push-icon.png";
  try {
    icon = await resolveParentPushIcon();
  } catch (e) {
  }
  return {
    title: String(t),
    body,
    url: "/#parent-login",
    /* ضغطة الإشعار بتفتح شاشة دخول ولي الأمر */
    tag: "parent-" + kind,
    icon
  };
}
export function buildParentSubmitMessage(kind, studentName, title) {
  var tpl = kind === "exam" ? PARENT_SUBMIT_EXAM_TEMPLATE : PARENT_SUBMIT_HOMEWORK_TEMPLATE;
  return String(tpl).split("{student}").join(String(studentName || "\u0627\u0644\u0637\u0627\u0644\u0628")).split("{title}").join(String(title || ""));
}
export function buildParentMessage(kind, studentName, title, score, maxScore) {
  var s = Number(score) || 0;
  var m = Number(maxScore) || 0;
  var pct = m > 0 ? Math.round(s / m * 100) : 0;
  var tpl = kind === "exam" ? PARENT_EXAM_TEMPLATE : PARENT_HOMEWORK_TEMPLATE;
  return String(tpl).split("{student}").join(String(studentName || "\u0627\u0644\u0637\u0627\u0644\u0628")).split("{title}").join(String(title || "")).split("{score}").join(String(s)).split("{max}").join(String(m)).split("{percent}").join(String(pct));
}
export function normalizeParentPhone(raw) {
  var t = String(raw || "");
  t = t.replace(/[٠-٩]/g, function(d) {
    return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d));
  });
  t = t.replace(/[۰-۹]/g, function(d) {
    return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d));
  });
  var digits = t.replace(/[^0-9]/g, "");
  if (digits.length === 12 && digits.indexOf("20") === 0) digits = "0" + digits.slice(2);
  else if (digits.length > 11) digits = digits.slice(digits.length - 11);
  else if (digits.length === 10 && digits.indexOf("1") === 0) digits = "0" + digits;
  return digits.length === 11 && digits.charAt(0) === "0" ? digits : "";
}
var _pnTableReady = false;
export async function ensureParentNotificationsTable(force) {
  if (_pnTableReady && !force) return;
  try {
    try {
      var cols = await db.$queryRawUnsafe("PRAGMA table_info(parent_notifications)");
      var names = (cols || []).map(function(c) {
        return String(c && c.name || "").toLowerCase();
      });
      var need = ["id", "parent_id", "student_name", "message", "is_read", "created_at"];
      var ok = need.every(function(n) {
        return names.indexOf(n) !== -1;
      });
      if (names.length > 0 && !ok) {
        console.warn("[parent-notify] parent_notifications shape mismatch \u2014 rebuilding (cols: " + names.join(",") + ")");
        try {
          await db.$executeRawUnsafe("DROP TABLE parent_notifications");
        } catch (eD) {
        }
      }
    } catch (eP) {
    }
    await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS parent_notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, parent_id TEXT NOT NULL DEFAULT '', student_name TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '', is_read INTEGER NOT NULL DEFAULT 0, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    try {
      await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_pn_parent ON parent_notifications(parent_id, is_read)");
    } catch (e) {
    }
    try {
      await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_pn_created ON parent_notifications(created_at)");
    } catch (e) {
    }
    _pnTableReady = true;
  } catch (e) {
    console.error("[parent-notify] ensure table failed (ignored):", e);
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
async function dispatchParentNotice(targets, studentName, message, payload) {
  for (var k = 0; k < targets.length; k++) {
    try {
      await db.$executeRawUnsafe(
        "INSERT INTO parent_notifications (parent_id, student_name, message, is_read, created_at) VALUES (?, ?, ?, 0, CURRENT_TIMESTAMP)",
        targets[k],
        studentName.slice(0, 120),
        message
      );
    } catch (eIns) {
      try {
        await ensureParentNotificationsTable(true);
        await db.$executeRawUnsafe(
          "INSERT INTO parent_notifications (parent_id, student_name, message, is_read, created_at) VALUES (?, ?, ?, 0, CURRENT_TIMESTAMP)",
          targets[k],
          studentName.slice(0, 120),
          message
        );
      } catch (eIns2) {
        console.error("[parent-notify] insert failed (ignored):", eIns2);
      }
    }
  }
  try {
    var pushOut = await Promise.all(targets.map(function(t) {
      return sendParentPush(t, payload).catch(function() {
        return { sent: 0, failed: 0 };
      });
    }));
    for (var w = 0; w < pushOut.length; w++) {
      var pr = pushOut[w];
      if (pr && pr.failed > 0) {
        console.error("[parent-notify] push failed for some devices (ignored): sent=" + pr.sent + " failed=" + pr.failed);
      }
    }
  } catch (ePush) {
    console.error("[parent-notify] push send error (ignored):", ePush);
  }
}
export async function notifyParentsOfResult(opts) {
  try {
    if (!opts || !opts.studentId) return;
    await ensureParentNotificationsTable();
    var stu = await db.$queryRawUnsafe("SELECT name, parentPhone FROM Student WHERE id = ? LIMIT 1", String(opts.studentId));
    stu = stu || [];
    if (!stu.length) return;
    var studentName = String(stu[0].name || "");
    var targets = await collectParentTargets(String(opts.studentId), String(stu[0].parentPhone || ""));
    if (!targets.length) return;
    var message = buildParentMessage(opts.kind, studentName, opts.title, opts.score, opts.maxScore);
    var payload = await buildParentPushPayload(opts.kind, studentName, opts.title, opts.score, opts.maxScore);
    await dispatchParentNotice(targets, studentName, message, payload);
  } catch (e) {
    console.error("[parent-notify] failed (ignored):", e);
  }
}
export async function notifyParentsOfSubmission(opts) {
  try {
    if (!opts || !opts.studentId) return;
    await ensureParentNotificationsTable();
    var stu = await db.$queryRawUnsafe("SELECT name, parentPhone FROM Student WHERE id = ? LIMIT 1", String(opts.studentId));
    stu = stu || [];
    if (!stu.length) return;
    var studentName = String(stu[0].name || "");
    var targets = await collectParentTargets(String(opts.studentId), String(stu[0].parentPhone || ""));
    if (!targets.length) return;
    var message = buildParentSubmitMessage(opts.kind, studentName, opts.title);
    var payload = await buildParentSubmitPushPayload(opts.kind, studentName, opts.title);
    await dispatchParentNotice(targets, studentName, message, payload);
  } catch (e) {
    console.error("[parent-notify] submission notify failed (ignored):", e);
  }
}
export async function notifyParentsOfNewContent(opts) {
  try {
    if (!opts || !opts.title) return;
    await ensureParentNotificationsTable();
    var ids = Array.isArray(opts.studentIds) ? opts.studentIds.filter(Boolean) : [];
    if (ids.length === 0 && opts.grade) {
      try {
        var rowsG = await db.$queryRawUnsafe(
          "SELECT id FROM Student WHERE status IN ('approved','paid','active') AND grade = ?",
          String(opts.grade)
        );
        ids = (rowsG || []).map(function(r) {
          return String(r.id);
        });
      } catch (eG) {
        ids = [];
      }
    }
    if (ids.length === 0) return;
    var targets = [];
    var pushTarget = function(raw) {
      var n = normalizeParentPhone(String(raw || ""));
      if (n && targets.indexOf(n) === -1) targets.push(n);
    };
    var CHUNK = 60;
    for (var ci = 0; ci < ids.length; ci += CHUNK) {
      var slice = ids.slice(ci, ci + CHUNK);
      var ph = slice.map(function() {
        return "?";
      }).join(",");
      try {
        var s1 = await db.$queryRawUnsafe("SELECT id, parentPhone FROM Student WHERE id IN (" + ph + ")", ...slice);
        for (var a = 0; a < (s1 || []).length; a++) pushTarget(s1[a] && s1[a].parentPhone);
      } catch (e1) {
      }
      try {
        var s2 = await db.$queryRawUnsafe("SELECT phone FROM Parent WHERE studentId IN (" + ph + ")", ...slice);
        for (var b = 0; b < (s2 || []).length; b++) pushTarget(s2[b] && s2[b].phone);
      } catch (e2) {
      }
      try {
        var s3 = await db.$queryRawUnsafe("SELECT p.phone FROM Parent p INNER JOIN ParentStudent ps ON ps.parentId = p.id WHERE ps.studentId IN (" + ph + ")", ...slice);
        for (var c = 0; c < (s3 || []).length; c++) pushTarget(s3[c] && s3[c].phone);
      } catch (e3) {
      }
    }
    if (!targets.length) return;
    var kindLabel = opts.kind === "homework" ? "\u0648\u0627\u062C\u0628 \u062C\u062F\u064A\u062F \u{1F4DA}" : opts.kind === "exam" ? "\u0627\u0645\u062A\u062D\u0627\u0646 \u062C\u062F\u064A\u062F \u{1F4DD}" : opts.kind === "book" ? "\u0643\u062A\u0627\u0628 \u062C\u062F\u064A\u062F \u{1F4D6}" : opts.kind === "video" ? "\u0641\u064A\u062F\u064A\u0648 \u062C\u062F\u064A\u062F \u{1F3AC}" : "\u0625\u0639\u0644\u0627\u0646 \u062C\u062F\u064A\u062F \u{1F4E3}";
    var gradeLabel = String(opts.grade || "");
    var message = "\u0641\u064A " + kindLabel.replace(/ 📚| 📝| 📖| 🎬| 📣/g, "") + ": " + String(opts.title || "").slice(0, 110) + (gradeLabel ? " \u2014 \u0627\u0644\u0635\u0641: " + gradeLabel : "");
    var icon = "/push-icon.png";
    try {
      icon = await resolveParentPushIcon();
    } catch (eI) {
    }
    var payload = {
      title: kindLabel,
      body: String(opts.body || "\u062A\u0627\u0628\u0639 \u0645\u0639 \u0627\u0628\u0646\u064A/\u0628\u0646\u062A\u064A \u0645\u0646 \u0634\u0627\u0634\u0629 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631").slice(0, 160),
      url: opts.siteUrl || "/#parent-login",
      tag: "parent-content-" + opts.kind,
      icon
    };
    await dispatchParentNotice(targets, gradeLabel || "\u0627\u0644\u0645\u0646\u0635\u0629", message, payload);
  } catch (e) {
    console.error("[parent-notify] new-content notify failed (ignored):", e);
  }
}
export async function notifyParentsOfGamify(opts) {
  try {
    if (!opts || !opts.studentId) return;
    await ensureParentNotificationsTable();
    var studentName = String(opts.studentName || "");
    if (!studentName) {
      var stu = await db.$queryRawUnsafe("SELECT name FROM Student WHERE id = ? LIMIT 1", String(opts.studentId));
      stu = stu || [];
      if (!stu.length) return;
      studentName = String(stu[0].name || "");
    }
    var targets = await collectParentTargets(String(opts.studentId), "");
    if (!targets.length) return;
    var message = String(opts.message || "").slice(0, 400);
    await dispatchParentNotice(targets, studentName.slice(0, 120), message, {
      title: "\u{1F3AF} \u0645\u062A\u0627\u0628\u0639\u0629 \u0627\u0644\u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645\u064A",
      body: message,
      url: "/",
      tag: "gamify-" + Date.now(),
      icon: "/push-icon.png"
    });
  } catch (e) {
    console.error("[parent-notify] gamify notify failed (ignored):", e);
  }
}
export async function notifyParentsOfPayment(opts) {
  try {
    if (!opts || !opts.studentId) return;
    await ensureParentNotificationsTable();
    var studentName = "";
    try {
      var stu = await db.$queryRawUnsafe("SELECT name FROM Student WHERE id = ? LIMIT 1", String(opts.studentId));
      stu = stu || [];
      if (stu.length) studentName = String(stu[0].name || "");
    } catch (eS) {
    }
    var targets = await collectParentTargets(String(opts.studentId), "");
    if (!targets.length) return;
    var amount = String(opts.amount || "");
    var method = String(opts.method || "");
    var message = opts.approved ? "\u062A\u0645 \u0642\u0628\u0648\u0644 \u062F\u0641\u0639 \u0627\u0628\u0646\u0643" + (studentName ? " (" + studentName + ")" : "") + (amount ? " \u0628\u0645\u0628\u0644\u063A " + amount + " \u062C\u0646\u064A\u0647" : "") + (method ? " \u0639\u0646 \u0637\u0631\u064A\u0642 " + method : "") + " \u2014 \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0645\u062F\u0641\u0648\u0639 \u0628\u0642\u0649 \u0645\u062A\u0627\u062D \u0644\u062D\u0633\u0627\u0628\u0647." : "\u0627\u062A\u0631\u0641\u0636 \u062F\u0641\u0639 \u0627\u0628\u0646\u0643" + (studentName ? " (" + studentName + ")" : "") + (amount ? " \u0628\u0645\u0628\u0644\u063A " + amount + " \u062C\u0646\u064A\u0647" : "") + " \u2014 \u0643\u0644\u0645 \u0627\u0644\u0645\u0633\u062A\u0631 \u0644\u0648 \u062D\u0627\u0628\u0628 \u062A\u0631\u0627\u062C\u0639 \u0645\u0639\u0627\u0647.";
    var icon = "/push-icon.png";
    try {
      icon = await resolveParentPushIcon();
    } catch (eI) {
    }
    await dispatchParentNotice(targets, studentName || "\u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631", message, {
      title: opts.approved ? "\u2705 \u062A\u0645 \u0642\u0628\u0648\u0644 \u0627\u0644\u062F\u0641\u0639" : "\u274C \u0627\u0644\u062F\u0641\u0639 \u0627\u062A\u0631\u0641\u0636",
      body: message,
      url: "/#parent-login",
      tag: "parent-payment-" + (opts.approved ? "ok" : "no") + "-" + Date.now(),
      icon
    });
  } catch (e) {
    console.error("[parent-notify] payment notify failed (ignored):", e);
  }
}
