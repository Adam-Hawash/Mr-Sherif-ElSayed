// @ts-nocheck
// FILE: src/app/api/gamify/badge/buy/route.ts
// (ر23) متجر الشارات — شراء شارة بالـ XP (طلب المستر: «شارات نشتريها»)
//   POST { studentId, grade?, badgeId } → خصم السعر من رصيد الـ XP + فتح الشارة
//   + تسجيل العملية في دفتر الـ XP وإشعار للطالب.
import { NextRequest, NextResponse } from 'next/server'
import { buyBadge } from '@/lib/gamify'

export async function POST(req: NextRequest) {
  try {
    var body = await req.json()
    var result = await buyBadge({
      studentId: String(body.studentId || ''),
      grade: String(body.grade || ''),
      badgeId: String(body.badgeId || ''),
    })
    if (!result.ok) return NextResponse.json(result, { status: 400 })
    return NextResponse.json(result)
  } catch (error) {
    console.error('gamify badge buy POST error:', error)
    return NextResponse.json({ ok: false, error: 'خطأ في شراء الشارة — جرب تاني' }, { status: 500 })
  }
}
