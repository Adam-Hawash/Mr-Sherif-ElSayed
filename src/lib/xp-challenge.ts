// @ts-nocheck
/* ============================================================
   (و138) التحدي الجديد — بالحرف بطلب المستر:
   «تعيد خالص يعني تلغي التحدي اللي كان موجود النهارده وتبدا
   في تحدي جديد — 15 سؤال بنفس التدريج من الأسئلة السهلة للصعبة،
   نبدأ من يوم واحد — والجائزة 200 جنيه زي ما هي».

   القواعد المنفّذة بالحرف:
   1) الإقلاع الآلي أول ما السيرفر يفتح عينه بعد النشر:
      - إلغاء أي تحدي شغّال (التحدي اللي كان موجود النهارده).
      - مسح كل سلاسل الطلاب (XpStreak + XpStreakState +
        XpStreakAttempt — أدوات التحدي القديمة كلها) — الكل
        يبدأ من يوم 1.
      - مسح لوحات الترتيب القديمة (فلاش كاردز + محاولات قديمة)
        — «الأدوات القديمة» اللي ما اتمسحتش — نقاط المحاولات
        القديمة بتتمسح.
      - تعبئة بنك الأسئلة الجديد: 15 سؤال من السهل للصعب.
      - إشعار كل الموبايلات (طلاب + أولياء أمور) إن التحدي
        الجديد نزل.
      - كله مرة واحدة بس بعلم في SiteConfig — عمره ما يتكرر.
   2) التحدي 15 يوم: سؤال واحد كل يوم — يوم 1 سهل لحد يوم 15
      أصعب سؤال. اللي حلق النهاردة يستنى بكره للسؤال اللي بعده.
   3) سلسلة الإكس بي هي نفسها القاضي: الطالب اللي يفوّت يوم حقيقي
      من غير أي حل بيرجع من يوم 1 بالقاعدة القديمة — سؤال
      التحدي بيرجع معاه للأول برضه.
   4) الجواب الغلط ما بيحتسبش اليوم — الطالب يعيد المحاولة في نفس
      اليوم لحد ما يحلها صح، والإجابة الصح ما بتتبيّنش للغلط.
   5) اللي يخلّص الـ15 يوم بيظهر له إنه كسبان التحدي — الجائزة 200 جنيه.

   الجداول الجديدة (بتتعمل لوحدها من غير أي خطوة يدوية):
   - XpChallengeProgress (studentId PK) — واقف فينا في السؤال رقم كام.
   - XpChallengeAnswer — سجل كل محاولة (للأدمن والمراجعة).
   ============================================================ */

import { db, safeWrite } from "@/lib/db";
import { cairoToday, getXpState, bumpXpStreak } from "@/lib/xp-streak";
import { awardXp, syncStudentXpBalance } from "@/lib/gamify";

/* ============================================================
   الثوابت — بالحرف بطلب المستر
   ============================================================ */
export var XP_CHALLENGE_TOTAL_DAYS = 15;
export var XP_CHALLENGE_PRIZE_TEXT = "200 جنيه";
export var XP_CHALLENGE_TITLE = "التحدي الجديد — 15 يوم";
/* (و140) طلب المستر الحرفي: «هو مش كان بيجي في كارت أسود وأول ما الطالب
   بيسجل دخول بيجي له كارت أسود وكان كله بالانجليزي؟ أنت ليه غيرته؟
   خليته كله بالعربي والرموز مش رموز الماس اللي احنا متعودين عليها
   وشكله وحش» — التحدي رجع بالكارت الأسود وبالإنجليزي وبرموز الماس 💎 */
/* (و147) قواعد النقاط الجديدة بالحرف بطلب المستر:
   «لو جبت سؤال صح من اول مرة يديني 20 نقطة، لو جبته صح من تاني
   مرة يديني 10 نقاط — هم مرتين» — محاولتين بس في اليوم:
   أول محاولة صح = +20 نقطة • تاني محاولة صح = +10 نقاط
   • لو المحاولتين خلصوا من غير صح = خلاص النهاردة، بكره سؤال جديد */
