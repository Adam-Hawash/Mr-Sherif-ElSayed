import { db } from "@/lib/db";
var _gameTablesReady = null;
export function ensureGameTables() {
  if (!_gameTablesReady) {
    _gameTablesReady = (async function() {
      var stmts = [
        // إعدادات التحدي لكل صف — المستر بيحدد دورة التحدي (7/10 يوم) لكل صف
        `CREATE TABLE IF NOT EXISTS GameConfig (
          grade TEXT PRIMARY KEY,
          cycleDays INTEGER NOT NULL DEFAULT 7,
          xpPerCorrect INTEGER NOT NULL DEFAULT 10,
          mysteryEnabled INTEGER NOT NULL DEFAULT 1,
          bettingEnabled INTEGER NOT NULL DEFAULT 1,
          updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        // بناء أسئلة التحدي اليومي — كل يوم في الدورة له أسئلته (يوم 1: سؤال، يوم 2: سؤالين…)
        `CREATE TABLE IF NOT EXISTS DailyChallengeDay (
          id TEXT PRIMARY KEY,
          grade TEXT NOT NULL,
          dayNumber INTEGER NOT NULL,
          questions TEXT NOT NULL DEFAULT '[]',
          updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(grade, dayNumber)
        )`,
        "CREATE INDEX IF NOT EXISTS idx_dcd_grade ON DailyChallengeDay(grade)",
        // حلول التحدي اليومي — صف واحد لكل طالب في اليوم (بمفتاح يوم القاهرة)
        // questions = الأسئلة الموكلّة للطالب اليوم (بتتثبت أول ما يفتح التحدّي
        // عشان العرض والتصحيح يشوفوا نفس الأسئلة بالظبط حتى مع العينة العشوائية)
        `CREATE TABLE IF NOT EXISTS DailySolve (
          id TEXT PRIMARY KEY,
          studentId TEXT NOT NULL,
          grade TEXT NOT NULL,
          dayKey TEXT NOT NULL,
          dayNumber INTEGER NOT NULL DEFAULT 1,
          correctCount INTEGER NOT NULL DEFAULT 0,
          totalCount INTEGER NOT NULL DEFAULT 0,
          xpEarned INTEGER NOT NULL DEFAULT 0,
          questions TEXT DEFAULT '',
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(studentId, dayKey)
        )`,
        "CREATE INDEX IF NOT EXISTS idx_ds_student ON DailySolve(studentId)",
        // حالة الستريك + الدروع + الكوزمتيك لكل طالب
        `CREATE TABLE IF NOT EXISTS StreakState (
          studentId TEXT PRIMARY KEY,
          grade TEXT DEFAULT '',
          currentStreak INTEGER NOT NULL DEFAULT 0,
          bestStreak INTEGER NOT NULL DEFAULT 0,
          cycleDay INTEGER NOT NULL DEFAULT 0,
          lastSolveDayKey TEXT DEFAULT '',
          shields INTEGER NOT NULL DEFAULT 0,
          cosmetics TEXT DEFAULT '[]',
          equippedCosmetic TEXT DEFAULT '',
          updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        // سجل فتح صناديق الأسرار (الصندوق مرة كل 24 ساعة)
        `CREATE TABLE IF NOT EXISTS MysteryBoxOpen (
          id TEXT PRIMARY KEY,
          studentId TEXT NOT NULL,
          rewardType TEXT DEFAULT 'xp',
          rewardValue TEXT DEFAULT '',
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        "CREATE INDEX IF NOT EXISTS idx_mbo_student ON MysteryBoxOpen(studentId, createdAt)",
        // دفتر XP الجيميفيكيشن — مصدر لوحة ترتيب الألعاب (منفصل عن النقاط الأكاديمية)
        `CREATE TABLE IF NOT EXISTS XpLedger (
          id TEXT PRIMARY KEY,
          studentId TEXT NOT NULL,
          kind TEXT NOT NULL,
          amount REAL NOT NULL DEFAULT 0,
          note TEXT DEFAULT '',
          betId TEXT DEFAULT '',
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        "CREATE INDEX IF NOT EXISTS idx_xpl_student ON XpLedger(studentId)",
        // مراهنات XP — الطالب بيحط جزء من XP على نتيجته في امتحان/واجب
        `CREATE TABLE IF NOT EXISTS XpBet (
          id TEXT PRIMARY KEY,
          studentId TEXT NOT NULL,
          targetType TEXT NOT NULL DEFAULT 'exam',
          targetId TEXT NOT NULL,
          targetTitle TEXT DEFAULT '',
          wageredXp REAL NOT NULL DEFAULT 0,
          targetPct INTEGER NOT NULL DEFAULT 70,
          multiplier REAL NOT NULL DEFAULT 2,
          status TEXT NOT NULL DEFAULT 'open',
          payout REAL NOT NULL DEFAULT 0,
          finalScore REAL,
          finalMax REAL,
          settledAt DATETIME,
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        "CREATE INDEX IF NOT EXISTS idx_xpb_student ON XpBet(studentId)",
        "CREATE INDEX IF NOT EXISTS idx_xpb_status ON XpBet(status)",
        // الشارات — مجموعة ثابتة بتتبذر أول مرة ( uncommon/rare/legendary )
        `CREATE TABLE IF NOT EXISTS Badge (
          code TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          nameEn TEXT DEFAULT '',
          description TEXT DEFAULT '',
          rarity TEXT NOT NULL DEFAULT 'common',
          icon TEXT DEFAULT 'Award',
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        // شارات الطلاب المفتوحة
        `CREATE TABLE IF NOT EXISTS StudentBadge (
          id TEXT PRIMARY KEY,
          studentId TEXT NOT NULL,
          badgeCode TEXT NOT NULL,
          unlockedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(studentId, badgeCode)
        )`,
        "CREATE INDEX IF NOT EXISTS idx_sb_student ON StudentBadge(studentId)"
      ];
      for (var i = 0; i < stmts.length; i++) {
        try {
          await db.$executeRawUnsafe(stmts[i]);
        } catch (e) {
          console.error("game DDL stmt error:", e);
        }
      }
      try {
        await ensureBadgeSeed();
      } catch (e) {
        console.error("badge seed error:", e);
      }
    })();
  }
  return _gameTablesReady;
}
var cairoFmt = null;
function getCairoFmt() {
  if (!cairoFmt) cairoFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });
  return cairoFmt;
}
export function cairoDayKey(d) {
  try {
    return getCairoFmt().format(d || /* @__PURE__ */ new Date());
  } catch (e) {
    return (d || /* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  }
}
function dayKeyToUtc(key) {
  try {
    return Date.parse(key + "T00:00:00Z");
  } catch (e) {
    return Date.parse(key);
  }
}
export function dayKeysDiff(fromKey, toKey) {
  var a = dayKeyToUtc(fromKey), b = dayKeyToUtc(toKey);
  if (!isFinite(a) || !isFinite(b)) return 0;
  return Math.round((b - a) / 864e5);
}
export function prevDayKey(key) {
  var t = dayKeyToUtc(key) - 864e5;
  return new Date(t).toISOString().slice(0, 10);
}
export function msToCairoMidnight(now) {
  try {
    var nowD = now || /* @__PURE__ */ new Date();
    var todayKey = cairoDayKey(nowD);
    var parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(nowD);
    var hh = 0, mm = 0, ss = 0;
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].type === "hour") hh = Number(parts[i].value) % 24;
      else if (parts[i].type === "minute") mm = Number(parts[i].value);
      else if (parts[i].type === "second") ss = Number(parts[i].value);
    }
    var elapsed = ((hh * 60 + mm) * 60 + ss) * 1e3;
    return 864e5 - elapsed;
  } catch (e) {
    return 0;
  }
}
export var BADGE_DEFS = [
  { code: "first_challenge", name: "\u0627\u0644\u0628\u062F\u0627\u064A\u0629 \u0627\u0644\u062C\u0631\u064A\u0626\u0629", nameEn: "First Blood", description: "\u062D\u0644\u0651\u062A \u0623\u0648\u0644 \u062A\u062D\u062F\u064A \u064A\u0648\u0645\u064A \u0641\u064A \u0645\u0631\u0643\u0632 \u0627\u0644\u0623\u0644\u0639\u0627\u0628", rarity: "common", icon: "Rocket" },
  { code: "streak_3", name: "\u0633\u062E\u0648\u0646 \u0627\u0644\u0645\u0637\u0628\u062E", nameEn: "On Fire", description: "\u0633\u062A\u0631\u064A\u0643 3 \u0623\u064A\u0627\u0645 \u0645\u062A\u062A\u0627\u0644\u064A\u0629 \u0641\u064A \u0627\u0644\u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645\u064A", rarity: "common", icon: "Flame" },
  { code: "box_hunter", name: "\u0635\u064A\u0627\u062F \u0627\u0644\u0635\u0646\u0627\u062F\u064A\u0642", nameEn: "Box Hunter", description: "\u0641\u062A\u062D\u062A 7 \u0635\u0646\u0627\u062F\u064A\u0642 \u0623\u0633\u0631\u0627\u0631", rarity: "common", icon: "Gift" },
  { code: "the_consistent", name: "\u0627\u0644\u062B\u0627\u0628\u062A", nameEn: "The Consistent", description: "\u0633\u062A\u0631\u064A\u0643 7 \u0623\u064A\u0627\u0645 \u2014 \u0645\u0627 \u0641\u0627\u062A\u0643\u0634 \u0648\u0644\u0627 \u064A\u0648\u0645", rarity: "rare", icon: "CalendarCheck" },
  { code: "the_rocket", name: "\u0627\u0644\u0635\u0627\u0631\u0648\u062E", nameEn: "The Rocket", description: "\u0633\u0644\u0651\u0645\u062A \u0648\u0627\u062C\u0628 \u0628\u062F\u0631\u062C\u0629 \u0643\u0627\u0645\u0644\u0629 \u062E\u0644\u0627\u0644 24 \u0633\u0627\u0639\u0629 \u0645\u0646 \u0646\u0632\u0648\u0644\u0647", rarity: "rare", icon: "Rocket" },
  { code: "high_roller", name: "\u0627\u0644\u0645\u0642\u0627\u0645\u0631 \u0627\u0644\u0634\u062C\u0627\u0639", nameEn: "High Roller", description: "\u062D\u0637\u062A \u0645\u0631\u0627\u0647\u0646\u0629 XP \u0628\u0642\u064A\u0645\u0629 100 \u0623\u0648 \u0623\u0643\u062A\u0631", rarity: "rare", icon: "Coins" },
  { code: "predictor", name: "\u0627\u0644\u0639\u0631\u0651\u0627\u0641", nameEn: "The Predictor", description: "\u0643\u0633\u0628\u062A 3 \u0645\u0631\u0627\u0647\u0646\u0627\u062A \u0639\u0644\u0649 \u0646\u062A\u064A\u062C\u062A\u0643", rarity: "rare", icon: "Target" },
  { code: "xp_1000", name: "\u062C\u0627\u0645\u0639 \u0627\u0644\u0646\u0642\u0627\u0637", nameEn: "XP Collector", description: "\u062C\u0645\u0651\u0639\u062A 1000 \u0646\u0642\u0637\u0629 XP \u0645\u0646 \u0645\u0631\u0643\u0632 \u0627\u0644\u0623\u0644\u0639\u0627\u0628", rarity: "rare", icon: "Sparkles" },
  { code: "math_wizard", name: "\u0633\u0627\u062D\u0631 \u0627\u0644\u0631\u064A\u0627\u0636\u0629", nameEn: "Math Wizard", description: "\u0645\u062A\u0648\u0633\u0637 \u062F\u0642\u062A\u0643 \u0641\u064A 5 \u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0623\u0648 \u0623\u0643\u062A\u0631 90%+", rarity: "legendary", icon: "Brain" },
  { code: "legend_streak", name: "\u0627\u0644\u0623\u0633\u0637\u0648\u0631\u0629", nameEn: "The Legend", description: "\u0633\u062A\u0631\u064A\u0643 30 \u064A\u0648\u0645 \u2014 \u0625\u0646\u062C\u0627\u0632 \u0623\u0633\u0637\u0648\u0631\u064A", rarity: "legendary", icon: "Crown" }
];
async function ensureBadgeSeed() {
  for (var i = 0; i < BADGE_DEFS.length; i++) {
    var b = BADGE_DEFS[i];
    try {
      await db.$executeRawUnsafe(
        "INSERT OR IGNORE INTO Badge (code, name, nameEn, description, rarity, icon, createdAt) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)",
        b.code,
        b.name,
        b.nameEn,
        b.description,
        b.rarity,
        b.icon
      );
    } catch (e) {
    }
  }
}
export function newXpId() {
  return "xp_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
}
export function parseDbDate(v) {
  if (v == null) return NaN;
  if (v instanceof Date) return v.getTime();
  var s = String(v);
  try {
    var t = Date.parse(s);
    if (isFinite(t)) return t;
  } catch (e) {
  }
  try {
    var t2 = Date.parse(s.replace(" ", "T") + "Z");
    if (isFinite(t2)) return t2;
  } catch (e) {
  }
  return NaN;
}
export async function addXp(studentId, kind, amount, note, betId) {
  await db.$executeRawUnsafe(
    "INSERT INTO XpLedger (id, studentId, kind, amount, note, betId, createdAt) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)",
    newXpId(),
    studentId,
    kind,
    Math.round(amount * 10) / 10,
    note || "",
    betId || ""
  );
}
export async function xpBalance(studentId) {
  var rows = await db.$queryRawUnsafe("SELECT COALESCE(SUM(amount), 0) AS bal FROM XpLedger WHERE studentId = ?", studentId);
  var v = 0;
  if (Array.isArray(rows) && rows.length > 0) v = Number(rows[0].bal) || 0;
  return Math.round(v);
}
export async function getStreakState(studentId) {
  await ensureGameTables();
  var todayKey = cairoDayKey();
  var rows = await db.$queryRawUnsafe("SELECT * FROM StreakState WHERE studentId = ? LIMIT 1", studentId);
  var row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  var st = {
    studentId,
    grade: row ? String(row.grade || "") : "",
    currentStreak: row ? Number(row.currentStreak) || 0 : 0,
    bestStreak: row ? Number(row.bestStreak) || 0 : 0,
    cycleDay: row ? Number(row.cycleDay) || 0 : 0,
    lastSolveDayKey: row ? String(row.lastSolveDayKey || "") : "",
    shields: row ? Number(row.shields) || 0 : 0,
    cosmetics: row ? safeJsonArray(row.cosmetics) : [],
    equippedCosmetic: row ? String(row.equippedCosmetic || "") : ""
  };
  var resetToday = false;
  var shieldSavedToday = false;
  var solvedToday = st.lastSolveDayKey === todayKey;
  if (!solvedToday && st.lastSolveDayKey !== "") {
    var gap = dayKeysDiff(st.lastSolveDayKey, todayKey);
    if (gap > 1) {
      if (st.shields > 0) {
        st.shields -= 1;
        st.lastSolveDayKey = prevDayKey(todayKey);
        shieldSavedToday = true;
        await db.$executeRawUnsafe(
          "UPDATE StreakState SET shields = ?, lastSolveDayKey = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
          st.shields,
          st.lastSolveDayKey,
          studentId
        );
      } else {
        st.currentStreak = 0;
        st.cycleDay = 0;
        resetToday = true;
        await db.$executeRawUnsafe(
          "UPDATE StreakState SET currentStreak = 0, cycleDay = 0, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?",
          studentId
        );
      }
    }
  }
  return {
    currentStreak: st.currentStreak,
    bestStreak: st.bestStreak,
    cycleDay: st.cycleDay,
    shields: st.shields,
    cosmetics: st.cosmetics,
    equippedCosmetic: st.equippedCosmetic,
    lastSolveDayKey: solvedToday ? todayKey : st.lastSolveDayKey,
    solvedToday,
    resetToday,
    shieldSavedToday
  };
}
function safeJsonArray(v) {
  try {
    var p = typeof v === "string" ? JSON.parse(v) : v;
    if (Array.isArray(p)) return p.map(function(x) {
      return String(x);
    });
  } catch (e) {
  }
  return [];
}
export async function getDayQuestions(grade, dayNumber, needRandom) {
  var rows = await db.$queryRawUnsafe(
    "SELECT questions FROM DailyChallengeDay WHERE grade = ? AND dayNumber = ? LIMIT 1",
    grade,
    dayNumber
  );
  var exact = Array.isArray(rows) && rows.length > 0 ? parseQuestions(rows[0].questions) : [];
  if (exact.length > 0) return exact;
  if (!needRandom) return [];
  var allRows = await db.$queryRawUnsafe(
    "SELECT questions FROM DailyChallengeDay WHERE grade = ? ORDER BY dayNumber ASC",
    grade
  );
  var pool = [];
  for (var i = 0; i < (allRows || []).length; i++) {
    pool = pool.concat(parseQuestions((allRows[i] || {}).questions));
  }
  if (pool.length === 0) return [];
  var n = Math.max(1, Math.min(dayNumber, pool.length, 5));
  for (var s = pool.length - 1; s > 0; s--) {
    var j = Math.floor(Math.random() * (s + 1));
    var tmp = pool[s];
    pool[s] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, n);
}
export function parseQuestions(raw) {
  try {
    var p = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(p)) return [];
    var out = [];
    for (var i = 0; i < p.length; i++) {
      var q = p[i] || {};
      var opts = Array.isArray(q.options) ? q.options.map(function(x) {
        return String(x == null ? "" : x);
      }) : [];
      out.push({
        text: String(q.text || ""),
        options: opts,
        correctIndex: Math.max(0, Math.min(opts.length - 1, Number(q.correctIndex) || 0)),
        xp: Math.max(0, Number(q.xp) || 0)
      });
    }
    return out;
  } catch (e) {
    return [];
  }
}
export function todayCycleDayNumber(cycleDay, cycleDays) {
  var cd = Math.max(1, cycleDays);
  return Math.max(0, cycleDay) % cd + 1;
}
export async function ensureDailyAssignment(studentId, grade) {
  await ensureGameTables();
  var cfg = await getGameConfig(grade);
  var streak = await getStreakState(studentId);
  var todayKey = cairoDayKey();
  var dayNumber = todayCycleDayNumber(streak.cycleDay, cfg.cycleDays);
  var rows = await db.$queryRawUnsafe(
    "SELECT * FROM DailySolve WHERE studentId = ? AND dayKey = ? LIMIT 1",
    studentId,
    todayKey
  );
  var row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  if (!row) {
    var questions = await getDayQuestions(grade, dayNumber, true);
    var id = "ds_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
    try {
      await db.$executeRawUnsafe(
        "INSERT OR IGNORE INTO DailySolve (id, studentId, grade, dayKey, dayNumber, correctCount, totalCount, xpEarned, questions, createdAt) VALUES (?, ?, ?, ?, ?, 0, 0, 0, ?, CURRENT_TIMESTAMP)",
        id,
        studentId,
        grade,
        todayKey,
        dayNumber,
        JSON.stringify(questions)
      );
      rows = await db.$queryRawUnsafe("SELECT * FROM DailySolve WHERE studentId = ? AND dayKey = ? LIMIT 1", studentId, todayKey);
      row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    } catch (e) {
      console.error("daily assignment insert error:", e);
    }
  }
  var assigned = row ? parseQuestions(row.questions) : [];
  var correctCount = row ? Number(row.correctCount) || 0 : 0;
  var totalCount = row ? Number(row.totalCount) || 0 : 0;
  if (row && assigned.length === 0 && totalCount === 0) {
    var retry = await getDayQuestions(grade, dayNumber, true);
    if (retry.length > 0) {
      assigned = retry;
      try {
        await db.$executeRawUnsafe("UPDATE DailySolve SET questions = ?, dayNumber = ? WHERE id = ?", JSON.stringify(retry), dayNumber, row.id);
      } catch (e) {
        console.error("daily assignment refresh error:", e);
      }
    }
  }
  if (assigned.length === 0) assigned = await getDayQuestions(grade, dayNumber, true);
  var solved = row ? totalCount > 0 : false;
  var safe = assigned.map(function(q) {
    return { text: q.text, options: q.options, xp: q.xp, correctIndex: -1 };
  });
  return {
    dayNumber: row ? Number(row.dayNumber) || dayNumber : dayNumber,
    questions: safe,
    solved,
    correctCount,
    totalCount,
    xpEarned: row ? Number(row.xpEarned) || 0 : 0
  };
}
export var BET_TIERS = [
  { pct: 50, multiplier: 1.5 },
  { pct: 70, multiplier: 2 },
  { pct: 90, multiplier: 3 }
];
export async function settleOpenBets(studentId) {
  await ensureGameTables();
  var settled = 0;
  try {
    var open = studentId ? await db.$queryRawUnsafe("SELECT * FROM XpBet WHERE status = 'open' AND studentId = ? LIMIT 100", studentId) : await db.$queryRawUnsafe("SELECT * FROM XpBet WHERE status = 'open' LIMIT 200");
    for (var i = 0; i < (open || []).length; i++) {
      var bet = open[i];
      try {
        var res = null;
        if (String(bet.targetType) === "exam") {
          res = await db.$queryRawUnsafe("SELECT score, maxScore, submittedAt FROM ExamResult WHERE studentId = ? AND examId = ? LIMIT 1", bet.studentId, bet.targetId);
        } else {
          res = await db.$queryRawUnsafe("SELECT score, maxScore, submittedAt FROM HomeworkResult WHERE studentId = ? AND homeworkId = ? LIMIT 1", bet.studentId, bet.targetId);
        }
        if (!Array.isArray(res) || res.length === 0) continue;
        var score = Number((res[0] || {}).score) || 0;
        var maxScore = Number((res[0] || {}).maxScore) || 100;
        var submittedAt = (res[0] || {}).submittedAt;
        var submittedMs = parseDbDate(submittedAt);
        var betMs = parseDbDate(bet.createdAt);
        var ageMs = isFinite(submittedMs) ? Date.now() - submittedMs : Date.now() - (isFinite(betMs) ? betMs : Date.now());
        if (ageMs < 10 * 60 * 1e3) continue;
        var pctAchieved = maxScore > 0 ? score / maxScore * 100 : 0;
        var won = pctAchieved >= (Number(bet.targetPct) || 70);
        var payout = won ? Math.round((Number(bet.wageredXp) || 0) * (Number(bet.multiplier) || 2)) : 0;
        if (won && payout > 0) {
          await addXp(bet.studentId, "bet_win", payout, "\u0643\u0633\u0628\u062A \u0627\u0644\u0645\u0631\u0627\u0647\u0646\u0629: " + String(bet.targetTitle || ""), bet.id);
        }
        await db.$executeRawUnsafe(
          "UPDATE XpBet SET status = ?, payout = ?, finalScore = ?, finalMax = ?, settledAt = CURRENT_TIMESTAMP WHERE id = ?",
          won ? "won" : "lost",
          payout,
          score,
          maxScore,
          bet.id
        );
        settled++;
      } catch (eBet) {
        console.error("settle bet error:", eBet);
      }
    }
  } catch (e) {
    console.error("settleOpenBets error:", e);
  }
  return settled;
}
export async function evaluateBadges(studentId) {
  await ensureGameTables();
  var unlocked = [];
  try {
    var streak = await getStreakState(studentId);
    var bal = await xpBalance(studentId);
    var boxesRows = await db.$queryRawUnsafe("SELECT COUNT(*) AS c FROM MysteryBoxOpen WHERE studentId = ?", studentId);
    var boxes = Number((boxesRows || [{}])[0].c) || 0;
    var solveRows = await db.$queryRawUnsafe("SELECT COUNT(*) AS c FROM DailySolve WHERE studentId = ?", studentId);
    var solves = Number((solveRows || [{}])[0].c) || 0;
    var examRows = await db.$queryRawUnsafe("SELECT score, maxScore FROM ExamResult WHERE studentId = ?", studentId);
    var examAcc = 0, examCount = 0;
    for (var i = 0; i < (examRows || []).length; i++) {
      var mx = Number((examRows[i] || {}).maxScore) || 0;
      if (mx > 0) {
        examAcc += (Number((examRows[i] || {}).score) || 0) / mx;
        examCount++;
      }
    }
    var avgAcc = examCount > 0 ? examAcc / examCount * 100 : 0;
    var rocket = false;
    try {
      var rocketRows = await db.$queryRawUnsafe(
        "SELECT hr.score, hr.maxScore, hr.submittedAt, hw.createdAt FROM HomeworkResult hr JOIN Homework hw ON hw.id = hr.homeworkId WHERE hr.studentId = ?",
        studentId
      );
      for (var r = 0; r < (rocketRows || []).length; r++) {
        var rr = rocketRows[r];
        var hMax = Number(rr.maxScore) || 0;
        var hScore = Number(rr.score) || 0;
        var created = parseDbDate(rr.createdAt);
        var subm = parseDbDate(rr.submittedAt);
        if (hMax > 0 && hScore >= hMax * 0.999 && isFinite(created) && isFinite(subm) && subm - created <= 864e5) {
          rocket = true;
          break;
        }
      }
    } catch (e) {
    }
    var betWinRows = await db.$queryRawUnsafe("SELECT COUNT(*) AS c FROM XpBet WHERE studentId = ? AND status = 'won'", studentId);
    var betWins = Number((betWinRows || [{}])[0].c) || 0;
    var highRollerRows = await db.$queryRawUnsafe("SELECT COUNT(*) AS c FROM XpBet WHERE studentId = ? AND wageredXp >= 100", studentId);
    var highRoller = Number((highRollerRows || [{}])[0].c) || 0;
    var conditions = {
      "first_challenge": solves >= 1,
      "streak_3": streak.currentStreak >= 3 || streak.bestStreak >= 3,
      "box_hunter": boxes >= 7,
      "the_consistent": streak.currentStreak >= 7 || streak.bestStreak >= 7,
      "the_rocket": rocket,
      "high_roller": highRoller >= 1,
      "predictor": betWins >= 3,
      "xp_1000": bal >= 1e3,
      "math_wizard": examCount >= 5 && avgAcc >= 90,
      "legend_streak": streak.currentStreak >= 30 || streak.bestStreak >= 30
    };
    var alreadyRows = await db.$queryRawUnsafe("SELECT badgeCode FROM StudentBadge WHERE studentId = ?", studentId);
    var already = {};
    for (var a = 0; a < (alreadyRows || []).length; a++) already[String(alreadyRows[a].badgeCode)] = true;
    for (var d = 0; d < BADGE_DEFS.length; d++) {
      var def = BADGE_DEFS[d];
      if (!already[def.code] && conditions[def.code]) {
        try {
          await db.$executeRawUnsafe(
            "INSERT OR IGNORE INTO StudentBadge (id, studentId, badgeCode, unlockedAt) VALUES (?, ?, ?, CURRENT_TIMESTAMP)",
            "sbd_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8),
            studentId,
            def.code
          );
          unlocked.push({ code: def.code, name: def.name, rarity: def.rarity });
        } catch (e) {
        }
      }
    }
  } catch (e) {
    console.error("evaluateBadges error:", e);
  }
  return unlocked;
}
export var COSMETIC_POOL = [
  { key: "aura_gold", label: "\u0647\u0627\u0644\u0629 \u0630\u0647\u0628\u064A\u0629", css: "ring-2 ring-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.55)]" },
  { key: "aura_neon", label: "\u0647\u0627\u0644\u0629 \u0646\u064A\u0648\u0646", css: "ring-2 ring-fuchsia-400 shadow-[0_0_18px_rgba(232,121,249,0.55)]" },
  { key: "aura_emerald", label: "\u0647\u0627\u0644\u0629 \u0632\u0645\u0631\u062F\u064A\u0629", css: "ring-2 ring-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.55)]" },
  { key: "aura_rose", label: "\u0647\u0627\u0644\u0629 \u0646\u0627\u0631\u064A\u0629", css: "ring-2 ring-rose-400 shadow-[0_0_18px_rgba(251,113,133,0.55)]" },
  { key: "crown_pro", label: "\u062A\u0627\u062C \u0627\u0644\u0645\u062D\u062A\u0631\u0641", css: "ring-2 ring-yellow-300 shadow-[0_0_22px_rgba(253,224,71,0.7)]" },
  { key: "shadow_violet", label: "\u0638\u0644 \u0628\u0646\u0641\u0633\u062C\u064A", css: "ring-2 ring-violet-400 shadow-[0_0_18px_rgba(167,139,250,0.55)]" }
];
export function cosmeticCss(key) {
  for (var i = 0; i < COSMETIC_POOL.length; i++) {
    if (COSMETIC_POOL[i].key === key) return COSMETIC_POOL[i].css;
  }
  return "";
}
export function cosmeticLabel(key) {
  for (var i = 0; i < COSMETIC_POOL.length; i++) {
    if (COSMETIC_POOL[i].key === key) return COSMETIC_POOL[i].label;
  }
  return "";
}
export var DEFAULT_CONFIG = { grade: "", cycleDays: 7, xpPerCorrect: 10, mysteryEnabled: true, bettingEnabled: true };
export async function getGameConfig(grade) {
  await ensureGameTables();
  var rows = await db.$queryRawUnsafe("SELECT * FROM GameConfig WHERE grade = ? LIMIT 1", grade);
  if (Array.isArray(rows) && rows.length > 0) {
    var r = rows[0];
    return {
      grade,
      cycleDays: Math.max(1, Math.min(30, Number(r.cycleDays) || 7)),
      xpPerCorrect: Math.max(1, Math.min(500, Number(r.xpPerCorrect) || 10)),
      mysteryEnabled: Number(r.mysteryEnabled) !== 0,
      bettingEnabled: Number(r.bettingEnabled) !== 0
    };
  }
  return { grade, cycleDays: DEFAULT_CONFIG.cycleDays, xpPerCorrect: DEFAULT_CONFIG.xpPerCorrect, mysteryEnabled: true, bettingEnabled: true };
}
