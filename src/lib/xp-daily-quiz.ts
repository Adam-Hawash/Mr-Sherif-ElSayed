// ============================================================
// (2026-ر29) تحدي الستريك اليومي — سؤال واحد في اليوم × 10 أيام
// طلب المستر حرفيًا:
//  «اول ما الطالب يفتح المنصه يجيله شاشه في نص الشاشه مربع كبير فيه السؤال،
//   والاسئله بالانجليزي، سؤال واحد في اليوم — دوريه بعدد الايام 1 2 3 4
//   لحد 10 — اللي هيجمع اكبر عدد نقط هيكسب 200 جنيه، صح بياخد 20 نقطه،
//   غلط بياخد 5 نقط، وبيحاول مرتين، ولو فوت يوم بيعيد من الاول»
//
// دروس البحث الحقيقي (FIFA FUT Daily Login + Duolingo streaks):
//  - أشهر شكوى في فيفا: «ضيّعت استريك 335 يوم لأنني نسيت أدّعي الهدية!» —
//    الحل الجذري: المودال بيتفتح لوحده أول ما الطالب يخش المنصة (مستحيل ينسى)
//  - الدايلي جيفت في فيفا بيقفل وبيفتح 12 بالليل بالظبط — عندنا 12 بالليل بتوقيت القاهرة
//  - عدّاد أيام مرئي 1..10 زي كروت الهدايا + عدّاد تنازلي حي للسؤال الجاي
//  - فوّت يوم = إعادة من الأول (قاعدة المستر الصريحة — زي FUT Daily Login Completionist)
//
// النقاط (طلب المستر بالحرف):
//  • صح من أول محاولة = 20 نقطه
//  • صح من المحاولة التانية (بعد غلط) = 10 نقط
//  • الغلط النهائي (المحاولتين خلصوا) = 5 نقط — اليوم بيتقفل على أي حال
//  • أي إجابة بتقفل اليوم وتقدّم الستريك — الفوت بس هو اللي بيفضّ الستريك
//  • النقط هي نفسها الـ XP — بيغذّوا رصيد الطالب وترتيب جايزة الـ 200 جنيه
//  • الأسئلة إنجليزي ماث MCQ — 10 مستويات صعوبة (يوم 1 سهل → يوم 10 أبطال) × 5 نُسخ
//  • ممنوع الإجابة الصح ترجع للطالب قبل إقفال اليوم (أمان زي باقي المنصة)
//  • الجداول بتتعمل ذاتيًا (CREATE IF NOT EXISTS) — نفس نمط الشفاء الذاتي
// ============================================================

import { db } from '@/lib/db'
import { awardXp, cairoDateKey, cairoYesterday, getOrCreateProfile } from '@/lib/gamify'
import { notifyStudent } from '@/lib/notify'
import { notifyParentsOfGamify } from '@/lib/parent-notify'

/* ----------------------------- إعدادات التحدي ----------------------------- */

/** عدد أيام الدورة — طلب المستر: «1 2 3 4 لحد 10» */
export var XP_STREAK_DAYS = 10

/** صح من أول محاولة = 20 نقطه — طلب المستر: «جابه صح بياخد مثلا 20 نقطه» */
export var XP_STREAK_PTS_FIRST_TRY = 20

/** صح من المحاولة التانية = 10 نقط (منتصف بين الكمال والمشاركة) */
export var XP_STREAK_PTS_SECOND_TRY = 10

/** الغلط النهائي = 5 نقط — طلب المستر: «جابه غلط فبياخد خمس نقط» */
export var XP_STREAK_PTS_WRONG = 5

/** الجايزة — طلب المستر: «اللي هيجمع اكبر عدد نقط هيكسب 200 جنيه» */
export var XP_STREAK_PRIZE = '💰 جايزة الستريك: 200 جنيه كاش من مستر شريف السيد — اللي يجمع أكبر عدد نقط بيكسب!'
export var XP_STREAK_PRIZE_AMOUNT = 200

/* ----------------------------- بنك الأسئلة — إنجليزي ----------------------------- */
/* 10 مستويات (يوم كل مستوى) × 5 نُسخ — الإجابات كلها متحققة حسابيًا.
   اليوم 1 يبدأ بضرب سهل زي ما المستر طلب ر25 «الأول سهل مثلا مسألة ضرب»
   والصعوبة بتزيد يوم بيوم لحد يوم الأبطال 10. النص إنجليزي بالحرف. */

export interface XpStreakQuestion {
  text: string
  options: string[]
  correct: number
}