export var XP_CHALLENGE_FIRST_TRY_POINTS = 20;
export var XP_CHALLENGE_SECOND_TRY_POINTS = 10;
export var XP_CHALLENGE_MAX_ATTEMPTS = 2;
export var XP_CHALLENGE_POINTS_PER_DAY = XP_CHALLENGE_SECOND_TRY_POINTS;
export var XP_CHALLENGE_COMPLETION_BONUS = 50;

/* (و140) وصف مستوى اليوم بالإنجليزي — زي الكارت الأسود القديم بالحرف */
export var XP_CHALLENGE_TIER_LABELS = [
  "Day 1 · Warm Up", "Day 2 · Warm Up", "Day 3 · Arithmetic", "Day 4 · Fractions",
  "Day 5 · Percentages", "Day 6 · Geometry", "Day 7 · Algebra", "Day 8 · Equations",
  "Day 9 · Word Problems", "Day 10 · Algebra II", "Day 11 · Geometry II",
  "Day 12 · Inequalities", "Day 13 · Trigonometry", "Day 14 · Logarithms",
  "Day 15 · Champions"
];

/* علم الإقلاع الآلي — مرة واحدة في العمر، عمره ما يتكرر */
var BOOT_FLAG = "xp_new_challenge_boot_2026_v3_done";
var booted = false;
var bootPromise = null;

/* ============================================================
   بنك أسئلة التحدي — 15 سؤال إنجليزي بتدرّج من السهل للصعب
   (و140) بالإنجليزي زي الكارت الأسود القديم بطلب المستر الحرفي —
   حساب → كسور → نسب → هندسة → جبر → معادلات → مسائل → متباينات
   → مثلثات → لوغاريتمات → تحدي النهائي — كل سؤال 4 اختيارات
   ============================================================ */
export var XP_CHALLENGE_BANK = [
  { day: 1, level: "Day 1 · Warm Up", question: "What is 25 × 4 ?", options: ["80", "90", "100", "125"], correctIndex: 2 },
  { day: 2, level: "Day 2 · Warm Up", question: "What is 144 ÷ 12 ?", options: ["10", "11", "12", "14"], correctIndex: 2 },
  { day: 3, level: "Day 3 · Arithmetic", question: "Simplify the fraction 18/24 ?", options: ["2/3", "3/4", "4/5", "6/8"], correctIndex: 1 },
  { day: 4, level: "Day 4 · Fractions", question: "What is 3/4 + 1/2 ?", options: ["4/6", "5/4", "1", "7/8"], correctIndex: 1 },
  { day: 5, level: "Day 5 · Percentages", question: "What is 15% of 200 ?", options: ["15", "20", "30", "35"], correctIndex: 2 },
  { day: 6, level: "Day 6 · Geometry", question: "The sum of the interior angles of a triangle is ?", options: ["90°", "180°", "270°", "360°"], correctIndex: 1 },
  { day: 7, level: "Day 7 · Algebra", question: "If x + 7 = 12, then x = ?", options: ["4", "5", "6", "7"], correctIndex: 1 },
  { day: 8, level: "Day 8 · Equations", question: "Solve: 3x − 5 = 16 ?", options: ["5", "6", "7", "8"], correctIndex: 2 },
  { day: 9, level: "Day 9 · Word Problems", question: "If 6 workers finish a job in 10 days, how long do 12 workers need ?", options: ["4 days", "5 days", "6 days", "8 days"], correctIndex: 1 },
  { day: 10, level: "Day 10 · Algebra II", question: "What is (2x)³ ?", options: ["2x³", "6x³", "8x³", "8x"], correctIndex: 2 },
  { day: 11, level: "Day 11 · Geometry II", question: "The circumference of a circle with radius 7 (π = 22/7) ?", options: ["22", "44", "49", "154"], correctIndex: 1 },
  { day: 12, level: "Day 12 · Inequalities", question: "Solve the inequality: 2x − 3 > 5 ?", options: ["x > 2", "x > 4", "x < 4", "x > 7"], correctIndex: 1 },
  { day: 13, level: "Day 13 · Trigonometry", question: "What is sin 30° ?", options: ["1/2", "√3/2", "√2/2", "1"], correctIndex: 0 },
  { day: 14, level: "Day 14 · Logarithms", question: "If log₂(8) = x, then x = ?", options: ["2", "3", "4", "8"], correctIndex: 1 },
  { day: 15, level: "Day 15 · Champions", question: "The sum of the first 10 terms of the sequence 2, 5, 8, ... ?", options: ["145", "155", "165", "175"], correctIndex: 1 }
];

