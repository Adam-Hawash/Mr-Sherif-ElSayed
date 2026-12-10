// @ts-nocheck
// ============================================================
// FILE: src/app/api/students/duplicates/route.ts
// (وN9 — طلب المستر الحرفي: «واي حد عامل حسابين من نفس الجهاز امسحه من
//  كل المنصات، لو المنصة دي مثلا عامل حسابين وده حسابين كده»)
//
// أداة المستر لاكتشاف وتنضيف الحسابات المكررة من نفس الجهاز:
//   GET  ?adminId= → فحص القاعدة كلها وتجميع الطلاب اللي بيشاركوا نفس
//                    هوية الجهاز (dev_ UUID) أو نفس البصمة (dv3_)
//                    مع كل الأدلة: الأسماء/الأرقام/ولي الأمر/الدخولات/التواريخ
//   POST { adminId, deleteIds: [...] } → حذف نهائي بالحذف المتسلسل الكامل
//                    (cascadeDeleteStudent — كل جداول الطالب في كل المنصة)
//
// قواعد الأمان:
//   • الاتنين محتاجين isAdmin (نفس بوابة كل APIs الأدمن).
//   • الحساب اللي المستر سمح ليه بكل الأجهزة (allowAllDevices) بيتعرض في
//     التقرير بعلامة «محتاج قرارك» — مش بيتقترح للحذف أوتوماتيك.
//   • المجموعة اللي اتجمعت بالبصمة بس (من غير هوية dev_ مشتركة) بتتعلم
//     «بصمة مشتركة» — ممكن تكون أجهزة متشابهة — الحذف فيها قرار يدوي.
//   • الاقتراح التلقائي: نحتفظ بالحساب الأصلي (الأقدم + الأكثر دخولًا
//     + المربوط فعلاً بالجهاز) ونقترح حذف الباقي.
// ============================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { isAdmin } from '@/lib/video-guard-server'
import { cascadeDeleteStudent } from '@/lib/student-cascade'

var LEGACY_IDS = ['null', 'undefined', 'dev_null', 'none', '']
function cleanId(v: any): string {
  var s = String(v || '').trim()
  return LEGACY_IDS.indexOf(s) !== -1 ? '' : s
}

function normName(v: any): string {
  var t = String(v || '').replace(/\s+/g, ' ').trim().toLowerCase()
  // تطبيع بسيط: همزات/تاء مربوطة/ى — عشان «احمد» و«أحمد» يتطابقوا
  t = t.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  return t
}

interface DupMember {
  id: string; name: string; phone: string; grade: string; status: string
  parentPhone: string; loginCount: number; lastLogin: string; createdAt: string
  deviceType: string; allowAllDevices: boolean; groupId: string
  matchedOn: string[]; boundCurrent: boolean
}