/** T1..T10 — كل مستوى 5 أسئلة، التناوب بيحدد نسخة اليوم */
export var XP_STREAK_QUESTIONS: XpStreakQuestion[][] = [
  /* T1 — اليوم 1: ضرب سهل (Easy Multiplication) */
  [
    { text: 'What is 7 × 8?', options: ['48', '54', '56', '64'], correct: 2 },
    { text: 'What is 9 × 6?', options: ['45', '54', '56', '63'], correct: 1 },
    { text: 'What is 8 × 7?', options: ['54', '56', '58', '64'], correct: 1 },
    { text: 'What is 6 × 9?', options: ['54', '45', '56', '63'], correct: 0 },
    { text: 'What is 12 × 5?', options: ['50', '55', '60', '65'], correct: 2 },
  ],
  /* T2 — اليوم 2: عمليات مختلطة (Mixed Operations) */
  [
    { text: 'What is 15 + 27 − 12?', options: ['20', '30', '24', '40'], correct: 1 },
    { text: 'What is 144 ÷ 12?', options: ['10', '12', '14', '16'], correct: 1 },
    { text: 'What is 100 − 36?', options: ['54', '64', '66', '74'], correct: 1 },
    { text: 'What is 63 + 28?', options: ['81', '89', '91', '101'], correct: 2 },
    { text: 'What is 96 ÷ 8?', options: ['10', '12', '14', '16'], correct: 1 },
  ],
  /* T3 — اليوم 3: كسور ونسب مئوية (Fractions & Percentages) */
  [
    { text: 'What is 25% of 200?', options: ['25', '50', '75', '100'], correct: 1 },
    { text: 'What is 3/4 of 80?', options: ['40', '50', '60', '70'], correct: 2 },
    { text: 'What is 50% of 86?', options: ['34', '38', '43', '48'], correct: 2 },
    { text: 'What is 2/5 of 45?', options: ['9', '15', '18', '27'], correct: 2 },
    { text: 'What is 10% of 450?', options: ['35', '40', '45', '55'], correct: 2 },
  ],
  /* T4 — اليوم 4: مسائل كلامية (Word Problems) */
  [
    { text: 'You have 60 EGP and spend half of it. How much is left?', options: ['15 EGP', '20 EGP', '30 EGP', '35 EGP'], correct: 2 },
    { text: 'A pen costs 7 EGP. How much do 5 pens cost?', options: ['30 EGP', '32 EGP', '35 EGP', '40 EGP'], correct: 2 },
    { text: 'A ticket costs 25 EGP. How much do 4 tickets cost?', options: ['75 EGP', '90 EGP', '100 EGP', '125 EGP'], correct: 2 },
    { text: 'You buy an item for 60 EGP and sell it for 75 EGP. What is your profit?', options: ['10 EGP', '15 EGP', '20 EGP', '25 EGP'], correct: 1 },
    { text: 'One third of 90 is?', options: ['20', '25', '30', '45'], correct: 2 },
  ],
  /* T5 — اليوم 5: هندسة أساسية (Geometry Basics) */
  [
    { text: 'A square has a side of 9 cm. What is its perimeter?', options: ['27 cm', '36 cm', '45 cm', '81 cm'], correct: 1 },
    { text: 'A rectangle is 12 cm long and 7 cm wide. What is its area?', options: ['74 cm²', '84 cm²', '86 cm²', '96 cm²'], correct: 1 },
    { text: 'A rectangle is 10 cm long and 4 cm wide. What is its perimeter?', options: ['14 cm', '24 cm', '28 cm', '40 cm'], correct: 2 },
    { text: 'A square has a side of 12 cm. What is its area?', options: ['24 cm²', '120 cm²', '144 cm²', '148 cm²'], correct: 2 },
    { text: 'A triangle has a base of 12 cm and a height of 8 cm. What is its area?', options: ['40 cm²', '44 cm²', '48 cm²', '96 cm²'], correct: 2 },
  ],
  /* T6 — اليوم 6: متتاليات ومنطق (Sequences & Logic) */
  [
    { text: 'Complete the sequence: 2, 6, 12, 20, ...', options: ['26', '28', '30', '32'], correct: 2 },
    { text: 'Complete the sequence: 1, 4, 9, 16, ...', options: ['20', '24', '25', '36'], correct: 2 },
    { text: 'Complete the sequence: 3, 6, 12, 24, ...', options: ['30', '36', '44', '48'], correct: 3 },
    { text: 'Two consecutive numbers add up to 47. What is the larger one?', options: ['22', '23', '24', '25'], correct: 2 },
    { text: 'What is the smallest common multiple of 4 and 6?', options: ['6', '12', '18', '24'], correct: 1 },
  ],
  /* T7 — اليوم 7: كسور عشرية ونسب أصعب (Decimals & Percentages) */
  [
    { text: 'What is 0.4 × 0.25?', options: ['0.01', '0.1', '1', '10'], correct: 1 },
    { text: 'What is 1.5 × 20?', options: ['20', '25', '30', '35'], correct: 2 },
    { text: 'What is 15% of 200?', options: ['20', '25', '30', '35'], correct: 2 },
    { text: 'What is 75% of 80?', options: ['40', '50', '60', '70'], correct: 2 },
    { text: 'What is 30% of 90?', options: ['17', '24', '27', '30'], correct: 2 },
  ],
  /* T8 — اليوم 8: جبر (Algebra) */
  [
    { text: 'If 3x − 5 = 16, what is x?', options: ['5', '6', '7', '8'], correct: 2 },
    { text: 'If half a number plus 8 equals 20, what is the number?', options: ['20', '22', '24', '28'], correct: 2 },
    { text: 'If 40% of a number equals 36, what is the number?', options: ['80', '85', '90', '96'], correct: 2 },
    { text: 'If 25% of a number equals 18, what is the number?', options: ['64', '68', '72', '81'], correct: 2 },
    { text: 'If x + 2x = 15, what is x?', options: ['3', '4', '5', '6'], correct: 2 },
  ],
  /* T9 — اليوم 9: تناسب ونِسب (Ratio & Proportion) */
  [
    { text: 'If 5 pens cost 35 EGP, how much do 8 pens cost?', options: ['48 EGP', '54 EGP', '56 EGP', '63 EGP'], correct: 2 },
    { text: 'If 3 books cost 48 EGP, how much do 7 books cost?', options: ['96 EGP', '104 EGP', '112 EGP', '120 EGP'], correct: 2 },
    { text: 'If 6 workers finish a job in 10 days, how long do 12 workers need?', options: ['4 days', '5 days', '6 days', '8 days'], correct: 1 },
    { text: 'If 4 pens cost 36 EGP, how much do 7 pens cost?', options: ['54 EGP', '56 EGP', '63 EGP', '72 EGP'], correct: 2 },
    { text: 'The angles of a triangle are x, 2x and 3x. What is x?', options: ['20°', '30°', '40°', '60°'], correct: 1 },
  ],
  /* T10 — اليوم 10: الأبطال (Champions) */
  [
    { text: 'What is 2³ × 2⁴?', options: ['64', '128', '256', '512'], correct: 1 },
    { text: 'If f(x) = 2x² − 3x + 1, what is f(4)?', options: ['19', '21', '23', '25'], correct: 1 },
    { text: 'An isosceles triangle has a vertex angle of 40°. What is each base angle?', options: ['50°', '60°', '70°', '80°'], correct: 2 },
    { text: 'What is the sum of the interior angles of a hexagon?', options: ['600°', '680°', '720°', '780°'], correct: 2 },
    { text: 'Your scores were 80, 90 and 100. What is the average?', options: ['80', '85', '90', '95'], correct: 2 },
  ],
]

