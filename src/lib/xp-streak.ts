// @ts-nocheck
/* ============================================================
   (وN17) تحدي الإكس بي اليومي — بطلب المستر الحرفي:
   «الطالب لازم يخش ويحل سؤال كل يوم — طالما ما حلش يوم يرجع
   من الأول، لكن النهاردة عطل فني فيعتبر النهاردة كأنه مش
   موجود — اللي ما دخلتش تكمل لحد ما هي وقفت، ومن بكره أي
   طالب ما دخلش يكمل».

   القواعد منفّذة بالحرف:
   1) أي حل سؤال في اليوم (ساحة التحدي / فلاش كاردز / واجب /
      امتحان / تحدي المستر) بيعدّ يوم مكتمل.
   2) حل كل يوم متتالي = streak +1. يوم من غير حل = السلسلة
      بترجع من الأول (streak = 1 من جديد) — بيتنفذ من يوم
      بعد يوم الاستثناء بالظبط زي ما المستر طلب.
   3) يوم العطل الفني (أول يوم شغّل النسخة دي — بيتسجل
      تلقائيًا بعلامة siteConfig بتوقيت القاهرة) ما بيقصّ
      سلسلة حد: اللي ما دخلتش النهاردة بتحافظ على سلسلتها
      وتكمّل من حيث وقفت.
   4) أفضل سلسلة (best) متخزنة عشان تظهر للطالب.

   الجداول: XpStreak (studentId PK) + علامة xp_exempt_day
   في SiteConfig — كل حاجة بتعمل نفسها من غير أي خطوة يدوية.
   ============================================================ */

import { db, safeWrite } from "@/lib/db";

var xpTableReady = false;

async function ensureXpTable() {
  if (xpTableReady) return;
  try {
    await db.$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS XpStreak (studentId TEXT PRIMARY KEY, streak INTEGER NOT NULL DEFAULT 0, best INTEGER NOT NULL DEFAULT 0, lastDay TEXT NOT NULL DEFAULT '', updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    );
    xpTableReady = true;
  } catch (e) {
    console.error("[xp-streak] ensure table failed:", e);
  }
}

/* توقيت القاهرة — تاريخ اليوم بصيغة YYYY-MM-DD */
export function cairoToday(offsetDays) {
  try {
    var d = new Date(Date.now() + (Number(offsetDays) || 0) * 864e5);
    var fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });
    return String(fmt.format(d) || "");
  } catch (e) {
    var t = new Date(Date.now() + (Number(offsetDays) || 0) * 864e5 + 2 * 36e5);
    return t.toISOString().slice(0, 10);
  }
}

/* المسافة بين تاريخين YYYY-MM-DD بالأيام (بدون ساعات) */
function dayGap(fromDay, toDay) {
  try {
    var a = new Date(String(fromDay) + "T00:00:00Z").getTime();
    var b = new Date(String(toDay) + "T00:00:00Z").getTime();
    if (!isFinite(a) || !isFinite(b)) return 0;
    return Math.round((b - a) / 864e5);
  } catch (e) {
    return 0;
  }
}

/* ============================================================
   القلب: تقييم السلسلة — نفس القاعدة للعرض ولل كتابة بالحرف:
   1) أول حل في العمر → سلسلة 1.
   2) حل النهاردة ولما كان آخر يوم هو امبارح (بدون أي فائت حقيقي) → +1.
   3) يوم العطل الفني (الاستثناء): النهاردة كأنه مش موجود —
      محدش بيتعاقب فيه، والسلسلة بتفضل زي ما هي (يكمل من حيث وقف).
   4) بعد يوم الاستثناء: بنحسب الأيام الفائتة الحقيقية بين آخر
      يوم حل والنهاردة — يوم الاستثناء لو وقع في النص مش بيتعدّ —
      لو مفيش أي يوم فائت حقيقي → +1 (الاستثناء ما قطعش التتابع)،
      ولو فيه يوم حقيقي من غير حل → يبدأ من الأول (صارم بالحرف).
   ============================================================ */
