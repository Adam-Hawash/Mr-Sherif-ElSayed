// ============================================================
// (2026-ر25) تحدي XP اليومي — طلب المستر حرفيًا:
//  «عاوزك تضيف لي تحدي XP عشان بيقول لي ما فيش تحديات — 10 أسئلة زي
//   الستريك اليومي، السؤال الأول يبدأ سؤال سهل مثلا مسألة ضرب، بس كله
//   ماث طبعا، وبعدها الأسئلة تتصعب تدريجيًا، والجائزة تكون 200 جنيه من
//   مستر شريف، وتفتح كل يوم»
//  • 10 أسئلة ماث MCQ كل يوم — الصعوبة بتزيد سؤال بسؤال (سهل → أسطوري)
//  • بتفتح أوتوماتيك كل يوم من غير أي تدخل — سيت مختلف كل يوم
//    (دورة أسبوعية من 7 سيتات × 10 أسئلة = 70 سؤال ماث)
//  • XP متدرج: 10 → 50 حسب صعوبة السؤال + مكافأة إتمام 50 XP ليوم الـ 10/10
//  • الجايزة: 200 جنيه كاش من مستر شريف — اللي يجيب 10/10 بيدخل ترتيب الجايزة
//  • الستريك بيتغذى من التحدي ده برضه (أول إجابة صح في اليوم بتحديثه —
//    نفس منطق التحدي اليومي بالظبط)
//  • الشارات: اليوم المثالي 💯 / نجم التحدي 🌟 / أسطورة الـ XP ⚡ / صائد الـ XP 🪙
//    (بتتزرع ذاتيًا في Badge وبتتفتح بمحرك checkBadges الموجود)
//  • ممنوع الإجابة الصح ترجع للطالب في أي نداء (أمان زي باقي المنصة)
//  • الجداول بتتعمل ذاتيًا (CREATE IF NOT EXISTS) — نفس نمط الشفاء الذاتي
// ============================================================

import { db } from '@/lib/db'
import { awardXp, cairoDateKey, cairoYesterday, getOrCreateProfile } from '@/lib/gamify'
import { notifyStudent } from '@/lib/notify'
import { notifyParentsOfGamify } from '@/lib/parent-notify'

/* ----------------------------- إعدادات التحدي ----------------------------- */

/** XP كل سؤال حسب موقعه (الموقع الأصعب = XP أكتر) — مجموع اليوم = 235 XP */
export var XP_BY_POSITION = [10, 10, 15, 15, 20, 20, 25, 30, 40, 50]

/** مكافأة إتمام التحدي — 10 من 10 صح في نفس اليوم */
export var XP_DAILY_QUIZ_BONUS = 50

/** عدد أسئلة التحدي اليومي */
export var XP_DAILY_QUIZ_TOTAL = 10

/** نص الجايزة — طلب المستر: «الجائزة تكون 200 جنيه من مستر شريف» */
export var XP_DAILY_QUIZ_PRIZE = '💰 جايزة تحدي الـ XP: 200 جنيه كاش من مستر شريف السيد — اللي يجيب 10 من 10 بيدخل ترتيب الجايزة!'

/* ----------------------------- بنك الأسئلة ----------------------------- */
/* 7 سيتات × 10 أسئلة — كل سيت بيشتغل يوم كامل بالتناوب (تفتح كل يوم)
   السؤال الأول دايمًا سهل (مسألة ضرب زي ما المستر طلب) والأسئلة بتتصعب تدريجيًا.
   كل الأسئلة ماث — حساب ذهني / كسور / نسب مئوية / هندسة بسيطة / ذكاء رياضي */

export interface XpQuestion {
  text: string
  options: string[]
  correct: number
}

export interface XpDailySet {
  title: string
  questions: XpQuestion[]
}