/* ============================================================
   الإشعار الجماعي — كل الموبايلات: طلاب + أولياء أمور
   ============================================================ */
export function challengeLaunchPayload() {
  return {
    title: "🚀 تحدي جديد نزل!",
    body: "التحدي الأول خلص — بدأنا تحدي جديد 15 يوم: 15 سؤال من السهل للصعب، والجائزة 200 جنيه زي ما هي. سجّل دخول كل يوم وحل سؤالك!",
    url: "/",
    tag: "xp-challenge"
  };
}

async function broadcastLaunch() {
  try {
    var mod = await import("@/lib/push");
    var payload = challengeLaunchPayload();
    var res = await mod.sendPushToEveryone(payload);
    console.log("[xp-challenge] launch broadcast sent:", JSON.stringify(res || {}));
  } catch (e) {
    console.error("[xp-challenge] broadcast failed (ignored):", String(e && e.message || e));
  }
}

/* ============================================================
   مسح القديم + إقلاع الجديد — بيتنفذ مرة واحدة (علم في SiteConfig)
   ============================================================ */
async function bootNewChallenge() {
  var today = cairoToday(0);
  var wipedStreaks = 0;
  var wipedOldQuiz = 0;
  var wipedAttempts = 0;
  var wipedFlash = 0;
  var closedChallenges = 0;
  try {
    /* 1) إلغاء التحدي اللي كان موجود النهارده (أي تحدي شغّال) */
    try {
      var r1 = await db.$executeRawUnsafe("UPDATE TeacherChallenge SET active = 0, updatedAt = CURRENT_TIMESTAMP WHERE active = 1");
      closedChallenges = Number(r1) || 0;
    } catch (e1) { }
    /* 2) كل السلاسل تمسح — الكل يبدأ من يوم 1 (كل أنظمة السلسلة في المنصة) */
    try {
      var r2 = await db.$executeRawUnsafe("DELETE FROM XpStreak");
      wipedStreaks += Number(r2) || 0;
    } catch (e2) { }
    try {
      var r2b = await db.$executeRawUnsafe("DELETE FROM XpStreakState");
      wipedOldQuiz += Number(r2b) || 0;
    } catch (e2b) { }
    try {
      var r2c = await db.$executeRawUnsafe("DELETE FROM XpStreakAttempt");
      wipedAttempts += Number(r2c) || 0;
    } catch (e2c) { }
    /* 3) لوحات الترتيب القديمة — الأدوات القديمة اللي ما اتمسحتش */
    try {
      var r4 = await db.$executeRawUnsafe("DELETE FROM FlashcardScore");
      wipedFlash = Number(r4) || 0;
    } catch (e4) { }
    try {
      await db.$executeRawUnsafe("DELETE FROM ChallengeAttempt");
    } catch (e3) { }
    /* 4) سجلات التحدي الجديد لو موجودة من أي نسخة سابقة */
    try { await db.$executeRawUnsafe("DELETE FROM XpChallengeProgress"); } catch (e5) { }
    try { await db.$executeRawUnsafe("DELETE FROM XpChallengeAnswer"); } catch (e6) { }
    /* 5) بنك الأسئلة الجديد — يتعمر من الأول */
    try { await db.$executeRawUnsafe("DELETE FROM XpChallengeQuestion"); } catch (e7) { }
    await seedQuestions();
    /* 6) علم الإقلاع + بدء التحدي من النهاردة + جيل جديد */
    var gen = "gen_" + Date.now().toString(36);
    try {
      await db.$executeRawUnsafe("INSERT OR REPLACE INTO SiteConfig (key, value, updatedAt) VALUES (?, ?, CURRENT_TIMESTAMP)", BOOT_FLAG, "1");
      await db.$executeRawUnsafe("INSERT OR REPLACE INTO SiteConfig (key, value, updatedAt) VALUES (?, ?, CURRENT_TIMESTAMP)", "xp_challenge_generation", gen);
      await db.$executeRawUnsafe("INSERT OR REPLACE INTO SiteConfig (key, value, updatedAt) VALUES (?, ?, CURRENT_TIMESTAMP)", "xp_challenge_start_day", today);
    } catch (e8) { }
    console.log("[xp-challenge] NEW CHALLENGE BOOTED — closedChallenges=" + closedChallenges + " wipedStreaks=" + wipedStreaks + " wipedOldQuiz=" + wipedOldQuiz + " wipedAttempts=" + wipedAttempts + " wipedFlash=" + wipedFlash + " startDay=" + today);
    /* 7) إشعار كل الموبايلات — برّه الطلب عشان ما يبطّأش الأول */
    setTimeout(function() { broadcastLaunch(); }, 2500);
    return { ok: true, closedChallenges: closedChallenges, wipedStreaks: wipedStreaks, wipedOldQuiz: wipedOldQuiz, wipedAttempts: wipedAttempts, wipedFlash: wipedFlash, startDay: today };
  } catch (e) {
    console.error("[xp-challenge] boot failed:", String(e && e.message || e));
    return { ok: false };
  }
}

