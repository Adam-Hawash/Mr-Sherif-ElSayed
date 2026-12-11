// ============================================================
// (2026-غ1) نظام التحفيز الكامل — Gamification Ecosystem
// طلب المستر حرفيًا:
//  «عايز تحدي يومي + ستريك + صندوق كنز + شارات + توقع + ترتيب XP منفصل»
//  • التحدي اليومي: سلسلة أسئلة مقسّمة على أيام (7/10 يوم) لكل صف
//    — (ت1) المستر بيقدر يحدد تاريخ كل يوم بإيده (الجدولة اليدوية) —
//      ولو مفيش تواريخ بيشتغل التتابع القديم (يوم ورا يوم)
//    — الطالب لو فات يوم كامل من غير ما يحل خلال 24 ساعة → الستريك بيصفّر
//      ويرجع يبدأ من اليوم الأول تاني (إلا لو معاه درع حماية من صندوق الكنز)
//  • صندوق الكنز: كل 24 ساعة يفتحه، جوايه XP / درع ستريك / هالات نادرة
//    — جايزة 60 XP **نادرة** لأن أسئلة المستر مش بتعدّي 60 درجة
//  • الشارات: الصاروخ / الثابت / ساحر الرياضيات / جامع الكنوز / بطل التحدي
//    (محذوف نهائيًا: المقامر الشجاع — طلب المستر يشيله)
//  • توقع XP (اسم القسم بقى «ضاعف نقاطك» في الواجهة — ت7 بطلب المستر):
//    الطالب يتوقع عدد الإجابات الصحيحة قبل واجب أو امتحان
//  • لوحة الترتيب: لوحة النقاط الدراسية (PointsLedger) منفصلة تمامًا عن
//    لوحة XP (GamifyProfile) — وطلب المستر: تصفير لوحة الترتيب **حاليًا**
//    وبعدها ترجع تشتغل عادي من الصفر
// ملاحظة مهمة: كل الجداول دي بتتعمل ذاتيًا (CREATE IF NOT EXISTS) — نفس
// نمط الشفاء الذاتي بتاع المنصة، أي نشر جديد بيشتغل من غير migration.
// ============================================================

import { db } from '@/lib/db'
import { notifyStudent } from '@/lib/notify'

/* ----------------------------- أدوات الوقت ----------------------------- */

/** تاريخ القاهرة YYYY-MM-DD — نافذة اليوم بتحسب بتوقيت مصر */
export function cairoDateKey(d?: Date): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(d || new Date())
  } catch (e) { return new Date().toISOString().slice(0, 10) }
}

/** الساعة الحالية بتوقيت القاهرة (0-23) + الدقايق */
export function cairoClock(): { hour: number; minute: number } {
  try {
    var parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(new Date())
    var hour = 0, minute = 0
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].type === 'hour') hour = parseInt(parts[i].value, 10) || 0
      if (parts[i].type === 'minute') minute = parseInt(parts[i].value, 10) || 0
    }
    return { hour: hour === 24 ? 0 : hour, minute }
  } catch (e) {
    var now = new Date()
    return { hour: now.getUTCHours(), minute: now.getUTCMinutes() }
  }
}

/** مليم ثانية لحد منتصف الليل بتوقيت القاهرة — نافذة اليوم */
export function msUntilCairoMidnight(): number {
  try {
    var nowParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date())
    var midnight = new Date(nowParts + 'T00:00:00+02:00')
    midnight.setDate(midnight.getDate() + 1)
    return Math.max(0, midnight.getTime() - Date.now())
  } catch (e) {
    return 6 * 3600 * 1000
  }
}

/** فرق الأيام بين تاريخين YYYY-MM-DD */
function daysBetween(a: string, b: string): number {
  try {
    var da = new Date(a + 'T00:00:00Z').getTime()
    var dbb = new Date(b + 'T00:00:00Z').getTime()
    return Math.round((dbb - da) / 86400000)
  } catch (e) { return 0 }
}

/** أمس بتوقيت القاهرة — (ر25) بقى exported عشان تحدي XP اليومي بيستخدمه للستريك */
export function cairoYesterday(): string {
  var d = new Date()
  d.setDate(d.getDate() - 1)
  return cairoDateKey(d)
}

/** تحويل قيمة DATETIME (Prisma بيرجع Date object أحيانًا وSQLite بيرجع نص) لملي ثانية UTC */
function tsToMs(v: any): number {
  if (!v) return NaN
  if (v instanceof Date) return v.getTime()
  var s = String(v).trim()
  // SQLite CURRENT_TIMESTAMP بصيغة 'YYYY-MM-DD HH:MM:SS' — دي UTC
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) {
    var t = new Date(s.replace(' ', 'T') + 'Z').getTime()
    return isNaN(t) ? NaN : t
  }
  var t2 = new Date(s).getTime()
  return isNaN(t2) ? NaN : t2
}