/** وصف مستوى اليوم — للعرض في المودال والكارت */
export var XP_STREAK_TIER_LABELS = [
  'Day 1 · Warm Up', 'Day 2 · Mixed Ops', 'Day 3 · Fractions & %', 'Day 4 · Word Problems',
  'Day 5 · Geometry', 'Day 6 · Sequences', 'Day 7 · Decimals & %', 'Day 8 · Algebra',
  'Day 9 · Ratio & Proportion', 'Day 10 · Champions',
]

/** تاريخ YYYY-MM-DD → رقم يوم مطلق */
function dayNumber(dateKey: string): number {
  try {
    var t = new Date(String(dateKey) + 'T00:00:00Z').getTime()
    if (isNaN(t)) return 0
    return Math.floor(t / 86400000)
  } catch (e) { return 0 }
}

/** نسخة السؤال بتاع يوم معين في مستوى معين — تتغير يوميًا (تناوب على الـ 5 نُسخ) */
export function pickQuestionIndex(dateKey: string, cycleDay: number): number {
  var tier = Math.min(Math.max(Math.floor(cycleDay) || 1, 1), XP_STREAK_DAYS)
  var idx = (dayNumber(dateKey) + tier) % XP_STREAK_QUESTIONS[tier - 1].length
  return ((idx % XP_STREAK_QUESTIONS[tier - 1].length) + XP_STREAK_QUESTIONS[tier - 1].length) % XP_STREAK_QUESTIONS[tier - 1].length
}