function seedOneQuestion(row) {
  return safeWrite(function() {
    return db.$executeRawUnsafe(
      "INSERT OR REPLACE INTO XpChallengeQuestion (day, question, options, correctIndex, level, createdAt) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)",
      row.day, row.question, JSON.stringify(row.options), row.correctIndex, row.level
    );
  });
}

async function seedQuestions() {
  for (var i = 0; i < XP_CHALLENGE_BANK.length; i++) {
    await seedOneQuestion(XP_CHALLENGE_BANK[i]);
  }
}

async function ensureTables() {
  try {
    await db.$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS XpChallengeQuestion (day INTEGER PRIMARY KEY, question TEXT NOT NULL DEFAULT '', options TEXT NOT NULL DEFAULT '[]', correctIndex INTEGER NOT NULL DEFAULT 0, level TEXT NOT NULL DEFAULT '', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    );
    await db.$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS XpChallengeProgress (studentId TEXT PRIMARY KEY, pos INTEGER NOT NULL DEFAULT 1, lastSolvedDay TEXT NOT NULL DEFAULT '', updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    );
    await db.$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS XpChallengeAnswer (id TEXT PRIMARY KEY, studentId TEXT NOT NULL DEFAULT '', day INTEGER NOT NULL DEFAULT 0, choice INTEGER NOT NULL DEFAULT 0, correct INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    );
    await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_xpca_student ON XpChallengeAnswer(studentId)");
    /* (و147) أعمدة المحاولتين: dayKey = يوم القاهرة اللي اتجاب فيه
       (عشان عد المحاولات لكل يوم تقويمي مش لكل سؤال)، و lastAwarded
       = النقاط اللي الطالب كسبها فعلاً في سؤال النهاردة */
    try {
      await db.$executeRawUnsafe("ALTER TABLE XpChallengeAnswer ADD COLUMN dayKey TEXT NOT NULL DEFAULT ''");
    } catch (eA1) { }
    try {
      await db.$executeRawUnsafe("ALTER TABLE XpChallengeProgress ADD COLUMN lastAwarded INTEGER NOT NULL DEFAULT 0");
    } catch (eA2) { }
    try {
      await db.$executeRawUnsafe("ALTER TABLE XpChallengeProgress ADD COLUMN lastAwardedDay TEXT NOT NULL DEFAULT ''");
    } catch (eA3) { }
  } catch (e) {
    console.error("[xp-challenge] ensure tables failed:", e);
  }
}

