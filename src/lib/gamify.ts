import { db } from "@/lib/db";
import { notifyStudent } from "@/lib/notify";
import { checkHwSequential, checkExamSequential } from "@/lib/sequential-guard";
export function cairoDateKey(d) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(d || /* @__PURE__ */ new Date());
  } catch (e) {
    return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  }
}
export function cairoClock() {
  try {
    var parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Cairo",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(/* @__PURE__ */ new Date());
    var hour = 0, minute = 0;
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].type === "hour") hour = parseInt(parts[i].value, 10) || 0;
      if (parts[i].type === "minute") minute = parseInt(parts[i].value, 10) || 0;
    }
    return { hour: hour === 24 ? 0 : hour, minute };
  } catch (e) {
    var now = /* @__PURE__ */ new Date();
    return { hour: now.getUTCHours(), minute: now.getUTCMinutes() };
  }
}
export function msUntilCairoMidnight() {
  try {
    var nowParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(/* @__PURE__ */ new Date());
    var midnight = /* @__PURE__ */ new Date(nowParts + "T00:00:00+02:00");
    midnight.setDate(midnight.getDate() + 1);
    return Math.max(0, midnight.getTime() - Date.now());
  } catch (e) {
    return 6 * 3600 * 1e3;
  }
}
function daysBetween(a, b) {
  try {
    var da = (/* @__PURE__ */ new Date(a + "T00:00:00Z")).getTime();
    var dbb = (/* @__PURE__ */ new Date(b + "T00:00:00Z")).getTime();
    return Math.round((dbb - da) / 864e5);
  } catch (e) {
    return 0;
  }
}
export function cairoYesterday() {
  var d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() - 1);
  return cairoDateKey(d);
}

/* ============================================================
   (2026-و130) أيام العطل الفني — مسامحة تحدي الـ XP بالحرف بطلب المستر:
   «النهارده كأنه مش موجود — الطلاب اللي ما دخلتش تكمل لحد ما هي وقفت،
    وغدًا القاعدة الصارمة: أي طالب ما دخلش وما حلّش يوم يرجع من الأول».
   - الأيام المكتوبة هنا بتتحسب صفر في أي حساب فجوة أيام (الستريك/الدورات)
   - الطلاب اللي حلّوا فيها عادي: عدّهم زي ما هو وما فيش تأثير
   - أول يوم صارم بعد العطل: أي فوت يوم حقيقي = إعادة من الأول زي القاعدة
   - بتشتغل تلقائي من غير أي إعداد — ولو احتاج المستر يمدها تضع التواريخ
     مفصولة بفواصل في متغير البيئة GAMIFY_GRACE_DATES (مثال: 2026-12-13,2026-12-14)
   ============================================================ */
