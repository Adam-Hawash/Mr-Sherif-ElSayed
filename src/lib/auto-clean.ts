import { db } from "@/lib/db";
var _lastActivityPrune = 0;
var _lastMediaPrune = 0;
var ACTIVITY_MS = 5 * 60 * 1e3;
var MEDIA_MS = 30 * 60 * 1e3;
export var ACTIVITY_KEEP = 20;
var MEDIA_KEEP_DAYS = 7;
export function startOfTodayCairo() {
  var day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(/* @__PURE__ */ new Date());
  var offs = ["+03:00", "+02:00"];
  for (var i = 0; i < offs.length; i++) {
    var t = (/* @__PURE__ */ new Date(day + "T00:00:00" + offs[i])).getTime();
    if (new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date(t)) === day) return new Date(t);
  }
  return /* @__PURE__ */ new Date(day + "T00:00:00+02:00");
}
export async function pruneStudentActivity() {
  var now = Date.now();
  if (now - _lastActivityPrune < ACTIVITY_MS) return;
  _lastActivityPrune = now;
  try {
    await db.studentActivity.deleteMany({ where: { createdAt: { lt: startOfTodayCairo() } } });
    var cutSql = startOfTodayCairo().toISOString().replace("T", " ").substring(0, 19);
    await db.$executeRawUnsafe(
      "DELETE FROM StudentActivity WHERE id IN (SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY studentId ORDER BY createdAt DESC, id DESC) AS rn FROM StudentActivity WHERE createdAt >= ?) WHERE rn > " + ACTIVITY_KEEP + ")",
      cutSql
    );
  } catch (e) {
    console.error("[auto-clean] activity prune:", e);
  }
}
export async function pruneHomeworkAnswerMedia() {
  var now = Date.now();
  if (now - _lastMediaPrune < MEDIA_MS) return;
  _lastMediaPrune = now;
  try {
    var cut = new Date(now - MEDIA_KEEP_DAYS * 24 * 60 * 60 * 1e3);
    await db.media.deleteMany({ where: { category: "homework-answers", createdAt: { lt: cut } } });
  } catch (e) {
    console.error("[auto-clean] homework media prune:", e);
  }
}
