import { NextRequest, NextResponse, after } from 'next/server'
import { db, safeWrite } from '@/lib/db'
import { notifyStudents } from '@/lib/notify'
/* (2026-و97) إشعار فوري لولي الأمر: واجب جديد نزل */
import { notifyAssignmentPosted } from '@/lib/assignment-notify'
import { notifyParentsOfNewContent } from '@/lib/parent-notify'
import { isAdmin } from '@/lib/video-guard-server'
import { autoCleanHomework } from '@/lib/stored-questions-clean'

/* (25-ب1) جدولة الظهور للواجبات — defensive ALTER بنفس نمط المشروع
   (ممنوع db:push — كل قاعدة بيانات بتترقّى تلقائيًا هنا) */
/* (2026-و29) كاش على مستوى الموديول: كل ALTER = نداء شبكة لقاعدة البيانات — تنفيذها في كل ريكوست كان بيدفع نداءات ضاية في كل تحميل (من أكبر أسباب بطء المنصة) — دلوقتي مرة واحدة لكل instance */
var _hwColsReady: Promise<void> | null = null
async function ensureHomeworkFeatureColumns() {
  if (!_hwColsReady) {
    _hwColsReady = (async function () {
  try { await db.$executeRawUnsafe('ALTER TABLE Homework ADD COLUMN scheduledAt DATETIME') } catch (e) {}
  /* (2026-و26) استهداف الطلاب — نفس نمط الفيديوهات (VideoSchedule.studentIds) */
  try { await db.$executeRawUnsafe("ALTER TABLE Homework ADD COLUMN targetStudentIds TEXT DEFAULT ''") } catch (e) {}
  /* (2026-و29) استهداف المجموعات — نفس النمط */
  try { await db.$executeRawUnsafe("ALTER TABLE Homework ADD COLUMN targetGroupIds TEXT DEFAULT ''") } catch (e) {}
})()
  }
  await _hwColsReady
}

/* (2026-و26) قراءة قايمة الاستهداف من صف */
function parseTargetIds(raw: unknown): string[] {
  try { var p = JSON.parse(String(raw || '[]')); return Array.isArray(p) ? p : [] } catch (e) { return [] }
}

// Normalize grade names so old and new naming conventions match
// e.g. "الصف الثالث الاعدادي" == "تالتة إعدادي" == "الصف الثالث الإعدادي"
function normalizeGrade(grade: string): string {
  if (!grade) return ''
  var g = grade.trim()
  // Remove "الصف " prefix
  g = g.replace(/^الصف\s+/i, '')
  // Normalize إعدادي variants
  g = g.replace(/الاعدادي/gi, 'إعدادي')
  g = g.replace(/الإعدادي/gi, 'إعدادي')
  // Normalize بكالوريا variants
  g = g.replace(/البكالوريا/gi, 'بكالوريا')
  g = g.replace(/بكالوريا/gi, 'بكالوريا')
  // Map old names to new
  if (g.includes('أولى') || g.includes('اولى') || g.includes('الأول')) g = 'أولى'
  if (g.includes('تانية') || g.includes('الثاني')) g = 'تانية'
  if (g.includes('تالتة') || g.includes('الثالث')) g = 'تالتة'
  if (g.includes('الرابع')) g = 'الرابع'
  if (g.includes('الخامس')) g = 'الخامس'
  if (g.includes('السادس')) g = 'السادس'
  // Add إعدادي/بكالوريا suffix
  if (g === 'أولى' && grade.includes('عداد')) g = 'أولى إعدادي'
  if (g === 'تانية' && grade.includes('عداد')) g = 'تانية إعدادي'
  if (g === 'تالتة' && grade.includes('عداد')) g = 'تالتة إعدادي'
  if (g === 'أولى' && grade.includes('كالور')) g = 'أولى بكالوريا'
  return g
}