export async function GET(request: NextRequest) {
  try {
    var adminId = new URL(request.url).searchParams.get('adminId') || ''
    if (!(await isAdmin(adminId))) {
      return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
    }

    var students: any[] = await db.student.findMany({
      select: {
        id: true, name: true, phone: true, grade: true, status: true, parentPhone: true,
        loginCount: true, lastLogin: true, createdAt: true, deviceType: true,
        allowAllDevices: true, groupId: true,
        deviceId: true, deviceFp: true, creationDeviceId: true, creationDeviceFp: true,
      },
    })

    /* ---------- تجميع بالاتحاد (Union-Find) على معرفات الجهاز ---------- */
    var parentOf: Record<string, string> = {}
    function find(x: string): string {
      if (parentOf[x] === x) return x
      parentOf[x] = find(parentOf[x])
      return parentOf[x]
    }
    function union(a: string, b: string) {
      var ra = find(a), rb = find(b)
      if (ra !== rb) parentOf[ra] = rb
    }
    for (var si = 0; si < students.length; si++) {
      var sid = String(students[si].id)
      parentOf[sid] = sid
    }

    // معرف → أول طالب شافه (عشان نربط الباقي بيه) + نوع المعرف
    var idOwners: Record<string, { first: string; uuid: boolean }> = {}
    var ID_FIELDS: Array<[string, boolean]> = [
      ['deviceId', true], ['creationDeviceId', true], ['deviceFp', false], ['creationDeviceFp', false],
    ]
    for (var fi = 0; fi < ID_FIELDS.length; fi++) {
      var fieldName = ID_FIELDS[fi][0]
      var isUuid = ID_FIELDS[fi][1]
      for (var di = 0; di < students.length; di++) {
        var sVal = cleanId((students[di] as any)[fieldName])
        if (!sVal) continue
        var owner = idOwners[sVal]
        if (!owner) {
          idOwners[sVal] = { first: String(students[di].id), uuid: isUuid && sVal.indexOf('dev_') === 0 }
        } else {
          union(owner.first, String(students[di].id))
          if (isUuid && sVal.indexOf('dev_') === 0) owner.uuid = true
        }
      }
    }

    /* ---------- بناء المجموعات (اللي فيها 2+ بس) ---------- */
    var clusters: Record<string, any[]> = {}
    for (var ci2 = 0; ci2 < students.length; ci2++) {
      var sid2 = String(students[ci2].id)
      var root = find(sid2)
      if (!clusters[root]) clusters[root] = []
      clusters[root].push(students[ci2])
    }

    var groups: any[] = []
    for (var rootKey in clusters) {
      var members = clusters[rootKey]
      if (members.length < 2) continue

      // معرفات الجهاز المشتركة جوه المجموعة + نوعها
      var sharedUuids: string[] = []
      var sharedFps: string[] = []
      for (var ownerKey in idOwners) {
        var ow = idOwners[ownerKey]
        // المعرف ده شايفه أكتر من طالب في المجموعة دي؟
        var inGroup = 0
        for (var mi = 0; mi < members.length; mi++) {
          for (var fj = 0; fj < ID_FIELDS.length; fj++) {
            if (cleanId((members[mi] as any)[ID_FIELDS[fj][0]]) === ownerKey) { inGroup++; break }
          }
        }
        if (inGroup >= 2) {
          if (ownerKey.indexOf('dev_') === 0) sharedUuids.push(ownerKey)
          else sharedFps.push(ownerKey)
        }
      }
      var strength = sharedUuids.length ? 'strong' : 'fp-only'

      var dupMembers: DupMember[] = members.map(function (m: any) {
        var matched: string[] = []
        for (var mk = 0; mk < ID_FIELDS.length; mk++) {
          var mv = cleanId((m as any)[ID_FIELDS[mk][0]])
          if (mv && (sharedUuids.indexOf(mv) !== -1 || sharedFps.indexOf(mv) !== -1)) {
            matched.push(ID_FIELDS[mk][0])
          }
        }
        var boundNow = !!cleanId(m.deviceId) && sharedUuids.indexOf(String(m.deviceId)) !== -1
        return {
          id: String(m.id), name: String(m.name || ''), phone: String(m.phone || ''),
          grade: String(m.grade || ''), status: String(m.status || ''),
          parentPhone: String(m.parentPhone || ''),
          loginCount: Number(m.loginCount) || 0,
          lastLogin: m.lastLogin ? new Date(m.lastLogin).toISOString() : '',
          createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : '',
          deviceType: String(m.deviceType || ''),
          allowAllDevices: m.allowAllDevices === true,
          groupId: String(m.groupId || ''),
          matchedOn: matched, boundCurrent: boundNow,
        }
      })

      // أدلة «نفس الشخص»: نفس الاسم بعد التطبيع / نفس رقم ولي الأمر
      var names = dupMembers.map(function (m) { return normName(m.name) })
      var sameName = names.every(function (n) { return n && n === names[0] })
      var pPhones = dupMembers.map(function (m) { return String(m.parentPhone || '').replace(/[^0-9]/g, '') })
      var sameParent = pPhones.every(function (p) { return p && p === pPhones[0] })

      // الاقتراح: نحتفظ بالمربوط فعلاً بالجهاز → الأكثر دخولًا → الأقدم
      var sorted = dupMembers.slice().sort(function (a, b) {
        if (a.boundCurrent !== b.boundCurrent) return a.boundCurrent ? -1 : 1
        if (b.loginCount !== a.loginCount) return b.loginCount - a.loginCount
        return String(a.createdAt).localeCompare(String(b.createdAt))
      })
      var keep = sorted[0]
      var suggestedDeleteIds = sorted.slice(1).filter(function (m) { return !m.allowAllDevices }).map(function (m) { return m.id })
      var reviewOnlyIds = sorted.slice(1).filter(function (m) { return m.allowAllDevices }).map(function (m) { return m.id })

      groups.push({
        sharedDevices: sharedUuids,
        sharedFingerprints: sharedFps,
        strength,
        members: sorted,
        sameName,
        sameParentPhone: sameParent,
        suggestedKeepId: String(keep.id),
        suggestedDeleteIds,
        reviewOnlyIds,
      })
    }

    // الأقوى أولًا (نفس الهوية dev_) وبعدها البصمات — وبالأدلة الأوضح
    groups.sort(function (a, b) {
      var wA = (a.strength === 'strong' ? 2 : 0) + (a.sameName ? 1 : 0) + (a.sameParentPhone ? 1 : 0)
      var wB = (b.strength === 'strong' ? 2 : 0) + (b.sameName ? 1 : 0) + (b.sameParentPhone ? 1 : 0)
      if (wB !== wA) return wB - wA
      return b.members.length - a.members.length
    })

    return NextResponse.json({
      ok: true,
      groups,
      totalGroups: groups.length,
      totalExtraAccounts: groups.reduce(function (acc, g) { return acc + g.suggestedDeleteIds.length + g.reviewOnlyIds.length }, 0),
      scanned: students.length,
    })
  } catch (error: any) {
    console.error('duplicates scan error:', error)
    return NextResponse.json({ error: 'خطأ في فحص الحسابات المكررة' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    var body = await request.json()
    var adminId = String(body.adminId || '')
    var deleteIds: string[] = Array.isArray(body.deleteIds) ? body.deleteIds.map(String) : []
    var keepId = String(body.keepId || '')
    if (!(await isAdmin(adminId))) {
      return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
    }
    if (!deleteIds.length) {
      return NextResponse.json({ ok: false, error: 'مفيش حسابات مختارة للحذف' }, { status: 400 })
    }
    if (keepId && deleteIds.indexOf(keepId) !== -1) {
      return NextResponse.json({ ok: false, error: 'الحساب اللي عايز تحتفظ بيه مش ممكن يتحذف' }, { status: 400 })
    }

    var results: any[] = []
    for (var i = 0; i < deleteIds.length; i++) {
      var did = deleteIds[i]
      try {
        var existing = await db.student.findUnique({ where: { id: did }, select: { id: true, name: true, phone: true } })
        if (!existing) {
          results.push({ id: did, ok: false, error: 'مش موجود' })
          continue
        }
        var cleaned = await cascadeDeleteStudent(did)
        results.push({ id: did, name: String(existing.name || ''), phone: String(existing.phone || ''), ok: true, cleanedTables: Object.keys(cleaned).length })
        try {
          console.log('[duplicates-cleanup] deleted student ' + did + ' (' + (existing.name || '') + ') — ' + Object.keys(cleaned).length + ' tables cleaned')
        } catch (e) {}
      } catch (dErr: any) {
        results.push({ id: did, ok: false, error: String((dErr && dErr.message) || dErr) })
      }
    }

    var okCount = results.filter(function (r) { return r.ok }).length
    return NextResponse.json({ ok: true, deleted: okCount, failed: results.length - okCount, results })
  } catch (error: any) {
    console.error('duplicates cleanup error:', error)
    return NextResponse.json({ error: 'خطأ في تنضيف الحسابات المكررة' }, { status: 500 })
  }
}
