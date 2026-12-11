'use client'

// ============================================================
// FILE: src/components/student/gamify/XpStreakCard.tsx
// PURPOSE: (ر29) كارت تحدي الستريك في غرفة التحدي — طلب المستر:
//  «بيخش يشوف التفاصيل بتاعته — هو معاه كام نقطه، وآخر سؤال حله،
//   والسؤال اللي بكره يبقى فاضل له قد ايه، والرهانات والكلام ده»
//   1) كرة الأيام + شرائح 1..10 (زي كروت هدايا فيفا)
//   2) نقط الدورة / الإجمالي / ترتيبه في جايزة الـ 200 جنيه
//   3) آخر سؤال حله (بالإنجليزي) + نتيجته
//   4) عدّاد تنازلي حي للسؤال الجاي
//   5) لوحة الصدارة (أعلى جامعي نقط) + زرار فتح سؤال النهاردة
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Flame, Gift, Timer, Trophy, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

interface StreakCardState {
  ok: boolean
  dateKey: string
  today: {
    closed: boolean
    cycleDay: number
    tierLabel: string
    attemptsUsed: number
    question: { index: number; text: string; options: string[]; correctIndex?: number } | null
    result: { points: number; correct: boolean; myChoice: number; attemptNo: number; firstTry: boolean } | null
  }
  streak: { currentDay: number; cyclePoints: number; totalPoints: number; bestDay: number; completedCycles: number; answeredToday: boolean; resetToday: boolean }
  secondsToNext: number
  prize: { text: string; amount: number }
  days: number
  leaderboard: { rank: number; name: string; grade: string; totalPoints: number; isMe: boolean }[]
  myRank: number
}

function fmtCountdown(totalSec: number): string {
  var s = Math.max(0, Math.floor(totalSec))
  var h = Math.floor(s / 3600)
  var m = Math.floor((s % 3600) / 60)
  var sec = s % 60
  var pad = function (n: number) { return (n < 10 ? '0' : '') + n }
  return pad(h) + ':' + pad(m) + ':' + pad(sec)
}

function DayChips({ playedDay, days, closed }: { playedDay: number; days: number; closed: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {Array.from({ length: days }, function (_, i) {
        var d = i + 1
        var done = d < playedDay || (closed && d === playedDay)
        var isToday = !closed && d === playedDay
        return (
          <span
            key={d}
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-lg border text-[10px] font-extrabold',
              done
                ? 'border-amber-400/60 bg-amber-500/25 text-amber-200'
                : isToday
                  ? 'animate-pulse border-orange-400 bg-orange-500/30 text-orange-100'
                  : 'border-zinc-700/70 bg-zinc-800/60 text-zinc-500',
            )}
          >
            {done ? '🔥' : d}
          </span>
        )
      })}
    </div>
  )
}

