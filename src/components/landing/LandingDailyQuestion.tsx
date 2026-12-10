'use client'

// ============================================================
// FILE: src/components/landing/LandingDailyQuestion.tsx
// (وN8 + وN9 + وN9-ب) طلبات المستر الحرفية:
//   (وN8) «السؤال اليومي يظهر للطالب كل ما يفتح المنصة في الصفحة الرئيسية
//    قصدي اللي هي الهيلو — مرة واحدة في اليوم — المنصة بتبقى عارفة الجهاز
//    اللي الطالب عامل عليه الحساب — والتفاصيل تبقى جوه صفحة الطالب»
//   (وN9) «انا كل ما ادخل المنصة ما بتظهرليش الاكس بي، لازم اعمل تسجيل
//    دخول الاول. لا انا عاوزه يظهر على الحساب عشان تكون فيها واقعية احسن»
//   (وN9-ب) «لو حد عامل حسابين على جهاز واحد، الكارت يكون مكتوب أهلا مثلا
//    واسم الطالب الأولاني اسمه الأول بس، يجي له مرة ومرة للحساب التاني،
//    كل حساب يبقى مستقل»
//
// الآلية النهائية:
//   1) السيرفر بيتذكر كل الحسابات المربوطة بالجهاز ده
//      (GET /api/students/remember — مطابقة هوية dev_ أو بصمة dv3 بالحرف)
//      من غير باسورد ولا تسجيل دخول — الجهاز نفسه هو الهوية.
//   2) الطالب المسجّل على الجهاز (mg_student) يتقدّم في الطلبية لو السيرفر
//      رجّعه — ده آخر حساب استخدم المتصفح ده (الأكثر واقعية).
//   3) قايمة الحسابات بتتلعب بالترتيب: كارت «أهلا يا فلان» بسؤال حسابه
//      → يحل أو يقفل → كارت «أهلا يا فلان التاني» بسؤاله هو — كل حساب
//      مستقل: ستريكه ونقطه ويومه بتاعت مفتاح حسابه هو في الداتابيز.
//   4) مفيش حساب مربوط بالجهاز أو الحساب مش مفعّل (منتظر/مرفوض/موقوف)
//      → مفيش حاجة بتظهر خالص («لو مش عامل ما يجيلوش»).
//   5) الطالب داخل الجلسة فعلًا (store.currentStudent) → تركيب ر29 العام
//      في page.tsx هو المسؤول — منع ازدواج الشاشة.
//   6) التفاصيل الكاملة (نقط/ستريك/العدّاد/التوقعات/الصدارة) تفضل جوه
//      صفحة الطالب في غرفة التحدي (XpStreakCard) زي ما هي.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { XpStreakModal } from '@/components/student/gamify/XpStreakModal'
import { getDeviceId, getDeviceCandidates } from '@/lib/device'

/* الحالات اللي بتجيلها الشاشة بس — نفس شروط الدخول للبورتال
   (AuthPages: approved/paid/active). الحالة الفاضية (كاش قديم من نسخة
   أقدم) بتتعامل كطالب عادي — الـ API بتاع ر29 بيحماي نفسه لو الطالب
   مش موجود في الداتابيز وبيفضل المنصة شغالة من غير المودال */
const ALLOWED_STATUS = ['approved', 'paid', 'active', '']

interface QueueAccount {
  id: string
  name: string
  answeredToday: boolean
}

function readLocalStudent(): { id: string; name: string } | null {
  try {
    var raw = localStorage.getItem('mg_student')
    if (!raw) return null
    var s = JSON.parse(raw)
    if (!s || !s.id) return null
    var status = String(s.status || '').toLowerCase()
    /* حساب مش مفعّل → مفيش سؤال يجيله (طلب المستر: «لو مش عامل ما يجيلوش») */
    if (status && ALLOWED_STATUS.indexOf(status) === -1) return null
    return { id: String(s.id), name: String(s.name || '') }
  } catch (e) { return null }
}

