'use client'

// ============================================================
// FILE: src/components/student/gamify/XpStreakModal.tsx
// PURPOSE: (ر29) شاشة تحدي الستريك اليومي — طلب المستر بالحرف:
//  «اول ما الطالب يفتح المنصه على الجهاز بتاعه يجي له زي شاشه في النص
//   واخده نص — مربع كبير فيه الاسئله والاسئله بالانجليزي — سؤال واحد
//   في اليوم بعدد الايام 1 لحد 10»
// درس البحث (فيفا): أشهر شكوى «ضيّعت استريك 335 يوم لأنني نسيت أدّعي الهدية»
//   → المودال بيتفتح لوحده أول ما الطالب يخش — مستحيل ينسى سؤال اليوم.
//   + كرة (حل دور) بتورّي اليوم X من 10 + شرائح الأيام زي كروت هدايا فيفا
//   + عدّاد تنازلي حي للسؤال الجاي + كرة عائمة لو قفل الشاشة من غير حل.
// القواعد: صح أول = 20 • صح بعد غلط = 10 • غلط = 5 • فوّت يوم = من الأول.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Flame, Gift, Timer, X, Zap } from 'lucide-react'
/* (وN9-ب) تحية الكارت باسم الطالب — «الكارت يكون مكتوب أهلا واسم الطالب» */
import { Hand } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

/* ---------- أنواع الحالة (متطابقة مع GET /api/gamify/xp-daily-quiz) ---------- */

interface StreakQuestion {
  index: number
  text: string
  options: string[]
  correctIndex?: number
}
interface StreakToday {
  closed: boolean
  cycleDay: number
  tierLabel: string
  attemptsUsed: number
  question: StreakQuestion | null
  result: { points: number; correct: boolean; myChoice: number; attemptNo: number; firstTry: boolean } | null
  pointsRules: { firstTry: number; secondTry: number; wrong: number }
}
interface StreakState {
  ok: boolean
  dateKey: string
  today: StreakToday
  streak: { currentDay: number; cyclePoints: number; totalPoints: number; bestDay: number; completedCycles: number; answeredToday: boolean; resetToday: boolean }
  secondsToNext: number
  prize: { text: string; amount: number }
  days: number
  leaderboard: { rank: number; name: string; grade: string; totalPoints: number; isMe: boolean }[]
  myRank: number
}

const CHOICE_LETTERS = ['A', 'B', 'C', 'D']

function fmtCountdown(totalSec: number): string {
  var s = Math.max(0, Math.floor(totalSec))
  var h = Math.floor(s / 3600)
  var m = Math.floor((s % 3600) / 60)
  var sec = s % 60
  var pad = function (n: number) { return (n < 10 ? '0' : '') + n }
  return pad(h) + ':' + pad(m) + ':' + pad(sec)
}

/** كرة تقدم اليوم X من 10 — «حل دور» زي ما المستر وصف */
function DayRing({ day, days }: { day: number; days: number }) {
  var r = 30
  var c = 2 * Math.PI * r
  var pct = Math.min(1, Math.max(0, day / days))
  return (
    <div className="relative h-[76px] w-[76px] shrink-0">
      <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
        <circle
          cx="38" cy="38" r={r} fill="none" stroke="url(#streakRingGrad)" strokeWidth="7"
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
          className="transition-[stroke-dashoffset] duration-700"
        />
        <defs>
          <linearGradient id="streakRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f97316" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-black leading-none text-amber-300">{day}</span>
        <span className="text-[9px] font-bold text-zinc-500">من {days}</span>
      </div>
    </div>
  )
}

/** شرائح الأيام 1..10 — زي كروت الهدايا اليومية في فيفا */
function DayChips({ playedDay, days, closed }: { playedDay: number; days: number; closed: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {Array.from({ length: days }, function (_, i) {
        var d = i + 1
        var done = closed ? d < playedDay : d < playedDay
        var isToday = closed ? d === playedDay : d === playedDay
        return (
          <span
            key={d}
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-lg border text-[10px] font-extrabold',
              done
                ? 'border-amber-400/60 bg-amber-500/25 text-amber-200'
                : isToday
                  ? 'animate-pulse border-orange-400 bg-orange-500/30 text-orange-100 shadow-[0_0_10px_rgba(249,115,22,0.5)]'
                  : 'border-zinc-700/70 bg-zinc-800/60 text-zinc-500',
            )}
            title={done ? 'اليوم ' + d + ' خلص ✅' : isToday ? 'سؤال اليوم' : 'مستني يومه'}
          >
            {done ? '🔥' : d}
          </span>
        )
      })}
    </div>
  )
}

