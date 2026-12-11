// @ts-nocheck
// FILE: src/app/api/gamify/bet/route.ts
// (2026-غ1) توقع XP — الطالب يتوقع عدد الإجابات الصحيحة قبل الواجب/الامتحان
// (ت2/ت7) القسم في الواجهة اسمه «ضاعف نقاطك» بطلب المستر — المراهنة حرام وممنوعة في الكلام
// (2026-ج2) «التوقعات تبقى على الواجبات والامتحانات، تبقى على الاثنين»:
//   • GET  ?studentId= → توقعاته + المتاح (امتحانات + واجبات من نفس الصف وماحلهاش)
//   • POST → تسجيل التوقع (توقع تام = ضعف النقاط، فارق سؤال = رجوع النقاط)
// (وN9 — طلب المستر الحرفي: «عاوزك تحط لي كل الواجبات اللي موجودة للمرحلة دي
//  في المراهنات، كل الواجبات اللي الطالب محلهاش... ممكن يراهن عليها او يتوقع
//  عليها يجمع ويكسب») — القديم كان بيجيب 4 واجبات بس LIMIT 15 وسقف عام 6 —
//  دلوقتي: كل الواجبات غير المحلولة بتاعة صف الطالب بالحرف + نفس فلترة
//  صفحة الواجبات (الجدولة + استهداف الطلاب/المجموعات + خطط المجموعات ز37)
//  عشان الطالب ما يتوقعش على واجب مش ظاهر له أصلًا.
import { NextRequest, NextResponse } from 'next/server'
import { placeBet, getStudentBets, getOrCreateProfile, deriveTargetQuestionCount, syncStudentXpBalance } from '@/lib/gamify'
import { db } from '@/lib/db'

function safeParse(raw: any, fallback: any): any {
  try {
    if (raw == null || raw === '') return fallback
    if (typeof raw === 'object') return raw
    return JSON.parse(String(raw))
  } catch (e) { return fallback }
}

/* تطبيع أسماء الصفوف — نفس منطق /api/homework بالحرف عشان الواجب
   «الصف الثالث الاعدادي» يتلاقى مع طالب صفه «تالتة إعدادي» */
function normalizeGrade(grade: string): string {
  if (!grade) return ''
  var g = String(grade).trim()
  g = g.replace(/^الصف\s+/i, '')
  g = g.replace(/الاعدادي/gi, 'إعدادي')
  g = g.replace(/الإعدادي/gi, 'إعدادي')
  g = g.replace(/البكالوريا/gi, 'بكالوريا')
  g = g.replace(/بكالوريا/gi, 'بكالوريا')
  if (g.indexOf('أولى') !== -1 || g.indexOf('اولى') !== -1 || g.indexOf('الأول') !== -1) g = 'أولى'
  if (g.indexOf('تانية') !== -1 || g.indexOf('الثاني') !== -1) g = 'تانية'
  if (g.indexOf('تالتة') !== -1 || g.indexOf('الثالث') !== -1) g = 'تالتة'
  if (g.indexOf('الرابع') !== -1) g = 'الرابع'
  if (g.indexOf('الخامس') !== -1) g = 'الخامس'
  if (g.indexOf('السادس') !== -1) g = 'السادس'
  if (g === 'أولى' && grade.indexOf('عداد') !== -1) g = 'أولى إعدادي'
  if (g === 'تانية' && grade.indexOf('عداد') !== -1) g = 'تانية إعدادي'
  if (g === 'تالتة' && grade.indexOf('عداد') !== -1) g = 'تالتة إعدادي'
  if (g === 'أولى' && grade.indexOf('كالور') !== -1) g = 'أولى بكالوريا'
  return g
}

function parseTargetIds(raw: unknown): string[] {
  try { var p = JSON.parse(String(raw || '[]')); return Array.isArray(p) ? p : [] } catch (e) { return [] }
}