export function LandingDailyQuestion() {
  /* الطالب داخل الجلسة؟ تركيب ر29 العام هو المسؤول — منع ازدواج الشاشة */
  var currentStudent = useAppStore(function (s: { currentStudent?: { id?: string } | null }) {
    return s.currentStudent
  })
  var isAdminLoggedIn = useAppStore(function (s: { isAdminLoggedIn?: boolean }) { return s.isAdminLoggedIn })

  const [queue, setQueue] = useState<QueueAccount[]>([])
  const [activeId, setActiveId] = useState('')
  const queueRef = useRef<QueueAccount[]>([])
  const activeIdRef = useRef('')
  const processedRef = useRef<Set<string>>(new Set())
  const loadedRef = useRef(false)

  /* مين يلعب دلوقتي؟ أول حساب لسه ما حلّش ولسه ما اتعرضش —
     لو كلهم اتعرضوا: أول حساب لسه ما حلّش (كرة التذكير بتفضل شغالة) —
     لو كلهم حلوا: مفيش حاجة خالص */
  var pickNext = useCallback(function (list: QueueAccount[], justProcessedId: string) {
    if (justProcessedId) processedRef.current.add(justProcessedId)
    for (var i = 0; i < list.length; i++) {
      if (!list[i].answeredToday && !processedRef.current.has(list[i].id)) return list[i].id
    }
    for (var j = 0; j < list.length; j++) {
      if (!list[j].answeredToday) return list[j].id
    }
    return ''
  }, [])

  /* لما الكارت يقفل (حل أو قفل بالـ ✕) — الحساب الجاي في الطلبية */
  var advance = useCallback(function () {
    var nextId = pickNext(queueRef.current, activeIdRef.current)
    activeIdRef.current = nextId
    setActiveId(nextId)
  }, [pickNext])

  useEffect(function () {
    /* الطالب داخل الجلسة → تركيب ر29 العام في page.tsx — من غير قايمة */
    if (currentStudent && currentStudent.id) return
    if (loadedRef.current) return
    loadedRef.current = true

    var timer = setTimeout(async function () {
      try {
        /* ---------- تجميع حسابات الجهاز ---------- */
        var did = getDeviceId()
        var cands = getDeviceCandidates()
        var list: QueueAccount[] = []

        // 1) تذكّر السيرفر — الحقيقة الرسمية لكل حسابات الجهاز ده
        if (did || cands.length) {
          var qs =
            'deviceId=' + encodeURIComponent(did) +
            '&deviceIds=' + encodeURIComponent(JSON.stringify(cands))
          var res = await fetch('/api/students/remember?' + qs, { cache: 'no-store' })
          if (res.ok) {
            var data = await res.json()
            var stus = Array.isArray(data && data.students) ? data.students : []
            for (var i = 0; i < stus.length; i++) {
              var st = stus[i]
              if (!st || !st.id) continue
              var stStatus = String(st.status || '').toLowerCase()
              if (stStatus && ALLOWED_STATUS.indexOf(stStatus) === -1) continue
              list.push({ id: String(st.id), name: String(st.name || ''), answeredToday: false })
            }
          }
        }

        // 2) احتياط: مفيش رد من السيرفر → الحساب المحفوظ على المتصفح لوحده
        if (!list.length) {
          var local = readLocalStudent()
          if (local) list.push({ id: local.id, name: local.name, answeredToday: false })
        }

        if (!list.length) return

        /* ---------- حالة كل حساب (حل النهاردة؟) — كل حساب مستقل ---------- */
        for (var k = 0; k < list.length; k++) {
          try {
            var r2 = await fetch('/api/gamify/xp-daily-quiz?studentId=' + encodeURIComponent(list[k].id), { cache: 'no-store' })
            var d2 = await r2.json()
            list[k].answeredToday = !!(d2 && d2.streak && d2.streak.answeredToday)
          } catch (e2) { list[k].answeredToday = false }
        }

        queueRef.current = list
        setQueue(list)
        var firstId = pickNext(list, '')
        activeIdRef.current = firstId
        setActiveId(firstId)
      } catch (e) { /* التذكّر فاشل — المنصة شغالة عادي من غير المودال */ }
    }, 400)
    return function () { clearTimeout(timer) }
  }, [currentStudent, pickNext])

  /* الأدمن مش طالب — الشاشة دي مالهاش (حماية زيادة فوق شرط page.tsx) */
  if (isAdminLoggedIn) return null
  /* الطالب داخل الجلسة → تركيب ر29 العام في page.tsx هو اللي بيشتغل */
  if (currentStudent && currentStudent.id) return null
  if (!activeId) return null
  var cur: QueueAccount | undefined
  for (var qi = 0; qi < queue.length; qi++) {
    if (queue[qi].id === activeId) { cur = queue[qi]; break }
  }
  if (!cur) return null
  /* key={id} → كل حساب بيجيله مونت فريش بتاعه: فحص skip وحالة حل مستقلة
     والكارت بيحيي باسمه هو بس — «كل حساب يبقى مستقل» */
  return (
    <XpStreakModal
      key={cur.id}
      studentId={cur.id}
      studentName={cur.name}
      onSettled={advance}
    />
  )
}

export default LandingDailyQuestion