export async function GET(request: NextRequest) {
  try {
    await ensureHomeworkFeatureColumns()
    const { searchParams } = new URL(request.url)
    const grade = searchParams.get('grade')
    const keyword = searchParams.get('keyword')
    const page = parseInt(searchParams.get('page') || '1')
    const pageSize = parseInt(searchParams.get('pageSize') || '20')
    // (25-ب1) تمييز الأدمن بنفس النمط الموجود في المشروع (adminId + isAdmin
    // زي /api/videos بالظبط) — الأدمن بس اللي يشوف العناصر المجدولة
    const adminId = searchParams.get('adminId')
    const admin = await isAdmin(adminId)
    /* (2026-و26) طالب محدد؟ (للفلترة حسب الاستهداف) */
    const studentId = searchParams.get('studentId') || ''

    const where: Record<string, unknown> = {}
    if (grade) {
      // Fuzzy grade matching: normalize both sides
      const normalizedGrade = normalizeGrade(grade)
      where.OR = [
        { grade: grade },                                    // exact match
        { grade: normalizedGrade },                           // normalized match
        { grade: { contains: normalizedGrade.split(' ')[0] } }, // contains first word (e.g. "تالتة")
      ]
      // Also match if the homework grade contains the normalized grade's first word
      // This handles cases like "تالتة إعدادي" matching "الصف الثالث الاعدادي"
    }
    if (keyword) {
      where.OR = where.OR ? [...(where.OR as unknown[]), { title: { contains: keyword } }] : [{ title: { contains: keyword } }]
    }
    /* (25-ب1) جدولة الظهور: أي واجب موعده في المستقبل **متنزلش**
       لأي طلب مش من أدمن (الطالب/الزائر) — هو بس اللي يشوفه (ببادج مجدول).
       الفلتر الافتراضي = أمان: لو مفيش إثبات أدمن الرد نضيف. */
    if (!admin) {
      where.AND = [{ OR: [{ scheduledAt: null }, { scheduledAt: { lte: new Date() } }] }]
    }

    const [homework, total] = await Promise.all([
      db.homework.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.homework.count({ where }),
    ])

    /* (ز37) جدولة المجموعات للواجبات — نفس نظام الفيديوهات بالظبط:
       واجب له خطط مجموعات → يشوفه بس أعضاء المجموعات دي، وكل مجموعة
       تشوفه من موعدها. قبل الميعاد الواجب **مختفي تمامًا** عن طلاب
       المجموعة (بدون عداد — نفس طلب المستر في الفيديوهات)، وغير أعضاء
       المجموعات المستهدفة ما يشوفوه أصلًا. الواجب من غير خطط = سلوكه القديم. */
    var groupPlansByHw: Record<string, { groupId: string; unlockAt: string | null }[]> = {}
    try {
      var hgsRows = await db.$queryRawUnsafe('SELECT homeworkId, groupId, unlockAt FROM HomeworkGroupSchedule') as any[]
      for (var hri = 0; hri < (hgsRows || []).length; hri++) {
        var hRow = hgsRows[hri]
        var hwId = String(hRow.homeworkId || '')
        if (!groupPlansByHw[hwId]) groupPlansByHw[hwId] = []
        groupPlansByHw[hwId].push({ groupId: String(hRow.groupId || ''), unlockAt: hRow.unlockAt || null })
      }
    } catch (hgsErr) { /* الجدول لسه متعملش — مفيش خطط */ }

    /* (2026-و26) استهداف الطلاب (نفس نمط الفيديوهات): الواجب الموجه
       لطلاب محددين مش بيوصل غير للي اسمه في القايمة — فلترة على السيرفر */
    let visibleHw = homework as unknown as any[]
    if (!admin) {
      /* (2026-و29) مجموعة الطالب — نداء واحد رخيص */
      var studentGroupHw = ''
      if (studentId) {
        try {
          var sgRowsHw = await db.$queryRawUnsafe('SELECT groupId FROM Student WHERE id = ? LIMIT 1', studentId) as any[]
          if (sgRowsHw && sgRowsHw.length > 0) studentGroupHw = String(sgRowsHw[0].groupId || '')
        } catch (sgErr) {}
      }
      var nowHgsMs = Date.now()
      visibleHw = visibleHw.filter(function (h) {
        /* (ز37) خطط المجموعات أولًا — لو الواجب له خطط هي الحاكمة (زي الفيديوهات) */
        var hPlans = groupPlansByHw[String(h && (h as any).id || '')]
        if (hPlans && hPlans.length > 0) {
          if (!studentGroupHw) return false // موجه لمجموعات والطالب مش في مجموعة
          for (var hpi = 0; hpi < hPlans.length; hpi++) {
            if (hPlans[hpi].groupId !== studentGroupHw) continue
            if (!hPlans[hpi].unlockAt) return true // مجموعته من غير ميعاد → ظاهر فورًا
            var hT = new Date(hPlans[hpi].unlockAt as string).getTime()
            if (isNaN(hT)) return true
            return nowHgsMs >= hT // جه الميعاد → ظاهر | لسه → مخفي تمامًا
          }
          return false // مجموعته مش مستهدفة في الواجب ده
        }
        /* (2026-و29) من غير خطط مجموعات = السلوك القديم بالظبط */
        var t = parseTargetIds(h && (h as any).targetStudentIds)
        var g = parseTargetIds(h && (h as any).targetGroupIds)
        /* (2026-و29) من غير استهداف = الكل — استهداف طلاب أو مجموعات =
           اسمه في الطلاب أو مجموعته في المجموعات */
        if (t.length === 0 && g.length === 0) return true
        var byStudent = !!studentId && t.indexOf(studentId) !== -1
        var byGroup = !!studentGroupHw && g.indexOf(studentGroupHw) !== -1
        return byStudent || byGroup
      })
    }

    /* (25-ب1) للأدمن بس: بادج «مجدول» — العناصر اللي موعدها في المستقبل
       بترجع مع flag scheduled: true عشان اللوحة تعرضها بوضوح */
    const outHomework = admin
      ? visibleHw.map(function (h: any) {
          var isScheduled = h && h.scheduledAt ? new Date(h.scheduledAt).getTime() > Date.now() : false
          /* (ز37) عدد خطط المجموعات المحفوظة — عشان بادج الجدولة في اللوحة */
          var hPlanCount = (groupPlansByHw[String(h && h.id || '')] || []).length
          return { ...h, scheduled: isScheduled, groupPlansCount: hPlanCount }
        })
      : visibleHw

    /* (وN5) تنظيف تلقائي وقت القراءة — حرف الـ N والـ \na. بيموتوا هنا
       والنسخة النضيفة بتتكتب في القاعدة في الخلفية — البيانات القديمة بتتنضف لوحدها */
    var outCleanHwN5 = (outHomework as any[]).map(function (h: any) { return autoCleanHomework(h && h.id, h) })

    return NextResponse.json({ homework: outCleanHwN5, total, page, pageSize, totalPages: Math.ceil(total / pageSize) })
  } catch (error: any) {
    console.error('Homework fetch error:', error)
    return NextResponse.json({ error: 'Server error: ' + (error.message || String(error)) }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHomeworkFeatureColumns()
    const body = await request.json()
    const { title, content, grade, filePath, fileType, answerKeyPath, answerKeyType, thumbnail, questions, scheduledAt, targetStudentIds, targetGroupIds } = body

    if (!title || !grade) {
      return NextResponse.json({ error: 'Title and grade are required' }, { status: 400 })
    }

    /* (25-ب1) موعد ظهور الواجب للطلاب (اختياري) — null/فاضي = يظهر فورًا */
    var scheduledDate: Date | null = null
    if (scheduledAt) {
      try {
        var d = new Date(String(scheduledAt))
        if (!isNaN(d.getTime())) scheduledDate = d
      } catch (e) {}
    }

    /* (2026-و26) استهداف الطلاب: array ids → JSON string (فاضي = الكل) */
    var targetIds = '[]'
    if (targetStudentIds !== undefined && targetStudentIds !== null) {
      var tArr: unknown[] = []
      if (Array.isArray(targetStudentIds)) tArr = targetStudentIds
      else { try { var tp = JSON.parse(String(targetStudentIds)); if (Array.isArray(tp)) tArr = tp } catch (e) {} }
      var tClean = tArr.map(function (x) { return String(x == null ? '' : x).trim() }).filter(Boolean)
      tClean = tClean.filter(function (x: string, i: number) { return tClean.indexOf(x) === i })
      targetIds = JSON.stringify(tClean)
    }

    /* (2026-و29) استهداف المجموعات — نفس التطبيع بالظبط */
    var targetGids = '[]'
    if (targetGroupIds !== undefined && targetGroupIds !== null) {
      var gArr: unknown[] = []
      if (Array.isArray(targetGroupIds)) gArr = targetGroupIds
      else { try { var gp2 = JSON.parse(String(targetGroupIds)); if (Array.isArray(gp2)) gArr = gp2 } catch (e) {} }
      var gClean = gArr.map(function (x) { return String(x == null ? '' : x).trim() }).filter(Boolean)
      gClean = gClean.filter(function (x: string, i: number) { return gClean.indexOf(x) === i })
      targetGids = JSON.stringify(gClean)
    }

    const homework = await safeWrite(function () {
      return db.homework.create({
        data: { title, content: content || '', grade, filePath: filePath || '', fileType: fileType || '', thumbnail: thumbnail || '', answerKeyPath: answerKeyPath || '', answerKeyType: answerKeyType || '', questions: questions || '', scheduledAt: scheduledDate, targetStudentIds: targetIds, targetGroupIds: targetGids },
      })
    })

    /* (وN21) حارس الإشعارات للواجب المجدول في المستقبل — يُحسب مرة واحدة قبل الرد */
    var hwScheduledFuture = false
    try {
      if (scheduledDate && scheduledDate.getTime() > Date.now() + 60 * 1000) hwScheduledFuture = true
    } catch (sfE) {}

    /* (و44) إشعار للطلاب المستهدفين: واجب جديد
       (وN21 — نقل ر21 من Math Genius) الواجب المجدول في المستقبل ممنوع يبعت
       «واجب جديد» لحظة الإنشاء — الطالب بياخد إشعار عن واجب مش ظاهر له أصلًا
       (مخفي لحد ميعاده بجدولة 25-ب1) — الإشعارات بتتخطى للواجب المستقبلي بس،
       والواجب الفوري أو المجدول في الماضي بيبعت زي ما هو بالحرف */
    try {
      if (!hwScheduledFuture) {
        var nIds: string[] = []
        try { var tp = JSON.parse(targetIds); if (Array.isArray(tp)) nIds = tp.filter(Boolean) } catch (e) {}
        /* (و45) await — الإشعار بيتكتب قبل الرد */
          try { await notifyStudents({ studentIds: nIds, grade: String(grade || ''), type: 'homework', title: '📚 واجب جديد: ' + String(title), body: 'دخل من تاب الواجبات وسلّمه قبل ميعاده' }) } catch (nE) {}
          /* (2026-ص5) إشعار ولي الأمر بالمحتوى الجديد — تيجي على ولي الأمر وللطالب */
          try { await notifyParentsOfNewContent({ studentIds: nIds, grade: String(grade || ''), kind: 'homework', title: String(title), body: 'اتبعت واجب جديد — تابع مع ابني/بنتي من شاشة ولي الأمر' }) } catch (npE) {}
      }
    } catch (nE) {}

    /* (2026-و97) إشعار فوري لولي الأمر: واجب جديد نزل على ابنه —
       fire-and-forget بعد الرد (الطالب واخد إشعاره فوق من notifyStudents)
       (وN21) نفس حارس ر21: الواجب المجدول في المستقبل ممنوع يبعت «واجب جديد»
       لحظة الإنشاء — الـ sweep هيبعته لوحده أول ما ميعاده يجي */
    try {
      if (!hwScheduledFuture) {
        var hw97 = homework as any
        after(async function () {
          try {
            await notifyAssignmentPosted({
              kind: 'homework',
              id: String(hw97 && hw97.id || ''),
              title: String(title || ''),
              grade: String(grade || ''),
              endsAt: null,
              targetStudentIds: targetIds,
              targetGroupIds: targetGids,
            })
          } catch (e97) { console.error('[hw-post] parent posted notify error (ignored):', e97) }
        })
      }
    } catch (e97) { console.error('[hw-post] after() setup error (ignored):', e97) }

    return NextResponse.json({ message: 'Homework added', homework }, { status: 201 })
  } catch (error: any) {
    console.error('Homework create error:', error)
    return NextResponse.json({ error: 'Server error: ' + (error.message || String(error)) }, { status: 500 })
  }
}