export async function GET(req: NextRequest) {
  try {
    var studentId = new URL(req.url).searchParams.get('studentId') || ''
    if (!studentId) return NextResponse.json({ error: 'studentId مطلوب' }, { status: 400 })
    var grade = ''
    var studentGroup = ''
    try {
      var st: any = await db.$queryRawUnsafe('SELECT grade, groupId FROM Student WHERE id = ? LIMIT 1', studentId)
      if (st && st.length) {
        grade = String(st[0].grade || '')
        studentGroup = String(st[0].groupId || '')
      }
    } catch (e) {}
    var profile: any = await getOrCreateProfile(studentId, grade)
    var bets = await getStudentBets(studentId)

    var available: any[] = []

    // 📝 الامتحانات — نفس الصف (تطبيع) + ما حلهاش + مفيش توقع شغال عليها
    try {
      var gNorm = normalizeGrade(grade)
      var gFirst = gNorm ? String(gNorm).split(' ')[0] : ''
      var exams: any = await db.$queryRawUnsafe(
        'SELECT id, title, questions, createdAt FROM Exam WHERE (grade = ? OR grade = ? OR (? <> \'\' AND grade LIKE ?)) ORDER BY createdAt DESC LIMIT 20',
        grade, gNorm, gFirst, '%' + gFirst + '%'
      ) || []
      for (var i = 0; i < exams.length; i++) {
        var ex = exams[i]
        /* (وN12) كل استعلام متسامح لوحده — جدول ناقص عمرو ما يوقف القايمة كلها */
        var done: any = []
        try { done = await db.$queryRawUnsafe('SELECT id FROM ExamResult WHERE examId = ? AND studentId = ? LIMIT 1', String(ex.id), studentId) || [] } catch (eD) {}
        if (done.length) continue
        var betted: any = []
        try { betted = await db.$queryRawUnsafe("SELECT id FROM XpBet WHERE examId = ? AND studentId = ? AND status = 'locked' AND targetType IN ('exam','') LIMIT 1", String(ex.id), studentId) || [] } catch (eB) {}
        if (betted.length) continue
        /* (وN12) العدد من دالة مشتركة مع placeBet — بتعدّ أسئلة النماذج كمان */
        var cnt = await deriveTargetQuestionCount('exam', String(ex.id))
        available.push({
          id: String(ex.id), title: String(ex.title || 'امتحان'),
          totalQuestions: cnt.count,
          type: 'exam',
        })
      }
    } catch (e) {}

    // 📚 الواجبات — (وN9) كل الواجبات غير المحلولة بتاعة صف الطالب بالحرف
    // + نفس فلترة /api/homework بالحرف: الجدولة + الاستهداف + خطط المجموعات
    try {
      var gNorm2 = normalizeGrade(grade)
      var gFirst2 = gNorm2 ? String(gNorm2).split(' ')[0] : ''
      var hws: any = await db.$queryRawUnsafe(
        'SELECT id, title, questions, targetStudentIds, targetGroupIds, scheduledAt, createdAt FROM Homework WHERE (grade = ? OR grade = ? OR (? <> \'\' AND grade LIKE ?)) AND (scheduledAt IS NULL OR scheduledAt <= ?) ORDER BY createdAt DESC LIMIT 200',
        grade, gNorm2, gFirst2, '%' + gFirst2 + '%', new Date()
      ) || []

      // خطط مجموعات الواجبات (ز37) — الجدولة هي الحاكمة زي الفيديوهات
      var groupPlansByHw: Record<string, { groupId: string; unlockAt: string | null }[]> = {}
      try {
        var hgsRows = await db.$queryRawUnsafe('SELECT homeworkId, groupId, unlockAt FROM HomeworkGroupSchedule') || []
        for (var hi = 0; hi < (hgsRows as any[]).length; hi++) {
          var hRow = (hgsRows as any[])[hi]
          var hwId = String(hRow.homeworkId || '')
          if (!groupPlansByHw[hwId]) groupPlansByHw[hwId] = []
          groupPlansByHw[hwId].push({ groupId: String(hRow.groupId || ''), unlockAt: hRow.unlockAt || null })
        }
      } catch (e2) { /* الجدول لسه متعملش */ }

      var nowMs = Date.now()
      for (var j = 0; j < (hws as any[]).length; j++) {
        var hw = (hws as any[])[j]
        // ===== فلترة الظهور — نفس منطق /api/homework بالحرف =====
        var hPlans = groupPlansByHw[String(hw.id)]
        if (hPlans && hPlans.length > 0) {
          if (!studentGroup) continue // موجه لمجموعات والطالب مش في مجموعة
          var planHit = false
          for (var pi = 0; pi < hPlans.length; pi++) {
            if (hPlans[pi].groupId !== studentGroup) continue
            if (!hPlans[pi].unlockAt) { planHit = true; break }
            var t = new Date(hPlans[pi].unlockAt).getTime()
            if (isNaN(t)) { planHit = true; break }
            planHit = nowMs >= t
            break
          }
          if (!planHit) continue
        } else {
          // السلوك القديم: من غير استهداف = الكل — استهداف = الاسم/المجموعة بس
          var tIds = parseTargetIds(hw.targetStudentIds)
          var gIds = parseTargetIds(hw.targetGroupIds)
          if (tIds.length > 0 || gIds.length > 0) {
            var byStudent = tIds.indexOf(studentId) !== -1
            var byGroup = !!studentGroup && gIds.indexOf(studentGroup) !== -1
            if (!byStudent && !byGroup) continue
          }
        }
        // ===== فلترة الحل والتوقع — (وN12) كل استعلام متسامح لوحده =====
        var hwDone: any = []
        try { hwDone = await db.$queryRawUnsafe('SELECT id FROM HomeworkResult WHERE homeworkId = ? AND studentId = ? LIMIT 1', String(hw.id), studentId) || [] } catch (eHd) {}
        if (hwDone.length) continue
        var hwBetted: any = []
        try { hwBetted = await db.$queryRawUnsafe("SELECT id FROM XpBet WHERE examId = ? AND studentId = ? AND status = 'locked' AND targetType = 'homework' LIMIT 1", String(hw.id), studentId) || [] } catch (eHb) {}
        if (hwBetted.length) continue
        /* (وN12) طلب المستر: «الواجبات بتاعتي ماضافش اي واجبات خالص اقدر
           اراهن عليها» — الملازم واجبات مكتوبة (PDF/صورة) من غير أسئلة
           MCQ، والسطر القديم كان بيستبعدها كلها! بقى الواجب المكتوب
           بيتقبل بعدد افتراضي 10 والحسم بيتم بالنسبة المئوية للدرجة أصلاً */
        var hwCnt = await deriveTargetQuestionCount('homework', String(hw.id))
        available.push({
          id: String(hw.id), title: String(hw.title || 'واجب'),
          totalQuestions: hwCnt.count,
          type: 'homework',
        })
      }
    } catch (e3) {}
    /* (وN12) الرصيد الحاكم من الدفتر — سقف المشاركة = نقاط الطالب الحقيقية بالحرف
       (طلب المستر: «ما ينفعش أزيد عن النقط اللي معايا») */
    var xp = 0
    try { xp = await syncStudentXpBalance(studentId) } catch (e4) { xp = Number(profile.xp) || 0 }
    return NextResponse.json({ bets, available, xp })
  } catch (error) {
    console.error('gamify bet GET error:', error)
    return NextResponse.json({ error: 'خطأ في تحميل التوقعات' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    var body = await req.json()
    var result = await placeBet({
      studentId: String(body.studentId || ''),
      grade: String(body.grade || ''),
      examId: String(body.targetId || body.examId || ''),
      targetType: String(body.targetType || 'exam'),
      stake: Number(body.stake) || 0,
      prediction: Number(body.prediction) || 0,
    })
    if (!result.ok) return NextResponse.json(result, { status: 400 })
    return NextResponse.json(result)
  } catch (error) {
    console.error('gamify bet POST error:', error)
    return NextResponse.json({ error: 'خطأ في تسجيل التوقع' }, { status: 500 })
  }
}