/* الإقلاع — أول نداء بعد النشر بيشغّل كل حاجة، وبعدين مفيش حاجة تاني */
var BANK_EN_FLAG = "xp_challenge_bank_en_2026_done";
export async function ensureChallenge() {
  if (booted) return;
  if (bootPromise) return bootPromise;
  bootPromise = (async function() {
    await ensureTables();
    try {
      var flag = null;
      try {
        var fr = await db.$queryRawUnsafe("SELECT value FROM SiteConfig WHERE key = ? LIMIT 1", BOOT_FLAG);
        flag = fr && fr.length ? String(fr[0].value || "") : "";
      } catch (eF) { }
      if (flag !== "1") await bootNewChallenge();
      else {
        /* الجداول جاهزة — اتأكد إن البنك معمّر (حماية من قاعدة فاضية) */
        try {
          var c = await db.$queryRawUnsafe("SELECT COUNT(*) AS n FROM XpChallengeQuestion");
          if (!c || !c.length || !(Number(c[0].n) >= XP_CHALLENGE_BANK.length)) await seedQuestions();
        } catch (eC) { }
      }
      /* (و140) البنك بالإنجليزي — مرة واحدة بس وبمن غير أي مسح للتقدم:
         طلب المستر الحرفي «كان كله بالانجليزي والرموز مش رموز الماس…» —
         بنستبدل نص الأسئلة بالإنجليزي INSERT OR REPLACE وبنسيب مواقع
         الطلاب (XpChallengeProgress) وآرصيدهم زي ما هي بالحرف */
      try {
        var bf = null;
        try {
          var br = await db.$queryRawUnsafe("SELECT value FROM SiteConfig WHERE key = ? LIMIT 1", BANK_EN_FLAG);
          bf = br && br.length ? String(br[0].value || "") : "";
        } catch (eB) { }
        if (bf !== "1") {
          await seedQuestions();
          await db.$executeRawUnsafe("INSERT OR REPLACE INTO SiteConfig (key, value, updatedAt) VALUES (?, ?, CURRENT_TIMESTAMP)", BANK_EN_FLAG, "1");
          console.log("[xp-challenge] English question bank seeded (progress untouched)");
        }
      } catch (eBK) {
        console.error("[xp-challenge] english bank seed failed (ignored):", String(eBK && eBK.message || eBK));
      }
    } catch (e) {
      console.error("[xp-challenge] ensure failed:", String(e && e.message || e));
    }
    booted = true;
  })();
  return bootPromise;
}

/* ============================================================
   قراءة حالة الطالب في التحدي — بتحترم قاعدة السلسلة القديمة:
   لو السلسلة اتقطعت (فوّت يوم حقيقي) التحدي بيرجع له من يوم 1
   ============================================================ */
/* ============================================================
   (و147) عد محاولات النهاردة — كل محاولة (صح أو غلط) بتتحسب،
   المسموح محاولتين بس في اليوم الواحد (بالحرف: «هم مرتين»)
   ============================================================ */
async function countAttemptsToday(studentId, day, today) {
  try {
    var r = await db.$queryRawUnsafe(
      "SELECT COUNT(*) AS n FROM XpChallengeAnswer WHERE studentId = ? AND day = ? AND dayKey = ?",
      String(studentId || ""), Number(day) || 0, String(today || "")
    ) || [];
    return Math.max(0, Number(r[0] && r[0].n) || 0);
  } catch (e) {
    return 0;
  }
}

