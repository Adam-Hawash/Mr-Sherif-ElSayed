import { db } from "@/lib/db";
import { awardXp, cairoDateKey, countGraceDaysBetween, dedupeKeyByNameGrade, getOrCreateProfile, streakContinuesFrom } from "@/lib/gamify";
import { notifyStudent } from "@/lib/notify";
import { notifyParentsOfGamify } from "@/lib/parent-notify";
export var XP_STREAK_DAYS = 10;
export var XP_STREAK_PTS_FIRST_TRY = 20;
export var XP_STREAK_PTS_SECOND_TRY = 10;
export var XP_STREAK_PTS_WRONG = 5;
export var XP_STREAK_PRIZE = "\u{1F4B0} \u062C\u0627\u064A\u0632\u0629 \u0627\u0644\u0633\u062A\u0631\u064A\u0643: 200 \u062C\u0646\u064A\u0647 \u0643\u0627\u0634 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F \u2014 \u0627\u0644\u0644\u064A \u064A\u062C\u0645\u0639 \u0623\u0643\u0628\u0631 \u0639\u062F\u062F \u0646\u0642\u0637 \u0628\u064A\u0643\u0633\u0628!";
export var XP_STREAK_PRIZE_AMOUNT = 200;
export var XP_STREAK_QUESTIONS = [
  /* T1 — اليوم 1: ضرب سهل (Easy Multiplication) */
  [
    { text: "What is 7 \xD7 8?", options: ["48", "54", "56", "64"], correct: 2 },
    { text: "What is 9 \xD7 6?", options: ["45", "54", "56", "63"], correct: 1 },
    { text: "What is 8 \xD7 7?", options: ["54", "56", "58", "64"], correct: 1 },
    { text: "What is 6 \xD7 9?", options: ["54", "45", "56", "63"], correct: 0 },
    { text: "What is 12 \xD7 5?", options: ["50", "55", "60", "65"], correct: 2 }
  ],
  /* T2 — اليوم 2: عمليات مختلطة (Mixed Operations) */
  [
    { text: "What is 15 + 27 \u2212 12?", options: ["20", "30", "24", "40"], correct: 1 },
    { text: "What is 144 \xF7 12?", options: ["10", "12", "14", "16"], correct: 1 },
    { text: "What is 100 \u2212 36?", options: ["54", "64", "66", "74"], correct: 1 },
    { text: "What is 63 + 28?", options: ["81", "89", "91", "101"], correct: 2 },
    { text: "What is 96 \xF7 8?", options: ["10", "12", "14", "16"], correct: 1 }
  ],
  /* T3 — اليوم 3: كسور ونسب مئوية (Fractions & Percentages) */
  [
    { text: "What is 25% of 200?", options: ["25", "50", "75", "100"], correct: 1 },
    { text: "What is 3/4 of 80?", options: ["40", "50", "60", "70"], correct: 2 },
    { text: "What is 50% of 86?", options: ["34", "38", "43", "48"], correct: 2 },
    { text: "What is 2/5 of 45?", options: ["9", "15", "18", "27"], correct: 2 },
    { text: "What is 10% of 450?", options: ["35", "40", "45", "55"], correct: 2 }
  ],
  /* T4 — اليوم 4: مسائل كلامية (Word Problems) */
  [
    { text: "You have 60 EGP and spend half of it. How much is left?", options: ["15 EGP", "20 EGP", "30 EGP", "35 EGP"], correct: 2 },
    { text: "A pen costs 7 EGP. How much do 5 pens cost?", options: ["30 EGP", "32 EGP", "35 EGP", "40 EGP"], correct: 2 },
    { text: "A ticket costs 25 EGP. How much do 4 tickets cost?", options: ["75 EGP", "90 EGP", "100 EGP", "125 EGP"], correct: 2 },
    { text: "You buy an item for 60 EGP and sell it for 75 EGP. What is your profit?", options: ["10 EGP", "15 EGP", "20 EGP", "25 EGP"], correct: 1 },
    { text: "One third of 90 is?", options: ["20", "25", "30", "45"], correct: 2 }
  ],
  /* T5 — اليوم 5: هندسة أساسية (Geometry Basics) */
  [
    { text: "A square has a side of 9 cm. What is its perimeter?", options: ["27 cm", "36 cm", "45 cm", "81 cm"], correct: 1 },
    { text: "A rectangle is 12 cm long and 7 cm wide. What is its area?", options: ["74 cm\xB2", "84 cm\xB2", "86 cm\xB2", "96 cm\xB2"], correct: 1 },
    { text: "A rectangle is 10 cm long and 4 cm wide. What is its perimeter?", options: ["14 cm", "24 cm", "28 cm", "40 cm"], correct: 2 },
    { text: "A square has a side of 12 cm. What is its area?", options: ["24 cm\xB2", "120 cm\xB2", "144 cm\xB2", "148 cm\xB2"], correct: 2 },
    { text: "A triangle has a base of 12 cm and a height of 8 cm. What is its area?", options: ["40 cm\xB2", "44 cm\xB2", "48 cm\xB2", "96 cm\xB2"], correct: 2 }
  ],
  /* T6 — اليوم 6: متتاليات ومنطق (Sequences & Logic) */
  [
    { text: "Complete the sequence: 2, 6, 12, 20, ...", options: ["26", "28", "30", "32"], correct: 2 },
    { text: "Complete the sequence: 1, 4, 9, 16, ...", options: ["20", "24", "25", "36"], correct: 2 },
    { text: "Complete the sequence: 3, 6, 12, 24, ...", options: ["30", "36", "44", "48"], correct: 3 },
    { text: "Two consecutive numbers add up to 47. What is the larger one?", options: ["22", "23", "24", "25"], correct: 2 },
    { text: "What is the smallest common multiple of 4 and 6?", options: ["6", "12", "18", "24"], correct: 1 }
  ],
  /* T7 — اليوم 7: كسور عشرية ونسب أصعب (Decimals & Percentages) */
  [
    { text: "What is 0.4 \xD7 0.25?", options: ["0.01", "0.1", "1", "10"], correct: 1 },
    { text: "What is 1.5 \xD7 20?", options: ["20", "25", "30", "35"], correct: 2 },
    { text: "What is 15% of 200?", options: ["20", "25", "30", "35"], correct: 2 },
    { text: "What is 75% of 80?", options: ["40", "50", "60", "70"], correct: 2 },
    { text: "What is 30% of 90?", options: ["17", "24", "27", "30"], correct: 2 }
  ],
  /* T8 — اليوم 8: جبر (Algebra) */
  [
    { text: "If 3x \u2212 5 = 16, what is x?", options: ["5", "6", "7", "8"], correct: 2 },
    { text: "If half a number plus 8 equals 20, what is the number?", options: ["20", "22", "24", "28"], correct: 2 },
    { text: "If 40% of a number equals 36, what is the number?", options: ["80", "85", "90", "96"], correct: 2 },
    { text: "If 25% of a number equals 18, what is the number?", options: ["64", "68", "72", "81"], correct: 2 },
    { text: "If x + 2x = 15, what is x?", options: ["3", "4", "5", "6"], correct: 2 }
  ],
  /* T9 — اليوم 9: تناسب ونِسب (Ratio & Proportion) */
  [
    { text: "If 5 pens cost 35 EGP, how much do 8 pens cost?", options: ["48 EGP", "54 EGP", "56 EGP", "63 EGP"], correct: 2 },
    { text: "If 3 books cost 48 EGP, how much do 7 books cost?", options: ["96 EGP", "104 EGP", "112 EGP", "120 EGP"], correct: 2 },
    { text: "If 6 workers finish a job in 10 days, how long do 12 workers need?", options: ["4 days", "5 days", "6 days", "8 days"], correct: 1 },
    { text: "If 4 pens cost 36 EGP, how much do 7 pens cost?", options: ["54 EGP", "56 EGP", "63 EGP", "72 EGP"], correct: 2 },
    { text: "The angles of a triangle are x, 2x and 3x. What is x?", options: ["20\xB0", "30\xB0", "40\xB0", "60\xB0"], correct: 1 }
  ],
  /* T10 — اليوم 10: الأبطال (Champions) */
  [
    { text: "What is 2\xB3 \xD7 2\u2074?", options: ["64", "128", "256", "512"], correct: 1 },
    { text: "If f(x) = 2x\xB2 \u2212 3x + 1, what is f(4)?", options: ["19", "21", "23", "25"], correct: 1 },
    { text: "An isosceles triangle has a vertex angle of 40\xB0. What is each base angle?", options: ["50\xB0", "60\xB0", "70\xB0", "80\xB0"], correct: 2 },
    { text: "What is the sum of the interior angles of a hexagon?", options: ["600\xB0", "680\xB0", "720\xB0", "780\xB0"], correct: 2 },
    { text: "Your scores were 80, 90 and 100. What is the average?", options: ["80", "85", "90", "95"], correct: 2 }
  ]
];
export var XP_STREAK_TIER_LABELS = [
  "Day 1 \xB7 Warm Up",
  "Day 2 \xB7 Mixed Ops",
  "Day 3 \xB7 Fractions & %",
  "Day 4 \xB7 Word Problems",
  "Day 5 \xB7 Geometry",
  "Day 6 \xB7 Sequences",
  "Day 7 \xB7 Decimals & %",
  "Day 8 \xB7 Algebra",
  "Day 9 \xB7 Ratio & Proportion",
  "Day 10 \xB7 Champions"
];
function dayNumber(dateKey) {
  try {
    var t = (/* @__PURE__ */ new Date(String(dateKey) + "T00:00:00Z")).getTime();
    if (isNaN(t)) return 0;
    return Math.floor(t / 864e5);
  } catch (e) {
    return 0;
  }
}
export function pickQuestionIndex(dateKey, cycleDay) {
  var tier = Math.min(Math.max(Math.floor(cycleDay) || 1, 1), XP_STREAK_DAYS);
  var idx = (dayNumber(dateKey) + tier) % XP_STREAK_QUESTIONS[tier - 1].length;
  return (idx % XP_STREAK_QUESTIONS[tier - 1].length + XP_STREAK_QUESTIONS[tier - 1].length) % XP_STREAK_QUESTIONS[tier - 1].length;
}
function gapDays(fromKey, toKey) {
  return dayNumber(toKey) - dayNumber(fromKey);
}
export function secondsToCairoMidnight() {
  try {
    var parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Cairo",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).formatToParts(/* @__PURE__ */ new Date());
    var h = 0, m = 0, s = 0;
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].type === "hour") h = parseInt(parts[i].value, 10) || 0;
      else if (parts[i].type === "minute") m = parseInt(parts[i].value, 10) || 0;
      else if (parts[i].type === "second") s = parseInt(parts[i].value, 10) || 0;
    }
    if (h === 24) h = 0;
    var passed = h * 3600 + m * 60 + s;
    return Math.max(1, 86400 - passed);
  } catch (e) {
    return 3600;
  }
}
function newId(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
var _tablesReady = false;
export async function ensureXpDailyQuizTables() {
  if (_tablesReady) {
    /* (و136) لو الإصلاح رجع من غير ما يكتب علامته (فشل مؤقت) بنعيد المحاولة — مرة كل دقيقة بالكتير */
    if (!_outageRepairDone && !_repairRunning && Date.now() - _repairTriedAt > 6e4) {
      try {
        await repairOutageResets();
      } catch (eRetry) {
      }
    }
    return;
  }
  var DDL = [
    // حالة الستريك — صف واحد لكل طالب
    "CREATE TABLE IF NOT EXISTS XpStreakState (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, currentDay INTEGER NOT NULL DEFAULT 1, cyclePoints INTEGER NOT NULL DEFAULT 0, totalPoints INTEGER NOT NULL DEFAULT 0, bestDay INTEGER NOT NULL DEFAULT 0, completedCycles INTEGER NOT NULL DEFAULT 0, lastAnsweredDate TEXT, lastResetDate TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)",
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_xpstreak_state_unique ON XpStreakState(studentId)",
    "CREATE INDEX IF NOT EXISTS idx_xpstreak_state_total ON XpStreakState(totalPoints)",
    // سجل المحاولات — صف لكل محاولة (أقصى 2 في اليوم)
    "CREATE TABLE IF NOT EXISTS XpStreakAttempt (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, dateKey TEXT NOT NULL, cycleDay INTEGER NOT NULL DEFAULT 1, questionId TEXT, attemptNo INTEGER NOT NULL DEFAULT 1, correct INTEGER NOT NULL DEFAULT 0, points INTEGER NOT NULL DEFAULT 0, choiceIndex INTEGER NOT NULL DEFAULT -1, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)",
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_xpstreak_attempt_unique ON XpStreakAttempt(studentId, dateKey, attemptNo)",
    "CREATE INDEX IF NOT EXISTS idx_xpstreak_attempt_student_date ON XpStreakAttempt(studentId, dateKey)"
  ];
  for (var i = 0; i < DDL.length; i++) {
    try {
      await db.$executeRawUnsafe(DDL[i]);
    } catch (e) {
      console.error("[xp-streak] DDL fail #" + i, e);
    }
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE XpStreakState ADD COLUMN lastNagDate TEXT");
  } catch (e) {
  }
  _tablesReady = true;
  /* (و134) شفاء عطل امبارح — مرة واحدة بعد النشر بطلب المستر الحرفي:
     «الطلاب يكملوا من حيث ما وقفوا اول امبارح» */
  try {
    await repairOutageResets();
  } catch (eRep) {
  }
}
/* ============================================================
   (و134) شفاء عطل امبارح — بطلب المستر الحرفي: «امبارح يوم مش
   موجود للي فتح الاكس بي... الطلاب يكملوا من حيث ما وقفوا اول
   امبارح». أي ستريك اترجّع من الأول بسبب فجوة كل أيامها أيام
   العطل الفني (12-13/12-14) بيتصلّح تلقائيًا مرة واحدة بعد
   النشر: بنرجّع «اليوم اللي واقف عنده» ونقاط دورته من سجل
   محاولاته الحقيقي XpStreakAttempt — من غير لمس النقاط الكلية
   ولا أفضل يوم. الريسيت المشروع (فات يوم حقيقي فعلاً) زي ما
   هو — القاعدة الصارمة بعد العطل شغالة بالحرف زي ما هي.
   ============================================================ */
var _outageRepairDone = false;
var _repairRunning = false;
var _repairTriedAt = 0;
function replayXpAttemptHistory(pre) {
  var dates = {};
  for (var a = 0; a < pre.length; a++) {
    var dk = String(pre[a].dateKey || "");
    if (!dk || !/^\d{4}-\d{2}-\d{2}$/.test(dk)) continue;
    if (!dates[dk]) dates[dk] = { day: 1, points: 0 };
    dates[dk].day = Number(pre[a].cycleDay) || 1;
    dates[dk].points = Number(pre[a].points) || 0; /* آخر محاولة في اليوم هي اللي بتتحسب */
  }
  var keys = Object.keys(dates).sort();
  var cur = 1;
  var cyclePts = 0;
  for (var k = 0; k < keys.length; k++) {
    var day = dates[keys[k]].day;
    if (day < cur || (day === 1 && cur !== 1)) {
      cur = day;
      cyclePts = 0; /* ريسيت قديم مسجّل في التواريخ */
    } else if (day !== cur) {
      cur = day;
    }
    if (day >= 10) {
      cur = 1;
      cyclePts = 0; /* دورة كاملة — نقاط الدورة بتصفّر زي الكود الأصلي بالحرف */
    } else {
      cyclePts += dates[keys[k]].points;
      cur = day + 1;
    }
  }
  return { cur: Math.min(Math.max(cur, 1), 10), cyclePts: Math.max(0, cyclePts) };
}
export async function repairOutageResets(force) {
  if (!force && (_outageRepairDone || _repairRunning)) return;
  if (force) _outageRepairDone = false;
  _repairRunning = true;
  _repairTriedAt = Date.now();
  try {
    await repairOutageResetsOnce(!!force);
  } finally {
    _repairRunning = false;
  }
}
/* (و137) زرار الأدمن «الترميم الآن» — بيشغّل نفس الإصلاح في أي وقت حتى لو
   اتعمل قبل كده، بالحرف بطلب المستر «أعرف أرجّعها وأظبطها من غير ما أقول لك».
   آمن 100%: الحساب بيتعمل من سجل المحاولات نفسه من الصفر (idempotent) —
   التكرار بيرجع نفس النتيجة بالظبط من غير ما يزوّد حاجة. */
export async function repairOutageResetsForce() {
  await repairOutageResets(true);
}
async function repairOutageResetsOnce(ignoreFlag) {
  try {
    var mk = await db.$queryRawUnsafe("SELECT value FROM SiteConfig WHERE key = 'xp_streak_outage_repair_v3' LIMIT 1") || [];
    if (mk && mk.length && !ignoreFlag) {
      _outageRepairDone = true;
      return;
    }
  } catch (e0) {
    return; /* SiteConfig لسه مش جاهزة — هنجرب في نداء جاي */
  }
  var repairedState = 0;
  var repairedProfile = 0;
  try {
    var rows = await db.$queryRawUnsafe("SELECT id, studentId, lastResetDate FROM XpStreakState WHERE lastResetDate IS NOT NULL AND lastResetDate != ''") || [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var sid = String(r.studentId || "");
      var reset = String(r.lastResetDate || "");
      if (!sid || !/^\d{4}-\d{2}-\d{2}$/.test(reset)) continue;
      var pre = await db.$queryRawUnsafe(
        "SELECT dateKey, cycleDay, attemptNo, points FROM XpStreakAttempt WHERE studentId = ? AND dateKey < ? ORDER BY dateKey ASC, attemptNo ASC",
        sid,
        reset
      ) || [];
      if (!pre.length) continue;
      var preKeys = [];
      var seenDates = {};
      for (var a2 = 0; a2 < pre.length; a2++) {
        var dk2 = String(pre[a2].dateKey || "");
        if (dk2 && !seenDates[dk2]) {
          seenDates[dk2] = true;
          preKeys.push(dk2);
        }
      }
      preKeys.sort();
      var preLast = preKeys[preKeys.length - 1];
      var gap = gapDays(preLast, reset);
      var grace = countGraceDaysBetween(preLast, reset);
      if (!(gap >= 1 && gap - 1 <= grace)) continue; /* الريسيت ده مشروع (فات يوم حقيقي) — بالحرف زي ما المستر طلّب */
      /* 1) رجّع تقدم سؤال التحدي (اليوم اللي واقف عنده + نقاط الدورة) */
      var back = replayXpAttemptHistory(pre);
      /* (و135) أيام العطل بقت 12-13 و12-14 — الإصلاح بيتعاد (v2) وبيحسب كمان اللي اتحل بعد الريسيت:
         كل يوم اتحل بعد الريسيت بيزوّد يوم واحد على المكان اللي اتصلّح، فالنداء التاني مش بيمسح تقدم النهارده */
      var post = await db.$queryRawUnsafe(
        "SELECT dateKey, points FROM XpStreakAttempt WHERE studentId = ? AND dateKey >= ? ORDER BY dateKey ASC, attemptNo ASC",
        sid,
        reset
      ) || [];
      var postDates = {};
      for (var pa = 0; pa < post.length; pa++) {
        var pdk = String(post[pa].dateKey || "");
        if (/^\d{4}-\d{2}-\d{2}$/.test(pdk)) postDates[pdk] = Number(post[pa].points) || 0;
      }
      var postKeys = Object.keys(postDates).sort();
      for (var pk = 0; pk < postKeys.length; pk++) {
        if (back.cur >= 10) {
          back.cur = 1;
          back.cyclePts = 0;
        } else {
          back.cyclePts += postDates[postKeys[pk]];
          back.cur = back.cur + 1;
        }
      }
      if (back.cur > 1 || back.cyclePts > 0) {
        await db.$executeRawUnsafe(
          "UPDATE XpStreakState SET currentDay = ?, cyclePoints = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
          back.cur,
          back.cyclePts,
          String(r.id)
        );
        repairedState++;
      }
      /* 2) رجّع شعلة الستريك في GamifyProfile لو اتصرّف هي كمان في العطل */
      try {
        var gp = await db.$queryRawUnsafe("SELECT streak FROM GamifyProfile WHERE studentId = ? LIMIT 1", sid) || [];
        if (gp.length && Number(gp[0].streak) === 0) {
          var run = 0;
          for (var k3 = 0; k3 < preKeys.length; k3++) {
            if (k3 === 0) {
              run = 1;
              continue;
            }
            var g3 = gapDays(preKeys[k3 - 1], preKeys[k3]);
            var gr3 = countGraceDaysBetween(preKeys[k3 - 1], preKeys[k3]);
            run = g3 <= 1 || g3 - 1 <= gr3 ? run + 1 : 1;
          }
          if (run > 0) {
            await db.$executeRawUnsafe(
              "UPDATE GamifyProfile SET streak = ?, bestStreak = MAX(bestStreak, ?), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
              run,
              run,
              preLast,
              sid
            );
            repairedProfile++;
          }
        }
      } catch (eP) {
      }
    }
    try {
      await db.$executeRawUnsafe("INSERT INTO SiteConfig (id, key, value) VALUES ('scr_outage_repair_v3', 'xp_streak_outage_repair_v3', ?)", String(repairedState) + "/" + String(repairedProfile));
    } catch (eM1) {
      try {
        await db.$executeRawUnsafe("UPDATE SiteConfig SET value = ? WHERE key = 'xp_streak_outage_repair_v3'", String(repairedState) + "/" + String(repairedProfile));
      } catch (eM2) {
      }
    }
    if (repairedState || repairedProfile) console.log("[xp-streak] outage repair: restored " + repairedState + " streak states + " + repairedProfile + " profiles to where they stopped");
  } catch (eR) {
    console.error("[xp-streak] outage repair failed (will retry on next call):", eR);
    return; /* مفيش علامة → بينعاد تلقائيًا */
  }
  _outageRepairDone = true;
}
async function loadState(studentId) {
  var today = cairoDateKey();
  var rows = await db.$queryRawUnsafe("SELECT * FROM XpStreakState WHERE studentId = ? LIMIT 1", studentId) || [];
  var row;
  if (!rows.length) {
    var id = newId("xps");
    await db.$executeRawUnsafe(
      "INSERT INTO XpStreakState (id, studentId) VALUES (?, ?)",
      id,
      studentId
    );
    row = { id, studentId, currentDay: 1, cyclePoints: 0, totalPoints: 0, bestDay: 0, completedCycles: 0, lastAnsweredDate: null, lastResetDate: null };
  } else {
    var r = rows[0];
    row = {
      id: String(r.id),
      studentId: String(r.studentId),
      currentDay: Math.min(Math.max(Number(r.currentDay) || 1, 1), XP_STREAK_DAYS),
      cyclePoints: Number(r.cyclePoints) || 0,
      totalPoints: Number(r.totalPoints) || 0,
      bestDay: Number(r.bestDay) || 0,
      completedCycles: Number(r.completedCycles) || 0,
      lastAnsweredDate: r.lastAnsweredDate ? String(r.lastAnsweredDate) : null,
      lastResetDate: r.lastResetDate ? String(r.lastResetDate) : null
    };
  }
  var resetToday = false;
  if (row.lastAnsweredDate) {
    var gap = gapDays(row.lastAnsweredDate, today);
    /* (2026-و130) أيام العطل الفني مش بتتحسب — اللي ما دخلتش يوم العطل يكمل لحد ما وقف،
       وأول فوت يوم حقيقي بعد العطل بيرجّع من الأول زي القاعدة بالحرف */
    var graceCovered = countGraceDaysBetween(row.lastAnsweredDate, today);
    if (graceCovered > 0) gap = Math.max(1, gap - graceCovered);
    if (gap >= 2) {
      var cycleWas = row.currentDay > 1 || row.cyclePoints > 0;
      await db.$executeRawUnsafe(
        "UPDATE XpStreakState SET currentDay = 1, cyclePoints = 0, lastResetDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
        today,
        row.id
      );
      row.currentDay = 1;
      row.cyclePoints = 0;
      row.lastResetDate = today;
      resetToday = true;
      if (cycleWas) {
        try {
          await notifyStudent(
            studentId,
            "xp_streak",
            "\u{1F4A5} \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u0627\u062A\u0641\u0631\u0651\u063A \u2014 \u0641\u0648\u062A \u064A\u0648\u0645 \u0645\u0646 \u063A\u064A\u0631 \u062D\u0644!",
            "\u0627\u0644\u0642\u0627\u0639\u062F\u0629: \u0644\u0648 \u0641\u0648\u062A \u064A\u0648\u0645 \u0628\u064A\u0639\u064A\u062F \u0645\u0646 \u0627\u0644\u0623\u0648\u0644. \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629 \u0628\u062A\u0628\u062F\u0623 \u062F\u0648\u0631\u0629 \u062C\u062F\u064A\u062F\u0629 \u0645\u0646 \u0627\u0644\u064A\u0648\u0645 1 \u2014 \u062D\u0644\u064A \u0633\u0624\u0627\u0644 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629 \u0639\u0644\u0649 \u0637\u0648\u0644 \u0648\u0643\u0645\u0651\u0644 \u0627\u0644\u0640 10 \u0623\u064A\u0627\u0645 \u{1F525}"
          );
        } catch (e) {
        }
      }
    }
  }
  try {
    var answered = row.lastAnsweredDate === today;
    var nagRow = await db.$queryRawUnsafe("SELECT lastNagDate FROM XpStreakState WHERE id = ? LIMIT 1", row.id) || [];
    var naggedToday = !!(nagRow.length && String(nagRow[0].lastNagDate || "") === today);
    if (!answered && !naggedToday) {
      var nagName = "\u0627\u0644\u0637\u0627\u0644\u0628";
      try {
        var nr = await db.$queryRawUnsafe("SELECT name FROM Student WHERE id = ? LIMIT 1", studentId) || [];
        if (nr.length) nagName = String(nr[0].name || nagName).split(" ")[0];
      } catch (eN) {
      }
      await notifyStudent(
        studentId,
        "xp_streak",
        "\u26A1 \u062E\u0634 \u062D\u0644 \u0633\u0624\u0627\u0644 \u0627\u0644\u062A\u062D\u062F\u064A \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629 \u2014 \u0627\u0644\u064A\u0648\u0645 " + row.currentDay + " \u0645\u0646 " + XP_STREAK_DAYS + "!",
        "\u064A\u0627 " + nagName + " \u2014 \u0633\u0624\u0627\u0644 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629 \u0645\u0633\u062A\u0646\u064A\u0627\u0643! \u0635\u062D = 20 \u0646\u0642\u0637\u0629\u060C \u0648\u0628\u0639\u062F \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u062A\u064A\u0646 \u063A\u0644\u0637 = 5. \u062D\u0644\u0651\u0647 \u062F\u0644\u0648\u0642\u062A\u064A \u0648\u0643\u0645\u0651\u0644 \u0646\u0642\u0637\u0643 \u0641\u064A \u062A\u0631\u062A\u064A\u0628 \u062C\u0627\u064A\u0632\u0629 \u0627\u0644\u0640 200 \u062C\u0646\u064A\u0647 \u0643\u0627\u0634 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u{1F4B0}"
      );
      await db.$executeRawUnsafe(
        "UPDATE XpStreakState SET lastNagDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
        today,
        row.id
      );
    }
  } catch (eNag) {
  }
  return { row, resetToday };
}
export async function computeXpStreakState(studentId) {
  await ensureXpDailyQuizTables();
  var today = cairoDateKey();
  var { row, resetToday } = await loadState(studentId);
  var answeredToday = !!row.lastAnsweredDate && row.lastAnsweredDate === today;
  var todayAttempts = [];
  try {
    todayAttempts = await db.$queryRawUnsafe(
      "SELECT attemptNo, correct, points, choiceIndex FROM XpStreakAttempt WHERE studentId = ? AND dateKey = ? ORDER BY attemptNo",
      studentId,
      today
    ) || [];
  } catch (e) {
    todayAttempts = [];
  }
  var attemptsUsed = todayAttempts.length;
  var playedDay = answeredToday ? todayAttempts.length ? Math.min(Math.max(Number(todayAttempts[0].cycleDay) || 1, 1), XP_STREAK_DAYS) : 1 : row.currentDay;
  var closed = answeredToday;
  var qIdx = pickQuestionIndex(today, playedDay);
  var q = XP_STREAK_QUESTIONS[playedDay - 1][qIdx];
  var todayInfo = {
    closed,
    cycleDay: playedDay,
    tierLabel: XP_STREAK_TIER_LABELS[playedDay - 1] || "Day " + playedDay,
    attemptsUsed,
    pointsRules: { firstTry: XP_STREAK_PTS_FIRST_TRY, secondTry: XP_STREAK_PTS_SECOND_TRY, wrong: XP_STREAK_PTS_WRONG }
  };
  if (closed) {
    var lastA = todayAttempts.length ? todayAttempts[todayAttempts.length - 1] : null;
    var bestAttempt = todayAttempts.find(function(a) {
      return Number(a.correct) === 1;
    }) || lastA;
    todayInfo.question = { index: qIdx, text: String(q.text), options: q.options, correctIndex: Number(q.correct) };
    todayInfo.result = {
      points: bestAttempt ? Number(bestAttempt.points) || 0 : 0,
      correct: !!(lastA && Number(lastA.correct) === 1) || !!(bestAttempt && Number(bestAttempt.correct) === 1),
      myChoice: lastA ? Number(lastA.choiceIndex) : -1,
      attemptNo: todayAttempts.length,
      firstTry: todayAttempts.length ? Number(todayAttempts[0].correct) === 1 : false
    };
  } else {
    todayInfo.question = { index: qIdx, text: String(q.text), options: q.options };
    todayInfo.result = null;
  }
  var leaderboard = [];
  var myRank = 0;
  try {
    /* (و134) ترتيب واحد لكل طالب — بطلب المستر الحرفي: «انا متصنف مرتين،
       فازاي؟ ... عاوز اكمل على التصنيف القديم». نفس الاسم ونفس الصف بحسابين
       (حصل مع عطل امبارح لما الطالب سجّل حساب تاني) = بنعرض حساب واحد بس:
       الأعلى نقط (التصنيف القديم) — وعلامة (أنت) بتتحط على الحساب الظاهر
       حتى لو الطالب داخل من الحساب المكرر المخفي. */
    var all = await db.$queryRawUnsafe(
      "SELECT st.studentId AS sid, s.name AS name, s.grade AS grade, st.totalPoints AS tp FROM XpStreakState st INNER JOIN Student s ON s.id = st.studentId ORDER BY st.totalPoints DESC, st.updatedAt ASC"
    ) || [];
    var mySid = String(studentId || "");
    var meKey = "";
    var mySidHidden = false;
    if (mySid) {
      for (var i0 = 0; i0 < all.length; i0++) {
        if (String(all[i0].sid) === mySid) {
          try {
            var meRows0 = await db.$queryRawUnsafe("SELECT name, grade FROM Student WHERE id = ? LIMIT 1", mySid) || [];
            if (meRows0.length) meKey = dedupeKeyByNameGrade(String(meRows0[0].name || ""), String(meRows0[0].grade || ""));
          } catch (eMe0) {
          }
          break;
        }
      }
    }
    var seenKeys = {};
    var deduped = [];
    for (var i1 = 0; i1 < all.length; i1++) {
      var k1 = dedupeKeyByNameGrade(String(all[i1].name || ""), String(all[i1].grade || ""));
      if (seenKeys[k1]) {
        if (String(all[i1].sid) === mySid) mySidHidden = true;
        continue;
      }
      seenKeys[k1] = true;
      deduped.push(all[i1]);
    }
    var shown = 0;
    for (var i2 = 0; i2 < deduped.length && shown < 5; i2++) {
      var isMe = String(deduped[i2].sid) === mySid || (mySidHidden && meKey && dedupeKeyByNameGrade(String(deduped[i2].name || ""), String(deduped[i2].grade || "")) === meKey);
      if (isMe) myRank = i2 + 1;
      leaderboard.push({
        rank: i2 + 1,
        name: String(deduped[i2].name || "طالب"),
        grade: String(deduped[i2].grade || ""),
        totalPoints: Number(deduped[i2].tp) || 0,
        isMe
      });
      shown++;
    }
    if (myRank === 0 && mySid) {
      for (var i3 = 0; i3 < deduped.length; i3++) {
        var isMe3 = String(deduped[i3].sid) === mySid || (mySidHidden && meKey && dedupeKeyByNameGrade(String(deduped[i3].name || ""), String(deduped[i3].grade || "")) === meKey);
        if (isMe3) {
          myRank = i3 + 1;
          leaderboard.push({ rank: myRank, name: String(deduped[i3].name || "طالب"), grade: String(deduped[i3].grade || ""), totalPoints: Number(deduped[i3].tp) || 0, isMe: true });
          break;
        }
      }
    }
  } catch (e) {
  }
  return {
    ok: true,
    dateKey: today,
    today: todayInfo,
    streak: {
      currentDay: row.currentDay,
      cyclePoints: row.cyclePoints,
      totalPoints: row.totalPoints,
      bestDay: row.bestDay,
      completedCycles: row.completedCycles,
      answeredToday,
      resetToday
    },
    secondsToNext: secondsToCairoMidnight(),
    prize: { text: XP_STREAK_PRIZE, amount: XP_STREAK_PRIZE_AMOUNT },
    days: XP_STREAK_DAYS,
    leaderboard,
    myRank
  };
}
export async function answerXpStreak(opts) {
  await ensureXpDailyQuizTables();
  var today = cairoDateKey();
  var { row } = await loadState(opts.studentId);
  if (row.lastAnsweredDate === today) {
    var st = await computeXpStreakState(opts.studentId);
    return { ok: true, dayClosed: true, alreadyAnswered: true, correct: !!(st.today.result && st.today.result.correct), points: st.today.result ? st.today.result.points : 0, message: "\u0633\u0624\u0627\u0644 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629 \u062E\u0644\u0635 \u2014 \u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u062C\u0627\u064A \u0628\u0639\u062F \u0627\u0644\u0639\u062F\u0651\u0627\u062F \u23F3" };
  }
  var playedDay = row.currentDay;
  var qIdx = pickQuestionIndex(today, playedDay);
  var q = XP_STREAK_QUESTIONS[playedDay - 1][qIdx];
  var attempts = [];
  try {
    attempts = await db.$queryRawUnsafe(
      "SELECT attemptNo, correct FROM XpStreakAttempt WHERE studentId = ? AND dateKey = ? ORDER BY attemptNo",
      opts.studentId,
      today
    ) || [];
  } catch (e) {
    attempts = [];
  }
  var attemptsUsed = attempts.length;
  if (attemptsUsed >= 2) {
    return { ok: false, error: "\u0627\u0644\u0645\u062D\u0627\u0648\u0644\u062A\u064A\u0646 \u062E\u0644\u0635\u0648\u0627 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629 \u2014 \u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u062C\u0627\u064A \u0628\u0643\u0631\u0629 \u23F3" };
  }
  var attemptNo = attemptsUsed + 1;
  var choice = Math.floor(Number(opts.choiceIndex));
  if (isNaN(choice) || choice < 0 || choice >= q.options.length) {
    return { ok: false, error: "\u0627\u062E\u062A\u064A\u0627\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D" };
  }
  var correct = choice === Number(q.correct);
  if (!correct && attemptNo === 1) {
    try {
      await db.$executeRawUnsafe(
        "INSERT INTO XpStreakAttempt (id, studentId, dateKey, cycleDay, questionId, attemptNo, correct, points, choiceIndex) VALUES (?, ?, ?, ?, ?, 1, 0, 0, ?)",
        newId("xpa"),
        opts.studentId,
        today,
        playedDay,
        playedDay + ":" + qIdx,
        choice
      );
    } catch (e) {
      return { ok: false, error: "\u062A\u0639\u0630\u0631 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" };
    }
    return {
      ok: true,
      correct: false,
      canRetry: true,
      dayClosed: false,
      attemptsUsed: 1,
      cycleDay: playedDay,
      message: "\u274C \u063A\u0644\u0637! \u0639\u0646\u062F\u0643 \u0645\u062D\u0627\u0648\u0644\u0629 \u062A\u0627\u0646\u064A\u0629 \u2014 \u0631\u0643\u0651\u0632 \u0643\u062F\u0647 \u{1F4AA}"
    };
  }
  var points = correct ? attemptNo === 1 ? XP_STREAK_PTS_FIRST_TRY : XP_STREAK_PTS_SECOND_TRY : XP_STREAK_PTS_WRONG;
  try {
    await db.$executeRawUnsafe(
      "INSERT INTO XpStreakAttempt (id, studentId, dateKey, cycleDay, questionId, attemptNo, correct, points, choiceIndex) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      newId("xpa"),
      opts.studentId,
      today,
      playedDay,
      playedDay + ":" + qIdx,
      attemptNo,
      correct ? 1 : 0,
      points,
      choice
    );
  } catch (e) {
    return { ok: false, error: "\u062A\u0639\u0630\u0631 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" };
  }
  var completedCycle = playedDay >= XP_STREAK_DAYS;
  var nextDay = completedCycle ? 1 : playedDay + 1;
  var bestDay = Math.max(Number(row.bestDay) || 0, playedDay);
  var newCompletedCycles = row.completedCycles + (completedCycle ? 1 : 0);
  var newCyclePoints = completedCycle ? 0 : row.cyclePoints + points;
  await db.$executeRawUnsafe(
    "UPDATE XpStreakState SET currentDay = ?, cyclePoints = ?, totalPoints = totalPoints + ?, bestDay = ?, completedCycles = ?, lastAnsweredDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
    nextDay,
    newCyclePoints,
    points,
    bestDay,
    newCompletedCycles,
    today,
    row.id
  );
  try {
    await awardXp(opts.studentId, "xp_streak", points, "\u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u0627\u0644\u064A\u0648\u0645\u064A \u2014 \u064A\u0648\u0645 " + playedDay + " \u0645\u0646 " + XP_STREAK_DAYS);
  } catch (e) {
  }
  var streakMsg = "";
  try {
    var profile = await getOrCreateProfile(opts.studentId);
    if (profile.lastActiveDate !== today) {
      if (streakContinuesFrom(profile.lastActiveDate, today)) { /* (2026-و130) الستريك بيكمّل مع مسامحة أيام العطل */
        var ns = Number(profile.streak) + 1;
        await db.$executeRawUnsafe(
          "UPDATE GamifyProfile SET streak = ?, bestStreak = MAX(bestStreak, ?), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
          ns,
          ns,
          today,
          opts.studentId
        );
        streakMsg = ns >= 3 ? "\u{1F525} \u0633\u062A\u0631\u064A\u0643 " + ns + " \u0623\u064A\u0627\u0645 \u0645\u062A\u062A\u0627\u0644\u064A\u0629!" : "\u{1F525} \u0633\u062A\u0631\u064A\u0643 \u062C\u062F\u064A\u062F!";
      } else {
        await db.$executeRawUnsafe(
          "UPDATE GamifyProfile SET streak = 1, bestStreak = MAX(bestStreak, 1), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
          today,
          opts.studentId
        );
        streakMsg = "\u{1F525} \u0633\u062A\u0631\u064A\u0643 \u062C\u062F\u064A\u062F!";
      }
    }
  } catch (e) {
  }
  var msg = correct ? "\u2705 \u0625\u062C\u0627\u0628\u0629 \u0635\u062D\u064A\u062D\u0629! + " + points + " \u0646\u0642\u0637\u0647" + (streakMsg ? " \u2014 " + streakMsg : "") : "\u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645 \u062E\u0644\u0635 \u2014 + " + points + " \u0646\u0642\u0637\u0647 \u0645\u0634\u0627\u0631\u0643\u0629. \u0628\u0643\u0631\u0627 \u0633\u0624\u0627\u0644 \u062C\u062F\u064A\u062F \u0623\u0647\u062C\u0647! \u{1F4AA}";
  try {
    await notifyStudent(
      opts.studentId,
      "xp_streak",
      correct ? "\u2705 \u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645 \u0635\u062D! +" + points + " \u0646\u0642\u0637\u0647 \u2014 \u0627\u0644\u064A\u0648\u0645 " + playedDay + " \u0645\u0646 10" : "\u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645: + " + points + " \u0646\u0642\u0637\u0647 \u2014 \u0627\u0644\u064A\u0648\u0645 " + playedDay + " \u0645\u0646 10",
      correct ? "\u0643\u0645\u0651\u0644 \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u064A\u0648\u0645 \u0628\u064A\u0648\u0645 \u2014 \u0627\u0644\u062F\u0648\u0631\u0629 \u0643\u0627\u0645\u0644\u0629 = \u062A\u0631\u062A\u064A\u0628 \u062C\u0627\u064A\u0632\u0629 \u0627\u0644\u0640 200 \u062C\u0646\u064A\u0647 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u{1F4B0}" : "\u0627\u0644\u0642\u0627\u0639\u062F\u0629: \u063A\u0644\u0637 = 5 \u0646\u0642\u0637 \u0648\u0627\u0644\u064A\u0648\u0645 \u0628\u064A\u062A\u0642\u0641\u0644 \u2014 \u0628\u0643\u0631\u0627 \u0633\u0624\u0627\u0644 \u062C\u062F\u064A\u062F \u0648\u0641\u0631\u0635\u0629 \u062A\u062A\u0635\u062F\u0631! \u{1F4AA}"
    );
  } catch (e) {
  }
  if (completedCycle) {
    try {
      await awardXp(opts.studentId, "xp_streak_cycle", 50, "\u0625\u062A\u0645\u0627\u0645 \u062F\u0648\u0631\u0629 \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u0643\u0627\u0645\u0644\u0629 10 \u0623\u064A\u0627\u0645 \u2014 " + today);
    } catch (e) {
    }
    try {
      await notifyStudent(
        opts.studentId,
        "xp_streak",
        "\u{1F389} \u0643\u0645\u0651\u0644\u062A \u062F\u0648\u0631\u0629 \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u0643\u0627\u0645\u0644\u0629 \u2014 10 \u0623\u064A\u0627\u0645!",
        "\u062F\u0648\u0631\u0629 \u0643\u0627\u0645\u0644\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0641\u0648\u062A! +50 XP \u0645\u0643\u0627\u0641\u0623\u0629 \u2014 \u0648\u0625\u062C\u0645\u0627\u0644\u064A \u0646\u0642\u0637\u0643 " + (row.totalPoints + points) + " \u0641\u064A \u062A\u0631\u062A\u064A\u0628 \u062C\u0627\u064A\u0632\u0629 \u0627\u0644\u0640 200 \u062C\u0646\u064A\u0647 \u{1F4B0} \u062F\u0648\u0631\u0629 \u062C\u062F\u064A\u062F\u0629 \u0647\u062A\u0628\u062F\u0623 \u0628\u0643\u0631\u0629!"
      );
    } catch (e) {
    }
    try {
      var st2 = await db.$queryRawUnsafe("SELECT name FROM Student WHERE id = ?", opts.studentId) || [];
      var sname = st2 && st2.length ? String(st2[0].name) : "\u0627\u0644\u0637\u0627\u0644\u0628";
      await notifyParentsOfGamify({
        studentId: opts.studentId,
        studentName: sname,
        message: "\u{1F389} " + sname + " \u0643\u0645\u0651\u0644 \u062F\u0648\u0631\u0629 \u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u0643\u0627\u0645\u0644\u0629 (10 \u0623\u064A\u0627\u0645 \u0645\u062A\u062A\u0627\u0644\u064A\u0629) \u0648\u0625\u062C\u0645\u0627\u0644\u064A \u0646\u0642\u0637\u0647 " + (row.totalPoints + points) + " \u0641\u064A \u062A\u0631\u062A\u064A\u0628 \u062C\u0627\u064A\u0632\u0629 \u0627\u0644\u0640 200 \u062C\u0646\u064A\u0647 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641!"
      });
    } catch (e) {
    }
  }
  return {
    ok: true,
    correct,
    points,
    dayClosed: true,
    completedCycle,
    attemptsUsed: attemptNo,
    cycleDay: playedDay,
    correctIndex: Number(q.correct),
    // الإجابة الصح بتتكشف بعد إقفال اليوم بس (آمن — المحاولات خلصت)
    message: msg
  };
}
export async function xpPerfectDays(studentId) {
  try {
    var rows = await db.$queryRawUnsafe(
      "SELECT completedCycles AS c FROM XpStreakState WHERE studentId = ? LIMIT 1",
      studentId
    ) || [];
    return Number(rows[0] && rows[0].c) || 0;
  } catch (e) {
    return 0;
  }
}