var XP_GRACE_DATES_DEFAULT = ["2026-12-13", "2026-12-14"];
var _graceSet = null;
function graceSet() {
  if (_graceSet) return _graceSet;
  var list = XP_GRACE_DATES_DEFAULT;
  try {
    var envList = String(process.env.GAMIFY_GRACE_DATES || "").trim();
    if (envList) {
      var parts = envList.split(",");
      var clean = [];
      for (var i = 0; i < parts.length; i++) {
        var p = String(parts[i] || "").trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(p)) clean.push(p);
      }
      if (clean.length) list = clean;
    }
  } catch (e) {
  }
  _graceSet = {};
  for (var j = 0; j < list.length; j++) _graceSet[list[j]] = true;
  return _graceSet;
}
export function isGraceDate(key) {
  return !!graceSet()[String(key || "")];
}
/* عدد أيام العطل المحصورة حصريًا بين تاريخين (من غير أول يوم ولا آخر يوم) */
export function countGraceDaysBetween(fromKey, toKey) {
  try {
    if (!fromKey || !toKey) return 0;
    var start = new Date(String(fromKey) + "T00:00:00Z");
    var end = new Date(String(toKey) + "T00:00:00Z");
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
    var n = 0;
    var cur = new Date(start.getTime());
    cur.setDate(cur.getDate() + 1);
    var guard = 0;
    while (cur.getTime() < end.getTime() && guard < 400) {
      if (isGraceDate(cur.toISOString().slice(0, 10))) n++;
      cur.setDate(cur.getDate() + 1);
      guard++;
    }
    return n;
  } catch (e) {
    return 0;
  }
}
/* هل الطالب شايل ستريك شغال؟ = كل الأيام بين آخر دخول والنهارده (من غيرهم) أيام عطل أو مفيش حاجة */
export function streakContinuesFrom(lastActiveDate, todayKey) {
  try {
    var gap = daysBetween(String(lastActiveDate || ""), String(todayKey || ""));
    if (gap <= 1) return true;
    var graceCovered = countGraceDaysBetween(lastActiveDate, todayKey);
    return gap - 1 <= graceCovered;
  } catch (e) {
    return false;
  }
}
function tsToMs(v) {
  if (!v) return NaN;
  if (v instanceof Date) return v.getTime();
  var s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) {
    var t = (/* @__PURE__ */ new Date(s.replace(" ", "T") + "Z")).getTime();
    return isNaN(t) ? NaN : t;
  }
  var t2 = new Date(s).getTime();
  return isNaN(t2) ? NaN : t2;
}
function id() {
  return "gm" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
/* (و134) تعريف جدول الرهانات في مكان واحد — الشفاء الذاتي تحت بيستخدم
   نفس الـ DDL بالحرف عشان ما يبقاش فيه شكلين للجدول */
var XPBET_DDL = 'CREATE TABLE IF NOT EXISTS XpBet (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, examId TEXT NOT NULL, examTitle TEXT NOT NULL DEFAULT "", stake REAL NOT NULL DEFAULT 0, prediction REAL NOT NULL DEFAULT 0, totalQuestions INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT "locked", payout REAL NOT NULL DEFAULT 0, actual REAL, settledAt DATETIME, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)';
var _tablesReady = false;
export async function ensureGamifyTables() {
  if (_tablesReady) return;
  var DDL = [
    // ملف الطالب — XP + ستريك + دروع + هالات
    'CREATE TABLE IF NOT EXISTS GamifyProfile (studentId TEXT PRIMARY KEY, grade TEXT NOT NULL DEFAULT "", xp REAL NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, bestStreak INTEGER NOT NULL DEFAULT 0, lastActiveDate TEXT NOT NULL DEFAULT "", epoch INTEGER NOT NULL DEFAULT 0, shield INTEGER NOT NULL DEFAULT 0, cosmetics TEXT NOT NULL DEFAULT "[]", openedBoxAt DATETIME, lastNagDate TEXT NOT NULL DEFAULT "", lastParentNagDate TEXT NOT NULL DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    // سلسلة التحدي — لكل صف سلسلة نشطة بأيام
    'CREATE TABLE IF NOT EXISTS ChallengeSeries (id TEXT PRIMARY KEY, grade TEXT NOT NULL, title TEXT NOT NULL, totalDays INTEGER NOT NULL DEFAULT 7, prize TEXT NOT NULL DEFAULT "", active INTEGER NOT NULL DEFAULT 0, publishedAt DATETIME, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    // أسئلة التحدي — كل سؤال على يوم محدد
    'CREATE TABLE IF NOT EXISTS ChallengeQuestion (id TEXT PRIMARY KEY, seriesId TEXT NOT NULL, dayNumber INTEGER NOT NULL DEFAULT 1, orderInDay INTEGER NOT NULL DEFAULT 1, text TEXT NOT NULL, options TEXT NOT NULL DEFAULT "[]", correctIndex INTEGER NOT NULL DEFAULT -1, correctText TEXT NOT NULL DEFAULT "", xpReward REAL NOT NULL DEFAULT 20, difficulty TEXT NOT NULL DEFAULT "normal", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    // محاولات الطالب — صف واحد لكل (طالب, سؤال, حقبة) — الحقبة بتزيد لما السلسلة تعاد من الأول
    'CREATE TABLE IF NOT EXISTS GamifyAttempt (id TEXT PRIMARY KEY, seriesId TEXT NOT NULL, studentId TEXT NOT NULL, questionId TEXT NOT NULL, dayNumber INTEGER NOT NULL DEFAULT 1, epoch INTEGER NOT NULL DEFAULT 0, correct INTEGER NOT NULL DEFAULT 0, rewarded INTEGER NOT NULL DEFAULT 0, xp REAL NOT NULL DEFAULT 0, dateKey TEXT NOT NULL DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_attempt_unique ON GamifyAttempt(seriesId, studentId, questionId, epoch)",
    // الشارات — قابلة للتعديل من الأدمن (إضافة/حذف/تعديل النص)
    'CREATE TABLE IF NOT EXISTS Badge (id TEXT PRIMARY KEY, name TEXT NOT NULL, desc TEXT NOT NULL DEFAULT "", icon TEXT NOT NULL DEFAULT "\u{1F3C5}", rarity TEXT NOT NULL DEFAULT "common", conditionType TEXT NOT NULL DEFAULT "streak_days", threshold REAL NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    "CREATE TABLE IF NOT EXISTS StudentBadge (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, badgeId TEXT NOT NULL, unlockedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(studentId, badgeId))",
    // سجل فتح صندوق الكنز
    'CREATE TABLE IF NOT EXISTS MysteryBoxLog (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, rewardType TEXT NOT NULL, rewardValue REAL NOT NULL DEFAULT 0, rewardLabel TEXT NOT NULL DEFAULT "", rarity TEXT NOT NULL DEFAULT "common", openedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    // دفتر XP — مصدر كل نقطة (تحدي/صندوق/رهان/شارة)
    'CREATE TABLE IF NOT EXISTS XpLedger (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, source TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    "CREATE INDEX IF NOT EXISTS idx_xp_ledger_student ON XpLedger(studentId, createdAt)",
    // رهانات XP — الطالب يتنبأ بعدد الإجابات الصحيحة قبل الامتحان **أو الواجب**
    // (ج2: «المراهنات تبقى على الواجبات والامتحانات، تبقى على الاثنين»)
    // (وN8) قواعد سؤال اليوم بطلب المستر: الصح = 20 XP، الغلط = 5 XP تهدئة،
    //   وكل سؤال له محاولتين بس — بعد تاني غلط السؤال يتقفل بيومه
    XPBET_DDL,
    // (ج2) عمود نوع الهدف — exam أو homework — عمود متسامح للداتا القديمة (كلها امتحانات)
    // + جدول إخفاء إشعار السؤال بالـ X — «لما بدوس على الـ X ما بتبقاش موجودة»
    "CREATE TABLE IF NOT EXISTS GamifyPopupDismissal (studentId TEXT NOT NULL, seriesId TEXT NOT NULL, day INTEGER NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(studentId, seriesId, day))",
    // علامة تصفير لوحة الترتيب الدراسية — طلب المستر «تمسح حاليًا وبعدها تشتغل عادي»
    "CREATE TABLE IF NOT EXISTS LeaderboardReset (id TEXT PRIMARY KEY, resetAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)",
    // (ر24) تحدي نقاط الـXP — طلب المستر: «التحدي بتاع نقاط الاكس بي — الجايزة
    //   200 جنيه من مستر شريف» — صف واحد بس (id='main'): الجايزة بالجنيه +
    //   هدف XP اختياري + تاريخ قفل اختياري + تشغيل/إيقاف
    'CREATE TABLE IF NOT EXISTS XpChallenge (id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT "\u062A\u062D\u062F\u064A \u0646\u0642\u0627\u0637 \u0627\u0644\u0640XP", prize REAL NOT NULL DEFAULT 200, prizeNote TEXT NOT NULL DEFAULT "\u062C\u0646\u064A\u0647 \u0643\u0627\u0634 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F \u{1F4B0}", targetXp INTEGER NOT NULL DEFAULT 500, endsAt TEXT NOT NULL DEFAULT "", active INTEGER NOT NULL DEFAULT 1, winnerStudentId TEXT NOT NULL DEFAULT "", winnerName TEXT NOT NULL DEFAULT "", crownedAt DATETIME, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)'
  ];
  for (var i = 0; i < DDL.length; i++) {
    try {
      await db.$executeRawUnsafe(DDL[i]);
    } catch (e) {
      console.error("[gamify] DDL fail #" + i, e);
    }
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE XpBet ADD COLUMN targetType TEXT NOT NULL DEFAULT 'exam'");
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE ChallengeSeries ADD COLUMN dayDates TEXT NOT NULL DEFAULT ''");
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE GamifyAttempt ADD COLUMN attemptCount INTEGER NOT NULL DEFAULT 0");
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE GamifyAttempt ADD COLUMN consoled INTEGER NOT NULL DEFAULT 0");
  } catch (e) {
  }
  _tablesReady = true;
  try {
    await seedDefaultBadges();
  } catch (e) {
  }
}
var DEFAULT_BADGES = [
  { id: "badge_rocket", name: "\u0627\u0644\u0635\u0627\u0631\u0648\u062E \u{1F680}", desc: "\u0633\u0644\u0651\u0645\u062A \u0648\u0627\u062C\u0628 \u0628\u062F\u0631\u062C\u0629 70%+ \u062E\u0644\u0627\u0644 \u0623\u0648\u0644 24 \u0633\u0627\u0639\u0629 \u0645\u0646 \u0646\u0632\u0648\u0644\u0647 \u2014 \u0634\u0631\u0637\u0643: \u062A\u0633\u0644\u064A\u0645 \u0633\u0631\u064A\u0639 \u0648\u062F\u0631\u062C\u0629 \u0639\u0627\u0644\u064A\u0629 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u064A\u0648\u0645!", icon: "\u{1F680}", rarity: "common", conditionType: "homework_speed", threshold: 24, sort: 1 },
  { id: "badge_consistent", name: "\u0627\u0644\u062B\u0627\u0628\u062A \u{1F525}", desc: "\u062D\u0644\u0651\u064A\u062A \u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645 7 \u0623\u064A\u0627\u0645 \u0648\u0631\u0627 \u0628\u0639\u0636 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u062A\u0641\u0648\u0651\u062A \u064A\u0648\u0645 \u0645\u062C\u062F\u0648\u0644 \u2014 \u0634\u0631\u0637\u0643: \u0633\u062A\u0631\u064A\u0643 7 \u0623\u064A\u0627\u0645 \u0643\u0627\u0645\u0644\u0629!", icon: "\u{1F525}", rarity: "rare", conditionType: "streak_days", threshold: 7, sort: 2 },
  { id: "badge_wizard", name: "\u0633\u0627\u062D\u0631 \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0627\u062A \u{1F9D9}", desc: "\u062F\u0642\u062A\u0643 \u0641\u064A \u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645 \u0648\u0635\u0644\u062A 90%+ \u0639\u0644\u0649 15 \u0645\u062D\u0627\u0648\u0644\u0629 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644 \u2014 \u0634\u0631\u0637\u0643: 90% \u062F\u0642\u0629 \u0623\u0648 \u0623\u0643\u062A\u0631\u060C 15 \u0645\u062D\u0627\u0648\u0644\u0629 \u0641\u0623\u0643\u062B\u0631!", icon: "\u{1F9D9}", rarity: "legendary", conditionType: "accuracy", threshold: 90, sort: 3 },
  { id: "badge_collector", name: "\u062C\u0627\u0645\u0639 \u0627\u0644\u0643\u0646\u0648\u0632 \u{1F48E}", desc: "\u062C\u0645\u0639\u062A 500 XP \u0645\u0646 \u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645 \u0648\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0643\u0646\u0632 \u0648\u0627\u0644\u062A\u0648\u0642\u0639\u0627\u062A \u2014 \u0634\u0631\u0637\u0643: \u0631\u0635\u064A\u062F\u0643 \u064A\u0648\u0635\u0644 500 XP!", icon: "\u{1F48E}", rarity: "rare", conditionType: "xp_total", threshold: 500, sort: 4 },
  { id: "badge_champion", name: "\u0628\u0637\u0644 \u0627\u0644\u062A\u062D\u062F\u064A \u{1F3C6}", desc: "\u062E\u0644\u0651\u0635\u062A 10 \u0623\u064A\u0627\u0645 \u062A\u062D\u062F\u064A \u0643\u0627\u0645\u0644\u0629 \u0645\u0646 \u0623\u0648\u0644 \u064A\u0648\u0645 \u0644\u0622\u062E\u0631 \u064A\u0648\u0645 \u2014 \u0634\u0631\u0637\u0643: \u062A\u0643\u0645\u0651\u0644 10 \u0623\u064A\u0627\u0645 \u062A\u062D\u062F\u064A (rewarded)!", icon: "\u{1F3C6}", rarity: "legendary", conditionType: "challenge_days", threshold: 10, sort: 5 },
  /* (ر23) شارات المتجر — بتتشرى بالـ XP (طلب المستر: «شارات نشتريها») — الـ threshold هو السعر */
  { id: "badge_shop_star", name: "\u0646\u062C\u0645\u0629 \u0627\u0644\u0645\u062A\u0623\u0644\u0642 \u2B50", desc: "\u0634\u0627\u0631\u0629 \u062A\u062A\u062C\u0645\u0644 \u0628\u064A\u0647\u0627 \u062D\u0648\u0627\u0644\u064A\u0646 \u0627\u0633\u0645\u0643 \u2014 \u0628\u062A\u062A\u0634\u0631\u0649 \u0645\u0646 \u0645\u062A\u062C\u0631 \u0627\u0644\u0634\u0627\u0631\u0627\u062A \u0628\u0631\u0635\u064A\u062F \u0627\u0644\u0640 XP \u0627\u0644\u0644\u064A \u0643\u0633\u0628\u062A\u0647 \u0645\u0646 \u0627\u0644\u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645\u064A.", icon: "\u2B50", rarity: "common", conditionType: "purchase", threshold: 150, sort: 6 },
  { id: "badge_shop_crown", name: "\u062A\u0627\u062C \u0627\u0644\u0645\u0644\u0648\u0643 \u{1F451}", desc: "\u062A\u0627\u062C \u0641\u062E\u0645 \u0644\u0645\u062A\u0635\u0641\u062D\u064A\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u0634\u0631\u0641 \u2014 \u0634\u0631\u0637\u0647 \u0627\u0644\u0648\u062D\u064A\u062F \u0631\u0635\u064A\u062F\u0643 \u064A\u0648\u0635\u0644 \u0644\u0644\u0633\u0639\u0631.", icon: "\u{1F451}", rarity: "rare", conditionType: "purchase", threshold: 400, sort: 7 },
  { id: "badge_shop_diamond", name: "\u0623\u0644\u0645\u0627\u0633\u0629 \u0627\u0644\u0646\u062E\u0628\u0629 \u{1F4A0}", desc: "\u0623\u0646\u062F\u0631 \u0634\u0627\u0631\u0629 \u0641\u064A \u0627\u0644\u0645\u062A\u062C\u0631 \u2014 \u0644\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0644\u064A \u062C\u0627\u0628\u0648\u0627 XP \u0643\u062A\u064A\u0631 \u0645\u0646 \u0627\u0644\u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645\u064A \u0648\u0633\u062A\u0631\u064A\u0643 \u0637\u0648\u064A\u0644.", icon: "\u{1F4A0}", rarity: "legendary", conditionType: "purchase", threshold: 900, sort: 8 },
  // ===== (ر29) شارات تحدي الستريك اليومي — طلب المستر: «تعمل لي شوية شارات مثلا حلوة» —
  //  دورات كاملة (10 أيام متتالية من غير فوت) في سؤال اليوم بالإنجليزي (src/lib/xp-daily-quiz.ts)
  { id: "badge_perfect_day", name: "\u0627\u0644\u064A\u0648\u0645 \u0627\u0644\u0645\u062B\u0627\u0644\u064A \u{1F4AF}", desc: "\u0643\u0645\u0651\u0644\u062A \u062F\u0648\u0631\u0629 \u0643\u0627\u0645\u0644\u0629 \u0641\u064A \u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u2014 10 \u0623\u064A\u0627\u0645 \u0645\u062A\u062A\u0627\u0644\u064A\u0629 \u0633\u0624\u0627\u0644 \u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0643\u0644 \u064A\u0648\u0645 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u062A\u0641\u0648\u0651\u062A \u064A\u0648\u0645!", icon: "\u{1F4AF}", rarity: "common", conditionType: "xp_perfect_days", threshold: 1, sort: 9 },
  { id: "badge_rhythm_star", name: "\u0646\u062C\u0645 \u0627\u0644\u062A\u062D\u062F\u064A \u{1F31F}", desc: "3 \u062F\u0648\u0631\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0641\u064A \u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u2014 \u0627\u0633\u062A\u0645\u0631\u0627\u0631\u064A\u0629 \u062F\u064A \u0628\u062A\u062E\u0644\u064A\u0643 \u0646\u062C\u0645 \u063A\u0631\u0641\u0629 \u0627\u0644\u062A\u062D\u062F\u064A!", icon: "\u{1F31F}", rarity: "rare", conditionType: "xp_perfect_days", threshold: 3, sort: 10 },
  { id: "badge_xp_legend", name: "\u0623\u0633\u0637\u0648\u0631\u0629 \u0627\u0644\u0640 XP \u26A1", desc: "10 \u062F\u0648\u0631\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0641\u064A \u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u2014 \u0627\u0644\u0645\u062C\u0645\u0648\u0639 \u062F\u0647 \u0645\u0639\u0646\u0627\u0647 \u0625\u0646\u0643 \u0623\u0633\u0637\u0648\u0631\u0629 \u0631\u0633\u0645\u064A\u0629! \u{1F451}", icon: "\u26A1", rarity: "legendary", conditionType: "xp_perfect_days", threshold: 10, sort: 11 },
  { id: "badge_hunter", name: "\u0635\u0627\u0626\u062F \u0627\u0644\u0640 XP \u{1FA99}", desc: "\u0631\u0635\u064A\u062F\u0643 \u0648\u0635\u0644 1000 XP \u0645\u0646 \u0627\u0644\u062A\u062D\u062F\u064A\u0627\u062A \u0648\u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0648\u0627\u0644\u062A\u0648\u0642\u0639\u0627\u062A \u2014 \u0623\u0639\u0644\u0649 \u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0627\u0644\u0635\u064A\u0627\u062F\u0629!", icon: "\u{1FA99}", rarity: "rare", conditionType: "xp_total", threshold: 1e3, sort: 12 },
  // ===== (وN12) دفعة شارات جديدة — طلب المستر: «والشارات عاوزك تضيف لي
  //  شوية شارات زي ما قلت لك» — كلها مقروءة من إنجازات حقيقية في المنصة:
  { id: "badge_first_step", name: "\u0623\u0648\u0644 \u062E\u0637\u0648\u0629 \u{1F331}", desc: "\u062C\u0627\u0648\u0628\u062A \u0635\u062D \u0639\u0644\u0649 \u0623\u0648\u0644 \u0633\u0624\u0627\u0644 \u062A\u062D\u062F\u064A \u0625\u0646\u062C\u0644\u064A\u0632\u064A \u2014 \u0631\u062D\u0644\u062A\u0643 \u0641\u064A \u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u0628\u062F\u0623\u062A \u0631\u0633\u0645\u064A\u064B\u0627!", icon: "\u{1F331}", rarity: "common", conditionType: "xp_streak_correct", threshold: 1, sort: 13 },
  { id: "badge_flame3", name: "\u0634\u0639\u0644\u0629 3 \u0623\u064A\u0627\u0645 \u{1F525}", desc: "\u0648\u0635\u0644\u062A \u0644\u0644\u064A\u0648\u0645 3 \u0641\u064A \u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u0645\u0646 \u063A\u064A\u0631 \u0641\u0648\u062A \u2014 \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u0628\u062A\u0627\u0639\u0643 \u0648\u0644\u0651\u0639!", icon: "\u{1F525}", rarity: "common", conditionType: "xp_streak_best_day", threshold: 3, sort: 14 },
  { id: "badge_flame7", name: "\u0635\u0627\u0639\u0642 7 \u0623\u064A\u0627\u0645 \u26A1", desc: "\u0648\u0635\u0644\u062A \u0644\u0644\u064A\u0648\u0645 7 \u0641\u064A \u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u2014 \u0627\u0633\u062A\u0645\u0631\u0627\u0631\u064A\u0629 \u0645\u0644\u062D\u0645\u064A\u0629 \u0642\u0628\u0644 \u062E\u0637 \u0627\u0644\u0646\u0647\u0627\u064A\u0629!", icon: "\u26A1", rarity: "rare", conditionType: "xp_streak_best_day", threshold: 7, sort: 15 },
  { id: "badge_sniper", name: "\u0642\u0646\u0651\u0627\u0635 \u0627\u0644\u062A\u0648\u0642\u0639\u0627\u062A \u{1F3AF}", desc: "\u0623\u0648\u0644 \u062A\u0648\u0642\u0639 \u0645\u0638\u0628\u0648\u0637 \u0628\u0627\u0644\u062D\u0631\u0641 \u0641\u064A \xAB\u0636\u0627\u0639\u0641 \u0646\u0642\u0627\u0637\u0643\xBB \u2014 \u0636\u0639\u0641\u062A \u0646\u0642\u0627\u0637\u0643 \u0628\u0639\u064A\u0646 \u0645\u062C\u062A\u0647\u062F\u0629!", icon: "\u{1F3AF}", rarity: "rare", conditionType: "bets_won", threshold: 1, sort: 16 },
  { id: "badge_sniper5", name: "\u062E\u0645\u0633 \u0623\u0635\u0627\u0628\u0639 \u{1F590}\uFE0F", desc: "5 \u062A\u0648\u0642\u0639\u0627\u062A \u0645\u0638\u0628\u0648\u0637\u0629 \u0641\u064A \u062A\u062D\u062F\u064A \u0627\u0644\u062A\u0648\u0642\u0639\u0627\u062A \u2014 \u0628\u0635\u064A\u0631\u0629 \u062F\u064A \u0646\u0627\u062F\u0631\u0629!", icon: "\u{1F590}\uFE0F", rarity: "legendary", conditionType: "bets_won", threshold: 5, sort: 17 },
  { id: "badge_treasure", name: "\u0641\u062A\u0651\u0627\u062D \u0627\u0644\u0643\u0646\u0648\u0632 \u{1F5DD}\uFE0F", desc: "\u0641\u062A\u062D\u062A \u0623\u0648\u0644 \u0635\u0646\u062F\u0648\u0642 \u0643\u0646\u0632 \u0641\u064A \u063A\u0631\u0641\u0629 \u0627\u0644\u062A\u062D\u062F\u064A \u2014 \u0627\u0644\u062D\u0638 \u0648\u0627\u0644\u062C\u0631\u0623\u0629 \u0628\u064A\u062A\u062C\u0645\u0639\u0648\u0627 \u0639\u0646\u062F\u0643!", icon: "\u{1F5DD}\uFE0F", rarity: "common", conditionType: "mystery_box", threshold: 1, sort: 18 },
  { id: "badge_homework10", name: "\u0645\u062C\u062A\u0647\u062F \u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A \u{1F4DA}", desc: "\u0633\u0644\u0651\u0645\u062A 10 \u0648\u0627\u062C\u0628\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u2014 \u0627\u0646\u062A\u0638\u0627\u0645 \u062F\u064A \u0623\u0633\u0627\u0633 \u0623\u064A \u0646\u062C\u0627\u062D!", icon: "\u{1F4DA}", rarity: "rare", conditionType: "homework_done", threshold: 10, sort: 19 },
  { id: "badge_exam_launch", name: "\u0645\u0646\u0637\u0644\u0642 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u{1F680}", desc: "\u062D\u0644\u0644\u062A \u0623\u0648\u0644 \u0627\u0645\u062A\u062D\u0627\u0646 \u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0627\u0646\u0637\u0644\u0642\u062A \u0631\u0633\u0645\u064A\u064B\u0627 \u0641\u064A \u0633\u0628\u0627\u0642 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A!", icon: "\u{1F680}", rarity: "common", conditionType: "exams_done", threshold: 1, sort: 20 }
];
export async function seedDefaultBadges() {
  try {
    await db.$executeRawUnsafe("DELETE FROM Badge WHERE name LIKE '%\u0627\u0644\u0645\u0642\u0627\u0645\u0631%'");
  } catch (e) {
  }
  for (var i = 0; i < DEFAULT_BADGES.length; i++) {
    var b = DEFAULT_BADGES[i];
    try {
      var exists = await db.$queryRawUnsafe("SELECT id, desc FROM Badge WHERE id = ?", b.id);
      if (!exists || exists.length === 0) {
        await db.$executeRawUnsafe(
          "INSERT INTO Badge (id, name, desc, icon, rarity, conditionType, threshold, active, sort) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)",
          b.id,
          b.name,
          b.desc,
          b.icon,
          b.rarity,
          b.conditionType,
          b.threshold,
          b.sort
        );
      } else if (!String(exists[0].desc || "").trim()) {
        await db.$executeRawUnsafe("UPDATE Badge SET desc = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?", b.desc, b.id);
      }
    } catch (e) {
      console.error("[gamify] seed badge fail", b.id, e);
    }
  }
  for (var j = 0; j < DEFAULT_BADGES.length; j++) {
    var sb = DEFAULT_BADGES[j];
    if (sb.conditionType !== "xp_perfect_days") continue;
    try {
      await db.$executeRawUnsafe(
        "UPDATE Badge SET name = ?, desc = ?, icon = ?, threshold = ?, sort = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
        sb.name,
        sb.desc,
        sb.icon,
        sb.threshold,
        sb.sort,
        sb.id
      );
    } catch (e) {
      console.error("[gamify] streak badge sync fail", sb.id, e);
    }
  }
}
export async function getOrCreateProfile(studentId, grade) {
  await ensureGamifyTables();
  try {
    var rows = await db.$queryRawUnsafe("SELECT * FROM GamifyProfile WHERE studentId = ?", studentId);
    if (rows && rows.length) return rows[0];
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe(
      "INSERT INTO GamifyProfile (studentId, grade) VALUES (?, ?)",
      studentId,
      String(grade || "")
    );
  } catch (e) {
  }
  var created = await db.$queryRawUnsafe("SELECT * FROM GamifyProfile WHERE studentId = ?", studentId);
  return created && created[0];
}
export async function syncStudentXpBalance(studentId) {
  await ensureGamifyTables();
  var ledgerSum = 0;
  try {
    var led = await db.$queryRawUnsafe(
      "SELECT COALESCE(SUM(amount), 0) AS s FROM XpLedger WHERE studentId = ?",
      studentId
    ) || [];
    ledgerSum = Math.round(Number(led[0] && led[0].s) || 0);
  } catch (e) {
    ledgerSum = -1;
  }
  if (ledgerSum < 0) {
    try {
      var p0 = await db.$queryRawUnsafe("SELECT xp FROM GamifyProfile WHERE studentId = ? LIMIT 1", studentId) || [];
      return Math.round(Number(p0[0] && p0[0].xp) || 0);
    } catch (e2) {
      return 0;
    }
  }
  try {
    var p = await db.$queryRawUnsafe("SELECT xp FROM GamifyProfile WHERE studentId = ? LIMIT 1", studentId) || [];
    var cached = Math.round(Number(p[0] && p[0].xp) || 0);
    if (cached !== ledgerSum) {
      await getOrCreateProfile(studentId);
      await db.$executeRawUnsafe(
        "UPDATE GamifyProfile SET xp = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
        ledgerSum,
        studentId
      );
      console.log("[gamify] XP balance repaired for " + studentId + ": cached " + cached + " \u2192 ledger " + ledgerSum);
    }
  } catch (e) {
  }
  return ledgerSum;
}
export async function awardXp(studentId, source, amount, note) {
  await ensureGamifyTables();
  try {
    await db.$executeRawUnsafe(
      "INSERT INTO XpLedger (id, studentId, source, amount, note) VALUES (?, ?, ?, ?, ?)",
      id(),
      studentId,
      source,
      amount,
      String(note || "").slice(0, 200)
    );
  } catch (e) {
    console.error("[gamify] XpLedger insert fail (healing):", e);
    try {
      await ensureXpLedgerShape();
    } catch (eH) {
    }
    try {
      await db.$executeRawUnsafe(
        "INSERT INTO XpLedger (id, studentId, source, amount, note) VALUES (?, ?, ?, ?, ?)",
        id(),
        studentId,
        source,
        amount,
        String(note || "").slice(0, 200)
      );
    } catch (e2) {
    }
  }
  try {
    await getOrCreateProfile(studentId);
    await db.$executeRawUnsafe(
      "UPDATE GamifyProfile SET xp = xp + ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
      amount,
      studentId
    );
  } catch (e) {
    console.error("[gamify] GamifyProfile xp update fail (ignored):", e);
  }
}
var _xpLedgerHealed = false;
export async function ensureXpLedgerShape(force) {
  if (_xpLedgerHealed && !force) return;
  try {
    var cols = await db.$queryRawUnsafe("PRAGMA table_info(XpLedger)");
    var names = (cols || []).map(function(c) {
      return String(c && c.name || "").toLowerCase();
    });
    var need = ["id", "studentid", "source", "amount", "note", "createdat"];
    if (names.length > 0 && !need.every(function(n) {
      return names.indexOf(n) !== -1;
    })) {
      console.warn("[gamify] XpLedger shape mismatch \u2014 rebuilding (cols: " + names.join(",") + ")");
      try {
        await db.$executeRawUnsafe("DROP TABLE XpLedger");
      } catch (eD) {
      }
      try {
        await db.$executeRawUnsafe('CREATE TABLE IF NOT EXISTS XpLedger (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, source TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)');
        try {
          await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_xp_ledger_student ON XpLedger(studentId, createdAt)");
        } catch (eI) {
        }
      } catch (eC) {
      }
    }
    _xpLedgerHealed = true;
  } catch (e) {
  }
}
var _xpBetHealed = false;
/* (و134) شفاء شكل جدول الرهانات — نفس فكرة ensureXpLedgerShape:
   لو الجدول موجود بشكل قديم (نسخة مركز الألعاب: targetId/wageredXp بدل
   examId/stake/prediction) بيتنحى على جنب باسم XpBet_game_old ويتعمل
   من جديد بالشكل الصح — فالتوقع ما بيرجعش 500 واللستة ما تعرضش undefined */
export async function ensureXpBetShape(force) {
  if (_xpBetHealed && !force) return;
  try {
    var cols = await db.$queryRawUnsafe("PRAGMA table_info(XpBet)");
    var names = (cols || []).map(function(c) {
      return String(c && c.name || "").toLowerCase();
    });
    var need = ["id", "studentid", "examid", "examtitle", "stake", "prediction", "totalquestions", "status", "targettype"];
    var ok = names.length === 0 || need.every(function(n) {
      return names.indexOf(n) !== -1;
    });
    if (ok) {
      _xpBetHealed = true;
      return;
    }
    console.warn("[gamify] XpBet shape mismatch \u2014 rebuilding (cols: " + names.join(",") + ")");
    var renamed = false;
    try {
      await db.$executeRawUnsafe("ALTER TABLE XpBet RENAME TO XpBet_game_old");
      renamed = true;
    } catch (eR) {
      try {
        await db.$executeRawUnsafe("ALTER TABLE XpBet RENAME TO XpBet_game_old_" + Date.now());
        renamed = true;
      } catch (eR2) {
        console.error("[gamify] XpBet rename fail:", eR2);
      }
    }
    if (!renamed) return;
    try {
      await db.$executeRawUnsafe(XPBET_DDL);
    } catch (eC) {
      console.error("[gamify] XpBet recreate fail:", eC);
      return;
    }
    try {
      await db.$executeRawUnsafe("ALTER TABLE XpBet ADD COLUMN targetType TEXT NOT NULL DEFAULT 'exam'");
    } catch (eA) {
    }
    _xpBetHealed = true;
  } catch (e) {
  }
}
export function normalizeGradeAr(grade) {
  if (!grade) return "";
  var g = String(grade).trim();
  g = g.replace(/^الصف\s+/i, "");
  g = g.replace(/الاعدادي/gi, "\u0625\u0639\u062F\u0627\u062F\u064A");
  g = g.replace(/الإعدادي/gi, "\u0625\u0639\u062F\u0627\u062F\u064A");
  g = g.replace(/الابتدائي/gi, "\u0627\u0628\u062A\u062F\u0627\u0626\u064A");
  g = g.replace(/الأبتدائي/gi, "\u0627\u0628\u062A\u062F\u0627\u0626\u064A");
  g = g.replace(/البكالوريا/gi, "\u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627");
  g = g.replace(/بكالوريا/gi, "\u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627");
  if (g.indexOf("\u0623\u0648\u0644\u0649") !== -1 || g.indexOf("\u0627\u0648\u0644\u0649") !== -1 || g.indexOf("\u0627\u0644\u0623\u0648\u0644") !== -1) g = "\u0623\u0648\u0644\u0649";
  if (g.indexOf("\u062A\u0627\u0646\u064A\u0629") !== -1 || g.indexOf("\u0627\u0644\u062B\u0627\u0646\u064A") !== -1) g = "\u062A\u0627\u0646\u064A\u0629";
  if (g.indexOf("\u062A\u0627\u0644\u062A\u0629") !== -1 || g.indexOf("\u0627\u0644\u062A\u0627\u0644\u062B") !== -1 || g.indexOf("\u0627\u0644\u062B\u0627\u0644\u062B") !== -1) g = "\u062A\u0627\u0644\u062A\u0629";
  if (g.indexOf("\u0627\u0644\u0631\u0627\u0628\u0639") !== -1 || g.indexOf("\u0631\u0627\u0628\u0639\u0629") !== -1) g = "\u0627\u0644\u0631\u0627\u0628\u0639";
  if (g.indexOf("\u0627\u0644\u062E\u0627\u0645\u0633") !== -1 || g.indexOf("\u062E\u0627\u0645\u0633\u0629") !== -1) g = "\u0627\u0644\u062E\u0627\u0645\u0633";
  if (g.indexOf("\u0627\u0644\u0633\u0627\u062F\u0633") !== -1 || g.indexOf("\u0633\u0627\u062F\u0633\u0629") !== -1) g = "\u0627\u0644\u0633\u0627\u062F\u0633";
  if (g === "\u0623\u0648\u0644\u0649" && grade.indexOf("\u0639\u062F\u0627\u062F") !== -1) g = "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u062A\u0627\u0646\u064A\u0629" && grade.indexOf("\u0639\u062F\u0627\u062F") !== -1) g = "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u062A\u0627\u0644\u062A\u0629" && grade.indexOf("\u0639\u062F\u0627\u062F") !== -1) g = "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u0623\u0648\u0644\u0649" && grade.indexOf("\u0643\u0627\u0644\u0648\u0631") !== -1) g = "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627";
  if (g === "\u0627\u0644\u0631\u0627\u0628\u0639" && grade.indexOf("\u0627\u0628\u062A\u062F\u0627\u0621") === -1 && grade.indexOf("\u0643\u0627\u0644\u0648\u0631") === -1 && grade.indexOf("\u0639\u062F\u0627\u062F") === -1) g = "\u0627\u0644\u0631\u0627\u0628\u0639 \u0627\u0628\u062A\u062F\u0627\u0626\u064A";
  if (g === "\u0627\u0644\u062E\u0627\u0645\u0633" && grade.indexOf("\u0627\u0628\u062A\u062F\u0627\u0621") === -1 && grade.indexOf("\u0643\u0627\u0644\u0648\u0631") === -1 && grade.indexOf("\u0639\u062F\u0627\u062F") === -1) g = "\u0627\u0644\u062E\u0627\u0645\u0633 \u0627\u0628\u062A\u062F\u0627\u0626\u064A";
  if (g === "\u0627\u0644\u0633\u0627\u062F\u0633" && grade.indexOf("\u0627\u0628\u062A\u062F\u0627\u0621") === -1 && grade.indexOf("\u0643\u0627\u0644\u0648\u0631") === -1 && grade.indexOf("\u0639\u062F\u0627\u062F") === -1) g = "\u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0628\u062A\u062F\u0627\u0626\u064A";
  if (g === "\u0627\u0644\u0631\u0627\u0628\u0639" && grade.indexOf("\u0627\u0628\u062A\u062F\u0627\u0626") !== -1) g = "\u0627\u0644\u0631\u0627\u0628\u0639 \u0627\u0628\u062A\u062F\u0627\u0626\u064A";
  if (g === "\u0627\u0644\u062E\u0627\u0645\u0633" && grade.indexOf("\u0627\u0628\u062A\u062F\u0627\u0626") !== -1) g = "\u0627\u0644\u062E\u0627\u0645\u0633 \u0627\u0628\u062A\u062F\u0627\u0626\u064A";
  if (g === "\u0627\u0644\u0633\u0627\u062F\u0633" && grade.indexOf("\u0627\u0628\u062A\u062F\u0627\u0626") !== -1) g = "\u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0628\u062A\u062F\u0627\u0626\u064A";
  return g.trim();
}
export function gradeNamesMatch(a, b) {
  var na = normalizeGradeAr(a);
  var nb = normalizeGradeAr(b);
  if (!na || !nb) return true;
  if (na === nb) return true;
  var fa = na.split(" ")[0];
  var fb = nb.split(" ")[0];
  return !!fa && !!fb && (fa === fb || na.indexOf(fb) !== -1 || nb.indexOf(fa) !== -1);
}
export async function getActiveSeries(grade) {
  await ensureGamifyTables();
  try {
    var g = String(grade || "").trim();
    try {
      var rows = await db.$queryRawUnsafe(
        "SELECT * FROM ChallengeSeries WHERE grade = ? AND active = 1 ORDER BY createdAt DESC LIMIT 1",
        g
      );
      if (rows && rows.length) return rows[0];
    } catch (e0) {
    }
    try {
      var all = await db.$queryRawUnsafe(
        "SELECT * FROM ChallengeSeries WHERE active = 1 ORDER BY createdAt DESC LIMIT 30"
      );
      for (var i = 0; i < (all || []).length; i++) {
        var s = all[i];
        var sg = String(s.grade || "").trim();
        if (sg === "" || sg === "*" || sg === "all") return s;
        if (g && gradeNamesMatch(sg, g)) return s;
      }
    } catch (e1) {
    }
  } catch (e) {
    return null;
  }
  return null;
}
export async function getSeriesQuestions(seriesId) {
  try {
    var rows = await db.$queryRawUnsafe(
      "SELECT * FROM ChallengeQuestion WHERE seriesId = ? ORDER BY dayNumber ASC, orderInDay ASC, createdAt ASC",
      seriesId
    );
    return rows || [];
  } catch (e) {
    return [];
  }
}
export async function computeStudentState(studentId, grade) {
  await ensureGamifyTables();
  var profile = await getOrCreateProfile(studentId, grade);
  try {
    profile.xp = await syncStudentXpBalance(studentId);
  } catch (eX) {
  }
  var today = cairoDateKey();
  var yesterday = cairoYesterday();
  var streakReset = false;
  var series = await getActiveSeries(grade);
  var byDay = {};
  var rewardedQids = /* @__PURE__ */ new Set();
  var attemptByQ = {};
  var completedQids = /* @__PURE__ */ new Set();
  var maxDay = 10;
  var dayDates = {};
  var scheduledMode = false;
  if (series) {
    var questions0 = await getSeriesQuestions(series.id);
    for (var q0 of questions0) {
      var dn0 = Number(q0.dayNumber) || 1;
      if (!byDay[dn0]) byDay[dn0] = [];
      byDay[dn0].push(q0);
    }
    var attemptsLoaded = false;
    try {
      var attempts0 = await db.$queryRawUnsafe(
        "SELECT questionId, correct, rewarded, consoled, attemptCount FROM GamifyAttempt WHERE seriesId = ? AND studentId = ? AND epoch = ?",
        series.id,
        studentId,
        Number(profile.epoch) || 0
      ) || [];
      for (var a0 of attempts0) {
        var qid0 = String(a0.questionId);
        var rc = Number(a0.rewarded) === 1;
        var cc = Number(a0.consoled) === 1;
        var ac = Number(a0.attemptCount) || 0;
        if (rc) rewardedQids.add(qid0);
        attemptByQ[qid0] = { rewarded: rc, consoled: cc, attempts: ac };
        if (rc || cc || ac >= MAX_ATTEMPTS_PER_QUESTION) completedQids.add(qid0);
      }
      attemptsLoaded = true;
    } catch (e) {
    }
    if (!attemptsLoaded) {
      try {
        var attempts2 = await db.$queryRawUnsafe(
          "SELECT questionId FROM GamifyAttempt WHERE seriesId = ? AND studentId = ? AND epoch = ? AND rewarded = 1",
          series.id,
          studentId,
          Number(profile.epoch) || 0
        ) || [];
        for (var a2 of attempts2) {
          rewardedQids.add(String(a2.questionId));
          completedQids.add(String(a2.questionId));
        }
      } catch (e2) {
      }
    }
    maxDay = Number(series.totalDays) || 10;
    dayDates = parseDayDates(series.dayDates);
    for (var k in dayDates) {
      if (String(dayDates[k] || "").length === 10) {
        scheduledMode = true;
        break;
      }
    }
  }
  var effDayDate = function(d4) {
    var s = String(dayDates[d4] || "");
    if (s.length === 10) return s;
    for (var dd = d4 - 1; dd >= 1; dd--) {
      var ps = String(dayDates[dd] || "");
      if (ps.length === 10) return ps;
    }
    return "";
  };
  if (profile.lastActiveDate && profile.lastActiveDate !== today) {
    var gap = daysBetween(profile.lastActiveDate, today);
    /* (2026-و130) أيام العطل الفني مش بتتحسب ضد الطالب — الستريك بيكمّل زي ما هو */
    var graceCovered = countGraceDaysBetween(profile.lastActiveDate, today);
    if (graceCovered > 0) gap = Math.max(1, gap - graceCovered);
    var missedScheduled = false;
    if (gap >= 2 && scheduledMode) {
      for (var md in byDay) {
        var mdn = Number(md);
        var med = effDayDate(mdn);
        if (!med || med <= profile.lastActiveDate || med >= today) continue;
        if (isGraceDate(med)) continue; /* (2026-و130) يوم العطل مش بيحتسب */
        var solvedThatDay = (byDay[mdn] || []).some(function(qq) {
          return completedQids.has(String(qq.id));
        });
        if (!solvedThatDay) {
          missedScheduled = true;
          break;
        }
      }
      if (!missedScheduled) gap = 1;
    }
    if (gap >= 2) {
      if (Number(profile.shield) > 0) {
        await db.$executeRawUnsafe(
          "UPDATE GamifyProfile SET shield = shield - 1, lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
          yesterday,
          studentId
        );
        profile.shield = Number(profile.shield) - 1;
        profile.lastActiveDate = yesterday;
      } else {
        await db.$executeRawUnsafe(
          "UPDATE GamifyProfile SET streak = 0, epoch = epoch + 1, lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
          today,
          studentId
        );
        profile.streak = 0;
        profile.epoch = Number(profile.epoch) + 1;
        profile.lastActiveDate = today;
        streakReset = true;
      }
    }
  }
  try {
    await settleBets(studentId);
  } catch (e) {
  }
  var unlockedDay = 0;
  var dayQuestions = [];
  var todayAnsweredCount = 0;
  var todayTotal = 0;
  var totalQuestions = 0;
  var isScheduledToday = false;
  var nextDayDate = null;
  if (series) {
    totalQuestions = Object.keys(byDay).reduce(function(acc, dk) {
      return acc + (byDay[Number(dk)] || []).length;
    }, 0);
    if (scheduledMode) {
      for (var d2 = 1; d2 <= maxDay; d2++) {
        var dq2 = byDay[d2] || [];
        if (dq2.length === 0) continue;
        var ed = effDayDate(d2);
        if (!ed) {
          if (d2 > unlockedDay) unlockedDay = d2;
          continue;
        }
        if (ed <= today) {
          if (d2 > unlockedDay) unlockedDay = d2;
          if (ed === today) isScheduledToday = true;
        } else {
          if (!nextDayDate || ed < nextDayDate) nextDayDate = ed;
        }
      }
      if (unlockedDay === 0 && !nextDayDate) {
        for (var d3 = 1; d3 <= maxDay; d3++) {
          var ed3 = String(dayDates[d3] || "");
          if (ed3.length === 10 && (byDay[d3] || []).length) {
            if (!nextDayDate || ed3 < nextDayDate) nextDayDate = ed3;
          }
        }
      }
    } else {
      for (var d = 1; d <= maxDay; d++) {
        var dq = byDay[d] || [];
        if (dq.length === 0) continue;
        var allDone = dq.every(function(qq) {
          return completedQids.has(String(qq.id));
        });
        if (!allDone) {
          unlockedDay = d;
          break;
        }
        unlockedDay = d;
      }
      if (unlockedDay < maxDay && unlockedDay >= 1 && (byDay[unlockedDay] || []).length) {
        var cur = byDay[unlockedDay] || [];
        var curAllDone = cur.every(function(qq) {
          return completedQids.has(String(qq.id));
        });
        if (curAllDone && unlockedDay < maxDay) unlockedDay = unlockedDay + 1;
      }
    }
    dayQuestions = (byDay[unlockedDay] || []).map(function(qq) {
      var att = attemptByQ[String(qq.id)];
      var attCount = att ? Number(att.attempts) || 0 : 0;
      var isRewarded = rewardedQids.has(String(qq.id));
      return {
        id: String(qq.id),
        dayNumber: Number(qq.dayNumber),
        text: String(qq.text || ""),
        options: safeParse(qq.options, []),
        xpReward: Number(qq.xpReward) || 20,
        difficulty: String(qq.difficulty || "normal"),
        alreadyRewarded: isRewarded,
        // (وN8) قفل السؤال بعد المحاولتين — والتهدئة خُدت مرة واحدة بس
        locked: completedQids.has(String(qq.id)),
        attemptsLeft: Math.max(0, MAX_ATTEMPTS_PER_QUESTION - attCount)
      };
    });
    todayTotal = dayQuestions.length;
    todayAnsweredCount = dayQuestions.filter(function(qq) {
      return qq.locked;
    }).length;
  }
  var boxReady = true;
  var boxCooldownMs = 0;
  try {
    var openedMs = tsToMs(profile.openedBoxAt);
    if (!isNaN(openedMs)) {
      var elapsed = Date.now() - openedMs;
      if (elapsed >= 0 && elapsed < 864e5) {
        boxReady = false;
        boxCooldownMs = 864e5 - elapsed;
      }
    }
  } catch (e) {
    boxReady = true;
  }
  var clock = cairoClock();
  var windowUrgent = todayTotal > 0 && todayAnsweredCount < todayTotal && clock.hour >= 18 && (!scheduledMode || isScheduledToday);
  var hoursLeft = Math.max(0, Math.round(msUntilCairoMidnight() / 36e5));
  try {
    await checkBadges(studentId, grade);
  } catch (e) {
  }
  var badges = await getStudentBadges(studentId);
  var badgeProgress = {};
  try {
    var attP = await db.$queryRawUnsafe(
      "SELECT COUNT(*) AS c, SUM(correct) AS cc FROM GamifyAttempt WHERE studentId = ?",
      studentId
    ) || [];
    var totAtt = Number(attP[0] && attP[0].c) || 0;
    var corAtt = Number(attP[0] && attP[0].cc) || 0;
    var daysP = await db.$queryRawUnsafe(
      "SELECT COUNT(DISTINCT dayNumber) AS d FROM GamifyAttempt WHERE studentId = ? AND rewarded = 1",
      studentId
    ) || [];
    var hwFast = [];
    try {
      hwFast = await db.$queryRawUnsafe(
        "SELECT hr.id FROM HomeworkResult hr INNER JOIN Homework h ON h.id = hr.homeworkId WHERE hr.studentId = ? AND hr.submittedAt <= datetime(h.createdAt, '+24 hours') AND COALESCE(hr.score, 0) >= 0.7 * COALESCE(NULLIF(hr.maxScore, 0), 100) LIMIT 1",
        studentId
      ) || [];
    } catch (e) {
    }
    badgeProgress = {
      streak_days: Number(profile.streak) || 0,
      xp_total: Math.round(Number(profile.xp) || 0),
      accuracy: totAtt > 0 ? Math.round(corAtt / totAtt * 1e3) / 10 : 0,
      challenge_days: Number(daysP[0] && daysP[0].d) || 0,
      homework_speed: hwFast.length > 0 ? 1 : 0
    };
    var perfectDays = 0;
    try {
      var pd = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM (SELECT dateKey FROM XpDailyQuizAttempt WHERE studentId = ? AND correct = 1 AND qIndex < 90 GROUP BY dateKey HAVING COUNT(*) >= 10)",
        studentId
      ) || [];
      perfectDays = Number(pd[0] && pd[0].c) || 0;
    } catch (e) {
    }
    badgeProgress.xp_perfect_days = perfectDays;
    try {
      var sc2 = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM XpStreakAttempt WHERE studentId = ? AND correct = 1",
        studentId
      ) || [];
      badgeProgress.xp_streak_correct = Number(sc2[0] && sc2[0].c) || 0;
    } catch (e) {
    }
    try {
      var sbd2 = await db.$queryRawUnsafe(
        "SELECT COALESCE(MAX(bestDay), 0) AS d FROM XpStreakState WHERE studentId = ?",
        studentId
      ) || [];
      badgeProgress.xp_streak_best_day = Number(sbd2[0] && sbd2[0].d) || 0;
    } catch (e) {
    }
    try {
      var bw2 = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM XpBet WHERE studentId = ? AND status = 'won'",
        studentId
      ) || [];
      badgeProgress.bets_won = Number(bw2[0] && bw2[0].c) || 0;
    } catch (e) {
    }
    try {
      var bo2 = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM MysteryBoxLog WHERE studentId = ?",
        studentId
      ) || [];
      badgeProgress.mystery_box = Number(bo2[0] && bo2[0].c) || 0;
    } catch (e) {
    }
    try {
      var hd2 = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM HomeworkResult WHERE studentId = ?",
        studentId
      ) || [];
      badgeProgress.homework_done = Number(hd2[0] && hd2[0].c) || 0;
    } catch (e) {
    }
    try {
      var ed2 = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM ExamResult WHERE studentId = ?",
        studentId
      ) || [];
      badgeProgress.exams_done = Number(ed2[0] && ed2[0].c) || 0;
    } catch (e) {
    }
  } catch (e) {
  }
  return {
    profile: {
      xp: Number(profile.xp) || 0,
      streak: Number(profile.streak) || 0,
      bestStreak: Number(profile.bestStreak) || 0,
      shield: Number(profile.shield) || 0,
      cosmetics: safeParse(profile.cosmetics, []),
      lastActiveDate: profile.lastActiveDate
    },
    series: series ? {
      id: String(series.id),
      title: String(series.title || ""),
      totalDays: Number(series.totalDays) || 10,
      prize: String(series.prize || DEFAULT_PRIZE_TEXT),
      /* (ت1) تواريخ أيام المستر — محطات التحدي اللي هو حددها بإيده */
      dayDates
    } : null,
    unlockedDay,
    dayQuestions,
    todayAnsweredCount,
    todayTotal,
    totalQuestions,
    /* (ت1) وضع جدولة الأيام — النهاردة يوم تحدي مجدول؟ + أول تاريخ جاي */
    scheduledMode,
    isScheduledToday,
    nextDayDate,
    // (ج2) إشعار السؤال اليومي: الطالب قفله بالـ X من قبل لليوم المفتوح ده؟
    popupDismissed: series ? await isPopupDismissed(studentId, String(series.id), unlockedDay) : false,
    streakReset,
    boxReady,
    boxCooldownMs,
    windowUrgent,
    hoursLeft,
    badges,
    badgeProgress,
    today
  };
}
export function parseDayDates(raw) {
  var out = {};
  try {
    var obj = typeof raw === "object" && raw !== null ? raw : safeParse(raw, {});
    if (obj && typeof obj === "object") {
      for (var k in obj) {
        var n = parseInt(k, 10);
        var v = String(obj[k] || "");
        if (isFinite(n) && n >= 1 && /^\d{4}-\d{2}-\d{2}$/.test(v)) out[n] = v;
      }
    }
  } catch (e) {
  }
  return out;
}
export var DEFAULT_PRIZE_TEXT = "\u{1F4B0} \u062C\u0627\u064A\u0632\u0629 \u0627\u0644\u062F\u0648\u0631: 200 \u062C\u0646\u064A\u0647 \u0643\u0627\u0634 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F \u2014 \u0644\u0623\u0639\u0644\u0649 \u0648\u0627\u062D\u062F \u064A\u062C\u0645\u0639 \u0646\u0642\u0627\u0637 \u0641\u064A \u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u062F\u0648\u0631!";
export var MAX_ATTEMPTS_PER_QUESTION = 2;
export var CONSOLATION_XP = 5;
function safeParse(raw, fallback) {
  try {
    if (raw == null || raw === "") return fallback;
    if (typeof raw === "object") return raw;
    return JSON.parse(String(raw));
  } catch (e) {
    return fallback;
  }
}
export async function answerQuestion(opts) {
  await ensureGamifyTables();
  var profile = await getOrCreateProfile(opts.studentId);
  var today = cairoDateKey();
  var qRows = await db.$queryRawUnsafe("SELECT * FROM ChallengeQuestion WHERE id = ? AND seriesId = ?", opts.questionId, opts.seriesId);
  if (!qRows || !qRows.length) return { ok: false, error: "not_found" };
  var q = qRows[0];
  try {
    var sr = await db.$queryRawUnsafe("SELECT dayDates FROM ChallengeSeries WHERE id = ?", opts.seriesId) || [];
    if (sr.length) {
      var dds = parseDayDates(sr[0].dayDates);
      var hasDates = false;
      for (var dk in dds) {
        if (String(dds[dk] || "").length === 10) {
          hasDates = true;
          break;
        }
      }
      if (hasDates) {
        var qd = Number(q.dayNumber) || 1;
        var eff = String(dds[qd] || "");
        if (!eff) {
          for (var bd = qd - 1; bd >= 1; bd--) {
            if (String(dds[bd] || "").length === 10) {
              eff = String(dds[bd]);
              break;
            }
          }
        }
        if (eff && eff > today) {
          return { ok: false, error: "\u0627\u0644\u0633\u0624\u0627\u0644 \u062F\u0647 \u064A\u0648\u0645\u0647 " + eff + " \u2014 \u0627\u0633\u062A\u0646\u0649 \u064A\u0648\u0645\u0647 \u0648\u062C\u0627\u0647\u0632! \u23F3" };
        }
      }
    }
  } catch (e) {
  }
  var options = safeParse(q.options, []);
  var correct = false;
  if (options && options.length > 0) {
    correct = Number(opts.choiceIndex) === Number(q.correctIndex);
  } else {
    var norm = function(s) {
      return String(s || "").trim().replace(/\s+/g, " ").toLowerCase();
    };
    correct = norm(opts.answerText) !== "" && norm(opts.answerText) === norm(q.correctText);
  }
  var prev = [];
  try {
    prev = await db.$queryRawUnsafe(
      "SELECT * FROM GamifyAttempt WHERE seriesId = ? AND studentId = ? AND questionId = ? AND epoch = ?",
      opts.seriesId,
      opts.studentId,
      opts.questionId,
      Number(profile.epoch) || 0
    ) || [];
  } catch (e) {
    prev = [];
  }
  var prevCount = prev && prev.length ? Number(prev[0].attemptCount) || 0 : 0;
  var prevConsoled = prev && prev.length ? Number(prev[0].consoled) === 1 : false;
  var alreadyRewarded = !!(prev && prev.length && Number(prev[0].rewarded) === 1);
  var newCount = prevCount + 1;
  var xpEarned = 0;
  var consolation = false;
  if (correct && !alreadyRewarded) {
    xpEarned = Number(q.xpReward) || 20;
  } else if (!correct && !alreadyRewarded && !prevConsoled && newCount >= MAX_ATTEMPTS_PER_QUESTION) {
    xpEarned = CONSOLATION_XP;
    consolation = true;
  }
  var completed = correct || alreadyRewarded || consolation || prevConsoled;
  if (prev && prev.length) {
    var newRewarded = correct || alreadyRewarded ? 1 : Number(prev[0].rewarded) || 0;
    var newXp = alreadyRewarded ? Number(prev[0].xp) : xpEarned;
    var newConsoled = prevConsoled || consolation ? 1 : 0;
    await db.$executeRawUnsafe(
      "UPDATE GamifyAttempt SET correct = ?, rewarded = ?, xp = ?, consoled = ?, attemptCount = ?, dateKey = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
      correct ? 1 : 0,
      newRewarded,
      newXp,
      newConsoled,
      newCount,
      today,
      String(prev[0].id)
    );
  } else {
    await db.$executeRawUnsafe(
      "INSERT INTO GamifyAttempt (id, seriesId, studentId, questionId, dayNumber, epoch, correct, rewarded, xp, consoled, attemptCount, dateKey) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      id(),
      opts.seriesId,
      opts.studentId,
      opts.questionId,
      Number(q.dayNumber) || 1,
      Number(profile.epoch) || 0,
      correct ? 1 : 0,
      correct ? 1 : 0,
      xpEarned,
      consolation ? 1 : 0,
      newCount,
      today
    );
  }
  if (xpEarned > 0) {
    await awardXp(
      opts.studentId,
      consolation ? "daily_consolation" : "daily_challenge",
      xpEarned,
      (consolation ? "\u062A\u0647\u062F\u0626\u0629 \u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645 " : "\u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645 ") + String(q.dayNumber)
    );
  }
  var streakMsg = "";
  if (completed) {
    if (profile.lastActiveDate === today) {
    } else if (streakContinuesFrom(profile.lastActiveDate, today)) { /* (2026-و130) الستريك بيكمّل مع مسامحة أيام العطل */
      var ns = Number(profile.streak) + 1;
      await db.$executeRawUnsafe(
        "UPDATE GamifyProfile SET streak = ?, bestStreak = MAX(bestStreak, ?), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
        ns,
        ns,
        today,
        opts.studentId
      );
      streakMsg = ns >= 3 ? "\u{1F525} \u0633\u062A\u0631\u064A\u0643 " + ns + " \u0623\u064A\u0627\u0645 \u0645\u062A\u062A\u0627\u0644\u064A\u0629 \u2014 \u0643\u0645\u0651\u0644!" : "\u{1F525} \u0628\u062F\u0623\u062A \u0633\u062A\u0631\u064A\u0643 \u062C\u062F\u064A\u062F!";
    } else {
      await db.$executeRawUnsafe(
        "UPDATE GamifyProfile SET streak = 1, bestStreak = MAX(bestStreak, 1), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
        today,
        opts.studentId
      );
      streakMsg = "\u{1F525} \u0628\u062F\u0623\u062A \u0633\u062A\u0631\u064A\u0643 \u062C\u062F\u064A\u062F!";
    }
  }
  var attemptsLeftAfter = Math.max(0, MAX_ATTEMPTS_PER_QUESTION - newCount);
  var message;
  if (correct) {
    message = xpEarned > 0 ? "\u2705 \u0625\u062C\u0627\u0628\u0629 \u0635\u062D\u064A\u062D\u0629! \u0643\u0633\u0628\u062A " + xpEarned + " XP" + (streakMsg ? " \u2014 " + streakMsg : "") : "\u2705 \u0625\u062C\u0627\u0628\u0629 \u0635\u062D\u064A\u062D\u0629! (\u0627\u0644\u0633\u0624\u0627\u0644 \u062F\u0647 \u0627\u062A\u0643\u0627\u0641\u0623\u062A \u0639\u0644\u064A\u0647 \u0642\u0628\u0644 \u0643\u062F\u0647)";
  } else if (consolation) {
    message = "\u{1F4AA} \u062E\u0644\u0635\u062A \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u062A\u064A\u0646 \u2014 \u062E\u062F\u062A " + CONSOLATION_XP + " XP \u062A\u0647\u062F\u0626\u0629! \u0631\u0627\u062C\u0639 \u0627\u0644\u062F\u0631\u0633 \u0648\u0627\u0631\u062C\u0639 \u0623\u0642\u0648\u0649 \u0641\u064A \u0633\u0624\u0627\u0644 \u0628\u0643\u0631\u0629 \u{1F3AF}" + (streakMsg ? " " + streakMsg : "");
  } else {
    message = "\u274C \u0625\u062C\u0627\u0628\u0629 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629 \u2014 " + (attemptsLeftAfter === 1 ? "\u0628\u0627\u0642\u064A \u0645\u062D\u0627\u0648\u0644\u0629 \u0648\u0627\u062D\u062F\u0629 \u0623\u062E\u064A\u0631\u0629\u060C \u0631\u0643\u0651\u0632! \u{1F525}" : "\u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A\u060C \u0627\u0644\u0643\u0633\u0628 \u0644\u0633\u0647 \u0642\u062F\u0627\u0645\u0643! \u{1F4AA}");
  }
  return {
    ok: true,
    correct,
    xpEarned,
    alreadyRewarded,
    consolation,
    completed,
    attemptsLeft: attemptsLeftAfter,
    message
  };
}
var BOX_REWARDS = [
  { type: "xp", value: 10, label: "10 XP", rarity: "common", weight: 30 },
  { type: "xp", value: 20, label: "20 XP", rarity: "common", weight: 22 },
  { type: "xp", value: 30, label: "30 XP", rarity: "uncommon", weight: 16 },
  // الجايزة النادرة — 60 XP (أسئلة المستر مش بتعدّي 60 درجة عشان كده دي نادرة جدًا)
  { type: "xp", value: 60, label: "60 XP \u2014 \u062C\u0627\u064A\u0632\u0629 \u0646\u0627\u062F\u0631\u0629!", rarity: "rare", weight: 6 },
  { type: "shield", value: 1, label: "\u062F\u0631\u0639 \u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u{1F6E1}\uFE0F", rarity: "rare", weight: 10 },
  { type: "cosmetic", value: 0, label: "\u0647\u0627\u0644\u0629 \u0630\u0647\u0628\u064A\u0629 \u2728", rarity: "uncommon", weight: 6, cosmetic: "\u0647\u0627\u0644\u0629 \u0630\u0647\u0628\u064A\u0629 \u2728" },
  { type: "cosmetic", value: 0, label: "\u0625\u0637\u0627\u0631 \u0646\u0627\u0631\u064A \u{1F525}", rarity: "uncommon", weight: 5, cosmetic: "\u0625\u0637\u0627\u0631 \u0646\u0627\u0631\u064A \u{1F525}" },
  { type: "cosmetic", value: 0, label: "\u062A\u0627\u062C \u0627\u0644\u0639\u0628\u0642\u0631\u064A\u0629 \u{1F451}", rarity: "rare", weight: 3, cosmetic: "\u062A\u0627\u062C \u0627\u0644\u0639\u0628\u0642\u0631\u064A\u0629 \u{1F451}" },
  { type: "cosmetic", value: 0, label: "\u0647\u0627\u0644\u0629 \u0635\u062F\u064A\u0642\u0629 \u0627\u0644\u0645\u062A\u0623\u0644\u0642 \u{1F4AB}", rarity: "common", weight: 2, cosmetic: "\u0647\u0627\u0644\u0629 \u0627\u0644\u0645\u062A\u0623\u0644\u0642 \u{1F4AB}" }
];
export async function openMysteryBox(studentId, grade) {
  await ensureGamifyTables();
  var profile = await getOrCreateProfile(studentId, grade);
  if (profile.openedBoxAt) {
    try {
      var openedMs = tsToMs(profile.openedBoxAt);
      if (!isNaN(openedMs)) {
        var elapsed = Date.now() - openedMs;
        if (elapsed >= 0 && elapsed < 864e5) {
          return { ok: false, error: "cooldown", remainingMs: 864e5 - elapsed };
        }
      }
    } catch (e) {
    }
  }
  var totalWeight = 0;
  for (var i = 0; i < BOX_REWARDS.length; i++) totalWeight += BOX_REWARDS[i].weight;
  var roll = Math.random() * totalWeight;
  var picked = BOX_REWARDS[0];
  for (var j = 0; j < BOX_REWARDS.length; j++) {
    roll -= BOX_REWARDS[j].weight;
    if (roll <= 0) {
      picked = BOX_REWARDS[j];
      break;
    }
  }
  if (picked.type === "xp") {
    await awardXp(studentId, "mystery_box", picked.value, "\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0643\u0646\u0632 \u2014 " + picked.label);
  } else if (picked.type === "shield") {
    await db.$executeRawUnsafe("UPDATE GamifyProfile SET shield = shield + 1, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?", studentId);
  } else if (picked.type === "cosmetic") {
    var list = safeParse(profile.cosmetics, []);
    if (list.indexOf(picked.cosmetic) === -1) list.push(picked.cosmetic);
    await db.$executeRawUnsafe("UPDATE GamifyProfile SET cosmetics = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?", JSON.stringify(list), studentId);
  }
  await db.$executeRawUnsafe("UPDATE GamifyProfile SET openedBoxAt = CURRENT_TIMESTAMP, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?", studentId);
  try {
    await db.$executeRawUnsafe(
      "INSERT INTO MysteryBoxLog (id, studentId, rewardType, rewardValue, rewardLabel, rarity) VALUES (?, ?, ?, ?, ?, ?)",
      id(),
      studentId,
      picked.type,
      picked.value,
      picked.label,
      picked.rarity
    );
  } catch (e) {
  }
  try {
    await notifyStudent(studentId, "gamify", "\u{1F381} \u0641\u062A\u062D\u062A \u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0643\u0646\u0632!", "\u062C\u0627\u064A\u0632\u062A\u0643: " + picked.label);
  } catch (e) {
  }
  return { ok: true, reward: { type: picked.type, value: picked.value, label: picked.label, rarity: picked.rarity } };
}
/* (و147) قواعد الرهانات الجديدة بالحرف بطلب المستر:
   «حقق شرط التوقع يقول لي مبروك كسبت ٣ نقاط — حقق غير الشرط
   يقول لي نقاطك زي ما هي اتخصم منها خمس نقاط بس» —
   المشاركة ثابتة 5 XP (هي اللي بتتخصم لو ما حققش)،
   والفايدة الثابتة +3 نقاط لو حقق التوقع بالظبط. */
