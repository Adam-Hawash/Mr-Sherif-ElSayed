// @ts-nocheck
// FILE: src/app/api/gamify/xp-daily-quiz/route.ts
// (2026-ر25) تحدي XP اليومي اليومي — بتفتح أوتوماتيك كل يوم:
//   GET  → حالة النهاردة: الـ 10 أسئلة (من غير الإجابة الصح أبدًا) + تقدم الطالب
//          + الجايزة (200 جنيه من مستر شريف) + مكافأة الإتمام
//   POST → تسجيل إجابة — صح = XP متدرج + ستريك + مكافأة إتمام عند 10/10
//          غلط = محاولة تانية + رسالة تشجيع (زي التحدي اليومي بالظبط)
import { NextRequest, NextResponse } from 'next/server'
import { computeXpDailyQuizState, answerXpDailyQuiz } from '@/lib/xp-daily-quiz'

export async function GET(req: NextRequest) {
  try {
    var studentId = new URL(req.url).searchParams.get('studentId') || ''
    if (!studentId) return NextResponse.json({ ok: false, error: 'studentId مطلوب' }, { status: 400 })
    var state = await computeXpDailyQuizState(studentId)
    return NextResponse.json(state)
  } catch (error) {
    console.error('xp challenge state error:', error)
    return NextResponse.json({ ok: false, error: 'خطأ في تحميل تحدي XP اليومي' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    var body = await req.json()
    var studentId = String(body.studentId || '')
    var qIndex = Number(body.qIndex)
    var choiceIndex = Number(body.choiceIndex)
    if (!studentId || isNaN(qIndex) || isNaN(choiceIndex)) {
      return NextResponse.json({ ok: false, error: 'بيانات ناقصة' }, { status: 400 })
    }
    var result = await answerXpDailyQuiz({ studentId, qIndex, choiceIndex })
    if (!result.ok) return NextResponse.json(result, { status: 400 })
    return NextResponse.json(result)
  } catch (error) {
    console.error('xp challenge answer error:', error)
    return NextResponse.json({ ok: false, error: 'خطأ في تسجيل الإجابة' }, { status: 500 })
  }
}