function evaluateStreak(prevStreak, prevDay, today, exempt) {
  if (!prevDay) return { streak: 1, reason: "first" };
  var gap = dayGap(prevDay, today);
  if (gap <= 0) return { streak: Math.max(1, prevStreak), reason: "same" };
  if (today === exempt) return { streak: Math.max(1, prevStreak), reason: "exempt_today" };
  var missedReal = gap - 1;
  var exemptGap = dayGap(prevDay, exempt);
  if (exemptGap >= 1 && exemptGap <= missedReal) missedReal -= 1;
  if (missedReal <= 0) return { streak: prevStreak + 1, reason: "consecutive" };
  return { streak: 1, reason: "reset" };
}

/* يوم العطل الفني — بيتسجل أول مرة بتشتغل النسخة دي (توقيت القاهرة).
   لو اتسجل قبل كده بيرجع زي ما هو — مفيش أي تغيير يدوي مطلوب. */
export async function exemptDay() {
  var today = cairoToday(0);
  try {
    var flag = await db.siteConfig.findUnique({ where: { key: "xp_exempt_day" } });
    if (flag && flag.value) return String(flag.value);
  } catch (e) {
  }
  try {
    await db.siteConfig.create({ data: { key: "xp_exempt_day", value: today } });
  } catch (e2) {
    try {
      await db.siteConfig.update({ where: { key: "xp_exempt_day" }, data: { value: today } });
    } catch (e3) {
    }
  }
  return today;
}

/* التقييم بدون كتابة — بيتستخدم في العرض (GET) عشان الطالب يشوف
   حالته الحقيقية حتى لو لسه ما حلّش النهاردة */
export async function getXpState(studentId) {
  await ensureXpTable();
  var exempt = await exemptDay();
  var today = cairoToday(0);
  var out = { streak: 0, best: 0, lastDay: "", solvedToday: false, exemptDay: exempt, exemptToday: exempt === today, exemptActive: false };
  try {
    var rows = await db.$queryRawUnsafe("SELECT streak, best, lastDay FROM XpStreak WHERE studentId = ? LIMIT 1", String(studentId || ""));
    var row = rows && rows.length ? rows[0] : null;
    if (!row) return out;
    out.streak = Math.max(0, Number(row.streak) || 0);
    out.best = Math.max(out.streak, Number(row.best) || 0);
    out.lastDay = String(row.lastDay || "");
    out.solvedToday = out.lastDay === today;
    if (out.streak > 0 && out.lastDay && !out.solvedToday) {
      var ev = evaluateStreak(out.streak, out.lastDay, today, exempt);
      if (ev.reason === "reset") {
        out.streak = 0;
        out.effectiveReset = true;
      } else if (out.exemptToday) {
        out.exemptActive = true;
      }
    } else if (out.solvedToday && out.exemptToday) {
      out.exemptActive = true;
    }
  } catch (e) {
    console.error("[xp-streak] get state failed:", e);
  }
  return out;
}

/* تسجيل حل سؤال النهاردة — بيكتب الحالة الجديدة على السيرفر */
export async function bumpXpStreak(studentId) {
  var id = String(studentId || "").trim();
  if (!id) return null;
  await ensureXpTable();
  var today = cairoToday(0);
  var exempt = await exemptDay();
  try {
    var rows = await db.$queryRawUnsafe("SELECT streak, best, lastDay FROM XpStreak WHERE studentId = ? LIMIT 1", id);
    var row = rows && rows.length ? rows[0] : null;
    var prevStreak = 0;
    var prevBest = 0;
    var prevDay = "";
    if (row) {
      prevStreak = Math.max(0, Number(row.streak) || 0);
      prevBest = Math.max(0, Number(row.best) || 0);
      prevDay = String(row.lastDay || "");
    }
    var ev = evaluateStreak(prevStreak, prevDay, today, exempt);
    var streak = Math.max(1, ev.streak || 1);
    var best = Math.max(prevBest, streak);
    if (prevDay === today) {
      return { streak: prevStreak, best: Math.max(prevBest, prevStreak), solvedToday: true, countedNow: false, exemptDay: exempt };
    }
    await safeWrite(function() {
      return db.$executeRawUnsafe(
        "INSERT OR REPLACE INTO XpStreak (studentId, streak, best, lastDay, updatedAt) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)",
        id,
        streak,
        best,
        today
      );
    });
    return { streak: streak, best: best, solvedToday: true, countedNow: true, exemptDay: exempt, reason: ev.reason };
  } catch (e) {
    console.error("[xp-streak] bump failed:", e);
    return null;
  }
}
