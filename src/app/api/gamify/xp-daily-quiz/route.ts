// @ts-nocheck
// FILE: src/app/api/gamify/xp-daily-quiz/route.ts
// (2026-ر29) تحدي الستريك اليومي — سؤال واحد إنجليزي في اليوم × 10 أيام:
//   GET  → حالة النهاردة: سؤال اليوم (من غير الإجابة الصح) + تقدم الستريك 1..10
//          + النقط (دورة/إجمالي) + لوحة صدارة جايزة الـ 200 جنيه + العدّاد التنازلي
//   POST → { studentId, choiceIndex } — المحاولة 1: صح = 20 نقطه / غلط = محاولة تانية
//          المحاولة 2: صح = 10 نقط / غلط = 5 نقط وإقفال اليوم — فوّت يوم = إعادة من الأول
import { NextRequest, NextResponse } from 'next/server'
import { computeXpStreakState, answerXpStreak } from '@/lib/xp-daily-quiz'

export async function GET(req: NextRequest) {
  try {
    var studentId = new URL(req.url).searchParams.get('studentId') || ''
    if (!studentId) return NextResponse.json({ ok: false, error: 'studentId مطلوب' }, { status: 400 })
    var state = await computeXpStreakState(studentId)
    return NextResponse.json(state)
  } catch (error) {
    console.error('xp streak state error:', error)
    return NextResponse.json({ ok: false, error: 'خطأ في تحميل تحدي الستريك' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    var body = await req.json()
    var studentId = String(body.studentId || '')
    var choiceIndex = Number(body.choiceIndex)
    if (!studentId || isNaN(choiceIndex)) {
      return NextResponse.json({ ok: false, error: 'بيانات ناقصة' }, { status: 400 })
    }
    var result = await answerXpStreak({ studentId, choiceIndex })
    if (!result.ok && result.error) return NextResponse.json(result, { status: 400 })
    return NextResponse.json(result)
  } catch (error) {
    console.error('xp streak answer error:', error)
    return NextResponse.json({ ok: false, error: 'خطأ في تسجيل الإجابة' }, { status: 500 })
  }
}