/** الفرق بالأيام بين تاريخين YYYY-MM-DD (لنقطة القاهرة) */
function gapDays(fromKey: string, toKey: string): number {
  return dayNumber(toKey) - dayNumber(fromKey)
}

/** ثواني باقية لحد 12 بالليل بتوقيت القاهرة — للعدّاد التنازلي الحي */
export function secondsToCairoMidnight(): number {
  try {
    var parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).formatToParts(new Date())
    var h = 0, m = 0, s = 0
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].type === 'hour') h = parseInt(parts[i].value, 10) || 0
      else if (parts[i].type === 'minute') m = parseInt(parts[i].value, 10) || 0
      else if (parts[i].type === 'second') s = parseInt(parts[i].value, 10) || 0
    }
    if (h === 24) h = 0
    var passed = h * 3600 + m * 60 + s
    return Math.max(1, 86400 - passed)
  } catch (e) { return 3600 }
}

function newId(prefix: string): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

/* ----------------------------- الشفاء الذاتي ----------------------------- */

var _tablesReady = false
export async function ensureXpDailyQuizTables(): Promise<void> {
  if (_tablesReady) return
  var DDL = [
    // حالة الستريك — صف واحد لكل طالب
    'CREATE TABLE IF NOT EXISTS XpStreakState (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, currentDay INTEGER NOT NULL DEFAULT 1, cyclePoints INTEGER NOT NULL DEFAULT 0, totalPoints INTEGER NOT NULL DEFAULT 0, bestDay INTEGER NOT NULL DEFAULT 0, completedCycles INTEGER NOT NULL DEFAULT 0, lastAnsweredDate TEXT, lastResetDate TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_xpstreak_state_unique ON XpStreakState(studentId)',
    'CREATE INDEX IF NOT EXISTS idx_xpstreak_state_total ON XpStreakState(totalPoints)',
    // سجل المحاولات — صف لكل محاولة (أقصى 2 في اليوم)
    'CREATE TABLE IF NOT EXISTS XpStreakAttempt (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, dateKey TEXT NOT NULL, cycleDay INTEGER NOT NULL DEFAULT 1, questionId TEXT, attemptNo INTEGER NOT NULL DEFAULT 1, correct INTEGER NOT NULL DEFAULT 0, points INTEGER NOT NULL DEFAULT 0, choiceIndex INTEGER NOT NULL DEFAULT -1, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_xpstreak_attempt_unique ON XpStreakAttempt(studentId, dateKey, attemptNo)',
    'CREATE INDEX IF NOT EXISTS idx_xpstreak_attempt_student_date ON XpStreakAttempt(studentId, dateKey)',
  ]
  for (var i = 0; i < DDL.length; i++) {
    try { await db.$executeRawUnsafe(DDL[i]) } catch (e) { console.error('[xp-streak] DDL fail #' + i, e) }
  }
  // (وN12) تذكير «خش حل» مرة واحدة في اليوم — عمود متسامح مع أي قاعدة قديمة
  try { await db.$executeRawUnsafe('ALTER TABLE XpStreakState ADD COLUMN lastNagDate TEXT') } catch (e) { /* موجود أصلًا */ }
  _tablesReady = true
}

/* ----------------------------- حالة الطالب ----------------------------- */

interface StreakRow {
  id: string; studentId: string; currentDay: number; cyclePoints: number; totalPoints: number
  bestDay: number; completedCycles: number; lastAnsweredDate: string | null; lastResetDate: string | null
}

