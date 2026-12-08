// @ts-nocheck
// FILE: src/app/api/gamify/xp-challenge/route.ts
// (ر24) تحدي نقاط الـXP — طلب المستر الحرفي: «التحدي بتاع نقاط الاكس بي —
// عايزك تضيفه وتخلي الجايزة على 200 جنيه من مستر شريف»
//   • GET ?studentId= → بيانات التحدي (الجايزة/الهدف/تاريخ القفل) +
//     رصيد الطالب الحالي + ترتيبه + الخمسة الأوائل — من غير أي بيانات حساسة
import { NextRequest, NextResponse } from 'next/server'
import { getXpChallengeView } from '@/lib/gamify'

export async function GET(req: NextRequest) {
  try {
    var studentId = new URL(req.url).searchParams.get('studentId') || ''
    if (!studentId) return NextResponse.json({ error: 'studentId مطلوب' }, { status: 400 })
    var view = await getXpChallengeView(studentId)
    return NextResponse.json(view)
  } catch (error) {
    console.error('gamify xp-challenge GET error:', error)
    /* فشل صامت — الغرفة شغالة من دون التحدي، ممنوع نكسرها */
    return NextResponse.json({ challenge: null, myXp: 0, myRank: 0, top: [] })
  }
}