export async function getChallengeForStudent(studentId) {
  await ensureChallenge();
  var today = cairoToday(0);
  var out = {
    ok: true,
    totalDays: XP_CHALLENGE_TOTAL_DAYS,
    prize: XP_CHALLENGE_PRIZE_TEXT,
    title: XP_CHALLENGE_TITLE,
    pos: 1,
    completed: false,
    solvedToday: false,
    lockedUntilTomorrow: false,
    question: null,
    streak: 0,
    best: 0,
    generation: "",
    startDay: "",
    /* (و147) المحاولتين — أول محاولة صح = 20 نقطة، تاني = 10 نقاط */
    attemptsUsed: 0,
    maxAttempts: XP_CHALLENGE_MAX_ATTEMPTS,
    exhausted: false,
    pointsIfCorrect: XP_CHALLENGE_FIRST_TRY_POINTS,
    awardedToday: 0,
    today: today
  };
  try {
    var cfg = await db.$queryRawUnsafe("SELECT key, value FROM SiteConfig WHERE key IN ('xp_challenge_generation', 'xp_challenge_start_day')");
    for (var c = 0; c < (cfg || []).length; c++) {
      if (String(cfg[c].key) === "xp_challenge_generation") out.generation = String(cfg[c].value || "");
      if (String(cfg[c].key) === "xp_challenge_start_day") out.startDay = String(cfg[c].value || "");
    }
  } catch (eCfg) { }
  try {
    var st = await getXpState(String(studentId || ""));
    out.streak = st.streak || 0;
    out.best = st.best || 0;
    /* (و139) رصيد النقاط — نفس رصيد الـ XP (القديم + الجديد) — يتحدث فورًا بعد أي حل */
    try {
      out.xp = await syncStudentXpBalance(String(studentId || ""));
    } catch (eXP) {
      out.xp = 0;
    }
    var rows = await db.$queryRawUnsafe("SELECT pos, lastSolvedDay, lastAwarded, lastAwardedDay FROM XpChallengeProgress WHERE studentId = ? LIMIT 1", String(studentId || ""));
    var row = rows && rows.length ? rows[0] : null;
    var pos = row ? Math.max(1, Number(row.pos) || 1) : 1;
    var lastSolved = row ? String(row.lastSolvedDay || "") : "";
    /* قاعدة المستر: سلسلة اتقطعت = التحدي بيرجع من الأول */
    if ((st.broken || st.effectiveReset) && row) {
      pos = 1;
      lastSolved = "";
      try {
        await safeWrite(function() {
          return db.$executeRawUnsafe(
            "INSERT OR REPLACE INTO XpChallengeProgress (studentId, pos, lastSolvedDay, updatedAt) VALUES (?, 1, '', CURRENT_TIMESTAMP)",
            String(studentId || "")
          );
        });
      } catch (eR) { }
    }
    if (pos > XP_CHALLENGE_TOTAL_DAYS) {
      out.pos = XP_CHALLENGE_TOTAL_DAYS;
      out.completed = true;
      return out;
    }
    out.pos = pos;
    if (lastSolved === today) {
      out.solvedToday = true;
      /* (و147) النقاط اللي كسبها فعلاً في سؤال النهاردة (+20 أول محاولة / +10 تاني) */
      var aw = Number(row && row.lastAwarded) || 0;
      var awDay = String((row && row.lastAwardedDay) || "");
      out.awardedToday = awDay === today && aw > 0 ? aw : XP_CHALLENGE_SECOND_TRY_POINTS;
      if (pos + 1 > XP_CHALLENGE_TOTAL_DAYS) out.completed = true;
      return out;
    }
    /* (و147) محاولات النهاردة — لو خلصت المحاولتين من غير صح: خلاص النهاردة */
    var attemptsUsed = await countAttemptsToday(studentId, pos, today);
    out.attemptsUsed = attemptsUsed;
    out.pointsIfCorrect = attemptsUsed === 0 ? XP_CHALLENGE_FIRST_TRY_POINTS : XP_CHALLENGE_SECOND_TRY_POINTS;
    if (attemptsUsed >= XP_CHALLENGE_MAX_ATTEMPTS) {
      out.exhausted = true;
    }
    /* سؤال اليوم — رقم pos من البنك */
    try {
      var qRows = await db.$queryRawUnsafe("SELECT day, question, options, level FROM XpChallengeQuestion WHERE day = ? LIMIT 1", pos);
      if (qRows && qRows.length) {
        var q = qRows[0];
        var opts = [];
        try { opts = JSON.parse(String(q.options || "[]")); } catch (eO) { }
        out.question = { day: Number(q.day) || pos, question: String(q.question || ""), options: opts, level: String(q.level || "") };
      }
    } catch (eQ) { }
    return out;
  } catch (e) {
    console.error("[xp-challenge] get state failed:", String(e && e.message || e));
    out.ok = false;
    return out;
  }
}