/** تحميل/إنشاء حالة الطالب + كشف الفوت (لو فات يوم من غير إجابة → إعادة من الأول) */
async function loadState(studentId: string): Promise<{ row: StreakRow; resetToday: boolean }> {
  var today = cairoDateKey()
  var rows: any = await db.$queryRawUnsafe('SELECT * FROM XpStreakState WHERE studentId = ? LIMIT 1', studentId) || []
  var row: StreakRow
  if (!rows.length) {
    var id = newId('xps')
    await db.$executeRawUnsafe(
      'INSERT INTO XpStreakState (id, studentId) VALUES (?, ?)', id, studentId
    )
    row = { id, studentId, currentDay: 1, cyclePoints: 0, totalPoints: 0, bestDay: 0, completedCycles: 0, lastAnsweredDate: null, lastResetDate: null }
  } else {
    var r = rows[0]
    row = {
      id: String(r.id), studentId: String(r.studentId),
      currentDay: Math.min(Math.max(Number(r.currentDay) || 1, 1), XP_STREAK_DAYS),
      cyclePoints: Number(r.cyclePoints) || 0,
      totalPoints: Number(r.totalPoints) || 0,
      bestDay: Number(r.bestDay) || 0,
      completedCycles: Number(r.completedCycles) || 0,
      lastAnsweredDate: r.lastAnsweredDate ? String(r.lastAnsweredDate) : null,
      lastResetDate: r.lastResetDate ? String(r.lastResetDate) : null,
    }
  }

  // كشف الفوت — طلب المستر: «لو فوت يوم فبيعيد من الاول»
  // (آخر إجابة من أمس أو النهاردة = ستريك سليم — فات يوم كامل أو أكتر = إعادة)
  var resetToday = false
  if (row.lastAnsweredDate) {
    var gap = gapDays(row.lastAnsweredDate, today)
    if (gap >= 2) {
      // فات يوم من غير إجابة → الستريك اتفرّغ ودورة جديدة من اليوم 1
      var cycleWas = row.currentDay > 1 || row.cyclePoints > 0
      await db.$executeRawUnsafe(
        'UPDATE XpStreakState SET currentDay = 1, cyclePoints = 0, lastResetDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
        today, row.id
      )
      row.currentDay = 1
      row.cyclePoints = 0
      row.lastResetDate = today
      resetToday = true
      // إشعار واحد في يوم الإعادة بس — مش كل فتح للمنصة
      if (cycleWas) {
        try {
          await notifyStudent(studentId, 'xp_streak',
            '💥 الستريك اتفرّغ — فوت يوم من غير حل!',
            'القاعدة: لو فوت يوم بيعيد من الأول. النهاردة بتبدأ دورة جديدة من اليوم 1 — حلي سؤال النهاردة على طول وكمّل الـ 10 أيام 🔥'
          )
        } catch (e) {}
      }
    }
  }

  // (وN12) تذكير «خش حل» — طلب المستر الحرفي:
  //   «أما ينزل السؤال بتاع الإكس بي ده يقول له خش حل» +
  //   «الإشعارات تبقى للطالب» — إشعار واحد في اليوم بس (لو السؤال لسه
  //   ما اتحلّش) بنص واضح وبرقم اليوم الصح («اليوم X من 10») — نفس رقم
  //   الكارت بالحرف عشان ما تبقاش في لخبطة أرقام تاني
  try {
    var answered = row.lastAnsweredDate === today
    var nagRow: any = await db.$queryRawUnsafe('SELECT lastNagDate FROM XpStreakState WHERE id = ? LIMIT 1', row.id) || []
    var naggedToday = !!(nagRow.length && String(nagRow[0].lastNagDate || '') === today)
    if (!answered && !naggedToday) {
      var nagName = 'الطالب'
      try {
        var nr: any = await db.$queryRawUnsafe('SELECT name FROM Student WHERE id = ? LIMIT 1', studentId) || []
        if (nr.length) nagName = String(nr[0].name || nagName).split(' ')[0]
      } catch (eN) {}
      await notifyStudent(studentId, 'xp_streak',
        '⚡ خش حل سؤال التحدي النهاردة — اليوم ' + row.currentDay + ' من ' + XP_STREAK_DAYS + '!',
        'يا ' + nagName + ' — سؤال النهاردة مستنياك! صح = 20 نقطة، وبعد المحاولتين غلط = 5. حلّه دلوقتي وكمّل نقطك في ترتيب جايزة الـ 200 جنيه كاش من مستر شريف 💰'
      )
      await db.$executeRawUnsafe(
        'UPDATE XpStreakState SET lastNagDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
        today, row.id
      )
    }
  } catch (eNag) { /* التذكير تحسين — فشله صامت */ }
  return { row, resetToday }
}

/* ----------------------------- حالة النهاردة (GET) ----------------------------- */