export var XP_SETS: XpDailySet[] = [
  {
    title: 'انطلاقة الأسبوع',
    questions: [
      { text: 'احسب: 7 × 8', options: ['48', '54', '56', '64'], correct: 2 },
      { text: 'احسب: 9 × 12', options: ['108', '99', '106', '118'], correct: 0 },
      { text: 'احسب: 15 + 27 − 12', options: ['20', '30', '24', '40'], correct: 1 },
      { text: 'احسب: 144 ÷ 12', options: ['16', '10', '14', '12'], correct: 3 },
      { text: 'لو معاك 60 جنيه وصرفت النصف، فاضل معاك كام؟', options: ['20 جنيه', '15 جنيه', '35 جنيه', '30 جنيه'], correct: 3 },
      { text: 'احسب: 25% من 200', options: ['25', '75', '50', '100'], correct: 2 },
      { text: 'احسب: 3/4 من 80', options: ['40', '60', '50', '70'], correct: 1 },
      { text: 'مربع طول ضلعه 9 سم — احسب محيطه', options: ['27 سم', '81 سم', '36 سم', '45 سم'], correct: 2 },
      { text: 'لو 5 أقلام سعرهم 35 جنيه، يبقى 8 أقلام بنفس السعر بـ كام؟', options: ['48 جنيه', '63 جنيه', '54 جنيه', '56 جنيه'], correct: 3 },
      { text: 'أكمل المتتالية: 2، 6، 12، 20، ...', options: ['26', '28', '30', '32'], correct: 2 },
    ],
  },
  {
    title: 'تحدي الارتفاع',
    questions: [
      { text: 'احسب: 6 × 9', options: ['45', '54', '56', '63'], correct: 1 },
      { text: 'احسب: 8 × 11', options: ['80', '96', '88', '108'], correct: 2 },
      { text: 'احسب: 100 − 36', options: ['64', '54', '66', '74'], correct: 0 },
      { text: 'احسب: 17 × 5', options: ['75', '80', '95', '85'], correct: 3 },
      { text: 'ثلث الرقم 90 كام؟', options: ['20', '30', '25', '45'], correct: 1 },
      { text: 'احسب: 50% من 86', options: ['34', '48', '38', '43'], correct: 3 },
      { text: 'احسب: 2/5 من 45', options: ['9', '15', '18', '27'], correct: 2 },
      { text: 'مستطيل طوله 12 سم وعرضه 7 سم — احسب مساحته', options: ['84 سم²', '74 سم²', '96 سم²', '86 سم²'], correct: 0 },
      { text: 'رقمان متتاليان مجموعهما 47 — إيه هو الأكبر؟', options: ['22', '23', '25', '24'], correct: 3 },
      { text: 'لو 3 كتب بـ 48 جنيه، يبقى 7 كتب بـ كام؟', options: ['96 جنيه', '112 جنيه', '104 جنيه', '120 جنيه'], correct: 1 },
    ],
  },
  {
    title: 'منتصف الطريق',
    questions: [
      { text: 'احسب: 12 × 4', options: ['38', '48', '44', '58'], correct: 1 },
      { text: 'احسب: 7 × 7', options: ['42', '47', '56', '49'], correct: 3 },
      { text: 'احسب: 63 + 28', options: ['81', '91', '89', '101'], correct: 1 },
      { text: 'احسب: 96 ÷ 8', options: ['10', '14', '12', '16'], correct: 2 },
      { text: 'ربع الرقم 120 كام؟', options: ['20', '25', '30', '40'], correct: 2 },
      { text: 'احسب: 10% من 450', options: ['45', '35', '40', '55'], correct: 0 },
      { text: 'احسب: 3/8 من 64', options: ['16', '21', '32', '24'], correct: 3 },
      { text: 'مستطيل طوله 10 سم وعرضه 4 سم — احسب محيطه', options: ['14 سم', '24 سم', '28 سم', '40 سم'], correct: 2 },
      { text: 'احسب: 15% من 200', options: ['20', '30', '25', '35'], correct: 1 },
      { text: 'أكمل المتتالية: 1، 4، 9، 16، ...', options: ['20', '24', '25', '36'], correct: 2 },
    ],
  },
  {
    title: 'تحدي الذكاء',
    questions: [
      { text: 'احسب: 5 × 13', options: ['55', '65', '60', '75'], correct: 1 },
      { text: 'احسب: 11 × 6', options: ['56', '60', '76', '66'], correct: 3 },
      { text: 'احسب: 200 − 145', options: ['45', '55', '65', '75'], correct: 1 },
      { text: 'احسب: 72 ÷ 6', options: ['13', '10', '12', '14'], correct: 2 },
      { text: 'تذكرة الحصة بـ 25 جنيه — لو حجزت 4 تذاكر، هتدفع كام؟', options: ['75 جنيه', '90 جنيه', '125 جنيه', '100 جنيه'], correct: 3 },
      { text: 'احسب: 75% من 80', options: ['40', '50', '60', '70'], correct: 2 },
      { text: 'احسب: 5/8 من 96', options: ['60', '48', '54', '66'], correct: 0 },
      { text: 'مربع طول ضلعه 12 سم — احسب مساحته', options: ['24 سم²', '120 سم²', '144 سم²', '148 سم²'], correct: 2 },
      { text: 'الشكل السداسي المنتظم ليه 6 أضلاع وكل زاوية داخلية فيه 120° — إيه مجموع زواياه؟', options: ['600°', '680°', '720°', '780°'], correct: 2 },
      { text: 'لو 40% من رقم يساوي 36، يبقى الرقم إيه؟', options: ['80', '85', '90', '96'], correct: 2 },
    ],
  },
  {
    title: 'قمة التحدي',
    questions: [
      { text: 'احسب: 9 × 9', options: ['63', '72', '99', '81'], correct: 3 },
      { text: 'احسب: 10 × 14', options: ['104', '114', '140', '410'], correct: 2 },
      { text: 'احسب: 135 + 65', options: ['190', '199', '210', '200'], correct: 3 },
      { text: 'احسب: 108 ÷ 9', options: ['11', '12', '13', '18'], correct: 1 },
      { text: 'احسب: 1.5 × 20', options: ['20', '25', '30', '35'], correct: 2 },
      { text: 'احسب: 20% من 150', options: ['25', '30', '20', '35'], correct: 1 },
      { text: 'احسب: 7/10 من 250', options: ['150', '165', '175', '185'], correct: 2 },
      { text: 'أصغر مضاعف مشترك بين 4 و 6 إيه؟', options: ['6', '12', '18', '24'], correct: 1 },
      { text: 'لو نصف رقم + 8 يساوي 20، يبقى الرقم إيه؟', options: ['20', '22', '24', '28'], correct: 2 },
      { text: 'أكمل المتتالية: 3، 6، 12، 24، ...', options: ['30', '36', '44', '48'], correct: 3 },
    ],
  },
  {
    title: 'تحدي الأبطال',
    questions: [
      { text: 'احسب: 8 × 8', options: ['48', '56', '64', '72'], correct: 2 },
      { text: 'احسب: 6 × 15', options: ['80', '90', '85', '96'], correct: 1 },
      { text: 'احسب: 300 − 178', options: ['112', '132', '122', '128'], correct: 2 },
      { text: 'احسب: 91 ÷ 7', options: ['11', '12', '14', '13'], correct: 3 },
      { text: 'اشتريت حاجة بـ 60 جنيه وبعتها بـ 75 جنيه — ربحك كام؟', options: ['10 جنيه', '15 جنيه', '20 جنيه', '25 جنيه'], correct: 1 },
      { text: 'احسب: 30% من 90', options: ['17', '24', '27', '30'], correct: 2 },
      { text: 'احسب: 2/3 من 87', options: ['29', '58', '48', '66'], correct: 1 },
      { text: 'مثلث متساوي الساقين زاويته الرأسية 40° — قياس كل زاوية من الزاويتين القاعدتين؟', options: ['50°', '60°', '70°', '80°'], correct: 2 },
      { text: 'درجاتك كانت 80 و 90 و 100 — احسب المتوسط', options: ['80', '85', '90', '95'], correct: 2 },
      { text: 'لو 25% من رقم يساوي 18، يبقى الرقم إيه؟', options: ['64', '68', '81', '72'], correct: 3 },
    ],
  },
  {
    title: 'أسطورة الأسبوع',
    questions: [
      { text: 'احسب: 12 × 5', options: ['50', '55', '60', '65'], correct: 2 },
      { text: 'احسب: 7 × 14', options: ['84', '91', '98', '105'], correct: 2 },
      { text: 'احسب: 47 + 58', options: ['95', '104', '115', '105'], correct: 3 },
      { text: 'احسب: 84 ÷ 12', options: ['6', '7', '8', '9'], correct: 1 },
      { text: 'ربع الرقم 200 كام؟', options: ['25', '40', '50', '60'], correct: 2 },
      { text: 'احسب: 60% من 50', options: ['20', '25', '35', '30'], correct: 3 },
      { text: 'احسب: 3/5 من 120', options: ['60', '66', '72', '80'], correct: 2 },
      { text: 'مثلث قاعدته 12 سم وارتفاعه 8 سم — احسب مساحته', options: ['96 سم²', '48 سم²', '40 سم²', '44 سم²'], correct: 1 },
      { text: 'إيه مجموع زوايا الشكل الرباعي؟', options: ['180°', '270°', '360°', '540°'], correct: 2 },
      { text: 'لو 6 عمال بيخلصوا شغل في 10 أيام، يبقى 12 عامل بيخلصوه في كام يوم؟', options: ['4 أيام', '5 أيام', '6 أيام', '8 أيام'], correct: 1 },
    ],
  },
]