function id(): string {
  return 'gm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

/* ----------------------------- الشفاء الذاتي ----------------------------- */

var _tablesReady = false
export async function ensureGamifyTables(): Promise<void> {
  if (_tablesReady) return
  var DDL = [
    // ملف الطالب — XP + ستريك + دروع + هالات
    'CREATE TABLE IF NOT EXISTS GamifyProfile (studentId TEXT PRIMARY KEY, grade TEXT NOT NULL DEFAULT "", xp REAL NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, bestStreak INTEGER NOT NULL DEFAULT 0, lastActiveDate TEXT NOT NULL DEFAULT "", epoch INTEGER NOT NULL DEFAULT 0, shield INTEGER NOT NULL DEFAULT 0, cosmetics TEXT NOT NULL DEFAULT "[]", openedBoxAt DATETIME, lastNagDate TEXT NOT NULL DEFAULT "", lastParentNagDate TEXT NOT NULL DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    // سلسلة التحدي — لكل صف سلسلة نشطة بأيام
    'CREATE TABLE IF NOT EXISTS ChallengeSeries (id TEXT PRIMARY KEY, grade TEXT NOT NULL, title TEXT NOT NULL, totalDays INTEGER NOT NULL DEFAULT 7, prize TEXT NOT NULL DEFAULT "", active INTEGER NOT NULL DEFAULT 0, publishedAt DATETIME, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    // أسئلة التحدي — كل سؤال على يوم محدد
    'CREATE TABLE IF NOT EXISTS ChallengeQuestion (id TEXT PRIMARY KEY, seriesId TEXT NOT NULL, dayNumber INTEGER NOT NULL DEFAULT 1, orderInDay INTEGER NOT NULL DEFAULT 1, text TEXT NOT NULL, options TEXT NOT NULL DEFAULT "[]", correctIndex INTEGER NOT NULL DEFAULT -1, correctText TEXT NOT NULL DEFAULT "", xpReward REAL NOT NULL DEFAULT 20, difficulty TEXT NOT NULL DEFAULT "normal", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    // محاولات الطالب — صف واحد لكل (طالب, سؤال, حقبة) — الحقبة بتزيد لما السلسلة تعاد من الأول
    'CREATE TABLE IF NOT EXISTS GamifyAttempt (id TEXT PRIMARY KEY, seriesId TEXT NOT NULL, studentId TEXT NOT NULL, questionId TEXT NOT NULL, dayNumber INTEGER NOT NULL DEFAULT 1, epoch INTEGER NOT NULL DEFAULT 0, correct INTEGER NOT NULL DEFAULT 0, rewarded INTEGER NOT NULL DEFAULT 0, xp REAL NOT NULL DEFAULT 0, dateKey TEXT NOT NULL DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_attempt_unique ON GamifyAttempt(seriesId, studentId, questionId, epoch)',
    // الشارات — قابلة للتعديل من الأدمن (إضافة/حذف/تعديل النص)
    'CREATE TABLE IF NOT EXISTS Badge (id TEXT PRIMARY KEY, name TEXT NOT NULL, desc TEXT NOT NULL DEFAULT "", icon TEXT NOT NULL DEFAULT "🏅", rarity TEXT NOT NULL DEFAULT "common", conditionType TEXT NOT NULL DEFAULT "streak_days", threshold REAL NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    'CREATE TABLE IF NOT EXISTS StudentBadge (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, badgeId TEXT NOT NULL, unlockedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(studentId, badgeId))',
    // سجل فتح صندوق الكنز
    'CREATE TABLE IF NOT EXISTS MysteryBoxLog (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, rewardType TEXT NOT NULL, rewardValue REAL NOT NULL DEFAULT 0, rewardLabel TEXT NOT NULL DEFAULT "", rarity TEXT NOT NULL DEFAULT "common", openedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    // دفتر XP — مصدر كل نقطة (تحدي/صندوق/رهان/شارة)
    'CREATE TABLE IF NOT EXISTS XpLedger (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, source TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    'CREATE INDEX IF NOT EXISTS idx_xp_ledger_student ON XpLedger(studentId, createdAt)',
    // رهانات XP — الطالب يتنبأ بعدد الإجابات الصحيحة قبل الامتحان **أو الواجب**
    // (ج2: «المراهنات تبقى على الواجبات والامتحانات، تبقى على الاثنين»)
    // (وN8) قواعد سؤال اليوم بطلب المستر: الصح = 20 XP، الغلط = 5 XP تهدئة،
    //   وكل سؤال له محاولتين بس — بعد تاني غلط السؤال يتقفل بيومه
    'CREATE TABLE IF NOT EXISTS XpBet (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, examId TEXT NOT NULL, examTitle TEXT NOT NULL DEFAULT "", stake REAL NOT NULL DEFAULT 0, prediction REAL NOT NULL DEFAULT 0, totalQuestions INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT "locked", payout REAL NOT NULL DEFAULT 0, actual REAL, settledAt DATETIME, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    // (ج2) عمود نوع الهدف — exam أو homework — عمود متسامح للداتا القديمة (كلها امتحانات)
    // + جدول إخفاء إشعار السؤال بالـ X — «لما بدوس على الـ X ما بتبقاش موجودة»
    'CREATE TABLE IF NOT EXISTS GamifyPopupDismissal (studentId TEXT NOT NULL, seriesId TEXT NOT NULL, day INTEGER NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(studentId, seriesId, day))',
    // علامة تصفير لوحة الترتيب الدراسية — طلب المستر «تمسح حاليًا وبعدها تشتغل عادي»
    'CREATE TABLE IF NOT EXISTS LeaderboardReset (id TEXT PRIMARY KEY, resetAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    // (ر24) تحدي نقاط الـXP — طلب المستر: «التحدي بتاع نقاط الاكس بي — الجايزة
    //   200 جنيه من مستر شريف» — صف واحد بس (id='main'): الجايزة بالجنيه +
    //   هدف XP اختياري + تاريخ قفل اختياري + تشغيل/إيقاف
    'CREATE TABLE IF NOT EXISTS XpChallenge (id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT "تحدي نقاط الـXP", prize REAL NOT NULL DEFAULT 200, prizeNote TEXT NOT NULL DEFAULT "جنيه كاش من مستر شريف السيد 💰", targetXp INTEGER NOT NULL DEFAULT 500, endsAt TEXT NOT NULL DEFAULT "", active INTEGER NOT NULL DEFAULT 1, winnerStudentId TEXT NOT NULL DEFAULT "", winnerName TEXT NOT NULL DEFAULT "", crownedAt DATETIME, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  ]
  for (var i = 0; i < DDL.length; i++) {
    try { await db.$executeRawUnsafe(DDL[i]) } catch (e) { console.error('[gamify] DDL fail #' + i, e) }
  }
  // (ج2) عمود targetType للرهانات القديمة — كلها كانت امتحانات
  try { await db.$executeRawUnsafe("ALTER TABLE XpBet ADD COLUMN targetType TEXT NOT NULL DEFAULT 'exam'") } catch (e) { /* موجود أصلًا */ }
  // (ت1) أيام المستر اليدوية — المستر بيحدد تاريخ كل يوم بإيده (طلب المستر:
  //   «عاوز احدد الايام بايدي الايام بتاعتي بايدي») — JSON {"1":"2026-10-25",...}
  try { await db.$executeRawUnsafe("ALTER TABLE ChallengeSeries ADD COLUMN dayDates TEXT NOT NULL DEFAULT ''") } catch (e) { /* موجود أصلًا */ }
  // (وN8) محاولات السؤال + نقاط التهدئة — أعمدة متسامحة مع أي قاعدة قديمة
  try { await db.$executeRawUnsafe('ALTER TABLE GamifyAttempt ADD COLUMN attemptCount INTEGER NOT NULL DEFAULT 0') } catch (e) { /* موجود أصلًا */ }
  try { await db.$executeRawUnsafe('ALTER TABLE GamifyAttempt ADD COLUMN consoled INTEGER NOT NULL DEFAULT 0') } catch (e) { /* موجود أصلًا */ }
  _tablesReady = true
  try { await seedDefaultBadges() } catch (e) {}
}

/* ----------------------------- الشارات الافتراضية ----------------------------- */
/* المقامر الشجاع **محذوف نهائيًا** بطلب المستر — بدلها بالشارات دي */

var DEFAULT_BADGES = [
  { id: 'badge_rocket', name: 'الصاروخ 🚀', desc: 'سلّمت واجب بدرجة 70%+ خلال أول 24 ساعة من نزوله — شرطك: تسليم سريع ودرجة عالية في نفس اليوم!', icon: '🚀', rarity: 'common', conditionType: 'homework_speed', threshold: 24, sort: 1 },
  { id: 'badge_consistent', name: 'الثابت 🔥', desc: 'حلّيت تحدي اليوم 7 أيام ورا بعض من غير ما تفوّت يوم مجدول — شرطك: ستريك 7 أيام كاملة!', icon: '🔥', rarity: 'rare', conditionType: 'streak_days', threshold: 7, sort: 2 },
  { id: 'badge_wizard', name: 'ساحر الرياضيات 🧙', desc: 'دقتك في تحدي اليوم وصلت 90%+ على 15 محاولة على الأقل — شرطك: 90% دقة أو أكتر، 15 محاولة فأكثر!', icon: '🧙', rarity: 'legendary', conditionType: 'accuracy', threshold: 90, sort: 3 },
  { id: 'badge_collector', name: 'جامع الكنوز 💎', desc: 'جمعت 500 XP من تحدي اليوم وصندوق الكنز والتوقعات — شرطك: رصيدك يوصل 500 XP!', icon: '💎', rarity: 'rare', conditionType: 'xp_total', threshold: 500, sort: 4 },
  { id: 'badge_champion', name: 'بطل التحدي 🏆', desc: 'خلّصت 10 أيام تحدي كاملة من أول يوم لآخر يوم — شرطك: تكمّل 10 أيام تحدي (rewarded)!', icon: '🏆', rarity: 'legendary', conditionType: 'challenge_days', threshold: 10, sort: 5 },
  /* (ر23) شارات المتجر — بتتشرى بالـ XP (طلب المستر: «شارات نشتريها») — الـ threshold هو السعر */
  { id: 'badge_shop_star', name: 'نجمة المتألق ⭐', desc: 'شارة تتجمل بيها حوالين اسمك — بتتشرى من متجر الشارات برصيد الـ XP اللي كسبته من التحدي اليومي.', icon: '⭐', rarity: 'common', conditionType: 'purchase', threshold: 150, sort: 6 },
  { id: 'badge_shop_crown', name: 'تاج الملوك 👑', desc: 'تاج فخم لمتصفحين لوحة الشرف — شرطه الوحيد رصيدك يوصل للسعر.', icon: '👑', rarity: 'rare', conditionType: 'purchase', threshold: 400, sort: 7 },
  { id: 'badge_shop_diamond', name: 'ألماسة النخبة 💠', desc: 'أندر شارة في المتجر — للطلاب اللي جابوا XP كتير من التحدي اليومي وستريك طويل.', icon: '💠', rarity: 'legendary', conditionType: 'purchase', threshold: 900, sort: 8 },
  // ===== (ر29) شارات تحدي الستريك اليومي — طلب المستر: «تعمل لي شوية شارات مثلا حلوة» —
  //  دورات كاملة (10 أيام متتالية من غير فوت) في سؤال اليوم بالإنجليزي (src/lib/xp-daily-quiz.ts)
  { id: 'badge_perfect_day', name: 'اليوم المثالي 💯', desc: 'كمّلت دورة كاملة في تحدي الستريك — 10 أيام متتالية سؤال إنجليزي كل يوم من غير ما تفوّت يوم!', icon: '💯', rarity: 'common', conditionType: 'xp_perfect_days', threshold: 1, sort: 9 },
  { id: 'badge_rhythm_star', name: 'نجم التحدي 🌟', desc: '3 دورات كاملة في تحدي الستريك — استمرارية دي بتخليك نجم غرفة التحدي!', icon: '🌟', rarity: 'rare', conditionType: 'xp_perfect_days', threshold: 3, sort: 10 },
  { id: 'badge_xp_legend', name: 'أسطورة الـ XP ⚡', desc: '10 دورات كاملة في تحدي الستريك — المجموع ده معناه إنك أسطورة رسمية! 👑', icon: '⚡', rarity: 'legendary', conditionType: 'xp_perfect_days', threshold: 10, sort: 11 },
  { id: 'badge_hunter', name: 'صائد الـ XP 🪙', desc: 'رصيدك وصل 1000 XP من التحديات والصندوق والتوقعات — أعلى مستويات الصيادة!', icon: '🪙', rarity: 'rare', conditionType: 'xp_total', threshold: 1000, sort: 12 },
  // ===== (وN12) دفعة شارات جديدة — طلب المستر: «والشارات عاوزك تضيف لي
  //  شوية شارات زي ما قلت لك» — كلها مقروءة من إنجازات حقيقية في المنصة:
  { id: 'badge_first_step', name: 'أول خطوة 🌱', desc: 'جاوبت صح على أول سؤال تحدي إنجليزي — رحلتك في تحدي الستريك بدأت رسميًا!', icon: '🌱', rarity: 'common', conditionType: 'xp_streak_correct', threshold: 1, sort: 13 },
  { id: 'badge_flame3', name: 'شعلة 3 أيام 🔥', desc: 'وصلت لليوم 3 في تحدي الستريك من غير فوت — الستريك بتاعك ولّع!', icon: '🔥', rarity: 'common', conditionType: 'xp_streak_best_day', threshold: 3, sort: 14 },
  { id: 'badge_flame7', name: 'صاعق 7 أيام ⚡', desc: 'وصلت لليوم 7 في تحدي الستريك — استمرارية ملحمية قبل خط النهاية!', icon: '⚡', rarity: 'rare', conditionType: 'xp_streak_best_day', threshold: 7, sort: 15 },
  { id: 'badge_sniper', name: 'قنّاص التوقعات 🎯', desc: 'أول توقع مظبوط بالحرف في «ضاعف نقاطك» — ضعفت نقاطك بعين مجتهدة!', icon: '🎯', rarity: 'rare', conditionType: 'bets_won', threshold: 1, sort: 16 },
  { id: 'badge_sniper5', name: 'خمس أصابع 🖐️', desc: '5 توقعات مظبوطة في تحدي التوقعات — بصيرة دي نادرة!', icon: '🖐️', rarity: 'legendary', conditionType: 'bets_won', threshold: 5, sort: 17 },
  { id: 'badge_treasure', name: 'فتّاح الكنوز 🗝️', desc: 'فتحت أول صندوق كنز في غرفة التحدي — الحظ والجرأة بيتجمعوا عندك!', icon: '🗝️', rarity: 'common', conditionType: 'mystery_box', threshold: 1, sort: 18 },
  { id: 'badge_homework10', name: 'مجتهد الواجبات 📚', desc: 'سلّمت 10 واجبات كاملة — انتظام دي أساس أي نجاح!', icon: '📚', rarity: 'rare', conditionType: 'homework_done', threshold: 10, sort: 19 },
  { id: 'badge_exam_launch', name: 'منطلق الامتحانات 🚀', desc: 'حللت أول امتحان على المنصة — انطلقت رسميًا في سباق الامتحانات!', icon: '🚀', rarity: 'common', conditionType: 'exams_done', threshold: 1, sort: 20 },
]

/** زرع الشارات الافتراضية لو مش موجودة + تنظيف المقامر الشجاع لو موجود من قديم */
export async function seedDefaultBadges(): Promise<void> {
  try {
    await db.$executeRawUnsafe("DELETE FROM Badge WHERE name LIKE '%المقامر%'")
  } catch (e) {}
  for (var i = 0; i < DEFAULT_BADGES.length; i++) {
    var b = DEFAULT_BADGES[i]
    try {
      var exists: any = await db.$queryRawUnsafe('SELECT id, desc FROM Badge WHERE id = ?', b.id)
      if (!exists || exists.length === 0) {
        await db.$executeRawUnsafe(
          'INSERT INTO Badge (id, name, desc, icon, rarity, conditionType, threshold, active, sort) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)',
          b.id, b.name, b.desc, b.icon, b.rarity, b.conditionType, b.threshold, b.sort
        )
      } else if (!String(exists[0].desc || '').trim()) {
        /* (ت3) شارة موجودة من غير وصف — نكتب لها الشرط الواضح */
        await db.$executeRawUnsafe('UPDATE Badge SET desc = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?', b.desc, b.id)
      }
    } catch (e) { console.error('[gamify] seed badge fail', b.id, e) }
  }
  /* (ر29) شارات الستريك بتتزامن إجباريًا مع الكود — أوصاف وشروط «الدورات الكاملة»
     الجديدة لازم توصل للداتابيز حتى لو الشارات موجودة من ر25 (شرط 10/10 القديم) */
  for (var j = 0; j < DEFAULT_BADGES.length; j++) {
    var sb = DEFAULT_BADGES[j]
    if (sb.conditionType !== 'xp_perfect_days') continue
    try {
      await db.$executeRawUnsafe(
        'UPDATE Badge SET name = ?, desc = ?, icon = ?, threshold = ?, sort = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
        sb.name, sb.desc, sb.icon, sb.threshold, sb.sort, sb.id
      )
    } catch (e) { console.error('[gamify] streak badge sync fail', sb.id, e) }
  }
}

/* ----------------------------- ملف الطالب ----------------------------- */

export interface GamifyProfileRow {
  studentId: string; grade: string; xp: number; streak: number; bestStreak: number
  lastActiveDate: string; epoch: number; shield: number; cosmetics: string
  openedBoxAt: string | null; lastNagDate: string; lastParentNagDate: string
}

export async function getOrCreateProfile(studentId: string, grade?: string): Promise<GamifyProfileRow> {
  await ensureGamifyTables()
  try {
    var rows: any = await db.$queryRawUnsafe('SELECT * FROM GamifyProfile WHERE studentId = ?', studentId)
    if (rows && rows.length) return rows[0] as GamifyProfileRow
  } catch (e) {}
  try {
    await db.$executeRawUnsafe(
      'INSERT INTO GamifyProfile (studentId, grade) VALUES (?, ?)',
      studentId, String(grade || '')
    )
  } catch (e) {}
  var created: any = await db.$queryRawUnsafe('SELECT * FROM GamifyProfile WHERE studentId = ?', studentId)
  return (created && created[0]) as GamifyProfileRow
}

/* (وN12) رصيد واحد حاكم — علاج لخبطة المستر الحرفية:
   «مرة يقول لي أنت معاك 10 نقاط وهو مكتوب 65 نقطة، في لخبطة كبيرة»
   السبب: كل شاشة بتقرا الرصيد من مصدر مختلف (كاش GamifyProfile /
   دفتر XpLedger / نقاط الستريك). المصدر الحاكم بقى **دفتر XpLedger**
   (كل نقطة في المنصة بتتكتب فيه من awardXp) — وبنصلّح كاش الملف
   لو اتخلف عن الدفتر (تصليح ذاتي اتجاه واحد) فكل الشاشات بتعرض
   نفس الرقم بالحرف: النافبار + غرفة التحدي + توقعاتك + بطاقة الجايزة */
export async function syncStudentXpBalance(studentId: string): Promise<number> {
  await ensureGamifyTables()
  var ledgerSum = 0
  try {
    var led: any = await db.$queryRawUnsafe(
      'SELECT COALESCE(SUM(amount), 0) AS s FROM XpLedger WHERE studentId = ?', studentId
    ) || []
    ledgerSum = Math.round(Number(led[0] && led[0].s) || 0)
  } catch (e) { ledgerSum = -1 }
  if (ledgerSum < 0) {
    // الدفتر ناقص/فاشل — نرجّع كاش الملف زي ما هو (مفيش تصليح ممكن)
    try {
      var p0: any = await db.$queryRawUnsafe('SELECT xp FROM GamifyProfile WHERE studentId = ? LIMIT 1', studentId) || []
      return Math.round(Number(p0[0] && p0[0].xp) || 0)
    } catch (e2) { return 0 }
  }
  try {
    var p: any = await db.$queryRawUnsafe('SELECT xp FROM GamifyProfile WHERE studentId = ? LIMIT 1', studentId) || []
    var cached = Math.round(Number(p[0] && p[0].xp) || 0)
    if (cached !== ledgerSum) {
      // الكاش متخلف عن الدفتر — تصليح فوري (نفس عملية awardXp بيكتب الاتنين،
      // الفرق ده بقايا داتا قديمة من قبل ما الكتابتين يبقوا متسامحين لوحدهم)
      await getOrCreateProfile(studentId)
      await db.$executeRawUnsafe(
        'UPDATE GamifyProfile SET xp = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?',
        ledgerSum, studentId
      )
      console.log('[gamify] XP balance repaired for ' + studentId + ': cached ' + cached + ' → ledger ' + ledgerSum)
    }
  } catch (e) { /* التصليح تحسين — فشله صامت */ }
  return ledgerSum
}

/** إضافة/خصم XP + كتابتها في الدفتر */
export async function awardXp(studentId: string, source: string, amount: number, note?: string): Promise<void> {
  await ensureGamifyTables()
  /* (وN12) درس اللوحة الفاضية والناس كتير حلت: الكتابتين كانوا في try واحد —
     أي فشل في دفتر XpLedger (شكل قديم/جدول ناقص) كان بيفشّل تحديث رصيد
     GamifyProfile كمان → الطالب بيحل ونقطه عمرها ما بتظهر في أي لوحة.
     بقت كل كتابة متسامحة لوحدها + إصلاح شكل الدفتر ذاتيًا */
  try {
    await db.$executeRawUnsafe(
      'INSERT INTO XpLedger (id, studentId, source, amount, note) VALUES (?, ?, ?, ?, ?)',
      id(), studentId, source, amount, String(note || '').slice(0, 200)
    )
  } catch (e) {
    console.error('[gamify] XpLedger insert fail (healing):', e)
    try { await ensureXpLedgerShape() } catch (eH) {}
    try {
      await db.$executeRawUnsafe(
        'INSERT INTO XpLedger (id, studentId, source, amount, note) VALUES (?, ?, ?, ?, ?)',
        id(), studentId, source, amount, String(note || '').slice(0, 200)
      )
    } catch (e2) {}
  }
  try {
    /* (وN12) UPSERT — الطالب اللي بيحل التحدي الجديد قبل ما يمس أي حاجة
       في النظام القديم عمره ما كان بيتعمل ليه صف GamifyProfile، فالـ UPDATE
       بيتأثر بـ 0 صفوف ونقطه بتضيع من رصيده (واللوحة) — بنتأكد إن الصف موجود الأول */
    await getOrCreateProfile(studentId)
    await db.$executeRawUnsafe(
      'UPDATE GamifyProfile SET xp = xp + ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?',
      amount, studentId
    )
  } catch (e) { console.error('[gamify] GamifyProfile xp update fail (ignored):', e) }
}

/* (وN12) شفاء شكل دفتر XP — لو الجدول القديم شكله مختلف الـ INSERT بيفشل
   بصمت والأرصدة كلها بتقف — نفس درس Notification (و97) بالحرف.
   الدفتر سجل فقط — أعادته بيخسرش أي رصيد (الأرصدة في GamifyProfile وXpStreakState) */
var _xpLedgerHealed = false
export async function ensureXpLedgerShape(force?: boolean): Promise<void> {
  if (_xpLedgerHealed && !force) return
  try {
    var cols: any = await db.$queryRawUnsafe('PRAGMA table_info(XpLedger)')
    var names: string[] = (cols || []).map(function (c: any) { return String(c && c.name || '').toLowerCase() })
    var need = ['id', 'studentid', 'source', 'amount', 'note', 'createdat']
    if (names.length > 0 && !need.every(function (n) { return names.indexOf(n) !== -1 })) {
      console.warn('[gamify] XpLedger shape mismatch — rebuilding (cols: ' + names.join(',') + ')')
      try { await db.$executeRawUnsafe('DROP TABLE XpLedger') } catch (eD) {}
      try {
        await db.$executeRawUnsafe('CREATE TABLE IF NOT EXISTS XpLedger (id TEXT PRIMARY KEY, studentId TEXT NOT NULL, source TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT "", createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)')
        try { await db.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS idx_xp_ledger_student ON XpLedger(studentId, createdAt)') } catch (eI) {}
      } catch (eC) {}
    }
    _xpLedgerHealed = true
  } catch (e) { /* أول فشل = الجدول ناقص أصلاً — ensureGamifyTables بيعمله */ }
}

/* (وN8) تطبيع الصف العربي — نفس منطق واجهة الواجبات بالحرف:
   «الصف الثالث الاعدادي» = «تالتة إعدادي» = «تالتة اعدادي» */
export function normalizeGradeAr(grade: string): string {
  if (!grade) return ''
  var g = String(grade).trim()
  g = g.replace(/^الصف\s+/i, '')
  g = g.replace(/الاعدادي/gi, 'إعدادي')
  g = g.replace(/الإعدادي/gi, 'إعدادي')
  g = g.replace(/الابتدائي/gi, 'ابتدائي')
  g = g.replace(/الأبتدائي/gi, 'ابتدائي')
  g = g.replace(/البكالوريا/gi, 'بكالوريا')
  g = g.replace(/بكالوريا/gi, 'بكالوريا')
  if (g.indexOf('أولى') !== -1 || g.indexOf('اولى') !== -1 || g.indexOf('الأول') !== -1) g = 'أولى'
  if (g.indexOf('تانية') !== -1 || g.indexOf('الثاني') !== -1) g = 'تانية'
  if (g.indexOf('تالتة') !== -1 || g.indexOf('التالث') !== -1 || g.indexOf('الثالث') !== -1) g = 'تالتة'
  if (g.indexOf('الرابع') !== -1 || g.indexOf('رابعة') !== -1) g = 'الرابع'
  if (g.indexOf('الخامس') !== -1 || g.indexOf('خامسة') !== -1) g = 'الخامس'
  if (g.indexOf('السادس') !== -1 || g.indexOf('سادسة') !== -1) g = 'السادس'
  if (g === 'أولى' && grade.indexOf('عداد') !== -1) g = 'أولى إعدادي'
  if (g === 'تانية' && grade.indexOf('عداد') !== -1) g = 'تانية إعدادي'
  if (g === 'تالتة' && grade.indexOf('عداد') !== -1) g = 'تالتة إعدادي'
  if (g === 'أولى' && grade.indexOf('كالور') !== -1) g = 'أولى بكالوريا'
  if (g === 'الرابع' && grade.indexOf('ابتداء') === -1 && grade.indexOf('كالور') === -1 && grade.indexOf('عداد') === -1) g = 'الرابع ابتدائي'
  if (g === 'الخامس' && grade.indexOf('ابتداء') === -1 && grade.indexOf('كالور') === -1 && grade.indexOf('عداد') === -1) g = 'الخامس ابتدائي'
  if (g === 'السادس' && grade.indexOf('ابتداء') === -1 && grade.indexOf('كالور') === -1 && grade.indexOf('عداد') === -1) g = 'السادس ابتدائي'
  if (g === 'الرابع' && grade.indexOf('ابتدائ') !== -1) g = 'الرابع ابتدائي'
  if (g === 'الخامس' && grade.indexOf('ابتدائ') !== -1) g = 'الخامس ابتدائي'
  if (g === 'السادس' && grade.indexOf('ابتدائ') !== -1) g = 'السادس ابتدائي'
  return g.trim()
}

/* (وN8) تطابق مرن بين صيغتين للصف — الكلمة المفتاحية الأولى تكفي */
export function gradeNamesMatch(a: string, b: string): boolean {
  var na = normalizeGradeAr(a)
  var nb = normalizeGradeAr(b)
  if (!na || !nb) return true /* فاضي = عام */
  if (na === nb) return true
  var fa = na.split(' ')[0]
  var fb = nb.split(' ')[0]
  return !!fa && !!fb && (fa === fb || na.indexOf(fb) !== -1 || nb.indexOf(fa) !== -1)
}

/* ----------------------------- السلسلة النشطة ----------------------------- */

export async function getActiveSeries(grade: string): Promise<any | null> {
  await ensureGamifyTables()
  try {
    var g = String(grade || '').trim()
    /* 1) تطابق تام أولاً — أسرع مسار */
    try {
      var rows: any = await db.$queryRawUnsafe(
        'SELECT * FROM ChallengeSeries WHERE grade = ? AND active = 1 ORDER BY createdAt DESC LIMIT 1',
        g
      )
      if (rows && rows.length) return rows[0]
    } catch (e0) {}
    /* 2) (وN8) تطابق مرن — درجات الطلاب بتتخزن بصيغ مختلفة
       («الصف الثالث الاعدادي» vs «تالتة إعدادي») والمطابقة الصارمة
       كانت بتخلي التحدي **مخفي تمامًا** عن طلاب صحيحين — ده كان سبب
       «اللوحة بتقول مفيش وفي ناس كتير حلت» */
    try {
      var all: any = await db.$queryRawUnsafe(
        'SELECT * FROM ChallengeSeries WHERE active = 1 ORDER BY createdAt DESC LIMIT 30'
      )
      for (var i = 0; i < (all || []).length; i++) {
        var s = all[i]
        var sg = String(s.grade || '').trim()
        if (sg === '' || sg === '*' || sg === 'all') return s /* سلسلة عامة */
        if (g && gradeNamesMatch(sg, g)) return s
      }
    } catch (e1) {}
  } catch (e) { return null }
  return null
}

export async function getSeriesQuestions(seriesId: string): Promise<any[]> {
  try {
    var rows: any = await db.$queryRawUnsafe(
      'SELECT * FROM ChallengeQuestion WHERE seriesId = ? ORDER BY dayNumber ASC, orderInDay ASC, createdAt ASC',
      seriesId
    )
    return rows || []
  } catch (e) { return [] }
}

/* ----------------------------- الحالة الكاملة للطالب ----------------------------- */

/**
 * قلب النظام — بيرجع كل حاجة الـ UI محتاجها في نداء واحد:
 * الملف + السلسلة + اليوم المفتوح + أسئلة النهاردة (من غير الإجابة الصح!)
 * + حالة الستريك + صندوق الكنز + الشارات + الرهانات + علامة التحذير
 */
export async function computeStudentState(studentId: string, grade: string): Promise<any> {
  await ensureGamifyTables()
  var profile: any = await getOrCreateProfile(studentId, grade)

  // (وN12) رصيد واحد حاكم — نصحّح كاش الملف من الدفتر قبل أي قراءة
  //  عشان «10 نقاط ولا 65 نقطة» ما تتكررش خالص — كل الشاشات نفس الرقم
  try { profile.xp = await syncStudentXpBalance(studentId) } catch (eX) {}

  // 0) بيانات السلسلة الأول — عشان فحص الستريك يفهم جدولة أيام المستر
  var today = cairoDateKey()
  var yesterday = cairoYesterday()
  var streakReset = false

  /* السلسلة النشطة + تجميع الأسئلة بالأيام + جدولة أيام المستر اليدوية */
  var series = await getActiveSeries(grade)
  var byDay: Record<number, any[]> = {}
  var rewardedQids = new Set<string>()
  // (وN8) المحاولات لكل سؤال + المكتمل (اتكافأ أو خلص محاولاته بالتهدئة) —
  //   زي هدية FIFA اليومية: بتلعب تحدي اليوم بأي نتيجة → اليوم خلص والستريك بيتحفظ
  var attemptByQ: Record<string, any> = {}
  var completedQids = new Set<string>()
  var maxDay = 10
  var dayDates: Record<number, string> = {}
  var scheduledMode = false
  if (series) {
    var questions0 = await getSeriesQuestions(series.id)
    for (var q0 of questions0) {
      var dn0 = Number(q0.dayNumber) || 1
      if (!byDay[dn0]) byDay[dn0] = []
      byDay[dn0].push(q0)
    }
    // (وN8) كل محاولات الحقبة — عشان المحاولات المتبقية + القفل بعد محاولتين
    var attemptsLoaded = false
    try {
      var attempts0: any = await db.$queryRawUnsafe(
        'SELECT questionId, correct, rewarded, consoled, attemptCount FROM GamifyAttempt WHERE seriesId = ? AND studentId = ? AND epoch = ?',
        series.id, studentId, Number(profile.epoch) || 0
      ) || []
      for (var a0 of attempts0) {
        var qid0 = String(a0.questionId)
        var rc = Number(a0.rewarded) === 1
        var cc = Number(a0.consoled) === 1
        var ac = Number(a0.attemptCount) || 0
        if (rc) rewardedQids.add(qid0)
        attemptByQ[qid0] = { rewarded: rc, consoled: cc, attempts: ac }
        if (rc || cc || ac >= MAX_ATTEMPTS_PER_QUESTION) completedQids.add(qid0)
      }
      attemptsLoaded = true
    } catch (e) {}
    if (!attemptsLoaded) {
      // احتياطي — قاعدة قديمة من غير الأعمدة الجديدة: نقرأ المكافأ بس
      try {
        var attempts2: any = await db.$queryRawUnsafe(
          'SELECT questionId FROM GamifyAttempt WHERE seriesId = ? AND studentId = ? AND epoch = ? AND rewarded = 1',
          series.id, studentId, Number(profile.epoch) || 0
        ) || []
        for (var a2 of attempts2) {
          rewardedQids.add(String(a2.questionId))
          completedQids.add(String(a2.questionId))
        }
      } catch (e2) {}
    }
    maxDay = Number(series.totalDays) || 10
    dayDates = parseDayDates(series.dayDates)
    for (var k in dayDates) { if (String(dayDates[k] || '').length === 10) { scheduledMode = true; break } }
  }

  /** تاريخ سريان اليوم d في وضع الجدولة — يوم من غير تاريخ يفتح مع أقرب يوم قبله متحدد التاريخ */
  var effDayDate = function (d: number): string {
    var s = String(dayDates[d] || '')
    if (s.length === 10) return s
    for (var dd = d - 1; dd >= 1; dd--) {
      var ps = String(dayDates[dd] || '')
      if (ps.length === 10) return ps
    }
    return ''
  }

  // 1) فحص فجوة الستريك — لو فات يوم كامل من غير حل → تصفير أو درع
  //   (ت1) في وضع جدولة أيام المستر: التصفير بس لو يوم مجدول فات وماتحلّش
  //   — أيام الفاصل اللي مفيهاش تحدي مش بتضرب الستريك خالص
  if (profile.lastActiveDate && profile.lastActiveDate !== today) {
    var gap = daysBetween(profile.lastActiveDate, today)
    var missedScheduled = false
    if (gap >= 2 && scheduledMode) {
      for (var md in byDay) {
        var mdn = Number(md)
        var med = effDayDate(mdn)
        if (!med || med <= profile.lastActiveDate || med >= today) continue
        var solvedThatDay = (byDay[mdn] || []).some(function (qq: any) { return completedQids.has(String(qq.id)) })
        if (!solvedThatDay) { missedScheduled = true; break }
      }
      if (!missedScheduled) gap = 1 // مفيش تحدي مطلوب فات — مفيش عقوبة
    }
    if (gap >= 2) {
      if (Number(profile.shield) > 0) {
        // درع من صندوق الكنز — الستريك ينجم عنه
        await db.$executeRawUnsafe(
          'UPDATE GamifyProfile SET shield = shield - 1, lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?',
          yesterday, studentId
        )
        profile.shield = Number(profile.shield) - 1
        profile.lastActiveDate = yesterday
        /* (وN12) الإشعار هنا اتشال — تبع النظام القديم اللي بيسمّي سؤال اليوم
           برقم مختلف عن تحدي الستريك وده اللي عمل لخبطة المستر
           («جالي إشعار بالسؤال الخامس ودخلت يقول لي أنت في السؤال الأول») —
           الإشعارات الحقيقية للستريك بتيجي من نظام التحدي الجديد لوحده */
      } else {
        // الطالب فات 24 ساعة كاملة → ستريك صفر + رجوع من اليوم الأول
        await db.$executeRawUnsafe(
          'UPDATE GamifyProfile SET streak = 0, epoch = epoch + 1, lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?',
          today, studentId
        )
        profile.streak = 0
        profile.epoch = Number(profile.epoch) + 1
        profile.lastActiveDate = today
        streakReset = true
        /* (وN12) «💔 الستريك اتكسر» من النظام القديم اتشالت برضه — نفس سبب
           اللخبطة: الطالب بيوصله إشعارين بروقمين مختلفين لنفس اليوم.
           نظام الستريك الجديد بيبعت إشعاره الواحد الواضح لوحده */
      }
    }
  }

  // 2) تسوية الرهانات المعلّة (نتيجة الامتحان نزلت → نحسم فورًا)
  try { await settleBets(studentId) } catch (e) {}

  // 3) السلسلة + اليوم المفتوح — (ت1) بقى بيفهم جدولة أيام المستر اليدوية:
  //    لو المستر حدد تواريخ للأيام → التاريخ هو اللي بيفتح اليوم (مش التتابع)
  //    ولو مفيش تواريخ → نفس التتابع القديم بالظبط (صفر تغيير)
  var unlockedDay = 0
  var dayQuestions: any[] = []
  var todayAnsweredCount = 0
  var todayTotal = 0
  var totalQuestions = 0
  var isScheduledToday = false
  var nextDayDate: string | null = null

  if (series) {
    totalQuestions = Object.keys(byDay).reduce(function (acc, dk) { return acc + (byDay[Number(dk)] || []).length }, 0)
    if (scheduledMode) {
      // وضع الجدولة: آخر يوم تاريخه <= النهاردة وعنده أسئلة هو المفتوح
      for (var d2 = 1; d2 <= maxDay; d2++) {
        var dq2 = byDay[d2] || []
        if (dq2.length === 0) continue
        var ed = effDayDate(d2)
        if (!ed) { if (d2 > unlockedDay) unlockedDay = d2; continue } // يوم من غير تاريخ → متاح
        if (ed <= today) {
          if (d2 > unlockedDay) unlockedDay = d2
          if (ed === today) isScheduledToday = true
        } else {
          if (!nextDayDate || ed < nextDayDate) nextDayDate = ed
        }
      }
      // لو مفيش اليوم المفتوح لسه (قبل أول تاريخ) → العد التنازلي لأول تاريخ جاي
      if (unlockedDay === 0 && !nextDayDate) {
        for (var d3 = 1; d3 <= maxDay; d3++) {
          var ed3 = String(dayDates[d3] || '')
          if (ed3.length === 10 && (byDay[d3] || []).length) { if (!nextDayDate || ed3 < nextDayDate) nextDayDate = ed3 }
        }
      }
    } else {
      // التتابع القديم — أول يوم مش مكتمل في الحقبة الحالية
      // (وN8) المكتمل = اتكافأ **أو** خلص محاولاته (تهدئة) — يوم التهدئة بيعدي عادي
      for (var d = 1; d <= maxDay; d++) {
        var dq = byDay[d] || []
        if (dq.length === 0) continue // يوم فاضي — نعدّي عليه
        var allDone = dq.every(function (qq: any) { return completedQids.has(String(qq.id)) })
        if (!allDone) { unlockedDay = d; break }
        unlockedDay = d
      }
      if (unlockedDay < maxDay && unlockedDay >= 1 && (byDay[unlockedDay] || []).length) {
        // مكتمل؟ اللي بعده هو المفتوح
        var cur = byDay[unlockedDay] || []
        var curAllDone = cur.every(function (qq: any) { return completedQids.has(String(qq.id)) })
        if (curAllDone && unlockedDay < maxDay) unlockedDay = unlockedDay + 1
      }
    }
    dayQuestions = (byDay[unlockedDay] || []).map(function (qq: any) {
      // الأمان: ممنوع نرجّع الإجابة الصح للطالب — نرجّع بس المحتوى
      var att = attemptByQ[String(qq.id)]
      var attCount = att ? Number(att.attempts) || 0 : 0
      var isRewarded = rewardedQids.has(String(qq.id))
      return {
        id: String(qq.id), dayNumber: Number(qq.dayNumber), text: String(qq.text || ''),
        options: safeParse(qq.options, []), xpReward: Number(qq.xpReward) || 20,
        difficulty: String(qq.difficulty || 'normal'),
        alreadyRewarded: isRewarded,
        // (وN8) قفل السؤال بعد المحاولتين — والتهدئة خُدت مرة واحدة بس
        locked: completedQids.has(String(qq.id)),
        attemptsLeft: Math.max(0, MAX_ATTEMPTS_PER_QUESTION - attCount),
      }
    })
    todayTotal = dayQuestions.length
    // (وN8) المنتهي النهاردة = سؤال اتقفل (اتكافأ أو خلصت محاولاته بالتهدئة)
    todayAnsweredCount = dayQuestions.filter(function (qq: any) { return qq.locked }).length
  }

  // 4) صندوق الكنز — كولداون 24 ساعة
  var boxReady = true
  var boxCooldownMs = 0
  try {
    var openedMs = tsToMs(profile.openedBoxAt)
    if (!isNaN(openedMs)) {
      var elapsed = Date.now() - openedMs
      if (elapsed >= 0 && elapsed < 86400000) { boxReady = false; boxCooldownMs = 86400000 - elapsed }
    }
  } catch (e) { boxReady = true }

  // 5) علامة التحذير — النافذة بتقفل والطالب لسه ما حلّش
  //   (ت1) في وضع الجدولة: التحذير بس لو النهاردة فعلًا يوم تحدي مجدول
  var clock = cairoClock()
  var windowUrgent = todayTotal > 0 && todayAnsweredCount < todayTotal && clock.hour >= 18 && (!scheduledMode || isScheduledToday)
  var hoursLeft = Math.max(0, Math.round(msUntilCairoMidnight() / 3600000))

  /* (وN12) التذكير القديم «⚡ خش حل السؤال اليومي بسرعة» (قسم 6) اتنقل
     لنظام تحدي الستريك الجديد — computeXpStreakState في xp-daily-quiz.ts
     بيبعت «خش حل سؤال التحدي» مرة واحدة في اليوم برقم اليوم الصح
     («اليوم X من 10») — علاج مباشر لخبطة المستر: إشعار بيقول سؤال 5
     والكارت بيقول سؤال 1. مفيش تذكير تاني من النظام القديم خالص */

  // 7) الشارات — فحص فتح أي شارة جديدة
  try { await checkBadges(studentId, grade) } catch (e) {}

  var badges = await getStudentBadges(studentId)

  // (ت3) تقدم الشارات الحي — عشان حائط الشارات يورّي «الشرط وعندك كام»
  var badgeProgress: Record<string, number> = {}
  try {
    var attP: any = await db.$queryRawUnsafe(
      'SELECT COUNT(*) AS c, SUM(correct) AS cc FROM GamifyAttempt WHERE studentId = ?', studentId
    ) || []
    var totAtt = Number(attP[0] && attP[0].c) || 0
    var corAtt = Number(attP[0] && attP[0].cc) || 0
    var daysP: any = await db.$queryRawUnsafe(
      'SELECT COUNT(DISTINCT dayNumber) AS d FROM GamifyAttempt WHERE studentId = ? AND rewarded = 1', studentId
    ) || []
    var hwFast: any = []
    try {
      hwFast = await db.$queryRawUnsafe(
        "SELECT hr.id FROM HomeworkResult hr INNER JOIN Homework h ON h.id = hr.homeworkId " +
        "WHERE hr.studentId = ? AND hr.submittedAt <= datetime(h.createdAt, '+24 hours') " +
        "AND COALESCE(hr.score, 0) >= 0.7 * COALESCE(NULLIF(hr.maxScore, 0), 100) LIMIT 1",
        studentId
      ) || []
    } catch (e) {}
    badgeProgress = {
      streak_days: Number(profile.streak) || 0,
      xp_total: Math.round(Number(profile.xp) || 0),
      accuracy: totAtt > 0 ? Math.round((corAtt / totAtt) * 1000) / 10 : 0,
      challenge_days: Number(daysP[0] && daysP[0].d) || 0,
      homework_speed: hwFast.length > 0 ? 1 : 0,
    }
    // (ر25) أيام تحدي XP اليومي الكاملة — 10/10 في يوم واحد (جدول
    //       XpDailyQuizAttempt بيتعمل ذاتيًا في src/lib/xp-daily-quiz.ts)
    var perfectDays = 0
    try {
      var pd: any = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM (SELECT dateKey FROM XpDailyQuizAttempt WHERE studentId = ? AND correct = 1 AND qIndex < 90 GROUP BY dateKey HAVING COUNT(*) >= 10)",
        studentId
      ) || []
      perfectDays = Number(pd[0] && pd[0].c) || 0
    } catch (e) {}
    badgeProgress.xp_perfect_days = perfectDays

    /* (وN12) تقدم الشارات الجديدة — نفس استعلامات checkBadges مختصرة
       (كل واحدة متسامحة لوحدها — الجدول الناقص عمره ما يوقف الحائط) */
    try {
      var sc2: any = await db.$queryRawUnsafe(
        'SELECT COUNT(*) AS c FROM XpStreakAttempt WHERE studentId = ? AND correct = 1', studentId
      ) || []
      badgeProgress.xp_streak_correct = Number(sc2[0] && sc2[0].c) || 0
    } catch (e) {}
    try {
      var sbd2: any = await db.$queryRawUnsafe(
        'SELECT COALESCE(MAX(bestDay), 0) AS d FROM XpStreakState WHERE studentId = ?', studentId
      ) || []
      badgeProgress.xp_streak_best_day = Number(sbd2[0] && sbd2[0].d) || 0
    } catch (e) {}
    try {
      var bw2: any = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM XpBet WHERE studentId = ? AND status = 'won'", studentId
      ) || []
      badgeProgress.bets_won = Number(bw2[0] && bw2[0].c) || 0
    } catch (e) {}
    try {
      var bo2: any = await db.$queryRawUnsafe(
        'SELECT COUNT(*) AS c FROM MysteryBoxLog WHERE studentId = ?', studentId
      ) || []
      badgeProgress.mystery_box = Number(bo2[0] && bo2[0].c) || 0
    } catch (e) {}
    try {
      var hd2: any = await db.$queryRawUnsafe(
        'SELECT COUNT(*) AS c FROM HomeworkResult WHERE studentId = ?', studentId
      ) || []
      badgeProgress.homework_done = Number(hd2[0] && hd2[0].c) || 0
    } catch (e) {}
    try {
      var ed2: any = await db.$queryRawUnsafe(
        'SELECT COUNT(*) AS c FROM ExamResult WHERE studentId = ?', studentId
      ) || []
      badgeProgress.exams_done = Number(ed2[0] && ed2[0].c) || 0
    } catch (e) {}
  } catch (e) {}

  return {
    profile: {
      xp: Number(profile.xp) || 0,
      streak: Number(profile.streak) || 0,
      bestStreak: Number(profile.bestStreak) || 0,
      shield: Number(profile.shield) || 0,
      cosmetics: safeParse(profile.cosmetics, []),
      lastActiveDate: profile.lastActiveDate,
    },
    series: series ? {
      id: String(series.id), title: String(series.title || ''),
      totalDays: Number(series.totalDays) || 10,
      prize: String(series.prize || DEFAULT_PRIZE_TEXT),
      /* (ت1) تواريخ أيام المستر — محطات التحدي اللي هو حددها بإيده */
      dayDates: dayDates,
    } : null,
    unlockedDay, dayQuestions, todayAnsweredCount, todayTotal, totalQuestions,
    /* (ت1) وضع جدولة الأيام — النهاردة يوم تحدي مجدول؟ + أول تاريخ جاي */
    scheduledMode, isScheduledToday, nextDayDate,
    // (ج2) إشعار السؤال اليومي: الطالب قفله بالـ X من قبل لليوم المفتوح ده؟
    popupDismissed: series ? await isPopupDismissed(studentId, String(series.id), unlockedDay) : false,
    streakReset, boxReady, boxCooldownMs, windowUrgent, hoursLeft,
    badges, badgeProgress, today: today,
  }
}

/** (ت1) قراءة جدولة أيام المستر من العمود dayDates — متسامحة مع أي قيمة قديمة */
export function parseDayDates(raw: any): Record<number, string> {
  var out: Record<number, string> = {}
  try {
    var obj = typeof raw === 'object' && raw !== null ? raw : safeParse(raw, {})
    if (obj && typeof obj === 'object') {
      for (var k in obj) {
        var n = parseInt(k, 10)
        var v = String(obj[k] || '')
        if (isFinite(n) && n >= 1 && /^\d{4}-\d{2}-\d{2}$/.test(v)) out[n] = v
      }
    }
  } catch (e) {}
  return out
}

/* (وN8) الجايزة بكلام المستر الحرفي — 200 جنيه كاش لأعلى واحد نقاط */
export var DEFAULT_PRIZE_TEXT = '💰 جايزة الدور: 200 جنيه كاش من مستر شريف السيد — لأعلى واحد يجمع نقاط في نهاية الدور!'
/* (وN8) قواعد المحاولات — بطلب المستر: كل سؤال له محاولتين، والغلط يجيب 5 نقاط تهدئة */
export var MAX_ATTEMPTS_PER_QUESTION = 2
export var CONSOLATION_XP = 5

function safeParse(raw: any, fallback: any): any {
  try {
    if (raw == null || raw === '') return fallback
    if (typeof raw === 'object') return raw
    return JSON.parse(String(raw))
  } catch (e) { return fallback }
}

/* ----------------------------- الإجابة على سؤال ----------------------------- */

export async function answerQuestion(opts: {
  studentId: string; seriesId: string; questionId: string
  choiceIndex: number; answerText: string
}): Promise<any> {
  await ensureGamifyTables()
  var profile: any = await getOrCreateProfile(opts.studentId)
  var today = cairoDateKey()

  var qRows: any = await db.$queryRawUnsafe('SELECT * FROM ChallengeQuestion WHERE id = ? AND seriesId = ?', opts.questionId, opts.seriesId)
  if (!qRows || !qRows.length) return { ok: false, error: 'not_found' }
  var q = qRows[0]

  /* (ت1) حارس الجدولة: لو المستر حدد تاريخ اليوم ده في المستقبل —
     السؤال لسه ما جه وقته وممنوع يتجاوب من أي حد */
  try {
    var sr: any = await db.$queryRawUnsafe('SELECT dayDates FROM ChallengeSeries WHERE id = ?', opts.seriesId) || []
    if (sr.length) {
      var dds = parseDayDates(sr[0].dayDates)
      var hasDates = false
      for (var dk in dds) { if (String(dds[dk] || '').length === 10) { hasDates = true; break } }
      if (hasDates) {
        var qd = Number(q.dayNumber) || 1
        var eff = String(dds[qd] || '')
        if (!eff) { for (var bd = qd - 1; bd >= 1; bd--) { if (String(dds[bd] || '').length === 10) { eff = String(dds[bd]); break } } }
        if (eff && eff > today) {
          return { ok: false, error: 'السؤال ده يومه ' + eff + ' — استنى يومه وجاهز! ⏳' }
        }
      }
    }
  } catch (e) {}

  var options = safeParse(q.options, [])
  var correct = false
  if (options && options.length > 0) {
    correct = Number(opts.choiceIndex) === Number(q.correctIndex)
  } else {
    var norm = function (s: any) { return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase() }
    correct = norm(opts.answerText) !== '' && norm(opts.answerText) === norm(q.correctText)
  }

  // محاولة موجودة في نفس الحقبة؟ حدّثها — وإلا اعمل واحدة
  var prev: any = []
  try {
    prev = await db.$queryRawUnsafe(
      'SELECT * FROM GamifyAttempt WHERE seriesId = ? AND studentId = ? AND questionId = ? AND epoch = ?',
      opts.seriesId, opts.studentId, opts.questionId, Number(profile.epoch) || 0
    ) || []
  } catch (e) { prev = [] }

  /* (وN8) قواعد المحاولتين بطلب المستر:
     • الصح = 20 XP (أو مكافأة السؤال) — مرة واحدة لكل سؤال في الحقبة
     • أول غلط = محاولة تانية متاحة، مفيش نقاط
     • تاني غلط = 5 XP تهدئة (مرة واحدة) والسؤال يتقفل
     • إتمام السؤال بأي نتيجة بيعدّ اليوم منتهي (الستريك بيتحفظ زي هدية FIFA) */
  var prevCount = (prev && prev.length) ? (Number(prev[0].attemptCount) || 0) : 0
  var prevConsoled = (prev && prev.length) ? (Number(prev[0].consoled) === 1) : false
  var alreadyRewarded = !!(prev && prev.length && Number(prev[0].rewarded) === 1)
  var newCount = prevCount + 1

  var xpEarned = 0
  var consolation = false
  if (correct && !alreadyRewarded) {
    xpEarned = Number(q.xpReward) || 20
  } else if (!correct && !alreadyRewarded && !prevConsoled && newCount >= MAX_ATTEMPTS_PER_QUESTION) {
    xpEarned = CONSOLATION_XP
    consolation = true
  }
  var completed = correct || alreadyRewarded || consolation || prevConsoled

  if (prev && prev.length) {
    var newRewarded = (correct || alreadyRewarded) ? 1 : Number(prev[0].rewarded) || 0
    var newXp = alreadyRewarded ? Number(prev[0].xp) : xpEarned
    var newConsoled = (prevConsoled || consolation) ? 1 : 0
    await db.$executeRawUnsafe(
      'UPDATE GamifyAttempt SET correct = ?, rewarded = ?, xp = ?, consoled = ?, attemptCount = ?, dateKey = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      correct ? 1 : 0, newRewarded, newXp, newConsoled, newCount, today, String(prev[0].id)
    )
  } else {
    await db.$executeRawUnsafe(
      'INSERT INTO GamifyAttempt (id, seriesId, studentId, questionId, dayNumber, epoch, correct, rewarded, xp, consoled, attemptCount, dateKey) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id(), opts.seriesId, opts.studentId, opts.questionId, Number(q.dayNumber) || 1, Number(profile.epoch) || 0,
      correct ? 1 : 0, correct ? 1 : 0, xpEarned, consolation ? 1 : 0, newCount, today
    )
  }

  // XP مرة واحدة بس لكل سؤال في الحقبة — صح كامل أو تهدئة بعد المحاولتين
  if (xpEarned > 0) {
    await awardXp(
      opts.studentId,
      consolation ? 'daily_consolation' : 'daily_challenge',
      xpEarned,
      (consolation ? 'تهدئة سؤال اليوم ' : 'سؤال اليوم ') + String(q.dayNumber)
    )
  }

  // (وN8) الستريك — إتمام السؤال بأي نتيجة (صح أو تهدئة) بيحدّثه زي هدية FIFA اليومية
  var streakMsg = ''
  if (completed) {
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

  var attemptsLeftAfter = Math.max(0, MAX_ATTEMPTS_PER_QUESTION - newCount)
  var message: string
  if (correct) {
    message = xpEarned > 0
      ? '✅ إجابة صحيحة! كسبت ' + xpEarned + ' XP' + (streakMsg ? ' — ' + streakMsg : '')
      : '✅ إجابة صحيحة! (السؤال ده اتكافأت عليه قبل كده)'
  } else if (consolation) {
    message = '💪 خلصت المحاولتين — خدت ' + CONSOLATION_XP + ' XP تهدئة! راجع الدرس وارجع أقوى في سؤال بكرة 🎯' + (streakMsg ? ' ' + streakMsg : '')
  } else {
    message = '❌ إجابة غير صحيحة — ' + (attemptsLeftAfter === 1 ? 'باقي محاولة واحدة أخيرة، ركّز! 🔥' : 'جرّب تاني، الكسب لسه قدامك! 💪')
  }

  return {
    ok: true, correct,
    xpEarned,
    alreadyRewarded,
    consolation,
    completed,
    attemptsLeft: attemptsLeftAfter,
    message,
  }
}

/* ----------------------------- صندوق الكنز ----------------------------- */

var BOX_REWARDS = [
  { type: 'xp', value: 10, label: '10 XP', rarity: 'common', weight: 30 },
  { type: 'xp', value: 20, label: '20 XP', rarity: 'common', weight: 22 },
  { type: 'xp', value: 30, label: '30 XP', rarity: 'uncommon', weight: 16 },
  // الجايزة النادرة — 60 XP (أسئلة المستر مش بتعدّي 60 درجة عشان كده دي نادرة جدًا)
  { type: 'xp', value: 60, label: '60 XP — جايزة نادرة!', rarity: 'rare', weight: 6 },
  { type: 'shield', value: 1, label: 'درع حماية الستريك 🛡️', rarity: 'rare', weight: 10 },
  { type: 'cosmetic', value: 0, label: 'هالة ذهبية ✨', rarity: 'uncommon', weight: 6, cosmetic: 'هالة ذهبية ✨' },
  { type: 'cosmetic', value: 0, label: 'إطار ناري 🔥', rarity: 'uncommon', weight: 5, cosmetic: 'إطار ناري 🔥' },
  { type: 'cosmetic', value: 0, label: 'تاج العبقرية 👑', rarity: 'rare', weight: 3, cosmetic: 'تاج العبقرية 👑' },
  { type: 'cosmetic', value: 0, label: 'هالة صديقة المتألق 💫', rarity: 'common', weight: 2, cosmetic: 'هالة المتألق 💫' },
]

export async function openMysteryBox(studentId: string, grade?: string): Promise<any> {
  await ensureGamifyTables()
  var profile: any = await getOrCreateProfile(studentId, grade)
  if (profile.openedBoxAt) {
    try {
      var openedMs = tsToMs(profile.openedBoxAt)
      if (!isNaN(openedMs)) {
        var elapsed = Date.now() - openedMs
        if (elapsed >= 0 && elapsed < 86400000) {
          return { ok: false, error: 'cooldown', remainingMs: 86400000 - elapsed }
        }
      }
    } catch (e) {}
  }
  // عجلة الحظ بالأوزان
  var totalWeight = 0
  for (var i = 0; i < BOX_REWARDS.length; i++) totalWeight += BOX_REWARDS[i].weight
  var roll = Math.random() * totalWeight
  var picked = BOX_REWARDS[0]
  for (var j = 0; j < BOX_REWARDS.length; j++) {
    roll -= BOX_REWARDS[j].weight
    if (roll <= 0) { picked = BOX_REWARDS[j]; break }
  }
  // تنفيذ الجايزة
  if (picked.type === 'xp') {
    await awardXp(studentId, 'mystery_box', picked.value, 'صندوق الكنز — ' + picked.label)
  } else if (picked.type === 'shield') {
    await db.$executeRawUnsafe('UPDATE GamifyProfile SET shield = shield + 1, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?', studentId)
  } else if (picked.type === 'cosmetic') {
    var list = safeParse(profile.cosmetics, [])
    if (list.indexOf(picked.cosmetic) === -1) list.push(picked.cosmetic)
    await db.$executeRawUnsafe('UPDATE GamifyProfile SET cosmetics = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?', JSON.stringify(list), studentId)
  }
  await db.$executeRawUnsafe('UPDATE GamifyProfile SET openedBoxAt = CURRENT_TIMESTAMP, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?', studentId)
  try {
    await db.$executeRawUnsafe(
      'INSERT INTO MysteryBoxLog (id, studentId, rewardType, rewardValue, rewardLabel, rarity) VALUES (?, ?, ?, ?, ?, ?)',
      id(), studentId, picked.type, picked.value, picked.label, picked.rarity
    )
  } catch (e) {}
  try {
    await notifyStudent(studentId, 'gamify', '🎁 فتحت صندوق الكنز!', 'جايزتك: ' + picked.label)
  } catch (e) {}
  return { ok: true, reward: { type: picked.type, value: picked.value, label: picked.label, rarity: picked.rarity } }
}

/* ----------------------------- توقع XP ----------------------------- */
/* (ج2) التوقع بقى على الواجبات والامتحانات — الاثنين مع بعض بطلب المستر:
   «والمراهنات تبقى على الواجبات والامتحانات، تبقى على الاثنين»
   (ت2) المستر طلب تغيير الاسم — المراهنة حرام: «قسم المراهنات يكون اسمه أي اسم
   ثاني عشان المراهنة دي حرام» → بقى «توقع واربح XP» — نفس الميكانيزم بالظبط،
   بس مفيش أي كلمة رهان/مراهنة في الكلام اللي بيوشوفه الطالب */

export async function placeBet(opts: {
  studentId: string; grade: string; examId: string; stake: number; prediction: number; targetType?: string
}): Promise<any> {
  await ensureGamifyTables()
  var profile: any = await getOrCreateProfile(opts.studentId, opts.grade)
  var stake = Math.floor(Number(opts.stake) || 0)
  var prediction = Math.floor(Number(opts.prediction) || 0)
  var targetType = String(opts.targetType || 'exam') === 'homework' ? 'homework' : 'exam'
  /* (وN12) طلب المستر الحرفي: «عاوز أحدد عدد النقط اللي معايا — أراهن مثلا
     بـ 15، أراهن بـ 8، لكن ما ينفعش أزيد عن النقط اللي معايا» — أقل مشاركة
     بقت 5 والسقف الحقيقي من الرصيد الحاكم (الدفتر) مش الكاش المتخلف */
  if (stake < 5) return { ok: false, error: 'أقل مشاركة 5 XP' }
  var balance = Number(profile.xp) || 0
  try { balance = await syncStudentXpBalance(opts.studentId) } catch (eB) {}
  if (balance < stake) return { ok: false, error: 'مش معاك XP كفاية — معاك ' + balance + ' XP ومش ممكن تشارك بـ ' + stake + ' (السقف هو نقاطك اللي معاك)' }

  // الهدف لازم يكون من نفس الصف وماكانش الطالب سلّمه
  // (وN8) العدد من دالة مشتركة — واجب مكتوب من غير MCQ بيتقبل برضه (عدد افتراضي 10)
  var targetInfo = await deriveTargetQuestionCount(targetType, opts.examId)
  if (targetInfo.count <= 0) {
    return { ok: false, error: targetType === 'homework' ? 'الواجب مش موجود' : 'الامتحان مش موجود' }
  }
  var targetTitle = targetInfo.title
  var totalQ = targetInfo.count
  if (targetType === 'homework') {
    var hwDone: any = []
    try { hwDone = await db.$queryRawUnsafe('SELECT id FROM HomeworkResult WHERE homeworkId = ? AND studentId = ?', opts.examId, opts.studentId) } catch (e) {}
    if (hwDone && hwDone.length) return { ok: false, error: 'سلّمت الواجب ده بالفعل — التوقع بيقفل بعد التسليم!' }
  } else {
    var hasResult: any = []
    try {
      hasResult = await db.$queryRawUnsafe('SELECT id FROM ExamResult WHERE examId = ? AND studentId = ?', opts.examId, opts.studentId)
    } catch (e) {}
    if (hasResult && hasResult.length) return { ok: false, error: 'سلّمت الامتحان ده بالفعل — التوقع بيقفل بعد التسليم!' }
  }
  if (prediction < 0 || prediction > totalQ) return { ok: false, error: 'التوقع لازم يكون بين 0 و ' + totalQ }
  var already: any = await db.$queryRawUnsafe(
    "SELECT id FROM XpBet WHERE studentId = ? AND examId = ? AND targetType = ? AND status = 'locked'", opts.studentId, opts.examId, targetType
  )
  if (already && already.length) return { ok: false, error: targetType === 'homework' ? 'عندك توقع شغال على الواجب ده بالفعل' : 'عندك توقع شغال على الامتحان ده بالفعل' }

  // حجز الـ XP فورًا (رصيد المشاركة في تحدي التوقع)
  await awardXp(opts.studentId, 'bet_lock', -stake, 'توقع على ' + targetTitle.slice(0, 60))
  await db.$executeRawUnsafe(
    'INSERT INTO XpBet (id, studentId, examId, examTitle, stake, prediction, totalQuestions, status, targetType) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id(), opts.studentId, opts.examId, targetTitle, stake, prediction, totalQ, 'locked', targetType
  )
  return { ok: true, totalQuestions: totalQ }
}

/** تسوية التوقعات — بتتنادى تلقائيًا من computeStudentState
 *  (ج2) بتسوّى توقعات الواجبات والامتحانات حسب targetType */
export async function settleBets(studentId: string): Promise<void> {
  try {
    var pending: any = await db.$queryRawUnsafe("SELECT * FROM XpBet WHERE studentId = ? AND status = 'locked'", studentId) || []
    for (var i = 0; i < pending.length; i++) {
      var bet = pending[i]
      var betType = String(bet.targetType || 'exam')
      var res: any = []
      try {
        if (betType === 'homework') {
          res = await db.$queryRawUnsafe('SELECT score, maxScore FROM HomeworkResult WHERE homeworkId = ? AND studentId = ? LIMIT 1', bet.examId, studentId)
        } else {
          res = await db.$queryRawUnsafe('SELECT score, maxScore FROM ExamResult WHERE examId = ? AND studentId = ? LIMIT 1', bet.examId, studentId)
        }
      } catch (e) {}
      if (!res || !res.length) continue // لسه ما سلّمش
      var score = Number(res[0].score) || 0
      var maxScore = Number(res[0].maxScore) || 100
      var totalQ = Number(bet.totalQuestions) || 10
      var actual = Math.round((score / maxScore) * totalQ)
      var payout = 0
      var status = 'lost'
      if (actual === Number(bet.prediction)) { payout = Number(bet.stake) * 2; status = 'won' } // توقع تام → ضعف النقاط
      else if (Math.abs(actual - Number(bet.prediction)) === 1) { payout = Number(bet.stake); status = 'push' } // فارق سؤال واحد → رجعت نقاطك
      if (payout > 0) await awardXp(studentId, 'bet_settle', payout, 'حسم التوقع — ' + String(bet.examTitle || '').slice(0, 60))
      await db.$executeRawUnsafe(
        'UPDATE XpBet SET status = ?, payout = ?, actual = ?, settledAt = CURRENT_TIMESTAMP WHERE id = ?',
        status, payout, actual, String(bet.id)
      )
      var kind = betType === 'homework' ? 'الواجب' : 'الامتحان'
      var msg = status === 'won'
        ? '🎯 توقعك مظبوط بالحرف في ' + kind + ' «' + String(bet.examTitle || '').slice(0, 40) + '»! كسبت ' + payout + ' XP (ضعف النقاط)'
        : status === 'push'
          ? '😅 قربت جدًا — فارق سؤال واحد بس في ' + kind + '. رجعتلك نقاطك كاملة (' + payout + ' XP)'
          : '💸 التوقع بعيد في ' + kind + ' — نقاط المشاركة اتحرقت (' + Number(bet.stake) + ' XP). جرّب تاني وركّز أحسن!'
      try { await notifyStudent(studentId, 'gamify', status === 'won' ? '🏆 توقعك كسب!' : status === 'push' ? '🤝 قربت جدًا!' : '💔 التوقع مظبطش', msg) } catch (e) {}
    }
  } catch (e) { console.error('[gamify] settleBets fail', e) }
}

/** (ج2) إخفاء إشعار السؤال اليومي بالـ X — دايمًا للسلسلة/اليوم ده */
export async function dismissPopup(studentId: string, seriesId: string, day: number): Promise<boolean> {
  try {
    await db.$executeRawUnsafe(
      'INSERT OR IGNORE INTO GamifyPopupDismissal (studentId, seriesId, day) VALUES (?, ?, ?)',
      studentId, seriesId, Math.max(1, Math.floor(Number(day) || 1))
    )
    return true
  } catch (e) { return false }
}

export async function isPopupDismissed(studentId: string, seriesId: string, day: number): Promise<boolean> {
  try {
    var rows: any = await db.$queryRawUnsafe(
      'SELECT 1 as x FROM GamifyPopupDismissal WHERE studentId = ? AND seriesId = ? AND day = ? LIMIT 1',
      studentId, seriesId, Math.max(1, Math.floor(Number(day) || 1))
    )
    return !!(rows && rows.length)
  } catch (e) { return false }
}

export async function getStudentBets(studentId: string): Promise<any[]> {
  try {
    return await db.$queryRawUnsafe('SELECT * FROM XpBet WHERE studentId = ? ORDER BY createdAt DESC LIMIT 20', studentId) || []
  } catch (e) { return [] }
}

/* ----------------------------- الشارات ----------------------------- */

export async function getStudentBadges(studentId: string): Promise<any[]> {
  try {
    var badges: any = await db.$queryRawUnsafe('SELECT * FROM Badge WHERE active = 1 ORDER BY sort ASC, createdAt ASC') || []
    var unlocked: any = await db.$queryRawUnsafe('SELECT badgeId, unlockedAt FROM StudentBadge WHERE studentId = ?', studentId) || []
    var map: Record<string, string> = {}
    for (var u of unlocked) map[String(u.badgeId)] = String(u.unlockedAt)
    return badges.map(function (b: any) {
      return {
        id: String(b.id), name: String(b.name), desc: String(b.desc || ''), icon: String(b.icon || '🏅'),
        rarity: String(b.rarity || 'common'), conditionType: String(b.conditionType), threshold: Number(b.threshold) || 0,
        unlocked: !!map[String(b.id)], unlockedAt: map[String(b.id)] || null,
      }
    })
  } catch (e) { return [] }
}

/* ----------------------------- (ر23) متجر الشارات -----------------------------
 * طلب المستر الحرفي: «عايزك تضيف لي برده شويه شارات نشتريها» — شارات
 * بتتشرى بالـ XP اللي الطالب كسبه من التحدي اليومي. الشارة بتتعمل من
 * الأدمن بشرط «purchase» والـ threshold بيكون سعرها بالـ XP.
 * -------------------------------------------------------------------------- */
export async function buyBadge(opts: { studentId: string; grade?: string; badgeId: string }): Promise<any> {
  await ensureGamifyTables()
  var profile: any = await getOrCreateProfile(opts.studentId, opts.grade)
  var rows: any = await db.$queryRawUnsafe('SELECT * FROM Badge WHERE id = ? LIMIT 1', String(opts.badgeId)) || []
  if (!rows || !rows.length) return { ok: false, error: 'الشارة دي مش موجودة' }
  var badge = rows[0]
  if (!badge.active) return { ok: false, error: 'الشارة دي موقوفة دلوقتي' }
  if (String(badge.conditionType) !== 'purchase') return { ok: false, error: 'الشارة دي بت تتفتح بالإنجاز — مش للبيع' }
  var price = Math.max(1, Math.floor(Number(badge.threshold) || 1))
  var owned: any = await db.$queryRawUnsafe('SELECT id FROM StudentBadge WHERE studentId = ? AND badgeId = ? LIMIT 1', opts.studentId, String(badge.id)) || []
  if (owned && owned.length) return { ok: false, error: 'معاك الشارة دي أصلًا 👑' }
  if (Number(profile.xp) < price) return { ok: false, error: 'رصيدك (' + Math.floor(Number(profile.xp) || 0) + ' XP) مش كفاية — السعر ' + price + ' XP' }
  /* خصم السعر فورًا + فتح الشارة + تسجيلها في دفتر الـ XP */
  await awardXp(opts.studentId, 'badge_purchase', -price, 'شراء شارة: ' + String(badge.name || '').slice(0, 60))
  await db.$executeRawUnsafe(
    'INSERT OR IGNORE INTO StudentBadge (id, studentId, badgeId) VALUES (?, ?, ?)',
    id(), opts.studentId, String(badge.id)
  )
  try {
    await notifyStudent(opts.studentId, 'gamify_badge', '🏅 اشتريت شارة: ' + String(badge.name), String(badge.desc || 'شارتك الجديدة ظاهرة في معرض شاراتك — مبروك!'))
  } catch (e) {}
  return { ok: true, price: price, badgeName: String(badge.name || ''), xpLeft: Math.max(0, Number(profile.xp) - price) }
}

/** محرك فتح الشارات — بيقيّم كل الشارات ويفتح الجديدة + يبعت إشعار */
export async function checkBadges(studentId: string, grade?: string): Promise<void> {
  try {
    await ensureGamifyTables()
    var profile: any = await getOrCreateProfile(studentId, grade)
    var badges: any = await db.$queryRawUnsafe('SELECT * FROM Badge WHERE active = 1') || []
    if (!badges.length) return

    // المقاييس
    var streak = Number(profile.streak) || 0
    var xp = Number(profile.xp) || 0
    var attempts: any = await db.$queryRawUnsafe(
      'SELECT COUNT(*) AS c, SUM(correct) AS cc FROM GamifyAttempt WHERE studentId = ?', studentId
    ) || []
    var totalAttempts = Number(attempts[0] && attempts[0].c) || 0
    var correctAttempts = Number(attempts[0] && attempts[0].cc) || 0
    var accuracy = totalAttempts > 0 ? (correctAttempts / totalAttempts) * 100 : 0
    var daysDone: any = await db.$queryRawUnsafe(
      'SELECT COUNT(DISTINCT dayNumber) AS d FROM GamifyAttempt WHERE studentId = ? AND rewarded = 1', studentId
    ) || []
    var challengeDays = Number(daysDone[0] && daysDone[0].d) || 0
    // سرعة الواجب — أول واجب بدرجة 70%+ خلال 24 ساعة من نزوله
    var rocketOk = false
    try {
      var fast: any = await db.$queryRawUnsafe(
        "SELECT hr.id FROM HomeworkResult hr INNER JOIN Homework h ON h.id = hr.homeworkId " +
        "WHERE hr.studentId = ? AND hr.submittedAt <= datetime(h.createdAt, '+24 hours') " +
        "AND COALESCE(hr.score, 0) >= 0.7 * COALESCE(NULLIF(hr.maxScore, 0), 100) LIMIT 1",
        studentId
      ) || []
      rocketOk = fast.length > 0
    } catch (e) {}
    // (ر25) أيام تحدي XP اليومي الكاملة — 10/10 في يوم واحد (جدول XpDailyQuizAttempt
    //      بيتعمل ذاتيًا في xp-daily-quiz.ts — لو مش موجود لسه النتيجة صفر)
    var perfectDays = 0
    try {
      var pd: any = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM (SELECT dateKey FROM XpDailyQuizAttempt WHERE studentId = ? AND correct = 1 AND qIndex < 90 GROUP BY dateKey HAVING COUNT(*) >= 10)",
        studentId
      ) || []
      perfectDays = Number(pd[0] && pd[0].c) || 0
    } catch (e) {}

    /* (وN12) مقاييس الدفعة الجديدة — كل استعلام متسامح لوحده:
       إجابات الستريك الصح + أقصى يوم في الدورة + التوقعات المظبوطة
       + فتح صندوق الكنز + الواجبات المسلّمة + الامتحانات المحلولة */
    var streakCorrect = 0
    try {
      var sc: any = await db.$queryRawUnsafe(
        'SELECT COUNT(*) AS c FROM XpStreakAttempt WHERE studentId = ? AND correct = 1', studentId
      ) || []
      streakCorrect = Number(sc[0] && sc[0].c) || 0
    } catch (e) {}
    var streakBestDay = 0
    try {
      var sbd: any = await db.$queryRawUnsafe(
        'SELECT COALESCE(MAX(bestDay), 0) AS d FROM XpStreakState WHERE studentId = ?', studentId
      ) || []
      streakBestDay = Number(sbd[0] && sbd[0].d) || 0
    } catch (e) {}
    var betsWon = 0
    try {
      var bw: any = await db.$queryRawUnsafe(
        "SELECT COUNT(*) AS c FROM XpBet WHERE studentId = ? AND status = 'won'", studentId
      ) || []
      betsWon = Number(bw[0] && bw[0].c) || 0
    } catch (e) {}
    var boxOpens = 0
    try {
      var bo: any = await db.$queryRawUnsafe(
        'SELECT COUNT(*) AS c FROM MysteryBoxLog WHERE studentId = ?', studentId
      ) || []
      boxOpens = Number(bo[0] && bo[0].c) || 0
    } catch (e) {}
    var homeworkDone = 0
    try {
      var hd: any = await db.$queryRawUnsafe(
        'SELECT COUNT(*) AS c FROM HomeworkResult WHERE studentId = ?', studentId
      ) || []
      homeworkDone = Number(hd[0] && hd[0].c) || 0
    } catch (e) {}
    var examsDone = 0
    try {
      var ed: any = await db.$queryRawUnsafe(
        'SELECT COUNT(*) AS c FROM ExamResult WHERE studentId = ?', studentId
      ) || []
      examsDone = Number(ed[0] && ed[0].c) || 0
    } catch (e) {}

    var unlockedNow: any = await db.$queryRawUnsafe('SELECT badgeId FROM StudentBadge WHERE studentId = ?', studentId) || []
    var have = new Set(unlockedNow.map(function (r: any) { return String(r.badgeId) }))

    for (var i = 0; i < badges.length; i++) {
      var b = badges[i]
      if (have.has(String(b.id))) continue
      var ok = false
      var ct = String(b.conditionType)
      /* (ر23) شارات المتجر — بتتشرى بالـ XP من seekBuyBadge — عمرها ما بتفتح تلقائي */
      if (ct === 'purchase') continue
      if (ct === 'streak_days') ok = streak >= (Number(b.threshold) || 7)
      else if (ct === 'xp_total') ok = xp >= (Number(b.threshold) || 500)
      else if (ct === 'accuracy') ok = totalAttempts >= 15 && accuracy >= (Number(b.threshold) || 90)
      else if (ct === 'challenge_days') ok = challengeDays >= (Number(b.threshold) || 10)
      else if (ct === 'homework_speed') ok = rocketOk
      // (ر25) شارات تحدي XP اليومي — أيام كاملة 10/10 في اليوم الواحد
      else if (ct === 'xp_perfect_days') ok = perfectDays >= Math.max(1, Number(b.threshold) || 1)
      // (وN12) شارات الدفعة الجديدة — إنجازات حقيقية من كل أرجاء المنصة
      else if (ct === 'xp_streak_correct') ok = streakCorrect >= Math.max(1, Number(b.threshold) || 1)
      else if (ct === 'xp_streak_best_day') ok = streakBestDay >= Math.max(1, Number(b.threshold) || 1)
      else if (ct === 'bets_won') ok = betsWon >= Math.max(1, Number(b.threshold) || 1)
      else if (ct === 'mystery_box') ok = boxOpens >= Math.max(1, Number(b.threshold) || 1)
      else if (ct === 'homework_done') ok = homeworkDone >= Math.max(1, Number(b.threshold) || 1)
      else if (ct === 'exams_done') ok = examsDone >= Math.max(1, Number(b.threshold) || 1)
      if (!ok) continue
      await db.$executeRawUnsafe(
        'INSERT OR IGNORE INTO StudentBadge (id, studentId, badgeId) VALUES (?, ?, ?)',
        id(), studentId, String(b.id)
      )
      try {
        await notifyStudent(studentId, 'gamify_badge', '🏅 شارة جديدة اتفتحت: ' + String(b.name), String(b.desc || 'مبروك! شارة جديدة في معرض شاراتك'))
      } catch (e) {}
    }
  } catch (e) { console.error('[gamify] checkBadges fail', e) }
}

/* ----------------------------- لوحات الترتيب ----------------------------- */

/** لوحة XP — منفصلة تمامًا عن النقاط الدراسية
 *  (وN8) إصلاح «اللوحة بتاعت الاكس بي بتقول مفيش وفي ناس كتير حلت»:
 *  3 محاولات قراءة متسامحة — أي مصدر فيه نقاط يرجّع ترتيب فوري:
 *    1) كاش GamifyProfile (الأسرع)
 *    2) دفتر XpLedger (مصدر كل نقطة — بيتصلح لو الكاش ناقص أو فاسد)
 *    3) محاولات التحدي نفسها (GamifyAttempt) — آخر خط أمان
 *  + توسيع حالات الطالب المقبولة ('approved','paid','active') زي باقي المنصة */
export async function xpLeaderboard(limit?: number): Promise<any[]> {
  var lim = Math.min(Number(limit) || 10, 50)
  try {
    await ensureGamifyTables()
    /* المحاولة 1 — كاش الملف */
    try {
      var rows: any = await db.$queryRawUnsafe(
        'SELECT s.name, s.grade, gp.xp, gp.streak, gp.bestStreak ' +
        'FROM GamifyProfile gp INNER JOIN Student s ON s.id = gp.studentId ' +
        "WHERE s.status IN ('approved','paid','active') AND gp.xp > 0 " +
        'ORDER BY gp.xp DESC, gp.bestStreak DESC LIMIT ?',
        lim
      ) || []
      if (rows.length) return rows.map(mapXpRow)
    } catch (e1) {}
    /* المحاولة 2 — دفتر XP (كل نقطة مسجلة هنا حتى لو الكاش ما اتحدثش) */
    try {
      var led: any = await db.$queryRawUnsafe(
        'SELECT s.name, s.grade, SUM(xl.amount) AS xpTotal ' +
        'FROM XpLedger xl INNER JOIN Student s ON s.id = xl.studentId ' +
        "WHERE s.status IN ('approved','paid','active') " +
        'GROUP BY xl.studentId, s.name, s.grade ' +
        'HAVING SUM(xl.amount) > 0 ' +
        'ORDER BY xpTotal DESC LIMIT ?',
        lim
      ) || []
      if (led.length) {
        return led.map(function (r: any, i: number) {
          return { rank: i + 1, name: String(r.name || 'طالب'), grade: String(r.grade || ''), xp: Math.round(Number(r.xpTotal) || 0), streak: 0, bestStreak: 0 }
        })
      }
    } catch (e2) {}
    /* المحاولة 3 — من محاولات التحدي مباشرة (صح = نقاط السؤال، تهدئة = 5) */
    try {
      var att: any = await db.$queryRawUnsafe(
        'SELECT s.name, s.grade, ' +
        'SUM(CASE WHEN ga.correct = 1 THEN COALESCE(NULLIF(ga.xp, 0), 20) ELSE (CASE WHEN ga.consoled = 1 THEN 5 ELSE 0 END) END) AS xpTotal ' +
        'FROM GamifyAttempt ga INNER JOIN Student s ON s.id = ga.studentId ' +
        "WHERE s.status IN ('approved','paid','active') " +
        'GROUP BY ga.studentId, s.name, s.grade ' +
        'HAVING xpTotal > 0 ' +
        'ORDER BY xpTotal DESC LIMIT ?',
        lim
      ) || []
      if (att.length) {
        return att.map(function (r: any, i: number) {
          return { rank: i + 1, name: String(r.name || 'طالب'), grade: String(r.grade || ''), xp: Math.round(Number(r.xpTotal) || 0), streak: 0, bestStreak: 0 }
        })
      }
    } catch (e3) {}
    /* المحاولة 4 (وN12) — نقاط تحدي الستريك الجديد (XpStreakState) —
       ده النظام اللي الطلاب بيحلوا فيه فعلًا (ر29)، فلو الكاش والدفتر
       مش متخسنين لأي سبب، اللوحة بتظهر فورًا من نقاط النظام الجديد.
       وبنجمع معها أي XP قديم موجود في الملف لو الملف شغال */
    try {
      var xs: any = await db.$queryRawUnsafe(
        'SELECT s.name, s.grade, st.totalPoints AS xpTotal, st.currentDay, st.bestDay ' +
        'FROM XpStreakState st INNER JOIN Student s ON s.id = st.studentId ' +
        "WHERE s.status IN ('approved','paid','active') AND st.totalPoints > 0 " +
        'ORDER BY st.totalPoints DESC LIMIT ?',
        lim
      ) || []
      if (xs.length) {
        return xs.map(function (r: any, i: number) {
          return { rank: i + 1, name: String(r.name || 'طالب'), grade: String(r.grade || ''), xp: Math.round(Number(r.xpTotal) || 0), streak: Number(r.currentDay) || 0, bestStreak: Number(r.bestDay) || 0 }
        })
      }
    } catch (e4) {}
    return []
  } catch (e) { return [] }
}

function mapXpRow(r: any, i: number) {
  return { rank: i + 1, name: String(r.name || 'طالب'), grade: String(r.grade || ''), xp: Math.round(Number(r.xp) || 0), streak: Number(r.streak) || 0, bestStreak: Number(r.bestStreak) || 0 }
}

/* (وN8) عدد أسئلة الهدف (امتحان/واجب) — مشترك بين GET الرهانات وplaceBet
   عشان التوقع يفضل متسق: أسئلة MCQ → عددهم، نماذج الامتحان → أول نموذج،
   واجب مكتوب من غير MCQ → 10 افتراضي (الحسم بالنسبة المئوية أصلاً) */
export async function deriveTargetQuestionCount(targetType: string, targetId: string): Promise<{ count: number; title: string }> {
  var count = 10
  var title = targetType === 'homework' ? 'واجب' : 'امتحان'
  try {
    if (String(targetType) === 'homework') {
      var hw: any = await db.$queryRawUnsafe('SELECT id, title, questions FROM Homework WHERE id = ? LIMIT 1', targetId) || []
      if (!hw.length) return { count: 0, title }
      title = String(hw[0].title || title)
      var hwQs = safeParse(hw[0].questions, [])
      if (Array.isArray(hwQs) && hwQs.length > 0) count = hwQs.length
    } else {
      var ex: any = await db.$queryRawUnsafe('SELECT id, title, questions, models FROM Exam WHERE id = ? LIMIT 1', targetId) || []
      if (!ex.length) return { count: 0, title }
      title = String(ex[0].title || title)
      var qs = safeParse(ex[0].questions, [])
      if (Array.isArray(qs) && qs.length > 0) count = qs.length
      else {
        // نماذج الامتحان — أول نموذج فيه أسئلة يحدد العدد
        var models = safeParse(ex[0].models, [])
        if (Array.isArray(models)) {
          for (var i = 0; i < models.length; i++) {
            var mq = models[i] && models[i].questions
            if (Array.isArray(mq) && mq.length > 0) { count = mq.length; break }
          }
        }
      }
    }
  } catch (e) {}
  return { count: Math.max(1, count), title }
}

/** وقت آخر تصفير للوحة الدراسية — عشان الكاش يتلغي فورًا */
export async function getLastLeaderboardReset(): Promise<string | null> {
  try {
    var rows: any = await db.$queryRawUnsafe("SELECT resetAt FROM LeaderboardReset WHERE id = 'reset' LIMIT 1") || []
    return rows.length ? String(rows[0].resetAt) : null
  } catch (e) { return null }
}

/* ----------------------------- (ر24) تحدي نقاط الـXP ----------------------------- */
/* طلب المستر حرفيًا: «عايزك تضيف التحدي بتاع نقاط الاكس بي وتخلي الجايزة
   على 200 جنيه من مستر شريف» — التحدي: اللي يجمع أعلى XP من غرفة التحدي
   (سؤال اليوم + صندوق الكنز + ضاعف نقاطك) يكسب الجايزة الكاش. صف واحد
   'main' بيتزرع تلقائيًا بجايزة 200 جنيه — المستر يقدر يغيّرها من
   تاب «تحدي الـXP» في لوحة الجوائز والتحدي (GamifyPanel). */

export interface XpChallengeRow {
  active: boolean; title: string; prize: number; prizeNote: string
  targetXp: number; endsAt: string
  winnerStudentId: string; winnerName: string; crownedAt: string | null
}

/** بيانات التحدي — بيتزرع الافتراضي (200 جنيه) أول مرة لو مش موجود */
export async function getXpChallenge(): Promise<XpChallengeRow> {
  await ensureGamifyTables()
  var row: any = null
  try {
    row = await db.$queryRawUnsafe('SELECT * FROM XpChallenge WHERE id = ? LIMIT 1', 'main')
    row = row && row.length ? row[0] : null
  } catch (e) { row = null }
  if (!row) {
    try {
      await db.$executeRawUnsafe(
        'INSERT INTO XpChallenge (id, title, prize, prizeNote, targetXp, endsAt, active) VALUES (?, ?, ?, ?, ?, "", 1)',
        'main', 'تحدي نقاط الـXP', 200, 'جنيه كاش من مستر شريف السيد 💰', 500
      )
    } catch (e) { console.error('[gamify] xp-challenge seed fail', e) }
    try {
      row = await db.$queryRawUnsafe('SELECT * FROM XpChallenge WHERE id = ? LIMIT 1', 'main')
      row = row && row.length ? row[0] : null
    } catch (e2) { row = null }
  }
  return {
    active: Number(row && row.active) === 1,
    title: String((row && row.title) || 'تحدي نقاط الـXP'),
    prize: Number(row && row.prize) || 200,
    prizeNote: String((row && row.prizeNote) || 'جنيه كاش من مستر شريف السيد 💰'),
    targetXp: Math.max(0, Number(row && row.targetXp) || 0),
    endsAt: String((row && row.endsAt) || ''),
    winnerStudentId: String((row && row.winnerStudentId) || ''),
    winnerName: String((row && row.winnerName) || ''),
    crownedAt: row && row.crownedAt ? String(row.crownedAt) : null,
  }
}

/** تحديث التحدي من لوحة الأدمن — الجايزة بتفترض 200 لو مش مبعتة */
export async function updateXpChallenge(patch: {
  title?: string; prize?: number; prizeNote?: string; targetXp?: number
  endsAt?: string; active?: boolean
}): Promise<void> {
  var cur = await getXpChallenge()
  var title = String(patch.title !== undefined ? patch.title : cur.title).slice(0, 120) || 'تحدي نقاط الـXP'
  var prize = Math.max(0, Number(patch.prize !== undefined ? patch.prize : cur.prize) || 0)
  if (!prize) prize = 200
  var prizeNote = String(patch.prizeNote !== undefined ? patch.prizeNote : cur.prizeNote).slice(0, 200) || 'جنيه كاش من مستر شريف السيد 💰'
  var targetXp = Math.max(0, Math.round(Number(patch.targetXp !== undefined ? patch.targetXp : cur.targetXp) || 0))
  var endsAt = String(patch.endsAt !== undefined ? patch.endsAt : cur.endsAt || '').slice(0, 10)
  if (endsAt && !/^\d{4}-\d{2}-\d{2}$/.test(endsAt)) endsAt = ''
  var active = patch.active !== undefined ? !!patch.active : cur.active
  await db.$executeRawUnsafe(
    'UPDATE XpChallenge SET title = ?, prize = ?, prizeNote = ?, targetXp = ?, endsAt = ?, active = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
    title, prize, prizeNote, targetXp, endsAt, active ? 1 : 0, 'main'
  )
}

/** منظر الطالب للتحدي — الجايزة + مكانه + ترتيبه + الخمسة الأوائل */
export async function getXpChallengeView(studentId: string): Promise<any> {
  var challenge = await getXpChallenge()
  // (وN12) الرصيد الحاكم من الدفتر — نفس رقم باقي الشاشات بالحرف
  var myXp = 0
  try { myXp = await syncStudentXpBalance(studentId) } catch (eX) { myXp = 0 }
  var myRank = 0
  try {
    var ahead: any = await db.$queryRawUnsafe(
      'SELECT COUNT(*) AS c FROM GamifyProfile gp INNER JOIN Student s ON s.id = gp.studentId ' +
      "WHERE s.status IN ('approved','paid') AND gp.xp > ?",
      myXp + 0.0001
    )
    myRank = Number(ahead && ahead.length ? ahead[0].c : 0) + (myXp > 0 ? 1 : 0)
  } catch (e) { myRank = myXp > 0 ? 1 : 0 }
  var top = await xpLeaderboard(5)
  return { challenge: challenge, myXp: myXp, myRank: myRank, top: top }
}

/* ----------------------------- تصفير لوحة الترتيب ----------------------------- */
/* طلب المستر حرفيًا: «عايزك تمسحه لي حاليًا وبعد كده تخليه شغال عادي»
   → كل النقاط القديمة بتتعلم عليها preReset=1 فبتختفي من اللوحة فورًا
   → أي نتيجة جديدة بعد التصفير بتتجمع عادي من الصفر (preReset=0) */

export async function resetAcademicLeaderboard(): Promise<{ ok: boolean; frozen: number }> {
  await ensureGamifyTables()
  var frozen = 0
  try {
    await db.$executeRawUnsafe('UPDATE PointsLedger SET preReset = 1 WHERE preReset IS NULL OR preReset = 0')
    var cnt: any = await db.$queryRawUnsafe('SELECT COUNT(*) AS c FROM PointsLedger WHERE preReset = 1') || []
    frozen = Number(cnt[0] && cnt[0].c) || 0
  } catch (e) { console.error('[gamify] reset freeze fail', e) }
  try {
    await db.$executeRawUnsafe(
      "INSERT INTO LeaderboardReset (id, resetAt) VALUES ('reset', CURRENT_TIMESTAMP) " +
      "ON CONFLICT(id) DO UPDATE SET resetAt = CURRENT_TIMESTAMP"
    )
  } catch (e) {
    try { await db.$executeRawUnsafe("INSERT OR REPLACE INTO LeaderboardReset (id, resetAt) VALUES ('reset', CURRENT_TIMESTAMP)") } catch (e2) {}
  }
  return { ok: true, frozen }
}

/* ----------------------------- تنبيه جماعي (المستر) ----------------------------- */
/* المستر يبعت «خش حل السؤال اليومي بسرعة» لكل اللي لسه ما حلوش النهاردة */

export async function nagUnsolvedStudents(grade?: string, customMsg?: string): Promise<{ notified: number }> {
  await ensureGamifyTables()
  var today = cairoDateKey()
  var series: any = null
  var students: any = []
  try {
    students = await db.$queryRawUnsafe(
      "SELECT id, grade FROM Student WHERE status IN ('approved','paid')" + (grade ? ' AND grade = ?' : ''),
      ...(grade ? [grade] : [])
    ) || []
  } catch (e) { students = [] }
  var notified = 0
  var msg = String(customMsg || '⚡ خش حل السؤال اليومي بسرعة! السؤال لسه مستنياك والجوائز مستنية — حله قبل منتصف الليل 🔥')
  for (var i = 0; i < students.length; i++) {
    var st = students[i]
    try {
      series = await getActiveSeries(String(st.grade))
      if (!series) continue
      var state = await computeStudentState(String(st.id), String(st.grade))
      if (state.todayTotal > 0 && state.todayAnsweredCount < state.todayTotal) {
        await notifyStudent(String(st.id), 'gamify_nag', '📣 من مستر شريف', msg)
        notified++
      }
    } catch (e) { /* تجاهل طالب واحد فاشل */ }
  }
  return { notified }
}
