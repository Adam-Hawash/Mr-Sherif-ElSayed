
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
/* (وN9) الحذف المتسلسل بقى مكتبة مشتركة — نفس الكود بيستخدم من تنضيف
   الحسابات المكررة (POST /api/students/duplicates) عشان أي مسح في أي
   مكان بينضف كل جداول الطالب بالحرف (بما فيها جداول الجيمفاي الخام) */
import { cascadeDeleteStudent } from '@/lib/student-cascade'
import { verifyAdminRequest } from '@/lib/admin-session'

/* (و121) الثغرة الكبرى التانية: تعديل وحذف أي طالب بدون أي فحص —
   أي حد بالأدوات كان يقدر يمسح حسابات الطلاب كلها. قفل موحد */
async function guardAdmin(): Promise<boolean> {
  var adminId = await verifyAdminRequest()
  return !!adminId
}

/* (و121) نسخة الطالب الآمنة من بياناته — من غير أسرار خالص */
function safeStudentOutPublic(s: any): any {
  if (!s) return s
  return {
    id: s.id,
    name: s.name,
    phone: s.phone,
    grade: s.grade,
    status: s.status,
    parentName: s.parentName || '',
    parentPhone: s.parentPhone || '',
    isPaidAccess: !!s.isPaidAccess,
    loginCount: s.loginCount || 0,
    lastLogin: s.lastLogin || null,
    deviceType: s.deviceType || '',
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    _count: s._count,
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    /* (و121) الأدمن → كل البيانات + النشاطات.
       الطالب (بوابة طالبه بتجيب بياناته من هنا) → نسخة نظيفة بدون
       كلمة السر/مكوّنات الجهاز/النشاطات — دي كانت التسريب اللي صاحبنا
       شافه: أي حد كان بيجيب كلمة سر أي طالب من هنا */
    const { id } = await params
    const isAdminReq = !!(await verifyAdminRequest())
    const student = await db.student.findUnique({
      where: { id },
      include: isAdminReq
        ? {
            _count: { select: { activities: true } },
            activities: {
              where: { action: 'watched_video' },
              select: { details: true, createdAt: true },
              orderBy: { createdAt: 'desc' },
              take: 50,
            },
          }
        : { _count: { select: { activities: true } } },
    })

    if (!student) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    if (!isAdminReq) {
      return NextResponse.json({ student: safeStudentOutPublic(student) })
    }

    return NextResponse.json({ student })
  } catch (error) {
    console.error('Student detail error:', error)
    return NextResponse.json({ error: 'Failed to fetch student' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await guardAdmin())) {
      return NextResponse.json({ error: 'غير مصرح — تسجيل دخول الأدمن مطلوب' }, { status: 401 })
    }
    const { id } = await params
    const body = await request.json()
    const { name, phone, grade, status, isPaidAccess } = body

    const existing = await db.student.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    const updateData: Record<string, any> = {}
    if (name) updateData.name = name
    if (phone) updateData.phone = phone
    if (grade) updateData.grade = grade
    if (status) updateData.status = status
    if (typeof isPaidAccess === 'boolean') updateData.isPaidAccess = isPaidAccess
    // ===== ربط الجهاز: تحكم المستر =====
    // allowAllDevices: سماح لمرة واحدة — أول جهاز يدخل بعدها بيبقى جهاز الحساب
    // والسماح بيتقفل لوحده (شوف منطق الدخول في /api/students)
    if (typeof body.allowAllDevices === 'boolean') updateData.allowAllDevices = body.allowAllDevices
    // resetDevice: فك الربط الكامل (الزرار الوحيد للمستر) — أول جهاز يسجل
    // دخول بعد كده بيبقى هو جهاز الحساب الجديد **للأبد**
    if (body.resetDevice === true) {
      updateData.deviceId = ''
      updateData.deviceFp = ''
      updateData.deviceTraits = ''
      updateData.creationDeviceId = ''
      updateData.creationDeviceFp = ''
    }
    // bindDevice: ربط الحساب بجهاز محدد يدويًا (زرار "اربط جهازي الحالي" في
    // لوحة التحكم — بيربط الجهاز اللي المستر واقف عليه دلوقتي **بكل بياناته**:
    // الهوية الفريدة + البصمة + مكوّنات الجهاز + النوع — عشان أول دخول بعدها
    // يطابق مباشرة من غير أي مساومة)
    // **مهم**: الدخول بيفحص أعمدة الإنشاء الثابتة الأول — فالربط اليدوي لازم
    // يتكتب هناك كمان وإلا الجهاز المربوط يدويًا هيفضل مرفوض 403!
    if (typeof body.bindDevice === 'string' && body.bindDevice) {
      updateData.deviceId = body.bindDevice
      updateData.creationDeviceId = body.bindDevice
      if (typeof body.bindDeviceFp === 'string' && body.bindDeviceFp) {
        updateData.deviceFp = body.bindDeviceFp
        updateData.creationDeviceFp = body.bindDeviceFp
      }
      if (typeof body.bindDeviceTraits === 'string' && body.bindDeviceTraits.length <= 4000) {
        updateData.deviceTraits = body.bindDeviceTraits
      }
      if (typeof body.bindDeviceType === 'string' && ['mobile', 'tablet', 'computer'].indexOf(body.bindDeviceType) !== -1) {
        updateData.deviceType = body.bindDeviceType
      }
      // أي ربط يدوي بيلغي السماح المفتوح (الربط بقى محدد بدقة)
      if (existing.allowAllDevices === true) updateData.allowAllDevices = false
    }

    const student = await db.student.update({
      where: { id },
      data: updateData,
    })

    // Record status change activity
    if (status && status !== existing.status) {
      await db.studentActivity.create({
        data: { studentId: id, action: 'status_changed_to_' + status, details: 'Status changed from ' + existing.status + ' to ' + status },
      })
    }

    // Record device actions (للمستر يقدر يتتبع مين ااتربط وإمتى)
    if (updateData.creationDeviceId && updateData.creationDeviceId !== existing.creationDeviceId) {
      try {
        await db.studentActivity.create({
          data: { studentId: id, action: 'device_manual_bind', details: 'المستر ربط الحساب يدويًا بجهاز جديد من لوحة التحكم — الجهاز ده بقى جهاز الحساب' },
        })
      } catch (e) {}
    } else if (body.resetDevice === true) {
      try {
        await db.studentActivity.create({
          data: { studentId: id, action: 'device_unlinked', details: 'المستر فك ربط الجهاز — أول جهاز يسجل دخول بعد كده هيبقى هو جهاز الحساب' },
        })
      } catch (e) {}
    }

    return NextResponse.json({ message: 'Student updated', student })
  } catch (error) {
    console.error('Student update error:', error)
    return NextResponse.json({ error: 'Failed to update student' }, { status: 500 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await guardAdmin())) {
      return NextResponse.json({ error: 'غير مصرح — تسجيل دخول الأدمن مطلوب' }, { status: 401 })
    }
    const { id } = await params
    const existing = await db.student.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    /* ============================================================
       (و81 → وN9) حذف متسلسل من مكتبة مشتركة — الفورين كيز مش مفروضة على
       داتابيز الإنتاج (اتعملت بـ raw SQL) فبنمسح يدويًا من كل جدول مفتاحه
       studentId — (وN9) المكتبة بتنضف كمان جداول الجيمفاي الخام
       (XpStreakState/GamifyProfile/XpBet/XpLedger/...) اللي كانت بتتسيب
       يتيمة والطالب بيفضل ظاهر في لوحة صدارة جايزة الـ 200 للأبد.
       ============================================================ */
    const cleaned = await cascadeDeleteStudent(id)

    return NextResponse.json({ message: 'Student deleted', cleaned })
  } catch (error) {
    console.error('Student delete error:', error)
    return NextResponse.json({ error: 'Failed to delete student' }, { status: 500 })
  }
}