/** حالة تحدي الستريك — من غير الإجابة الصح قبل إقفال اليوم (أمان) */
export async function computeXpStreakState(studentId: string): Promise<any> {
  await ensureXpDailyQuizTables()
  var today = cairoDateKey()
  var { row, resetToday } = await loadState(studentId)
  var answeredToday = !!row.lastAnsweredDate && row.lastAnsweredDate === today

  // محاولات النهاردة
  var todayAttempts: any[] = []
  try {
    todayAttempts = await db.$queryRawUnsafe(
      'SELECT attemptNo, correct, points, choiceIndex FROM XpStreakAttempt WHERE studentId = ? AND dateKey = ? ORDER BY attemptNo',
      studentId, today
    ) || []
  } catch (e) { todayAttempts = [] }
  var attemptsUsed = todayAttempts.length

  // اليوم اللي بيتلعب دلوقتي
  var playedDay = answeredToday
    ? (todayAttempts.length ? Math.min(Math.max(Number(todayAttempts[0].cycleDay) || 1, 1), XP_STREAK_DAYS) : 1)
    : row.currentDay
  var closed = answeredToday
  var qIdx = pickQuestionIndex(today, playedDay)
  var q = XP_STREAK_QUESTIONS[playedDay - 1][qIdx]

  var todayInfo: any = {
    closed,
    cycleDay: playedDay,
    tierLabel: XP_STREAK_TIER_LABELS[playedDay - 1] || ('Day ' + playedDay),
    attemptsUsed,
    pointsRules: { firstTry: XP_STREAK_PTS_FIRST_TRY, secondTry: XP_STREAK_PTS_SECOND_TRY, wrong: XP_STREAK_PTS_WRONG },
  }
  if (closed) {
    // اليوم مقفول — نعرض النتيجة والإجابة الصح (بيتعلم منها — آمن لأن المحاولات خلصت)
    var lastA = todayAttempts.length ? todayAttempts[todayAttempts.length - 1] : null
    var bestAttempt = todayAttempts.find(function (a: any) { return Number(a.correct) === 1 }) || lastA
    todayInfo.question = { index: qIdx, text: String(q.text), options: q.options, correctIndex: Number(q.correct) }
    todayInfo.result = {
      points: bestAttempt ? Number(bestAttempt.points) || 0 : 0,
      correct: !!(lastA && Number(lastA.correct) === 1) || !!(bestAttempt && Number(bestAttempt.correct) === 1),
      myChoice: lastA ? Number(lastA.choiceIndex) : -1,
      attemptNo: todayAttempts.length,
      firstTry: todayAttempts.length ? Number(todayAttempts[0].correct) === 1 : false,
    }
  } else {
    // السؤال من غير الإجابة الصح أبدًا
    todayInfo.question = { index: qIdx, text: String(q.text), options: q.options }
    todayInfo.result = null
  }

  // لوحة الصدارة — أعلى جامعي النقط (طلاب حقيقيين بس)
  var leaderboard: any[] = []
  var myRank = 0
  try {
    var lb: any = await db.$queryRawUnsafe(
      'SELECT st.studentId AS sid, s.name AS name, s.grade AS grade, st.totalPoints AS tp, st.currentDay AS cd FROM XpStreakState st INNER JOIN Student s ON s.id = st.studentId ORDER BY st.totalPoints DESC, st.updatedAt ASC LIMIT 50'
    ) || []
    var all: any = await db.$queryRawUnsafe(
      'SELECT st.studentId AS sid, st.totalPoints AS tp FROM XpStreakState st INNER JOIN Student s ON s.id = st.studentId ORDER BY st.totalPoints DESC'
    ) || []
    var shown = 0
    for (var i = 0; i < all.length; i++) {
      var sid = String(all[i].sid)
      var isMe = sid === String(studentId)
      if (!isMe && shown >= 5) continue
      if (isMe) myRank = i + 1
      if (shown < 5 || isMe) {
        if (shown < 5) {
          leaderboard.push({
            rank: i + 1,
            name: String(lb.find(function (x: any) { return String(x.sid) === sid })?.name || 'طالب'),
            grade: String(lb.find(function (x: any) { return String(x.sid) === sid })?.grade || ''),
            totalPoints: Number(all[i].tp) || 0,
            isMe,
          })
        }
        shown++
      }
    }
    // لو أنا مش في الخمسة أوله — أضف صفّي في الآخر
    if (myRank > 5) {
      var meRow: any = await db.$queryRawUnsafe(
        'SELECT s.name AS name, s.grade AS grade, st.totalPoints AS tp FROM XpStreakState st INNER JOIN Student s ON s.id = st.studentId WHERE st.studentId = ?',
        studentId
      ) || []
      if (meRow.length) {
        leaderboard.push({ rank: myRank, name: String(meRow[0].name), grade: String(meRow[0].grade), totalPoints: Number(meRow[0].tp) || 0, isMe: true })
      }
    }
  } catch (e) {}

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
      resetToday,
    },
    secondsToNext: secondsToCairoMidnight(),
    prize: { text: XP_STREAK_PRIZE, amount: XP_STREAK_PRIZE_AMOUNT },
    days: XP_STREAK_DAYS,
    leaderboard,
    myRank,
  }
}

/* ----------------------------- تسجيل إجابة (POST) ----------------------------- */

