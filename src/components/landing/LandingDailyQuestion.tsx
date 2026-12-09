'use client'

// ============================================================
// FILE: src/components/landing/LandingDailyQuestion.tsx
// (وN8) طلب المستر الحرفي:
//   «أنا عاوز السؤال اليومي بتاع الاستريك ده يظهر للطالب كل ما يفتح
//    المنصة في الصفحة الرئيسية قصدي اللي هي الهيلو أول ما يفتح المنصة
//    عادي — مرة واحدة في اليوم بس — طالب عامل حساب على المنصة فأكيد
//    المنصة بتبقى عارفة الجهاز اللي الطالب عامل عليه الحساب فهي تبعت له
//    السؤال ده يجي على الجهاز اللي هو عامل عليه الحساب — والتفاصيل تبقى
//    جوه في صفحة الطالب ذات نفسها لكن هو السؤال يجي بره — الطالب عامل
//    عندنا حساب، لو عامل يجيله، لو مش عامل ما يجيلوش»
//
//   العلة الحقيقية اللي اتكشفت: تركيب ر29 للمودال كان معتمدًا على
//   store.currentStudent بس — لكن (و39) بطلب المستر نفسه لغى استرجاع
//   الجلسة التلقائي فالمتجر بيصفّر مع كل فتح للمنصة — يعني أول ما الطالب
//   بيفتح المنصة على الرئيسية (الهيلو) المودال عمره ما كان بيظهر خالص!
//   الحل: قراية هوية الحساب المسجّل على الجهاز ده (mg_student في
//   localStorage — نفس قاعدة ز37 بتاعة زرار «لوحة الطالب» في الهيرو
//   بالظبط) وتركيب شاشة ر29 الكبيرة (XpStreakModal) بيها على الرئيسية.
//
//   • الطالب مسجّل على الجهاز → الشاشة الكبيرة بتفتح لوحدها أول ما يفتح
//     المنصة لو سؤال اليوم لسه ما اتحلّش (فتح/إخفاء «مرة واحدة في اليوم»
//     من جوه المودال نفسه زي ما ر29 بناه: sessionStorage skip + answeredToday)
//   • مفيش حساب مسجّل على الجهاز، أو الحساب مش مفعّل (منتظر/مرفوض/موقوف)
//     → مفيش حاجة بتظهر خالص (طلب المستر الحرفي)
//   • الطالب داخل الجلسة فعلًا (store.currentStudent موجود) → تركيب ر29
//     العام في page.tsx هو اللي بيشتغل — إحنا بنرجّع null عشان الشاشة
//     ميبانش مرتين فوق بعض
//   • التفاصيل الكاملة (نقط/ستريك/العدّاد/الرهانات/الصدارة) تفضل جوه
//     صفحة الطالب في غرفة التحدي (XpStreakCard) زي ما هي
// ============================================================

import { useEffect, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { XpStreakModal } from '@/components/student/gamify/XpStreakModal'

/* الحالات اللي بتجيلها الشاشة بس — نفس شروط الدخول للبورتال
   (AuthPages: approved/paid/active). الحالة الفاضية (كاش قديم من نسخة
   أقدم) بتتعامل كطالب عادي — الـ API بتاع ر29 بيحماي نفسه لو الطالب
   مش موجود في الداتابيز وبيفضل المنصة شغالة من غير المودال */
const ALLOWED_STATUS = ['approved', 'paid', 'active', '']

export function LandingDailyQuestion() {
  /* الطالب داخل الجلسة؟ تركيب ر29 العام هو المسؤول — منع ازدواج الشاشة */
  var currentStudent = useAppStore(function (s: { currentStudent?: { id?: string } | null }) {
    return s.currentStudent
  })
  const [deviceStudentId, setDeviceStudentId] = useState('')

  useEffect(function () {
    try {
      var raw = localStorage.getItem('mg_student')
      if (!raw) return
      var s = JSON.parse(raw)
      if (!s || !s.id) return
      var status = String(s.status || '').toLowerCase()
      /* حساب مش مفعّل → مفيش سؤال يجيله (طلب المستر: «لو مش عامل ما يجيلوش») */
      if (status && ALLOWED_STATUS.indexOf(status) === -1) return
      setDeviceStudentId(String(s.id))
    } catch (e) { /* مفيش جلسة صالحة على الجهاز ده */ }
  }, [])

  if (currentStudent && currentStudent.id) return null
  if (!deviceStudentId) return null
  return <XpStreakModal studentId={deviceStudentId} />
}

export default LandingDailyQuestion