/** تاريخ YYYY-MM-DD → رقم يوم مطلق (للتناوب على السيتات) */
function dayNumber(dateKey: string): number {
  try {
    var t = new Date(String(dateKey) + 'T00:00:00Z').getTime()
    if (isNaN(t)) return 0
    return Math.floor(t / 86400000)
  } catch (e) { return 0 }
}

/** سيت النهاردة — سيت مختلف كل يوم (دورة أسبوعية) */
export function todaySetIndex(dateKey?: string): number {
  var dn = dayNumber(dateKey || cairoDateKey())
  var n = XP_SETS.length
  return ((dn % n) + n) % n
}

function newId(): string {
  return 'xpdq' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

/* ----------------------------- الشفاء الذاتي ----------------------------- */

var _tablesReady = false
export async function ensureXpDailyQuizTables(): Promise<void> {
  if (_tablesReady) return
  var DDL = [
    // محاولات تحدي XP — صف واحد لكل (طالب، يوم، سؤال) — بيحدّث مع كل محاولة
    'CREATE TABLE IF NOT EXISTS XpDailyQuizAttempt (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, dateKey TEXT NOT NULL, qIndex INTEGER NOT NULL DEFAULT 0, correct INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, xp REAL NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_xpdq_attempt_unique ON XpDailyQuizAttempt(studentId, dateKey, qIndex)',
    'CREATE INDEX IF NOT EXISTS idx_xpdq_student_date ON XpDailyQuizAttempt(studentId, dateKey)',
  ]
  for (var i = 0; i < DDL.length; i++) {
    try { await db.$executeRawUnsafe(DDL[i]) } catch (e) { console.error('[xp-challenge] DDL fail #' + i, e) }
  }
  _tablesReady = true
}

/* ----------------------------- حالة النهاردة ----------------------------- */

/** حالة تحدي XP للطالب النهاردة — من غير الإجابة الصح أبدًا (أمان) */
export async function computeXpDailyQuizState(studentId: string): Promise<any> {
  await ensureXpDailyQuizTables()
  var today = cairoDateKey()
  var setIndex = todaySetIndex(today)
  var set = XP_SETS[setIndex]
  var total = set.questions.length

  var rows: any = []
  try {
    rows = await db.$queryRawUnsafe(
      'SELECT qIndex, correct, xp FROM XpDailyQuizAttempt WHERE studentId = ? AND dateKey = ?',
      studentId, today
    ) || []
  } catch (e) { rows = [] }

  var byIndex: Record<number, { correct: boolean; xp: number }> = {}
  for (var r of rows) {
    byIndex[Number(r.qIndex)] = { correct: Number(r.correct) === 1, xp: Number(r.xp) || 0 }
  }

  var answeredCount = 0
  var earnedToday = 0
  var nextIndex = -1
  var questions: any[] = []
  for (var i = 0; i < total; i++) {
    var a = byIndex[i]
    var q = set.questions[i]
    if (a && a.correct) {
      answeredCount++
      earnedToday += a.xp
    } else if (nextIndex === -1) {
      nextIndex = i // أول سؤال لسه ما اتحلّش — هو المطلوب دلوقتي (بتتصعب تدريجيًا)
    }
    questions.push({
      index: i,
      text: String(q.text || ''),
      options: Array.isArray(q.options) ? q.options : [],
      xp: XP_BY_POSITION[i] || 10,
      difficulty: i < 2 ? 'easy' : i < 5 ? 'normal' : 'hard',
      correct: !!(a && a.correct),
      xpEarned: a ? a.xp : 0,
      tries: a ? 1 : 0,
    })
  }
  var completed = answeredCount >= total

  // مكافأة الإتمام اتحسبت النهاردة؟ (سجلها في دفتر XP بتاريخ اليوم)
  var bonusPaid = false
  try {
    var bonusRows: any = await db.$queryRawUnsafe(
      "SELECT 1 AS x FROM XpLedger WHERE studentId = ? AND source = 'xp_daily_quiz_bonus' AND note = ? LIMIT 1",
      studentId, today
    ) || []
    bonusPaid = bonusRows.length > 0
  } catch (e) {}

  return {
    ok: true,
    dateKey: today,
    setIndex,
    setTitle: String(set.title || ''),
    prize: XP_DAILY_QUIZ_PRIZE,
    prizeAmount: 200,
    bonusXp: XP_DAILY_QUIZ_BONUS,
    bonusPaid,
    total,
    answeredCount,
    earnedToday,
    completed,
    nextIndex: completed ? -1 : nextIndex,
    questions,
  }
}

/* ----------------------------- تسجيل إجابة ----------------------------- */

/**
 * إجابة سؤال من تحدي XP — صح = XP متدرج + ستريك + مكافأة إتمام عند 10/10
 * غلط = مفيش XP + رسالة تشجيع + يقدر يحاول تاني (زي التحدي اليومي بالظبط)
 */
export async function answerXpDailyQuiz(opts: {
  studentId: string; qIndex: number; choiceIndex: number
}): Promise<any> {
  await ensureXpDailyQuizTables()
  var today = cairoDateKey()
  var setIndex = todaySetIndex(today)
  var set = XP_SETS[setIndex]
  var qi = Math.floor(Number(opts.qIndex))
  if (isNaN(qi) || qi < 0 || qi >= set.questions.length) return { ok: false, error: 'السؤال مش موجود في تحدي النهاردة' }
  var q = set.questions[qi]

  // محاولة سابقة؟ لو متكافأ عليها قبل كده → قفل
  var prev: any = []
  try {
    prev = await db.$queryRawUnsafe(
      'SELECT * FROM XpDailyQuizAttempt WHERE studentId = ? AND dateKey = ? AND qIndex = ?',
      opts.studentId, today, qi
    ) || []
  } catch (e) { prev = [] }
  if (prev && prev.length && Number(prev[0].correct) === 1) {
    return { ok: true, correct: true, alreadyRewarded: true, xpEarned: Number(prev[0].xp) || 0, message: 'اتكافأت على السؤال ده قبل كده ✅' }
  }

  var correct = Math.floor(Number(opts.choiceIndex)) === Number(q.correct)
  var xpEarned = correct ? (XP_BY_POSITION[qi] || 10) : 0

  if (prev && prev.length) {
    await db.$executeRawUnsafe(
      'UPDATE XpDailyQuizAttempt SET correct = ?, tries = tries + 1, xp = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      correct ? 1 : 0, xpEarned, String(prev[0].id)
    )
  } else {
    await db.$executeRawUnsafe(
      'INSERT INTO XpDailyQuizAttempt (id, studentId, dateKey, qIndex, correct, tries, xp) VALUES (?, ?, ?, ?, ?, 1, ?)',
      newId(), opts.studentId, today, qi, correct ? 1 : 0, xpEarned
    )
  }

  if (correct && xpEarned > 0) {
    await awardXp(opts.studentId, 'xp_daily_quiz', xpEarned, 'تحدي XP اليومي — سؤال ' + (qi + 1) + ' من ' + set.questions.length)
  }

  // الستريك — أول إجابة صح في اليوم بتحدّثه (نفس منطق التحدي اليومي بالظبط)
  var profile: any = await getOrCreateProfile(opts.studentId)
  var streakMsg = ''
  if (correct) {
    if (profile.lastActiveDate === today) {
      // كمل — مفيش تغيير
    } else if (profile.lastActiveDate === cairoYesterday()) {
      var ns = Number(profile.streak) + 1
      await db.$executeRawUnsafe(
        'UPDATE GamifyProfile SET streak = ?, bestStreak = MAX(bestStreak, ?), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?',
        ns, ns, today, opts.studentId
      )
      streakMsg = ns >= 3 ? '🔥 ستريك ' + ns + ' أيام متتالية — كمّل!' : '🔥 بدأت ستريك جديد!'
    } else {
      await db.$executeRawUnsafe(
        'UPDATE GamifyProfile SET streak = 1, bestStreak = MAX(bestStreak, 1), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?',
        today, opts.studentId
      )
      streakMsg = '🔥 بدأت ستريك جديد!'
    }
  }

  // اكتمل التحدي؟ → مكافأة إتمام + دخول ترتيب جايزة الـ 200 جنيه (مرة واحدة في اليوم)
  var completedNow = false
  var bonusEarned = 0
  if (correct) {
    var cnt: any = await db.$queryRawUnsafe(
      'SELECT COUNT(*) AS c FROM XpDailyQuizAttempt WHERE studentId = ? AND dateKey = ? AND correct = 1 AND qIndex < 90',
      opts.studentId, today
    ) || []
    var solved = Number(cnt[0] && cnt[0].c) || 0
    if (solved >= set.questions.length) {
      completedNow = true
      var alreadyBonus: any = []
      try {
        alreadyBonus = await db.$queryRawUnsafe(
          "SELECT 1 AS x FROM XpLedger WHERE studentId = ? AND source = 'xp_daily_quiz_bonus' AND note = ? LIMIT 1",
          opts.studentId, today
        ) || []
      } catch (e) {}
      if (!alreadyBonus.length) {
        bonusEarned = XP_DAILY_QUIZ_BONUS
        await awardXp(opts.studentId, 'xp_daily_quiz_bonus', XP_DAILY_QUIZ_BONUS, 'إتمام تحدي XP كامل 10/10 — ' + today)
        try {
          await notifyStudent(
            opts.studentId, 'xp_daily_quiz',
            '🎉 خلّصت تحدي XP اليوم — 10 من 10!',
            'التحدي كامل صح! +50 XP مكافأة إتمام — ودخلت ترتيب جايزة الـ 200 جنيه من مستر شريف 💰'
          )
        } catch (e) {}
        try {
          var st: any = await db.$queryRawUnsafe('SELECT name FROM Student WHERE id = ?', opts.studentId) || []
          var sname = st && st.length ? String(st[0].name) : 'الطالب'
          await notifyParentsOfGamify({
            studentId: opts.studentId,
            studentName: sname,
            message: '🎉 ' + sname + ' خلّص تحدي XP النهاردة 10/10 صح ودخل ترتيب جايزة الـ 200 جنيه من مستر شريف!',
          })
        } catch (e) {}
      }
    }
  }

  return {
    ok: true,
    correct,
    xpEarned,
    bonusEarned,
    completedNow,
    message: correct
      ? ('✅ إجابة صحيحة! كسبت ' + xpEarned + ' XP' + (streakMsg ? ' — ' + streakMsg : ''))
      : '❌ إجابة غير صحيحة — جرب تاني، مفيش حاجة بتضيع منك! 💪',
  }
}

/* ----------------------------- إحصائيات الشارات ----------------------------- */

/** عدد الأيام اللي الطالب جاب فيها 10/10 في تحدي XP (لشارة اليوم المثالي وورثتها) */
export async function xpPerfectDays(studentId: string): Promise<number> {
  try {
    var rows: any = await db.$queryRawUnsafe(
      "SELECT COUNT(*) AS c FROM (SELECT dateKey FROM XpDailyQuizAttempt WHERE studentId = ? AND correct = 1 AND qIndex < 90 GROUP BY dateKey HAVING COUNT(*) >= 10)",
      studentId
    ) || []
    return Number(rows[0] && rows[0].c) || 0
  } catch (e) { return 0 }
}
