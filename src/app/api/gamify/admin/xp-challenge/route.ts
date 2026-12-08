// @ts-nocheck
// FILE: src/app/api/gamify/admin/xp-challenge/route.ts
// (ر24) إدارة «تحدي نقاط الـXP» — للأدمن بس:
//   • GET  → إعدادات التحدي (الجايزة افتراضيًا 200 جنيه من مستر شريف) +
//            الوقفة الحالية (العشرة الأوائل بالـXP) + عدد المشاركين
//   • PUT  → actions:
//       'update'  → حفظ الإعدادات (العنوان/الجايزة/الهدف/تاريخ القفل/تشغيل)
//       'announce' → إشعار جماعي لكل الطلاب بالتحدي وجايزته
//       'crown'   → إعلان الفايز الحالي (الأعلى XP) بجايزته — إشعار للكل
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getXpChallenge, updateXpChallenge, xpLeaderboard } from '@/lib/gamify'
import { notifyStudents } from '@/lib/notify'
import { isAdmin } from '@/lib/video-guard-server'

/* حارس الأدمن — adminId من الـ body أو الكويري (نفس نمط السلاسل) */
async function guardAdmin(req: NextRequest, body?: any): Promise<boolean> {
  var adminId = (body && body.adminId) || new URL(req.url).searchParams.get('adminId') || ''
  return isAdmin(adminId)
}

export async function GET(req: NextRequest) {
  try {
    if (!(await guardAdmin(req))) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
    var challenge = await getXpChallenge()
    var top = await xpLeaderboard(10)
    var participants = 0
    try {
      var cnt: any = await db.$queryRawUnsafe(
        'SELECT COUNT(*) AS c FROM GamifyProfile gp INNER JOIN Student s ON s.id = gp.studentId ' +
        "WHERE s.status IN ('approved','paid') AND gp.xp > 0"
      ) || []
      participants = Number(cnt && cnt.length ? cnt[0].c : 0) || 0
    } catch (e) { participants = 0 }
    return NextResponse.json({ challenge: challenge, top: top, participants: participants })
  } catch (error) {
    console.error('gamify admin xp-challenge GET error:', error)
    return NextResponse.json({ error: 'خطأ في تحميل تحدي الـXP' }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  try {
    var body = await req.json()
    if (!(await guardAdmin(req, body))) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
    var action = String(body.action || 'update')

    if (action === 'update') {
      await updateXpChallenge({
        title: body.title,
        prize: body.prize,
        prizeNote: body.prizeNote,
        targetXp: body.targetXp,
        endsAt: body.endsAt,
        active: body.active,
      })
      var after = await getXpChallenge()
      return NextResponse.json({ ok: true, challenge: after })
    }

    if (action === 'announce') {
      var ch = await getXpChallenge()
      await notifyStudents({
        type: 'gamify_challenge',
        title: '🏆 تحدي نقاط الـXP نزل — الجايزة ' + ch.prize + ' ' + ch.prizeNote.replace('💰', '').trim(),
        body: 'اللي يجمع أعلى نقاط XP في غرفة التحدي يكسب جايزة ' + ch.prize + ' جنيه من مستر شريف السيد 💰 — اكسب XP من سؤال اليوم ⚡ وصندوق الكنز 💎 وضاعف نقاطك 🎯. التحدي بيقفل ' + (ch.endsAt ? 'يوم ' + ch.endsAt : 'لما المستر يعلن الفايز') + '. حظ سعيد! 🔥',
      })
      return NextResponse.json({ ok: true })
    }

    if (action === 'crown') {
      var top1 = await xpLeaderboard(1)
      if (!top1.length) {
        return NextResponse.json({ error: 'مفيش أي طالب عنده XP لسه — استنى ما يبقى فيه مشاركين' }, { status: 400 })
      }
      var winner = top1[0]
      var ch2 = await getXpChallenge()
      try {
        await db.$executeRawUnsafe(
          "UPDATE XpChallenge SET winnerName = ?, crownedAt = CURRENT_TIMESTAMP WHERE id = 'main'",
          String(winner.name || '').slice(0, 120)
        )
      } catch (e) { console.error('[gamify] crown save fail', e) }
      await notifyStudents({
        type: 'gamify_challenge',
        title: '🏆 اتعرف فايز تحدي الـXP!',
        body: 'الف مبروك لـ «' + String(winner.name || '') + '» — كسب جايزة ' + ch2.prize + ' جنيه من مستر شريف السيد 💰 بأعلى رصيد XP (' + String(winner.xp) + ' نقطة). تحدي جديد بيبدأ من دلوقتي — جيب أنت الجايزة الجاية! 🔥',
      })
      return NextResponse.json({ ok: true, winner: winner })
    }

    return NextResponse.json({ error: 'أمر غير معروف' }, { status: 400 })
  } catch (error) {
    console.error('gamify admin xp-challenge PUT error:', error)
    return NextResponse.json({ error: 'خطأ في تنفيذ أمر تحدي الـXP' }, { status: 500 })
  }
}
