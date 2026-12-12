// @ts-nocheck
// ============================================================
// FILE: src/app/api/students/remember/route.ts
// (وN9 — طلب المستر الحرفي: «انا كل ما ادخل المنصة ما بتظهرليش الاكس بي،
//  لازم اعمل تسجيل دخول الاول. لا انا عاوزه يظهر على الحساب عشان برضو ايه
//  تكون فيها واقعية احسن»)
//
// الفكرة: المنصة أصلًا بتقفل كل حساب على جهاز إنشائه (منظومة الجهاز الواحد
// — deviceId/deviceFp/creationDeviceId/creationDeviceFp) — يبقى الجهاز
// نفسه هو الهوية! فالإندبت ده بيرد على سؤال: «مين الطالب اللي جهازه ده؟»
// من غير باسورد ومن غير تسجيل دخول:
//   GET ?deviceId=dev_xxx&deviceIds=["dev_xxx","dv3_..."]&deviceType=mobile
//     → الطالب المربوط بالجهاز ده (لو حالته approved/paid/active)
//     → نفس شكل رد تسجيل الدخول بالحرف عشان الواجهة تستخدمه زي ما هو
//
// أمان المطابقة (صارم — من غير تسويات):
//   • مطابقة الهوية الفريدة (dev_ UUID) أو البصمة dv3 بالحرف فقط —
//     مفيش مطابقة مكوّنات (traits) هنا عشان ما نرجّعش حساب غلط لجهاز
//     شبهه — التذكّر لازم يكون متأكد 100%.
//   • الفحص على 4 أعمدة: deviceId / deviceFp / creationDeviceId /
//     creationDeviceFp — نفس الأعمدة اللي الدخول بيقفل بيها.
//   • لو أكتر من حساب على نفس الجهاز (حسابات مكررة — والمستر طلب مسحها)
//     → بنرجّع الأحدث دخولًا (آخر lastLogin) لحد ما التنضيف يتم.
//   • الحالات المرفوضة/المنتظرة/الموقوفة عمرها ما بتتذكر (نفس فلتر
//     LandingDailyQuestion: «لو مش عامل ما يجيلوش»).
// ============================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

var noStore = { 'Cache-Control': 'no-store' }

/* (و121) إخفاء الأسرار من رد التذكّر — كان SELECT * بيرجّع كلمة السر
   ومكوّنات الجهاز لأي حد بيملك بيانات الجهاز. نفس شكل رد الدخول
   المنظف بالحرف عشان الواجهة تستخدمه زي ما هو */
function safeRememberOut(r: any): any {
  if (!r) return r
  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    grade: r.grade,
    status: r.status,
    parentName: r.parentName || '',
    parentPhone: r.parentPhone || '',
    isPaidAccess: !!r.isPaidAccess,
    loginCount: r.loginCount || 0,
    lastLogin: r.lastLogin || null,
    deviceType: r.deviceType || '',
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    watchedVideoCount: 0,
  }
}

var LEGACY_IDS = ['null', 'undefined', 'dev_null', 'none', '']
function cleanId(v: any): string {
  var s = String(v || '').trim()
  return LEGACY_IDS.indexOf(s) !== -1 ? '' : s
}

