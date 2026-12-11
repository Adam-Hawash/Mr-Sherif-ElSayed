'use client'

// ============================================================
// FILE: src/components/student/StudentPushPrompt.tsx
// (2026-وN8) كارت تفعيل إشعارات الطالب — طلب المستر الحرفي:
//   «خلي الطالب برده يفعل الاشعارات كده كده ان هو في دلوقتي حالا
//    [التحدي اليومي] وهتكسب 200 جنيه من مستر شريف كاش لاعلى واحد هيجيب نقاط»
//   • كارت ودود أسفل الشاشة بعد دخول الطالب — زرار واحد يفعّل كل حاجة
//   • (وN12) بيتعرض **أول ما الطالب يخش** (شاشة البورتال الأولى + البورتال
//     الكامل) على **كل جهاز** — والـ X بيخفيه لليوم بس ويرجع بكرة
//     («مفيش زرار شايفه يفعل الإشعارات... عاوزه يجي للطالب أول ما يخش»)
//   • نفس التدفق المثبت لولي الأمر (إذن → SW جاهز فعليًا → اشتراك → حفظ)
//   • تفعيل صامت لجهاز إذنه ممنوح بس اشتراكه ضاع (شفاء ذاتي من غير برومبت)
//   • (وN12) لو الإذن مترفض — الكارت بيفضل ظاهر بإرشاد فتح الإعدادات
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BellRing, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  enableStudentPush,
  isStudentPushEnabled,
  isStudentPushPromptDismissed,
  dismissStudentPushPrompt,
  getPushPermissionState,
  detectPushContext,
  healStudentPushIfNeeded,
  type PushPermState,
} from '@/lib/student-push-client'

export function StudentPushPrompt({ studentId }: { studentId: string }) {
  const [mounted, setMounted] = useState(false)
  const [perm, setPerm] = useState<PushPermState>('default')
  const [ctx, setCtx] = useState<'ok' | 'inapp' | 'ios-browser'>('ok')
  const [enabled, setEnabled] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(function () {
    if (!studentId) return
    var p = getPushPermissionState()
    var c = detectPushContext()
    var en = isStudentPushEnabled(studentId)
    setPerm(p)
    setCtx(c)
    setEnabled(en)
    setDismissed(isStudentPushPromptDismissed())
    setMounted(true)
    /* (Z-30 نفس الدرس) إذن ممنوح بس مفيش اشتراك محفوظ — جهاز جديد/نشر جديد:
       نسجّل الجهاز ده لوحده من غير أي برومبت ولا كارت */
    if (p === 'granted' && !en && c === 'ok') {
      healStudentPushIfNeeded(studentId).then(function (healed) {
        if (healed) {
          setEnabled(true)
          try { dismissStudentPushPrompt() } catch (e) {}
        }
      }).catch(function () {})
    }
  }, [studentId])

  const enable = useCallback(async function () {
    if (!studentId || busy) return
    setBusy(true)
    var r = await enableStudentPush(studentId)
    setBusy(false)
    if (r.ok) {
      setPerm(getPushPermissionState())
      setEnabled(true)
      dismissStudentPushPrompt()
      toast.success('تمام كده! 🎉 الإشعارات مفعّلة على تليفونك — تنبيه الفيديو والواجب والامتحان وسؤال التحدي هيوصلك أول بأول', { duration: 6000 })
    } else if (r.reason === 'inapp') {
      toast.error('انت فاتح المنصة من متصفح جوه تطبيق تاني (فيسبوك/واتساب) — افتح اللينك في كروم على موبايلك وفعّل الإشعارات هناك وهيشتغلوا تمام', { duration: 12000 })
    } else if (r.reason === 'ios-browser') {
      toast.error('على الآيفون: افتح المنصة في سفاري واضغط «تثبيت التطبيق» (أو المشاركة ← Add to Home Screen) وافتحها من الأيقونة وفعّل الإشعارات من هناك', { duration: 12000 })
    } else if (r.reason === 'denied') {
      setPerm('denied')
      toast.error('الإشعارات متقفلة من المتصفح — افتح إعدادات الموقع (القفل جنب اللينك) وسمح ليها', { duration: 8000 })
    } else if (r.reason === 'dismissed') {
      toast.error('مقفلتش نافذة الإذن — اضغط «تفعيل الإشعارات» تاني ووافق على رسالة المتصفح', { duration: 8000 })
    } else if (r.reason === 'unsupported') {
      toast.error('المتصفح ده مش بيدعم الإشعارات — جرب كروم على الموبايل', { duration: 8000 })
    } else {
      toast.error('حصلت مشكلة في التفعيل — جرب تاني بعد لحظات', { duration: 6000 })
    }
  }, [studentId, busy])

  const close = useCallback(function () {
    setDismissed(true)
    dismissStudentPushPrompt()
  }, [])

  const visible = !!(
    mounted &&
    studentId &&
    !enabled &&
    !dismissed &&
    (perm === 'default' || perm === 'denied')
  )

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.97 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed bottom-4 left-1/2 z-[55] w-[min(94vw,480px)] -translate-x-1/2"
          role="dialog"
          aria-label="تفعيل إشعارات الموبايل"
        >
          <div className="relative overflow-hidden rounded-2xl border-2 border-amber-500/60 bg-zinc-950/95 shadow-[0_0_30px_rgba(245,158,11,0.3)] backdrop-blur">
            <button
              type="button"
              onClick={close}
              className="absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white/10"
              aria-label="قفل كارت الإشعارات"
              title="قفل — مش هيظهر تاني"
            >
              <X className="h-4 w-4 text-zinc-400" />
            </button>
            <div className="flex items-start gap-3 p-4 pb-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15" aria-hidden>
                <BellRing className="h-5 w-5 animate-bounce text-amber-300" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-amber-200">فعّل الإشعارات 🔔 — أنت في التحدي!</p>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">
                  {perm === 'denied'
                    ? 'الإشعارات متقفلة من المتصفح على الجهاز ده — افتح إعدادات الموقع (القفل 🔒 جنب اللينك) وسمح ليها عشان التنبيهات توصلك على موبايلك.'
                    : 'خلي تنبيه الفيديو الجديد والواجب والامتحان وسؤال التحدي يوصلك على تليفونك فورًا —'}
                  <span className="font-bold text-amber-300"> واعلى واحد هيجمع نقاط هيكسب 200 جنيه من مستر شريف كاش 💰</span>
                </p>
                {ctx !== 'ok' && (
                  <p className="mt-1 text-[10px] leading-relaxed text-orange-300">
                    {ctx === 'inapp'
                      ? 'ملاحظة: انت داخل من متصفح جوه تطبيق — افتح المنصة في كروم الأول عشان الإشعارات تشتغل.'
                      : 'ملاحظة: على الآيفون لازم تثبت المنصة كتطبيق الأول (Add to Home Screen).'}
                  </p>
                )}
                <Button
                  onClick={enable}
                  disabled={busy}
                  className="mt-2.5 min-h-11 w-full gap-2 border-0 bg-gradient-to-l from-amber-500 to-orange-500 font-bold text-zinc-950 shadow-[0_0_16px_rgba(245,158,11,0.3)] hover:from-amber-400 hover:to-orange-400"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}
                  {perm === 'denied' ? 'جرب التفعيل تاني بعد السماح من الإعدادات' : 'تفعيل الإشعارات دلوقتي'}
                </Button>
              </div>
            </div>
            <div className="h-1 bg-gradient-to-l from-transparent via-amber-500 to-transparent opacity-70" />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default StudentPushPrompt