/* (وN9-ب) المودال بقى بيدعم:
   • studentName — كارت الترحيب «أهلا يا فلان» باسم صاحب الحساب نفسه
   • onSettled — الكارت خلص (حل/قفل) أو الحساب محلّي أصلًا → قايمة حسابات
     الجهاز على الصفحة الرئيسية بتنتقل للحساب الجاي («كل حساب يبقى مستقل —
     يجي له مرة ومرة للحساب التاني») — اختياري: التركيب العادي مش بيمرره */
export function XpStreakModal({ studentId, studentName, onSettled }: {
  studentId: string
  studentName?: string
  onSettled?: () => void
}) {
  const [state, setState] = useState<StreakState | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<number | null>(null)
  const [wrongIdx, setWrongIdx] = useState<number | null>(null)
  const [retryMsg, setRetryMsg] = useState('')
  const [secondsLeft, setSecondsLeft] = useState(0)
  const skipKeyRef = useRef('')
  const settledRef = useRef(false)
  const answeredHereRef = useRef(false)
  const onSettledRef = useRef<(() => void) | undefined>(onSettled)
  onSettledRef.current = onSettled

  /* إبلاغ قايمة الحسابات إن الكارت ده خلص — مرة واحدة لكل مونت */
  const fireSettled = useCallback(function () {
    if (settledRef.current) return
    settledRef.current = true
    try { if (onSettledRef.current) onSettledRef.current() } catch (e) {}
  }, [])

  /* تحميل الحالة — لو سؤال اليوم لسه ما اتحلّش المودال بيفتح لوحده (درس فيفا) */
  const load = useCallback(async function () {
    if (!studentId) return null
    try {
      const res = await fetch('/api/gamify/xp-daily-quiz?studentId=' + encodeURIComponent(studentId), { cache: 'no-store' })
      const data = await res.json()
      if (res.ok && data && data.ok !== false) {
        setState(data as StreakState)
        setSecondsLeft(Number(data.secondsToNext) || 0)
        /* (وN9-ب) مفتاح الإخفاء لكل حساب — الحسابين على نفس الجهاز كل واحد
           ليه ظهوره المستقل «مرة واحدة في اليوم» */
        skipKeyRef.current = 'xp_streak_skip_' + String(studentId) + '_' + String(data.dateKey)
        if (!data.streak.answeredToday) {
          if (typeof window !== 'undefined' && !window.sessionStorage.getItem(skipKeyRef.current)) {
            setTimeout(function () { setOpen(true) }, 1500)
          }
        } else {
          /* الحساب محلّي النهاردة أصلًا (من الأول — حل في البورتال/جهاز تاني) →
             مفيش كارت يظهر — ننقل الطلبية للحساب الجاي على طول.
             لكن لو الحل حصل جوه المونت ده نفسه → النتيجة لازم تتشاف الأول
             والإنهاء بيجي من قفل الكارت مش من هنا */
          if (!answeredHereRef.current) fireSettled()
        }
        return data
      }
    } catch (e) { /* صامت — المنصة شغالة من غير المودال */ }
    return null
  }, [studentId, fireSettled])

  useEffect(function () {
    if (!studentId) return
    let alive = true
    const kick = setTimeout(async function () {
      await load()
    }, 1200)
    const onOpen = function () { setOpen(true) }
    const onRefresh = function () { load() }
    try {
      window.addEventListener('xp-streak-open', onOpen)
      window.addEventListener('xp-streak-refresh', onRefresh)
    } catch (e) {}
    return function () {
      alive = false
      clearTimeout(kick)
      try {
        window.removeEventListener('xp-streak-open', onOpen)
        window.removeEventListener('xp-streak-refresh', onRefresh)
      } catch (e) {}
    }
  }, [studentId, load])

  /* العدّاد التنازلي الحي للسؤال الجاي */
  useEffect(function () {
    if (!open) return
    const t = setInterval(function () {
      setSecondsLeft(function (s) { return Math.max(0, s - 1) })
    }, 1000)
    return function () { clearInterval(t) }
  }, [open])

  const close = function () {
    setOpen(false)
    setWrongIdx(null)
    setRetryMsg('')
    // قفل من غير حل = ما يفتحش تاني في نفس الجلسة (الكرة العائمة هتفضل شغالة)
    if (state && !state.streak.answeredToday && skipKeyRef.current) {
      try { window.sessionStorage.setItem(skipKeyRef.current, '1') } catch (e) {}
    }
    /* (وN9-ب) الكارت خلص — قايمة حسابات الجهاز تنتقل للحساب الجاي */
    fireSettled()
  }

  async function answer(choiceIndex: number) {
    if (!state || busy !== null || state.today.closed) return
    setBusy(choiceIndex)
    try {
      const res = await fetch('/api/gamify/xp-daily-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, choiceIndex }),
      })
      const data = await res.json()
      if (!res.ok || !(data && data.ok)) throw new Error(String((data && data.error) || 'خطأ في تسجيل الإجابة'))
      if (data.canRetry) {
        // غلط أول محاولة — محاولة تانية متاحة (من غير كشف الإجابة)
        setWrongIdx(choiceIndex)
        setRetryMsg(String(data.message || 'غلط! عندك محاولة تانية 💪'))
        setState(function (prev) {
          if (!prev) return prev
          return { ...prev, today: { ...prev.today, attemptsUsed: Number(data.attemptsUsed) || 1 } }
        })
      } else {
        // اليوم اتقفل — نجيب الحالة الكاملة ونعرض النتيجة
        // (النتيجة بتتشاف هنا — الإنهاء/الانتقال للحساب الجاي عند القفل بس)
        answeredHereRef.current = true
        setWrongIdx(null)
        setRetryMsg('')
        await load()
        try { window.dispatchEvent(new Event('gamify-state-updated')) } catch (e) {}
        try { window.dispatchEvent(new Event('xp-streak-refresh')) } catch (e) {}
      }
    } catch (e) {
      setRetryMsg(e instanceof Error ? e.message : 'خطأ في تسجيل الإجابة')
    } finally {
      setBusy(null)
    }
  }

  if (!studentId || !state) return null

  const s = state.streak
  const playedDay = state.today.cycleDay
  const closed = state.today.closed
  const result = state.today.result
  const q = state.today.question
  const rules = state.today.pointsRules

  return (
    <>
      {/* كرة عائمة — لو الطالب قفل المودال من غير حل (مستحيل ينسى — درس فيفا) */}
      {!closed && !open && (
        <button
          onClick={function () { setOpen(true) }}
          /* (وN8) الكرة كانت bottom-4 left-4 — نفس مكان زرار «ثبّت التطبيق»
             العايم (FloatingInstallButton في layout على كل الصفحات) فبتتغطي
             وراه بالكامل تقريبًا — نفس صيغة وN14 لكارت معلومة اليوم:
             فوق الزرار بالضبط 1rem + 44px = 3.75rem مع احترام الـ safe-area */
          className="fixed left-4 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-[70] flex min-h-[44px] items-center gap-2 rounded-full border-2 border-amber-500/60 bg-gradient-to-l from-amber-500 to-orange-500 px-4 py-2 text-sm font-extrabold text-zinc-950 shadow-[0_4px_20px_rgba(245,158,11,0.45)] transition-transform hover:scale-105 active:scale-95"
          aria-label="افتح سؤال تحدي الستريك النهاردة"
        >
          <Flame className="h-4 w-4 animate-pulse" />
          <span>{studentName ? 'أهلا يا ' + studentName + ' — ' : ''}اليوم {playedDay} من {state.days} — حل سؤال النهاردة!</span>
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
            onClick={close}
            role="dialog"
            aria-modal="true"
            aria-label="تحدي الستريك اليومي"
          >
            <motion.div
              initial={{ scale: 0.9, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.94, y: 12, opacity: 0 }}
              transition={{ type: 'spring', damping: 24, stiffness: 300 }}
              onClick={function (e) { e.stopPropagation() }}
              className="max-h-[90dvh] w-[min(94vw,560px)] overflow-y-auto rounded-3xl border-2 border-amber-500/50 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black p-4 shadow-[0_0_60px_rgba(245,158,11,0.3)] sm:p-6"
            >
              {/* ترويسة المودال */}
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flame className="h-6 w-6 text-orange-400" />
                  <div>
                    <h2 className="bg-gradient-to-l from-amber-300 via-yellow-200 to-orange-400 bg-clip-text text-base font-black text-transparent sm:text-lg">
                      تحدي الستريك اليومي
                    </h2>
                    <p className="text-[10px] text-zinc-500">سؤال واحد كل يوم × {state.days} أيام — بالإنجليزي 🇬🇧</p>
                  </div>
                </div>
                {/* (وN9-ب) كارت الترحيب باسم صاحب الحساب — «أهلا واسم الطالب الأول بس —
                    كل حساب مستقل» — كل كارت بيحيي بصاحبه هو */}
                {studentName ? (
                  <span className="flex max-w-[45%] items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-extrabold text-emerald-200">
                    <Hand className="h-3 w-3 shrink-0" />
                    <span className="truncate">أهلا يا {studentName}</span>
                  </span>
                ) : null}
                <button
                  onClick={close}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800/80 text-zinc-400 transition-colors hover:bg-zinc-700 hover:text-zinc-100"
                  aria-label="قفل"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* الكرة + شرائح الأيام + النقاط */}
              <div className="mb-3 flex items-center gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 px-3 py-3">
                <DayRing day={closed ? playedDay : s.currentDay} days={state.days} />
                <div className="min-w-0 flex-1 space-y-2">
                  <DayChips playedDay={playedDay} days={state.days} closed={closed} />
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-300">
                      <Zap className="mr-1 inline h-3 w-3" />نقط الدورة: {s.cyclePoints}
                    </span>
                    <span className="rounded-full border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                      إجمالي التحدي: {s.totalPoints}
                    </span>
                    {s.completedCycles > 0 && (
                      <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                        دورات كاملة: {s.completedCycles}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* إشعار الفوت — الستريك اتفرّغ */}
              {s.resetToday && !closed && (
                <div className="mb-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-center text-xs font-extrabold text-red-200">
                  💥 فوّت يوم من غير حل — الستريك بدأ من الأول!<br />
                  <span className="text-[11px] font-bold text-red-300/90">النهاردة اليوم 1 من دورة جديدة — كمّل الـ 10 على طول ورجّع نقطك</span>
                </div>
              )}

              {/* شريط الجايزة */}
              <div className="mb-3 flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-gradient-to-l from-amber-500/20 to-orange-500/10 px-3 py-2">
                <Gift className="h-5 w-5 shrink-0 text-amber-300" />
                <p className="text-[11px] font-extrabold leading-snug text-amber-200">
                  الجايزة: <span className="animate-pulse text-base font-black text-amber-300">{state.prize.amount} جنيه</span> كاش من مستر شريف — اللي يجمع أكبر عدد نقط بيكسب!
                </p>
              </div>

              {closed && result ? (
                /* ---------- النتيجة — اليوم مقفول ---------- */
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-3"
                >
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-zinc-700/70 bg-zinc-900/70 px-4 py-5 text-center">
                    <motion.span
                      className="text-5xl"
                      animate={result.correct ? { scale: [1, 1.2, 1], rotate: [0, -8, 8, 0] } : {}}
                      transition={{ repeat: 3, duration: 0.9 }}
                    >
                      {result.correct ? '🎉' : '💪'}
                    </motion.span>
                    <p className={cn('text-lg font-black', result.correct ? 'text-emerald-300' : 'text-orange-300')}>
                      {result.correct
                        ? (result.firstTry ? 'صح من أول محاولة! +' + result.points + ' نقطه 🔥' : 'صح من المحاولة التانية! +' + result.points + ' نقطه')
                        : 'سؤال النهاردة خلص — + ' + result.points + ' نقطه مشاركة'}
                    </p>
                    <p className="text-[11px] font-bold text-zinc-400">
                      اليوم {playedDay} من {state.days} — نقط الدورة: {s.cyclePoints} • إجمالي التحدي: {s.totalPoints}
                    </p>
                    {s.completedCycles > 0 && playedDay >= state.days && closed && (
                      <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-extrabold text-emerald-200">
                        🏆 دورة كاملة من غير فوت! +50 XP مكافأة — إنت في ترتيب جايزة الـ 200 جنيه 💰
                      </p>
                    )}
                  </div>

                  {/* الإجابة الصح بتتكشف بعد الإقفال — الطالب بيتعلم */}
                  {q && !result.correct && q.correctIndex !== undefined && (
                    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
                      <p className="mb-1 text-[10px] font-extrabold text-emerald-300">الإجابة الصح كانت:</p>
                      <p dir="ltr" className="text-left text-sm font-bold text-emerald-100">
                        {CHOICE_LETTERS[q.correctIndex]}. {q.options[q.correctIndex]}
                      </p>
                    </div>
                  )}

                  {/* عدّاد السؤال الجاي */}
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                    <Timer className="h-4 w-4 text-amber-300" />
                    <p className="text-xs font-extrabold text-amber-200">
                      السؤال الجاي (اليوم {closed && playedDay >= state.days ? 1 : playedDay + 1}) بعد{' '}
                      <span dir="ltr" className="font-black tabular-nums text-amber-300">{fmtCountdown(secondsLeft)}</span>
                    </p>
                  </div>

                  <Button
                    onClick={close}
                    className="min-h-12 w-full rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 text-base font-black text-zinc-950 hover:from-amber-400 hover:to-orange-400"
                  >
                    تمام — التفاصيل الكاملة في غرفة التحدي 🔥
                  </Button>
                </motion.div>
              ) : q ? (
                /* ---------- سؤال النهاردة — إنجليزي LTR ---------- */
                <div className="space-y-3">
                  {/* القواعد */}
                  <p className="rounded-xl border border-zinc-700/70 bg-zinc-800/60 px-3 py-2 text-center text-[10px] font-bold leading-relaxed text-zinc-300">
                    صح من أول محاولة = <b className="text-amber-300">+{rules.firstTry}</b> • صح بعد غلط = <b className="text-amber-300">+{rules.secondTry}</b> • غلط = <b className="text-amber-300">+{rules.wrong}</b> • عندك محاولتين بس!
                  </p>

                  <div className="rounded-2xl border border-amber-500/25 bg-zinc-900/80 p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-extrabold text-amber-300">
                        {state.today.tierLabel}
                      </span>
                      <span className="text-[10px] font-bold text-zinc-500">
                        محاولات: {state.today.attemptsUsed}/2
                      </span>
                    </div>
                    <p dir="ltr" className="text-left text-lg font-extrabold leading-relaxed text-white sm:text-xl">
                      {q.text}
                    </p>
                  </div>

                  {/* الاختيارات */}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map(function (opt, i) {
                      const isWrong = wrongIdx === i
                      return (
                        <button
                          key={i}
                          onClick={function () { answer(i) }}
                          disabled={busy !== null}
                          className={cn(
                            'flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 py-2.5 transition-all',
                            isWrong
                              ? 'animate-pulse border-orange-500/70 bg-orange-500/15 text-orange-100'
                              : 'border-zinc-700 bg-zinc-800/60 text-zinc-100 hover:border-amber-400/70 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50',
                          )}
                        >
                          <span
                            className={cn(
                              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-black',
                              isWrong ? 'border-orange-400 bg-orange-500 text-zinc-950' : 'border-amber-500/40 bg-amber-500/10 text-amber-300',
                            )}
                          >
                            {CHOICE_LETTERS[i]}
                          </span>
                          <span dir="ltr" className="min-w-0 flex-1 break-words text-left text-sm font-bold">{opt}</span>
                        </button>
                      )
                    })}
                  </div>

                  {/* رسالة المحاولة التانية */}
                  <AnimatePresence>
                    {retryMsg && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="rounded-xl border border-orange-500/50 bg-orange-500/15 px-4 py-3 text-center text-sm font-extrabold text-orange-200"
                      >
                        💪 {retryMsg}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : null}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