export var BET_FIXED_STAKE = 5;
export var BET_WIN_POINTS = 3;
export async function placeBet(opts) {
  await ensureGamifyTables();
  await ensureXpBetShape();
  var profile = await getOrCreateProfile(opts.studentId, opts.grade);
  var stake = BET_FIXED_STAKE;
  var prediction = Math.floor(Number(opts.prediction) || 0);
  var targetType = String(opts.targetType || "exam") === "homework" ? "homework" : "exam";
  if (stake < 5) return { ok: false, error: "\u0623\u0642\u0644 \u0645\u0634\u0627\u0631\u0643\u0629 5 XP" };
  var balance = Number(profile.xp) || 0;
  try {
    balance = await syncStudentXpBalance(opts.studentId);
  } catch (eB) {
  }
  if (balance < stake) return { ok: false, error: "\u0645\u0634 \u0645\u0639\u0627\u0643 XP \u0643\u0641\u0627\u064A\u0629 \u2014 \u0645\u0639\u0627\u0643 " + balance + " XP \u0648\u0645\u0634 \u0645\u0645\u0643\u0646 \u062A\u0634\u0627\u0631\u0643 \u0628\u0640 " + stake + " (\u0627\u0644\u0633\u0642\u0641 \u0647\u0648 \u0646\u0642\u0627\u0637\u0643 \u0627\u0644\u0644\u064A \u0645\u0639\u0627\u0643)" };
  var targetInfo = await deriveTargetQuestionCount(targetType, opts.examId);
  if (targetInfo.count <= 0) {
    return { ok: false, error: targetType === "homework" ? "\u0627\u0644\u0648\u0627\u062C\u0628 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" : "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" };
  }
  var targetTitle = targetInfo.title;
  var totalQ = targetInfo.count;
  if (targetType === "homework") {
    var hwDone = [];
    try {
      hwDone = await db.$queryRawUnsafe("SELECT id FROM HomeworkResult WHERE homeworkId = ? AND studentId = ?", opts.examId, opts.studentId);
    } catch (e) {
    }
    if (hwDone && hwDone.length) return { ok: false, error: "\u0633\u0644\u0651\u0645\u062A \u0627\u0644\u0648\u0627\u062C\u0628 \u062F\u0647 \u0628\u0627\u0644\u0641\u0639\u0644 \u2014 \u0627\u0644\u062A\u0648\u0642\u0639 \u0628\u064A\u0642\u0641\u0644 \u0628\u0639\u062F \u0627\u0644\u062A\u0633\u0644\u064A\u0645!" };
  } else {
    var hasResult = [];
    try {
      hasResult = await db.$queryRawUnsafe("SELECT id FROM ExamResult WHERE examId = ? AND studentId = ?", opts.examId, opts.studentId);
    } catch (e) {
    }
    if (hasResult && hasResult.length) return { ok: false, error: "\u0633\u0644\u0651\u0645\u062A \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u062F\u0647 \u0628\u0627\u0644\u0641\u0639\u0644 \u2014 \u0627\u0644\u062A\u0648\u0642\u0639 \u0628\u064A\u0642\u0641\u0644 \u0628\u0639\u062F \u0627\u0644\u062A\u0633\u0644\u064A\u0645!" };
  }
  try {
    var seqGate = targetType === "homework" ? await checkHwSequential(opts.examId, opts.studentId) : await checkExamSequential(opts.examId, opts.studentId);
    if (seqGate && !seqGate.ok) return { ok: false, error: String(seqGate.reason || "\u0627\u0644\u0639\u0646\u0635\u0631 \u062F\u0647 \u0645\u0642\u0641\u0648\u0644 \u062D\u0627\u0644\u064A\u0627\u064B") };
  } catch (eSeq) {
  }
  var minPred = Math.ceil(totalQ / 2);
  if (prediction < minPred || prediction > totalQ) return { ok: false, error: "\u0627\u0644\u062A\u0648\u0642\u0639 \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 \u0628\u064A\u0646 " + minPred + " \u0648 " + totalQ + " (\u0645\u0646 \u0646\u0635 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0644\u0644\u0646\u0647\u0627\u064A\u0629)" };
  var already = [];
  try {
    already = await db.$queryRawUnsafe(
      "SELECT id FROM XpBet WHERE studentId = ? AND examId = ? AND targetType = ? AND status = 'locked'",
      opts.studentId,
      opts.examId,
      targetType
    ) || [];
  } catch (eAl) {
    console.error("[gamify] XpBet already-check fail (ignored):", eAl);
  }
  if (already && already.length) return { ok: false, error: targetType === "homework" ? "\u0639\u0646\u062F\u0643 \u062A\u0648\u0642\u0639 \u0634\u063A\u0627\u0644 \u0639\u0644\u0649 \u0627\u0644\u0648\u0627\u062C\u0628 \u062F\u0647 \u0628\u0627\u0644\u0641\u0639\u0644" : "\u0639\u0646\u062F\u0643 \u062A\u0648\u0642\u0639 \u0634\u063A\u0627\u0644 \u0639\u0644\u0649 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u062F\u0647 \u0628\u0627\u0644\u0641\u0639\u0644" };
  await awardXp(opts.studentId, "bet_lock", -stake, "\u062A\u0648\u0642\u0639 \u0639\u0644\u0649 " + targetTitle.slice(0, 60));
  await db.$executeRawUnsafe(
    "INSERT INTO XpBet (id, studentId, examId, examTitle, stake, prediction, totalQuestions, status, targetType) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    id(),
    opts.studentId,
    opts.examId,
    targetTitle,
    stake,
    prediction,
    totalQ,
    "locked",
    targetType
  );
  return { ok: true, totalQuestions: totalQ };
}
/* (و147) تسوية التوقعات بالقواعد الجديدة بالحرف بطلب المستر:
   «حقق شرط التوقع اللي انا جبت مثلا كلهم صح وجبت فعلا كده
   يقول لي مبروك كسبت تلات نقاط — حقق غير الشرط يقول لي
   نقاطك زي ما هي اتخصم منها خمس نقاط بس»:
   - حقق التوقع بالظبط = رجعت المشاركة (5 XP) + فايدة 3 نقاط
     صافية فوق رصيده قبل التوقع → «مبروك كسبت 3 نقاط».
   - ما حققش = المشاركة 5 XP بتتحرق → «اتخصم منك 5 نقاط بس».
   - مفيش تاني قاعدة «فارق سؤال واحد» — حقق أو ما حققش. */