export function XpStreakCard({ studentId, onChanged }: { studentId: string; onChanged?: () => void }) {
  const [state, setState] = useState<StreakCardState | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)

  const load = useCallback(async function () {
    if (!studentId) return
    try {
      const res = await fetch('/api/gamify/xp-daily-quiz?studentId=' + encodeURIComponent(studentId), { cache: 'no-store' })
      const data = await res.json()
      if (res.ok && data && data.ok !== false) {
        setState(data as StreakCardState)
        setSecondsLeft(Number(data.secondsToNext) || 0)
      }
    } catch (e) { /* صامت */ }
  }, [studentId])

  useEffect(function () {
    if (!studentId) return
    const kick = setTimeout(function () { load() }, 0)
    const onSync = function () { load() }
    try { window.addEventListener('gamify-state-updated', onSync) } catch (e) {}
    try { window.addEventListener('xp-streak-refresh', onSync) } catch (e) {}
    return function () {
      clearTimeout(kick)
      try {
        window.removeEventListener('gamify-state-updated', onSync)
        window.removeEventListener('xp-streak-refresh', onSync)
      } catch (e) {}
    }
  }, [studentId, load])

  /* العدّاد الحي */
  useEffect(function () {
    const t = setInterval(function () { setSecondsLeft(function (s) { return Math.max(0, s - 1) }) }, 1000)
    return function () { clearInterval(t) }
  }, [])

  if (!studentId) return null
  if (!state) return <Skeleton className="h-64 w-full rounded-2xl bg-zinc-800/80" />

  const s = state.streak
  const playedDay = state.today.cycleDay
  const closed = state.today.closed
  const result = state.today.result
  const q = state.today.question
  const nextDayNo = closed ? (playedDay >= state.days ? 1 : playedDay + 1) : playedDay

  return (
    <Card className="gap-3 rounded-2xl border-amber-500/35 bg-gradient-to-br from-amber-950/50 via-zinc-900/70 to-zinc-900 py-4 text-zinc-100 shadow-[0_0_30px_rgba(245,158,11,0.15)]">
      <CardHeader className="gap-2 px-4 pb-0">
        <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base font-extrabold text-amber-200">
          <span className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-400" />
            تحدي الستريك اليومي
            <Badge className="border-amber-500/40 bg-amber-500/15 text-[10px] font-bold text-amber-300">
              سؤال إنجليزي واحد كل يوم × {state.days}
            </Badge>
          </span>
          <Badge className="border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
            <Zap className="mr-1 h-3 w-3" />نقاط تحديك: {s.totalPoints}
          </Badge>
        </CardTitle>

        {/* الجايزة */}
        <div className="rounded-xl border border-amber-400/40 bg-gradient-to-l from-amber-500/20 to-orange-500/10 px-3 py-2.5 text-xs font-extrabold leading-relaxed text-amber-200">
          🏆 جايزة الستريك: 200 جنيه كاش من مستر شريف السيد — اللي يجمع أكبر عدد نقط بيكسب!
          <span className="mt-0.5 block text-[11px] font-bold text-amber-300/90">
            صح أول محاولة +20 • صح بعد غلط +10 • غلط +5 • عندك محاولتين في اليوم • فوّت يوم = تبدأ من الأول 🔥
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 px-4">
        {/* الكرة + شرائح الأيام + النقاط */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 px-3 py-3">
          <div className="relative h-[70px] w-[70px] shrink-0">
            <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
              <circle cx="38" cy="38" r="30" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
              <circle
                cx="38" cy="38" r="30" fill="none" stroke="#f59e0b" strokeWidth="7" strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 30}
                strokeDashoffset={2 * Math.PI * 30 * (1 - Math.min(1, (closed ? playedDay : s.currentDay) / state.days))}
                className="transition-[stroke-dashoffset] duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-black leading-none text-amber-300">{closed ? playedDay : s.currentDay}</span>
              <span className="text-[9px] font-bold text-zinc-500">من {state.days}</span>
            </div>
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <DayChips playedDay={playedDay} days={state.days} closed={closed} />
            <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
              <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-300">نقط الدورة: {s.cyclePoints}</span>
              <span className="rounded-full border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">إجمالي التحدي: {s.totalPoints}</span>
              <span className="rounded-full border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">ترتيبك: {state.myRank > 0 ? '#' + state.myRank : '—'}</span>
              {s.completedCycles > 0 && (
                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-300">دورات كاملة: {s.completedCycles}</span>
              )}
            </div>
          </div>
        </div>

        {/* إشعار الفوت */}
        {s.resetToday && !closed && (
          <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-center text-[11px] font-extrabold text-red-200">
            💥 فوّت يوم من غير حل — الستريك بدأ من الأول! النهاردة اليوم 1 من دورة جديدة.
          </p>
        )}

        {/* زرار حل سؤال النهاردة */}
        {!closed ? (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
            <button
              onClick={function () { try { window.dispatchEvent(new Event('xp-streak-open')) } catch (e) {} }}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 text-base font-black text-zinc-950 shadow-[0_4px_18px_rgba(245,158,11,0.4)] transition-all hover:scale-[1.01] hover:from-amber-400 hover:to-orange-400 active:scale-[0.99]"
            >
              <Flame className="h-5 w-5 animate-pulse" />
              حل سؤال النهاردة — اليوم {playedDay} من {state.days} (متبقي {2 - state.today.attemptsUsed} محاولات)
            </button>
          </motion.div>
        ) : (
          <>
            {/* آخر سؤال حله + نتيجته — طلب المستر: «آخر سؤال حله» */}
            {q && result && (
              <div className="rounded-2xl border border-zinc-700/70 bg-zinc-900/70 p-3">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold text-zinc-500">آخر سؤال حليته — {state.today.tierLabel}</span>
                  <span className={cn('text-[10px] font-extrabold', result.correct ? 'text-emerald-300' : 'text-orange-300')}>
                    {result.correct ? (result.firstTry ? '✅ صح من أول محاولة' : '✅ صح من المحاولة التانية') : '❌ غلط — + ' + result.points + ' مشاركة'}
                  </span>
                </div>
                <p dir="ltr" className="mb-2 text-left text-sm font-bold text-zinc-100">{q.text}</p>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span className="rounded-full border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                    إجابتك: <span dir="ltr" className="inline">{q.options[result.myChoice] !== undefined ? q.options[result.myChoice] : '—'}</span>
                  </span>
                  {!result.correct && q.correctIndex !== undefined && (
                    <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                      الصح: <span dir="ltr" className="inline">{q.options[q.correctIndex]}</span>
                    </span>
                  )}
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-300">+{result.points} نقطه</span>
                </div>
              </div>
            )}

            {/* عدّاد السؤال الجاي — طلب المستر: «السؤال اللي بكره يبقى فاضل له قد ايه» */}
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3 py-3">
              <Timer className="h-4 w-4 text-amber-300" />
              <p className="text-xs font-extrabold text-amber-200">
                السؤال الجاي — اليوم {nextDayNo} من {state.days} — بعد{' '}
                <span dir="ltr" className="font-black tabular-nums text-amber-300">{fmtCountdown(secondsLeft)}</span>
              </p>
            </div>
          </>
        )}

        {/* لوحة الصدارة — أعلى جامعي نقط في جايزة الـ 200 جنيه */}
        <div className="rounded-2xl border border-zinc-700/70 bg-zinc-900/60 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold text-amber-200">
            <Trophy className="h-3.5 w-3.5 text-amber-300" />
            ترتيب جايزة الـ {state.prize.amount} جنيه — أعلى جامعي نقط
          </p>
          {state.leaderboard.length === 0 ? (
            <p className="text-center text-[11px] text-zinc-500">الصدارة فاضية — حلي سؤال النهاردة وكن الأول! 🚀</p>
          ) : (
            <div className="space-y-1.5">
              {state.leaderboard.map(function (row) {
                return (
                  <div
                    key={row.rank + '-' + row.name}
                    className={cn(
                      'flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold',
                      row.isMe
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                        : 'border-zinc-700/60 bg-zinc-800/50 text-zinc-300',
                    )}
                  >
                    <span className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-black',
                      row.rank === 1 ? 'bg-amber-400 text-zinc-950' : row.rank === 2 ? 'bg-zinc-400 text-zinc-950' : row.rank === 3 ? 'bg-orange-700 text-white' : 'bg-zinc-700 text-zinc-300',
                    )}>
                      {row.rank}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{row.name}{row.isMe ? ' (إنت)' : ''}</span>
                    <span className="flex shrink-0 items-center gap-1 text-amber-300">
                      <Zap className="h-3 w-3" />{row.totalPoints}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
          <p className="mt-2 flex items-center gap-1 text-[10px] text-zinc-500">
            <Gift className="h-3 w-3" />
            مستر شريف بيعلن الفايز من لوحة التحكم بعد قفل الترتيب — كمّل نقطك لحد ما تتصدر! 💰
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