/**
 * إجابة سؤال اليوم — المحاولة 1: صح = 20 نقطه وإقفال اليوم / غلط = محاولة تانية
 * المحاولة 2: صح = 10 نقط / غلط = 5 نقط — واليوم بيتقفل على أي حال والستريك بيتقدّم
 */
export async function answerXpStreak(opts: {
  studentId: string; choiceIndex: number
}): Promise<any> {
  await ensureXpDailyQuizTables()
  var today = cairoDateKey()
  var { row } = await loadState(opts.studentId)

  // اليوم مقفول خلاص؟
  if (row.lastAnsweredDate === today) {
    var st = await computeXpStreakState(opts.studentId)
    return { ok: true, dayClosed: true, alreadyAnswered: true, correct: !!(st.today.result && st.today.result.correct), points: st.today.result ? st.today.result.points : 0, message: 'سؤال النهاردة خلص — السؤال الجاي بعد العدّاد ⏳' }
  }

  var playedDay = row.currentDay
  var qIdx = pickQuestionIndex(today, playedDay)
  var q = XP_STREAK_QUESTIONS[playedDay - 1][qIdx]

  // محاولات مستخدمة (حد أقصى 2 — طلب المستر: «بيحاول مرتين»)
  var attempts: any = []
  try {
    attempts = await db.$queryRawUnsafe(
      'SELECT attemptNo, correct FROM XpStreakAttempt WHERE studentId = ? AND dateKey = ? ORDER BY attemptNo',
      opts.studentId, today
    ) || []
  } catch (e) { attempts = [] }
  var attemptsUsed = attempts.length
  if (attemptsUsed >= 2) {
    return { ok: false, error: 'المحاولتين خلصوا النهاردة — السؤال الجاي بكرة ⏳' }
  }
  var attemptNo = attemptsUsed + 1
  var choice = Math.floor(Number(opts.choiceIndex))
  if (isNaN(choice) || choice < 0 || choice >= q.options.length) {
    return { ok: false, error: 'اختيار غير صحيح' }
  }
  var correct = choice === Number(q.correct)

  if (!correct && attemptNo === 1) {
    // غلط أول محاولة — لسه في محاولة تانية (من غير نقاط لسه ومن غير كشف الإجابة)
    try {
      await db.$executeRawUnsafe(
        'INSERT INTO XpStreakAttempt (id, studentId, dateKey, cycleDay, questionId, attemptNo, correct, points, choiceIndex) VALUES (?, ?, ?, ?, ?, 1, 0, 0, ?)',
        newId('xpa'), opts.studentId, today, playedDay, playedDay + ':' + qIdx, choice
      )
    } catch (e) {
      return { ok: false, error: 'تعذر تسجيل المحاولة — جرب تاني' }
    }
    return {
      ok: true, correct: false, canRetry: true, dayClosed: false,
      attemptsUsed: 1, cycleDay: playedDay,
      message: '❌ غلط! عندك محاولة تانية — ركّز كده 💪',
    }
  }

  // إقفال اليوم — صح أول = 20 / صح تاني = 10 / غلط تاني = 5
  var points = correct
    ? (attemptNo === 1 ? XP_STREAK_PTS_FIRST_TRY : XP_STREAK_PTS_SECOND_TRY)
    : XP_STREAK_PTS_WRONG
  try {
    await db.$executeRawUnsafe(
      'INSERT INTO XpStreakAttempt (id, studentId, dateKey, cycleDay, questionId, attemptNo, correct, points, choiceIndex) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      newId('xpa'), opts.studentId, today, playedDay, playedDay + ':' + qIdx, attemptNo, correct ? 1 : 0, points, choice
    )
  } catch (e) {
    return { ok: false, error: 'تعذر تسجيل الإجابة — جرب تاني' }
  }

  // تحديث الحالة — النقط للدورة والإجمالي + تقدم اليوم + إتمام الدورة عند اليوم 10
  var completedCycle = playedDay >= XP_STREAK_DAYS
  var nextDay = completedCycle ? 1 : playedDay + 1
  var bestDay = Math.max(Number(row.bestDay) || 0, playedDay)
  var newCompletedCycles = row.completedCycles + (completedCycle ? 1 : 0)
  var newCyclePoints = completedCycle ? 0 : (row.cyclePoints + points)
  await db.$executeRawUnsafe(
    'UPDATE XpStreakState SET currentDay = ?, cyclePoints = ?, totalPoints = totalPoints + ?, bestDay = ?, completedCycles = ?, lastAnsweredDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
    nextDay, newCyclePoints, points, bestDay, newCompletedCycles, today, row.id
  )

  // النقط هي نفسها الـ XP — رصيد الطالب بيكبر بيوم بيوم
  try {
    await awardXp(opts.studentId, 'xp_streak', points, 'تحدي الستريك اليومي — يوم ' + playedDay + ' من ' + XP_STREAK_DAYS)
  } catch (e) {}

  // الستريك اليومي في البروفايل — نفس منطق التحدي اليومي بالظبط (إقفال اليوم = أول إنجاز في اليوم)
  var streakMsg = ''
  try {
    var profile: any = await getOrCreateProfile(opts.studentId)
    if (profile.lastActiveDate !== today) {
      if (profile.lastActiveDate === cairoYesterday()) {
        var ns = Number(profile.streak) + 1
        await db.$executeRawUnsafe(
          'UPDATE GamifyProfile SET streak = ?, bestStreak = MAX(bestStreak, ?), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?',
          ns, ns, today, opts.studentId
        )
        streakMsg = ns >= 3 ? '🔥 ستريك ' + ns + ' أيام متتالية!' : '🔥 ستريك جديد!'
      } else {
        await db.$executeRawUnsafe(
          'UPDATE GamifyProfile SET streak = 1, bestStreak = MAX(bestStreak, 1), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?',
          today, opts.studentId
        )
        streakMsg = '🔥 ستريك جديد!'
      }
    }
  } catch (e) {}

  // إشعارات النتيجة
  var msg = correct
    ? ('✅ إجابة صحيحة! + ' + points + ' نقطه' + (streakMsg ? ' — ' + streakMsg : ''))
    : ('سؤال اليوم خلص — + ' + points + ' نقطه مشاركة. بكرا سؤال جديد أهجه! 💪')
  try {
    await notifyStudent(opts.studentId, 'xp_streak',
      correct ? ('✅ سؤال اليوم صح! +' + points + ' نقطه — اليوم ' + playedDay + ' من 10') : ('سؤال اليوم: + ' + points + ' نقطه — اليوم ' + playedDay + ' من 10'),
      correct
        ? ('كمّل الستريك يوم بيوم — الدورة كاملة = ترتيب جايزة الـ 200 جنيه من مستر شريف 💰')
        : ('القاعدة: غلط = 5 نقط واليوم بيتقفل — بكرا سؤال جديد وفرصة تتصدر! 💪')
    )
  } catch (e) {}

  // إتمام الدورة (اليوم 10) — إشعار للطالب وولي الأمر + دخول رسمي لترتيب الجايزة
  if (completedCycle) {
    try {
      await awardXp(opts.studentId, 'xp_streak_cycle', 50, 'إتمام دورة الستريك كاملة 10 أيام — ' + today)
    } catch (e) {}
    try {
      await notifyStudent(opts.studentId, 'xp_streak',
        '🎉 كمّلت دورة الستريك كاملة — 10 أيام!',
        'دورة كاملة من غير فوت! +50 XP مكافأة — وإجمالي نقطك ' + (row.totalPoints + points) + ' في ترتيب جايزة الـ 200 جنيه 💰 دورة جديدة هتبدأ بكرة!'
      )
    } catch (e) {}
    try {
      var st2: any = await db.$queryRawUnsafe('SELECT name FROM Student WHERE id = ?', opts.studentId) || []
      var sname = st2 && st2.length ? String(st2[0].name) : 'الطالب'
      await notifyParentsOfGamify({
        studentId: opts.studentId,
        studentName: sname,
        message: '🎉 ' + sname + ' كمّل دورة تحدي الستريك كاملة (10 أيام متتالية) وإجمالي نقطه ' + (row.totalPoints + points) + ' في ترتيب جايزة الـ 200 جنيه من مستر شريف!',
      })
    } catch (e) {}
  }

  return {
    ok: true,
    correct,
    points,
    dayClosed: true,
    completedCycle,
    attemptsUsed: attemptNo,
    cycleDay: playedDay,
    correctIndex: Number(q.correct), // الإجابة الصح بتتكشف بعد إقفال اليوم بس (آمن — المحاولات خلصت)
    message: msg,
  }
}

/* ----------------------------- إحصائيات الشارات ----------------------------- */

/** (ر29) عدد الدورات المكتملة — بديل أيام 10/10 القديمة — شارات 💯 🌟 ⚡ بتقراه */
export async function xpPerfectDays(studentId: string): Promise<number> {
  try {
    var rows: any = await db.$queryRawUnsafe(
      'SELECT completedCycles AS c FROM XpStreakState WHERE studentId = ? LIMIT 1',
      studentId
    ) || []
    return Number(rows[0] && rows[0].c) || 0
  } catch (e) { return 0 }
}