export async function settleBets(studentId) {
  var settled = [];
  try {
    var pending = await db.$queryRawUnsafe("SELECT * FROM XpBet WHERE studentId = ? AND status = 'locked'", studentId) || [];
    for (var i = 0; i < pending.length; i++) {
      var bet = pending[i];
      var betType = String(bet.targetType || "exam");
      var res = [];
      try {
        if (betType === "homework") {
          res = await db.$queryRawUnsafe("SELECT score, maxScore FROM HomeworkResult WHERE homeworkId = ? AND studentId = ? LIMIT 1", bet.examId, studentId);
        } else {
          res = await db.$queryRawUnsafe("SELECT score, maxScore FROM ExamResult WHERE examId = ? AND studentId = ? LIMIT 1", bet.examId, studentId);
        }
      } catch (e) {
      }
      if (!res || !res.length) continue;
      var score = Number(res[0].score) || 0;
      var maxScore = Number(res[0].maxScore) || 100;
      var totalQ = Number(bet.totalQuestions) || 10;
      var actual = Math.round(score / maxScore * totalQ);
      var stake = Number(bet.stake) || BET_FIXED_STAKE;
      var payout = 0;
      var status = "lost";
      if (actual === Number(bet.prediction)) {
        /* حقق التوقع: رجعت المشاركة + فايدة 3 نقاط صافية */
        payout = stake + BET_WIN_POINTS;
        status = "won";
      }
      if (payout > 0) await awardXp(studentId, "bet_settle", payout, "\u062D\u0633\u0645 \u0627\u0644\u062A\u0648\u0642\u0639 \u2014 " + String(bet.examTitle || "").slice(0, 60));
      await db.$executeRawUnsafe(
        "UPDATE XpBet SET status = ?, payout = ?, actual = ?, settledAt = CURRENT_TIMESTAMP WHERE id = ?",
        status,
        payout,
        actual,
        String(bet.id)
      );
      var kind = betType === "homework" ? "\u0627\u0644\u0648\u0627\u062C\u0628" : "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646";
      var winPoints = BET_WIN_POINTS;
      var losePoints = stake;
      var msg = status === "won"
        ? "\u{1F389} \u0645\u0628\u0631\u0648\u0643! \u062D\u0642\u0642\u062A \u0634\u0631\u0637 \u062A\u0648\u0642\u0639\u0643 \u0641\u064A " + kind + " \xAB" + String(bet.examTitle || "").slice(0, 40) + "\xBB \u2014 \u0643\u0633\u0628\u062A " + winPoints + " \u0646\u0642\u0627\u0637!"
        : "\u{1F494} \u0645\u0627 \u062D\u0642\u0642\u062A\u0634 \u0634\u0631\u0637 \u062A\u0648\u0642\u0639\u0643 \u0641\u064A " + kind + " \xAB" + String(bet.examTitle || "").slice(0, 40) + "\xBB \u2014 \u0627\u062A\u062E\u0635\u0645 \u0645\u0646\u0643 " + losePoints + " \u0646\u0642\u0627\u0637 \u0628\u0633.";
      try {
        await notifyStudent(studentId, "gamify", status === "won" ? "\u{1F389} \u0645\u0628\u0631\u0648\u0643 \u0643\u0633\u0628\u062A!" : "\u{1F494} \u0627\u062A\u062E\u0635\u0645\u062A \u0646\u0642\u0627\u0637\u0643", msg);
      } catch (e) {
      }
      settled.push({
        betId: String(bet.id),
        targetType: betType,
        title: String(bet.examTitle || ""),
        status: status,
        prediction: Number(bet.prediction) || 0,
        actual: actual,
        stake: stake,
        winPoints: winPoints,
        losePoints: losePoints,
        delta: status === "won" ? winPoints : -losePoints,
        message: msg
      });
    }
  } catch (e) {
    console.error("[gamify] settleBets fail", e);
  }
  return { settled: settled };
}
export async function dismissPopup(studentId, seriesId, day) {
  try {
    await db.$executeRawUnsafe(
      "INSERT OR IGNORE INTO GamifyPopupDismissal (studentId, seriesId, day) VALUES (?, ?, ?)",
      studentId,
      seriesId,
      Math.max(1, Math.floor(Number(day) || 1))
    );
    return true;
  } catch (e) {
    return false;
  }
}
export async function isPopupDismissed(studentId, seriesId, day) {
  try {
    var rows = await db.$queryRawUnsafe(
      "SELECT 1 as x FROM GamifyPopupDismissal WHERE studentId = ? AND seriesId = ? AND day = ? LIMIT 1",
      studentId,
      seriesId,
      Math.max(1, Math.floor(Number(day) || 1))
    );
    return !!(rows && rows.length);
  } catch (e) {
    return false;
  }
}
export async function getStudentBets(studentId) {
  try {
    await ensureXpBetShape();
    return await db.$queryRawUnsafe("SELECT * FROM XpBet WHERE studentId = ? ORDER BY createdAt DESC LIMIT 20", studentId) || [];
  } catch (e) {
    return [];
  }
}
export async function getStudentBadges(studentId) {
  try {
    var badges = await db.$queryRawUnsafe("SELECT * FROM Badge WHERE active = 1 ORDER BY sort ASC, createdAt ASC") || [];
    var unlocked = await db.$queryRawUnsafe("SELECT badgeId, unlockedAt FROM StudentBadge WHERE studentId = ?", studentId) || [];
    var map = {};
    for (var u of unlocked) map[String(u.badgeId)] = String(u.unlockedAt);
    return badges.map(function(b) {
      return {
        id: String(b.id),
        name: String(b.name),
        desc: String(b.desc || ""),
        icon: String(b.icon || "\u{1F3C5}"),
        rarity: String(b.rarity || "common"),
        conditionType: String(b.conditionType),
        threshold: Number(b.threshold) || 0,
        unlocked: !!map[String(b.id)],
        unlockedAt: map[String(b.id)] || null
      };
    });
  } catch (e) {
    return [];
  }
}
export async function buyBadge(opts) {
  await ensureGamifyTables();
  var profile = await getOrCreateProfile(opts.studentId, opts.grade);
  var rows = await db.$queryRawUnsafe("SELECT * FROM Badge WHERE id = ? LIMIT 1", String(opts.badgeId)) || [];
  if (!rows || !rows.length) return { ok: false, error: "\u0627\u0644\u0634\u0627\u0631\u0629 \u062F\u064A \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629" };
  var badge = rows[0];
  if (!badge.active) return { ok: false, error: "\u0627\u0644\u0634\u0627\u0631\u0629 \u062F\u064A \u0645\u0648\u0642\u0648\u0641\u0629 \u062F\u0644\u0648\u0642\u062A\u064A" };
  if (String(badge.conditionType) !== "purchase") return { ok: false, error: "\u0627\u0644\u0634\u0627\u0631\u0629 \u062F\u064A \u0628\u062A \u062A\u062A\u0641\u062A\u062D \u0628\u0627\u0644\u0625\u0646\u062C\u0627\u0632 \u2014 \u0645\u0634 \u0644\u0644\u0628\u064A\u0639" };
  var price = Math.max(1, Math.floor(Number(badge.threshold) || 1));
  var owned = await db.$queryRawUnsafe("SELECT id FROM StudentBadge WHERE studentId = ? AND badgeId = ? LIMIT 1", opts.studentId, String(badge.id)) || [];
  if (owned && owned.length) return { ok: false, error: "\u0645\u0639\u0627\u0643 \u0627\u0644\u0634\u0627\u0631\u0629 \u062F\u064A \u0623\u0635\u0644\u064B\u0627 \u{1F451}" };
  if (Number(profile.xp) < price) return { ok: false, error: "\u0631\u0635\u064A\u062F\u0643 (" + Math.floor(Number(profile.xp) || 0) + " XP) \u0645\u0634 \u0643\u0641\u0627\u064A\u0629 \u2014 \u0627\u0644\u0633\u0639\u0631 " + price + " XP" };
  await awardXp(opts.studentId, "badge_purchase", -price, "\u0634\u0631\u0627\u0621 \u0634\u0627\u0631\u0629: " + String(badge.name || "").slice(0, 60));
  await db.$executeRawUnsafe(
    "INSERT OR IGNORE INTO StudentBadge (id, studentId, badgeId) VALUES (?, ?, ?)",
    id(),
    opts.studentId,
    String(badge.id)
  );
  try {
    await notifyStudent(opts.studentId, "gamify_badge", "\u{1F3C5} \u0627\u0634\u062A\u0631\u064A\u062A \u0634\u0627\u0631\u0629: " + String(badge.name), String(badge.desc || "\u0634\u0627\u0631\u062A\u0643 \u0627\u0644\u062C\u062F\u064A\u062F\u0629 \u0638\u0627\u0647\u0631\u0629 \u0641\u064A \u0645\u0639\u0631\u0636 \u0634\u0627\u0631\u0627\u062A\u0643 \u2014 \u0645\u0628\u0631\u0648\u0643!"));
  } catch (e) {
  }
  return { ok: true, price, badgeName: String(badge.name || ""), xpLeft: Math.max(0, Number(profile.xp) - price) };
}
export async function checkBadges(studentId, grade) {
  try {
    await ensureGamifyTables();
    var profile = await getOrCreateProfile(studentId, grade);
    var badges = await db.$queryRawUnsafe("SELECT * FROM Badge WHERE active = 1") || [];
    if (!badges.length) return;
    var streak = Number(profile.streak) || 0;
    var xp = Number(profile.xp) || 0;
    var attempts = await db.$queryRawUnsafe(
      "SELECT COUNT(*) AS c, SUM(correct) AS cc FROM GamifyAttempt WHERE studentId = ?",
      studentId
    ) || [];
    var totalAttempts = Number(attempts[0] && attempts[0].c) || 0;
    var correctAttempts = Number(attempts[0] && attempts[0].cc) || 0;
    var accuracy = totalAttempts > 0 ? correctAttempts / totalAttempts * 100 : 0;
    var daysDone = await db.$queryRawUnsafe(
      "SELECT COUNT(DISTINCT dayNumber) AS d FROM GamifyAttempt WHERE studentId = ? AND rewarded = 1",
      studentId
    ) || [];
    var challengeDays = Number(daysDone[0] && daysDone[0].d) || 0;
    var rocketOk = false;
    try {
      var fast = await db.$queryRawUnsafe(
        "SELECT hr.id FROM HomeworkResult hr INNER JOIN Homework h ON h.id = hr.homeworkId WHERE hr.studentId = ? AND hr.submittedAt <= datetime(h.createdAt, '+24 hours') AND COALESCE(hr.score, 0) >= 0.7 * COALESCE(NULLIF(hr.maxScore, 0), 100) LIMIT 1",
        studentId
      ) || [];
      rocketOk = fast.length > 0;
    } catch (e) {
    }
    var perfectDays = 0;
    try {
      var pd = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM (SELECT dateKey FROM XpDailyQuizAttempt WHERE studentId = ? AND correct = 1 AND qIndex < 90 GROUP BY dateKey HAVING COUNT(*) >= 10)",
        studentId
      ) || [];
      perfectDays = Number(pd[0] && pd[0].c) || 0;
    } catch (e) {
    }
    var streakCorrect = 0;
    try {
      var sc = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM XpStreakAttempt WHERE studentId = ? AND correct = 1",
        studentId
      ) || [];
      streakCorrect = Number(sc[0] && sc[0].c) || 0;
    } catch (e) {
    }
    var streakBestDay = 0;
    try {
      var sbd = await db.$queryRawUnsafe(
        "SELECT COALESCE(MAX(bestDay), 0) AS d FROM XpStreakState WHERE studentId = ?",
        studentId
      ) || [];
      streakBestDay = Number(sbd[0] && sbd[0].d) || 0;
    } catch (e) {
    }
    var betsWon = 0;
    try {
      var bw = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM XpBet WHERE studentId = ? AND status = 'won'",
        studentId
      ) || [];
      betsWon = Number(bw[0] && bw[0].c) || 0;
    } catch (e) {
    }
    var boxOpens = 0;
    try {
      var bo = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM MysteryBoxLog WHERE studentId = ?",
        studentId
      ) || [];
      boxOpens = Number(bo[0] && bo[0].c) || 0;
    } catch (e) {
    }
    var homeworkDone = 0;
    try {
      var hd = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM HomeworkResult WHERE studentId = ?",
        studentId
      ) || [];
      homeworkDone = Number(hd[0] && hd[0].c) || 0;
    } catch (e) {
    }
    var examsDone = 0;
    try {
      var ed = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM ExamResult WHERE studentId = ?",
        studentId
      ) || [];
      examsDone = Number(ed[0] && ed[0].c) || 0;
    } catch (e) {
    }
    var unlockedNow = await db.$queryRawUnsafe("SELECT badgeId FROM StudentBadge WHERE studentId = ?", studentId) || [];
    var have = new Set(unlockedNow.map(function(r) {
      return String(r.badgeId);
    }));
    for (var i = 0; i < badges.length; i++) {
      var b = badges[i];
      if (have.has(String(b.id))) continue;
      var ok = false;
      var ct = String(b.conditionType);
      if (ct === "purchase") continue;
      if (ct === "streak_days") ok = streak >= (Number(b.threshold) || 7);
      else if (ct === "xp_total") ok = xp >= (Number(b.threshold) || 500);
      else if (ct === "accuracy") ok = totalAttempts >= 15 && accuracy >= (Number(b.threshold) || 90);
      else if (ct === "challenge_days") ok = challengeDays >= (Number(b.threshold) || 10);
      else if (ct === "homework_speed") ok = rocketOk;
      else if (ct === "xp_perfect_days") ok = perfectDays >= Math.max(1, Number(b.threshold) || 1);
      else if (ct === "xp_streak_correct") ok = streakCorrect >= Math.max(1, Number(b.threshold) || 1);
      else if (ct === "xp_streak_best_day") ok = streakBestDay >= Math.max(1, Number(b.threshold) || 1);
      else if (ct === "bets_won") ok = betsWon >= Math.max(1, Number(b.threshold) || 1);
      else if (ct === "mystery_box") ok = boxOpens >= Math.max(1, Number(b.threshold) || 1);
      else if (ct === "homework_done") ok = homeworkDone >= Math.max(1, Number(b.threshold) || 1);
      else if (ct === "exams_done") ok = examsDone >= Math.max(1, Number(b.threshold) || 1);
      if (!ok) continue;
      await db.$executeRawUnsafe(
        "INSERT OR IGNORE INTO StudentBadge (id, studentId, badgeId) VALUES (?, ?, ?)",
        id(),
        studentId,
        String(b.id)
      );
      try {
        await notifyStudent(studentId, "gamify_badge", "\u{1F3C5} \u0634\u0627\u0631\u0629 \u062C\u062F\u064A\u062F\u0629 \u0627\u062A\u0641\u062A\u062D\u062A: " + String(b.name), String(b.desc || "\u0645\u0628\u0631\u0648\u0643! \u0634\u0627\u0631\u0629 \u062C\u062F\u064A\u062F\u0629 \u0641\u064A \u0645\u0639\u0631\u0636 \u0634\u0627\u0631\u0627\u062A\u0643"));
      } catch (e) {
      }
    }
  } catch (e) {
    console.error("[gamify] checkBadges fail", e);
  }
}
/* ============================================================
   (و134) ترتيب واحد لكل طالب — بطلب المستر الحرفي:
   «انا متصنف مرتين، فازاي؟ ... عاوز اكمل على التصنيف القديم».
   نفس الاسم ونفس الصف بحسابين (حصل مع عطل امبارح لما الطالب
   سجّل حساب تاني) = بنعرض حساب واحد بس في أي ترتيب: الأعلى نقط
   (التصنيف القديم) — والترتيب بيتحسب بعد الدمج بالحرف.
   ============================================================ */