/* ============================================================
   إجابة سؤال اليوم — الغلط ما بيحتسبش، الصح بيكمّل وبيسجّل اليوم.
   سؤال التحدي نفسه بيعد حل النهاردة في سلسلة الإكس بي (bumpXpStreak)
   بالحرف زي باقي مسارات الحل — فلاش كاردز / واجب / امتحان
   ============================================================ */
export async function answerChallengeQuestion(studentId, day, choice) {
  await ensureChallenge();
  var today = cairoToday(0);
  var sid = String(studentId || "");
  if (!sid) return { ok: false, error: "مفيش هوية" };
  try {
    var st = await getXpState(sid);
    var rows = await db.$queryRawUnsafe("SELECT pos, lastSolvedDay FROM XpChallengeProgress WHERE studentId = ? LIMIT 1", sid);
    var row = rows && rows.length ? rows[0] : null;
    var pos = row ? Math.max(1, Number(row.pos) || 1) : 1;
    var lastSolved = row ? String(row.lastSolvedDay || "") : "";
    if ((st.broken || st.effectiveReset) && row) {
      pos = 1;
      lastSolved = "";
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "INSERT OR REPLACE INTO XpChallengeProgress (studentId, pos, lastSolvedDay, updatedAt) VALUES (?, 1, '', CURRENT_TIMESTAMP)",
          sid
        );
      });
    }
    if (pos > XP_CHALLENGE_TOTAL_DAYS) return { ok: false, error: "خلّصت التحدي بالفعل", completed: true };
    if (lastSolved === today) return { ok: false, error: "حلّيت سؤال النهاردة — استنى بكره للسؤال اللي بعده", solvedToday: true };
    if (Number(day) !== pos) return { ok: false, error: "سؤال تاريخي — حدّث الصفحة" };
    /* (و147) المحاولتين بس في اليوم — بالحرف بطلب المستر «هم مرتين» */
    var attemptsUsed = await countAttemptsToday(sid, pos, today);
    if (attemptsUsed >= XP_CHALLENGE_MAX_ATTEMPTS) {
      return { ok: false, error: "خلّصت محاولتي النهاردة (محاولتين) — استنى بكره للسؤال اللي بعده", exhausted: true, attemptsUsed: attemptsUsed };
    }
    var attemptNo = attemptsUsed + 1;
    var qRows = await db.$queryRawUnsafe("SELECT question, options, correctIndex, level FROM XpChallengeQuestion WHERE day = ? LIMIT 1", pos);
    if (!qRows || !qRows.length) return { ok: false, error: "سؤال اليوم مش موجود" };
    var correctIndex = Number(qRows[0].correctIndex) || 0;
    var correct = Number(choice) === correctIndex ? 1 : 0;
    var aid = "xpa_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await safeWrite(function() {
      return db.$executeRawUnsafe(
        "INSERT INTO XpChallengeAnswer (id, studentId, day, choice, correct, dayKey, createdAt) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)",
        aid, sid, pos, Number(choice) || 0, correct, today
      );
    });
    if (!correct) {
      /* (و147) الغلط بيحرق محاولة — أول غلط فاضل محاولة، تاني غلط خلاص النهاردة */
      return {
        ok: true,
        correct: false,
        attemptNo: attemptNo,
        attemptsLeft: Math.max(0, XP_CHALLENGE_MAX_ATTEMPTS - attemptNo),
        exhausted: attemptNo >= XP_CHALLENGE_MAX_ATTEMPTS,
        message: attemptNo >= XP_CHALLENGE_MAX_ATTEMPTS
          ? "الجواب غلط — خلصت المحاولتين، بالتوفيق بكره في سؤال جديد"
          : "الجواب غلط — فاضلك محاولة واحدة (لو صحبتها هتاخد " + XP_CHALLENGE_SECOND_TRY_POINTS + " نقاط)"
      };
    }
    /* صح — التقدّم +1 وتسجيل اليوم، وسؤال التحدي بيعد حل النهاردة
       في سلسلة الإكس بي برضه (نفس قاعدة باقي المسارات) */
    var newPos = pos + 1;
    /* (و147) النقاط: أول محاولة صح = 20 نقطة، تاني محاولة صح = 10 نقاط */
    var gained = attemptNo === 1 ? XP_CHALLENGE_FIRST_TRY_POINTS : XP_CHALLENGE_SECOND_TRY_POINTS;
    await safeWrite(function() {
      return db.$executeRawUnsafe(
        "INSERT OR REPLACE INTO XpChallengeProgress (studentId, pos, lastSolvedDay, lastAwarded, lastAwardedDay, updatedAt) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)",
        sid, newPos, today, gained, today
      );
    });
    try {
      await bumpXpStreak(sid);
    } catch (eB) { }
    var completed = newPos > XP_CHALLENGE_TOTAL_DAYS;
    /* (و139) نقاط فورية — الحل الصح بياخد نقاط على طول في رصيد الـ XP
       نفسه (نفس رصيد المراهنات) — القديم محفوظ والجديد بيزيد فوقه */
    try {
      await awardXp(sid, "xp_challenge", gained, "تحدي XP اليومي — سؤال " + pos + " من 15 (المحاولة " + attemptNo + ")");
    } catch (eG) { }
    if (completed) {
      gained += XP_CHALLENGE_COMPLETION_BONUS;
      try {
        await awardXp(sid, "xp_challenge_bonus", XP_CHALLENGE_COMPLETION_BONUS, "مكافأة إكمال تحدي XP — 15/15");
      } catch (eG2) { }
    }
    var newXp = 0;
    try {
      newXp = await syncStudentXpBalance(sid);
    } catch (eX2) { }
    return {
      ok: true,
      correct: true,
      attemptNo: attemptNo,
      solvedDay: pos,
      nextPos: Math.min(newPos, XP_CHALLENGE_TOTAL_DAYS),
      streak: Math.max(1, (await getXpState(sid)).streak || 1),
      completed: completed,
      awarded: gained,
      xp: newXp,
      message: completed
        ? "مبروك! خلّصت الـ15 يوم — انت كسبان التحدي والجائزة " + XP_CHALLENGE_PRIZE_TEXT + " 🎉 (+" + gained + " نقاط مكافأة)"
        : "صح! +" + gained + " نقاط — خلّصت سؤال اليوم (" + pos + " من 15) — استنى بكره للسؤال اللي بعده"
    };
  } catch (e) {
    console.error("[xp-challenge] answer failed:", String(e && e.message || e));
    return { ok: false, error: "مشكلة في تسجيل الإجابة" };
  }
}

/* ============================================================
   (للأدمن) بدء تحدي جديد في أي وقت — بنفس خطوات الإقلاع الآلي
   ============================================================ */
export async function startNewChallengeNow() {
  booted = false;
  bootPromise = null;
  try {
    await db.$executeRawUnsafe("DELETE FROM SiteConfig WHERE key = ?", BOOT_FLAG);
  } catch (eD) { }
  var res = await bootNewChallenge();
  booted = true;
  return res;
}