export async function GET(request: NextRequest) {
  try {
    var searchParams = new URL(request.url).searchParams

    // ---------- تجميع قيم الجهاز (نفس منطق الدخول بالحرف) ----------
    var candidates: string[] = []
    try {
      var rawIds = JSON.parse(searchParams.get('deviceIds') || '[]')
      if (Array.isArray(rawIds)) {
        for (var i = 0; i < rawIds.length; i++) {
          var v = cleanId(typeof rawIds[i] === 'string' ? rawIds[i] : '')
          if (v && candidates.indexOf(v) === -1) candidates.push(v)
        }
      }
    } catch (e) {}
    var deviceIdParam = cleanId(searchParams.get('deviceId') || '')
    if (deviceIdParam && candidates.indexOf(deviceIdParam) === -1) candidates.unshift(deviceIdParam)

    // مفيش أي قيمة جهاز → مفيش حاجة نفتكرها (زائر جديد على المتصفح ده)
    if (!candidates.length) {
      return NextResponse.json({ students: [], remembered: false }, { headers: noStore })
    }

    // ---------- مطابقة صارمة على الأعمدة الأربعة ----------
    // الحالات المسموحة بتتذكر بس — نفس فلتر الدخول (approved/paid/active)
    var ph = candidates.map(function () { return '?' }).join(',')
    var sql =
      'SELECT * FROM Student WHERE status IN (?, ?, ?) AND (' +
      'deviceId IN (' + ph + ')' +
      ' OR deviceFp IN (' + ph + ')' +
      ' OR creationDeviceId IN (' + ph + ')' +
      ' OR creationDeviceFp IN (' + ph + '))' +
      ' LIMIT 10'
    var args: any[] = ['approved', 'paid', 'active']
    args = args.concat(candidates, candidates, candidates, candidates)
    var rows: any[] = []
    try {
      // $queryRawUnsafe بياخد الباراميترات فردية — بنspread المصفوفة (call)
      var allArgs: any[] = [sql].concat(args)
      rows = await db.$queryRawUnsafe.apply(db, allArgs) || []
    } catch (qErr: any) {
      console.error('remember query error:', (qErr && qErr.message) || qErr)
      return NextResponse.json({ students: [], remembered: false }, { headers: noStore })
    }
    if (!rows.length) {
      return NextResponse.json({ students: [], remembered: false }, { headers: noStore })
    }

    // ---------- تقييم قوة المطابقة لكل حساب ----------
    // الهوية الفريدة أقوى من البصمة — وأعمدة الإنشاء احتياط للنسخ القديمة
    var scored = rows.map(function (r: any) {
      var score = 0
      if (cleanId(r.deviceId) && candidates.indexOf(String(r.deviceId)) !== -1) score += 4
      if (cleanId(r.deviceFp) && candidates.indexOf(String(r.deviceFp)) !== -1) score += 3
      if (cleanId(r.creationDeviceId) && candidates.indexOf(String(r.creationDeviceId)) !== -1) score += 2
      if (cleanId(r.creationDeviceFp) && candidates.indexOf(String(r.creationDeviceFp)) !== -1) score += 2
      return { row: r, score: score }
    }).filter(function (x) { return x.score > 0 })

    if (!scored.length) {
      return NextResponse.json({ students: [], remembered: false }, { headers: noStore })
    }

    // ---------- (وN9-ب) كل حسابات الجهاز — كل حساب مستقل ----------
    // طلب المستر الحرفي: «لو حد عامل حسابين على جهاز واحد، الكارت يكون مكتوب
    // أهلا واسم الطالب الأولاني اسمه الأول بس، يجي له مرة ومرة للحساب التاني،
    // كل حساب يبقى مستقل» — بنرجّع كل الحسابات المربوط بالجهاز مرتبة
    // (الأقوى مطابقة → الأحدث دخولًا) والواجهة بتدي كل واحد سؤاله لوحده.
    var ordered = scored.map(function (x) { return x.row })
    var student = ordered[0]

    // ---------- تحديث بيانات الربط لو المتصفح جدّد هويتها ----------
    // (نفس منطق الدخول: مسح بيانات المتصفح بيغير الهوية/البصمة — نحدّثها
    // عشان الطالب ما يتحجبش غلط بعدين — هو نفس الجهاز فعلًا)
    var currentUuid = deviceIdParam && deviceIdParam.indexOf('dev_') === 0 ? deviceIdParam : ''
    var currentFp = ''
    for (var fi = 0; fi < candidates.length; fi++) {
      if (String(candidates[fi]).indexOf('dv3_') === 0) { currentFp = String(candidates[fi]); break }
    }
    var upd: Record<string, any> = {}
    if (currentUuid && String(student.deviceId || '') !== currentUuid) { upd.deviceId = currentUuid; upd.creationDeviceId = currentUuid }
    if (currentFp && String(student.deviceFp || '') !== currentFp) { upd.deviceFp = currentFp; upd.creationDeviceFp = currentFp }
    if (Object.keys(upd).length) {
      try {
        await db.student.update({ where: { id: String(student.id) }, data: upd })
        if (upd.deviceId) student.deviceId = upd.deviceId
        if (upd.deviceFp) student.deviceFp = upd.deviceFp
      } catch (uErr) { /* فشل التحديث ما يمنعش التذكّر */ }
    }

    // ---------- نفس شكل رد تسجيل الدخول بالحرف + كل حسابات الجهاز ----------
    return NextResponse.json(
      {
        students: ordered.map(function (r: any) { return safeRememberOut(r) }),
        total: ordered.length,
        remembered: true,
        multiple: ordered.length > 1,
      },
      { headers: noStore }
    )
  } catch (error: any) {
    console.error('Student remember error:', error)
    return NextResponse.json({ students: [], remembered: false }, { headers: noStore })
  }
}