export function dedupeKeyByNameGrade(name, grade) {
  return String(name || "").trim().replace(/\s+/g, " ").toLowerCase() + "|" + String(grade || "").trim().replace(/\s+/g, " ").toLowerCase();
}
export function dedupeStudentRowsByNameGrade(rows) {
  try {
    var seen = {};
    var out = [];
    for (var i = 0; i < (rows || []).length; i++) {
      var r = rows[i];
      var k = dedupeKeyByNameGrade(r && r.name, r && r.grade);
      if (seen[k]) continue;
      seen[k] = true;
      out.push(r);
    }
    return out;
  } catch (e) {
    return rows || [];
  }
}
export async function xpLeaderboard(limit) {
  var lim = Math.min(Number(limit) || 10, 50);
  try {
    await ensureGamifyTables();
    try {
      var rows = await db.$queryRawUnsafe(
        "SELECT s.name, s.grade, gp.xp, gp.streak, gp.bestStreak FROM GamifyProfile gp INNER JOIN Student s ON s.id = gp.studentId WHERE s.status IN ('approved','paid','active') AND gp.xp > 0 ORDER BY gp.xp DESC, gp.bestStreak DESC LIMIT ?",
        lim
      ) || [];
      if (rows.length) return dedupeStudentRowsByNameGrade(rows).map(mapXpRow);
    } catch (e1) {
    }
    try {
      var led = await db.$queryRawUnsafe(
        "SELECT s.name, s.grade, SUM(xl.amount) AS xpTotal FROM XpLedger xl INNER JOIN Student s ON s.id = xl.studentId WHERE s.status IN ('approved','paid','active') GROUP BY xl.studentId, s.name, s.grade HAVING SUM(xl.amount) > 0 ORDER BY xpTotal DESC LIMIT ?",
        lim
      ) || [];
      if (led.length) {
        return dedupeStudentRowsByNameGrade(led).map(function(r, i) {
          return { rank: i + 1, name: String(r.name || "\u0637\u0627\u0644\u0628"), grade: String(r.grade || ""), xp: Math.round(Number(r.xpTotal) || 0), streak: 0, bestStreak: 0 };
        });
      }
    } catch (e2) {
    }
    try {
      var att = await db.$queryRawUnsafe(
        "SELECT s.name, s.grade, SUM(CASE WHEN ga.correct = 1 THEN COALESCE(NULLIF(ga.xp, 0), 20) ELSE (CASE WHEN ga.consoled = 1 THEN 5 ELSE 0 END) END) AS xpTotal FROM GamifyAttempt ga INNER JOIN Student s ON s.id = ga.studentId WHERE s.status IN ('approved','paid','active') GROUP BY ga.studentId, s.name, s.grade HAVING xpTotal > 0 ORDER BY xpTotal DESC LIMIT ?",
        lim
      ) || [];
      if (att.length) {
        return dedupeStudentRowsByNameGrade(att).map(function(r, i) {
          return { rank: i + 1, name: String(r.name || "\u0637\u0627\u0644\u0628"), grade: String(r.grade || ""), xp: Math.round(Number(r.xpTotal) || 0), streak: 0, bestStreak: 0 };
        });
      }
    } catch (e3) {
    }
    try {
      var xs = await db.$queryRawUnsafe(
        "SELECT s.name, s.grade, st.totalPoints AS xpTotal, st.currentDay, st.bestDay FROM XpStreakState st INNER JOIN Student s ON s.id = st.studentId WHERE s.status IN ('approved','paid','active') AND st.totalPoints > 0 ORDER BY st.totalPoints DESC LIMIT ?",
        lim
      ) || [];
      if (xs.length) {
        return dedupeStudentRowsByNameGrade(xs).map(function(r, i) {
          return { rank: i + 1, name: String(r.name || "\u0637\u0627\u0644\u0628"), grade: String(r.grade || ""), xp: Math.round(Number(r.xpTotal) || 0), streak: Number(r.currentDay) || 0, bestStreak: Number(r.bestDay) || 0 };
        });
      }
    } catch (e4) {
    }
    return [];
  } catch (e) {
    return [];
  }
}
function mapXpRow(r, i) {
  return { rank: i + 1, name: String(r.name || "\u0637\u0627\u0644\u0628"), grade: String(r.grade || ""), xp: Math.round(Number(r.xp) || 0), streak: Number(r.streak) || 0, bestStreak: Number(r.bestStreak) || 0 };
}
export async function deriveTargetQuestionCount(targetType, targetId) {
  var count = 10;
  var title = targetType === "homework" ? "\u0648\u0627\u062C\u0628" : "\u0627\u0645\u062A\u062D\u0627\u0646";
  try {
    if (String(targetType) === "homework") {
      var hw = await db.$queryRawUnsafe("SELECT id, title, questions FROM Homework WHERE id = ? LIMIT 1", targetId) || [];
      if (!hw.length) return { count: 0, title };
      title = String(hw[0].title || title);
      var hwQs = safeParse(hw[0].questions, []);
      if (Array.isArray(hwQs) && hwQs.length > 0) count = hwQs.length;
    } else {
      var ex = await db.$queryRawUnsafe("SELECT id, title, questions, models FROM Exam WHERE id = ? LIMIT 1", targetId) || [];
      if (!ex.length) return { count: 0, title };
      title = String(ex[0].title || title);
      var qs = safeParse(ex[0].questions, []);
      if (Array.isArray(qs) && qs.length > 0) count = qs.length;
      else {
        var models = safeParse(ex[0].models, []);
        if (Array.isArray(models)) {
          for (var i = 0; i < models.length; i++) {
            var mq = models[i] && models[i].questions;
            if (Array.isArray(mq) && mq.length > 0) {
              count = mq.length;
              break;
            }
          }
        }
      }
    }
  } catch (e) {
  }
  return { count: Math.max(1, count), title };
}
export async function getLastLeaderboardReset() {
  try {
    var rows = await db.$queryRawUnsafe("SELECT resetAt FROM LeaderboardReset WHERE id = 'reset' LIMIT 1") || [];
    return rows.length ? String(rows[0].resetAt) : null;
  } catch (e) {
    return null;
  }
}
export async function getXpChallenge() {
  await ensureGamifyTables();
  var row = null;
  try {
    row = await db.$queryRawUnsafe("SELECT * FROM XpChallenge WHERE id = ? LIMIT 1", "main");
    row = row && row.length ? row[0] : null;
  } catch (e) {
    row = null;
  }
  if (!row) {
    try {
      await db.$executeRawUnsafe(
        'INSERT INTO XpChallenge (id, title, prize, prizeNote, targetXp, endsAt, active) VALUES (?, ?, ?, ?, ?, "", 1)',
        "main",
        "\u062A\u062D\u062F\u064A \u0646\u0642\u0627\u0637 \u0627\u0644\u0640XP",
        200,
        "\u062C\u0646\u064A\u0647 \u0643\u0627\u0634 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F \u{1F4B0}",
        500
      );
    } catch (e) {
      console.error("[gamify] xp-challenge seed fail", e);
    }
    try {
      row = await db.$queryRawUnsafe("SELECT * FROM XpChallenge WHERE id = ? LIMIT 1", "main");
      row = row && row.length ? row[0] : null;
    } catch (e2) {
      row = null;
    }
  }
  return {
    active: Number(row && row.active) === 1,
    title: String(row && row.title || "\u062A\u062D\u062F\u064A \u0646\u0642\u0627\u0637 \u0627\u0644\u0640XP"),
    prize: Number(row && row.prize) || 200,
    prizeNote: String(row && row.prizeNote || "\u062C\u0646\u064A\u0647 \u0643\u0627\u0634 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F \u{1F4B0}"),
    targetXp: Math.max(0, Number(row && row.targetXp) || 0),
    endsAt: String(row && row.endsAt || ""),
    winnerStudentId: String(row && row.winnerStudentId || ""),
    winnerName: String(row && row.winnerName || ""),
    crownedAt: row && row.crownedAt ? String(row.crownedAt) : null
  };
}
export async function updateXpChallenge(patch) {
  var cur = await getXpChallenge();
  var title = String(patch.title !== void 0 ? patch.title : cur.title).slice(0, 120) || "\u062A\u062D\u062F\u064A \u0646\u0642\u0627\u0637 \u0627\u0644\u0640XP";
  var prize = Math.max(0, Number(patch.prize !== void 0 ? patch.prize : cur.prize) || 0);
  if (!prize) prize = 200;
  var prizeNote = String(patch.prizeNote !== void 0 ? patch.prizeNote : cur.prizeNote).slice(0, 200) || "\u062C\u0646\u064A\u0647 \u0643\u0627\u0634 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F \u{1F4B0}";
  var targetXp = Math.max(0, Math.round(Number(patch.targetXp !== void 0 ? patch.targetXp : cur.targetXp) || 0));
  var endsAt = String(patch.endsAt !== void 0 ? patch.endsAt : cur.endsAt || "").slice(0, 10);
  if (endsAt && !/^\d{4}-\d{2}-\d{2}$/.test(endsAt)) endsAt = "";
  var active = patch.active !== void 0 ? !!patch.active : cur.active;
  await db.$executeRawUnsafe(
    "UPDATE XpChallenge SET title = ?, prize = ?, prizeNote = ?, targetXp = ?, endsAt = ?, active = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
    title,
    prize,
    prizeNote,
    targetXp,
    endsAt,
    active ? 1 : 0,
    "main"
  );
}
export async function getXpChallengeView(studentId) {
  var challenge = await getXpChallenge();
  var myXp = 0;
  try {
    myXp = await syncStudentXpBalance(studentId);
  } catch (eX) {
    myXp = 0;
  }
  var myRank = 0;
  try {
    var ahead = await db.$queryRawUnsafe(
      "SELECT COUNT(*) AS c FROM GamifyProfile gp INNER JOIN Student s ON s.id = gp.studentId WHERE s.status IN ('approved','paid') AND gp.xp > ?",
      myXp + 1e-4
    );
    myRank = Number(ahead && ahead.length ? ahead[0].c : 0) + (myXp > 0 ? 1 : 0);
  } catch (e) {
    myRank = myXp > 0 ? 1 : 0;
  }
  var top = await xpLeaderboard(5);
  return { challenge, myXp, myRank, top };
}
export async function resetAcademicLeaderboard() {
  await ensureGamifyTables();
  var frozen = 0;
  try {
    await db.$executeRawUnsafe("UPDATE PointsLedger SET preReset = 1 WHERE preReset IS NULL OR preReset = 0");
    var cnt = await db.$queryRawUnsafe("SELECT COUNT(*) AS c FROM PointsLedger WHERE preReset = 1") || [];
    frozen = Number(cnt[0] && cnt[0].c) || 0;
  } catch (e) {
    console.error("[gamify] reset freeze fail", e);
  }
  try {
    await db.$executeRawUnsafe(
      "INSERT INTO LeaderboardReset (id, resetAt) VALUES ('reset', CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET resetAt = CURRENT_TIMESTAMP"
    );
  } catch (e) {
    try {
      await db.$executeRawUnsafe("INSERT OR REPLACE INTO LeaderboardReset (id, resetAt) VALUES ('reset', CURRENT_TIMESTAMP)");
    } catch (e2) {
    }
  }
  return { ok: true, frozen };
}
export async function nagUnsolvedStudents(grade, customMsg) {
  await ensureGamifyTables();
  var today = cairoDateKey();
  var series = null;
  var students = [];
  try {
    students = await db.$queryRawUnsafe(
      "SELECT id, grade FROM Student WHERE status IN ('approved','paid')" + (grade ? " AND grade = ?" : ""),
      ...grade ? [grade] : []
    ) || [];
  } catch (e) {
    students = [];
  }
  var notified = 0;
  var msg = String(customMsg || "\u26A1 \u062E\u0634 \u062D\u0644 \u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645\u064A \u0628\u0633\u0631\u0639\u0629! \u0627\u0644\u0633\u0624\u0627\u0644 \u0644\u0633\u0647 \u0645\u0633\u062A\u0646\u064A\u0627\u0643 \u0648\u0627\u0644\u062C\u0648\u0627\u0626\u0632 \u0645\u0633\u062A\u0646\u064A\u0629 \u2014 \u062D\u0644\u0647 \u0642\u0628\u0644 \u0645\u0646\u062A\u0635\u0641 \u0627\u0644\u0644\u064A\u0644 \u{1F525}");
  for (var i = 0; i < students.length; i++) {
    var st = students[i];
    try {
      series = await getActiveSeries(String(st.grade));
      if (!series) continue;
      var state = await computeStudentState(String(st.id), String(st.grade));
      if (state.todayTotal > 0 && state.todayAnsweredCount < state.todayTotal) {
        await notifyStudent(String(st.id), "gamify_nag", "\u{1F4E3} \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641", msg);
        notified++;
      }
    } catch (e) {
    }
  }
  return { notified };
}
