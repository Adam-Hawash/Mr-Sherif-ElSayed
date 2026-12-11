'use client'

// ============================================================
// FILE: src/components/landing/ChallengeTeaserBanner.tsx
// (2026-وN8) بوش السخّة على الهيلو — طلب المستر الحرفي:
//   «بس هتجيب الطلاب الجداد مثلا اللي ما فتحوش من النهارده، تقول له
//    مثلا اعمل تسجيل دخول دلوقتي، خش حل السؤال وهتكسب نقاط، واعلى
//    واحد هيجمع نقاط هيكسب 200 جنيه من مستر شريف كاش»
//   • بينزل على الصفحة الرئيسية للي فاتح المنصة **ومعملش تسجيل دخول النهاردة**
//   • لو الجهاز فيه حساب طالب فات قبل كده → ترحيب شخصي باسمه
//   • زرار «تسجيل دخول دلوقتي» يودي على شاشة الدخول على طول
//   • X = يختفي لحد بكرة (عشان مايبقاش مزعج — بس بكرة يرجع لو لسه ما فتحش)
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'

/* تاريخ القاهرة YYYY-MM-DD على العميل — نفس نافذة يوم السيرفر */
function cairoTodayKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date())
  } catch (e) {
    return new Date().toISOString().slice(0, 10)
  }
}

const LAST_LOGIN_KEY = 'mg_last_login_day'
const DISMISS_KEY = 'mg_teaser_dismiss_day'

export function ChallengeTeaserBanner() {
  var setView = (useAppStore() as any).setView
  const [mounted, setMounted] = useState(false)
  const [show, setShow] = useState(false)
  const [firstName, setFirstName] = useState('')

  useEffect(function () {
    try {
      var today = cairoTodayKey()
      var lastLogin = String(localStorage.getItem(LAST_LOGIN_KEY) || '')
      var dismissedDay = String(localStorage.getItem(DISMISS_KEY) || '')
      /* الطالب فاتح من النهاردة (داخل البورتال أو قفل الكارت) → مفيش بوش سخن */
      if (lastLogin === today || dismissedDay === today) {
        setMounted(true)
        return
      }
      /* لو الجهاز فيه حساب طالب — نفتح باسمه الأول */
      try {
        var raw = localStorage.getItem('mg_student')
        if (raw) {
          var st = JSON.parse(raw)
          var nm = String((st && st.name) || '').trim()
          if (nm) setFirstName(nm.split(' ')[0])
        }
      } catch (eN) {}
      setShow(true)
      setMounted(true)
    } catch (e) {
      setMounted(true)
    }
  }, [])

  const dismiss = useCallback(function () {
    setShow(false)
    try { localStorage.setItem(DISMISS_KEY, cairoTodayKey()) } catch (e) {}
  }, [])

  const goLogin = useCallback(function () {
    setShow(false)
    try { (window as any).mg_teaser_login = true } catch (e) {}
    try { setView('auth-login') } catch (e) {}
  }, [setView])

  if (!mounted || !show) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="relative z-30 px-3 pt-3 sm:px-4"
        role="region"
        aria-label="تحدي النهاردة — سؤال اليوم و200 جنيه جايزة"
      >
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-2xl border-2 border-amber-400/70 bg-gradient-to-l from-amber-950/90 via-zinc-950 to-zinc-950 shadow-[0_8px_35px_rgba(245,158,11,0.35)]">
          {/* توهج متحرك — شعور «السخّة» */}
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-l from-transparent via-amber-500/10 to-transparent"
            animate={{ x: ['-100%', '100%'] }}
            transition={{ repeat: Infinity, duration: 3.2, ease: 'linear' }}
          />
          <div className="relative flex flex-col items-stretch gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/50 bg-amber-500/15 text-xl" aria-hidden>
              🎯
            </span>
            <div className="min-w-0 flex-1 text-center sm:text-right">
              <p className="text-sm font-extrabold leading-snug text-amber-200 sm:text-base">
                {firstName ? 'أهلاً بعودتك يا ' + firstName + ' 👋 سؤال النهاردة مستنيك!' : 'تحدي النهاردة شغال دلوقتي! ⚡'}
              </p>
              <p className="mt-0.5 text-[12px] font-medium leading-relaxed text-zinc-300 sm:text-[13px]">
                اعمل تسجيل دخول دلوقتي، خش حل السؤال وهتكسب نقاط —
                <span className="font-extrabold text-amber-300"> واعلى واحد هيجمع نقاط هيكسب 200 جنيه من مستر شريف كاش 💰</span>
              </p>
            </div>
            <div className="flex shrink-0 items-center justify-center gap-2 sm:flex-col">
              <Button
                onClick={goLogin}
                className="min-h-11 gap-2 border-0 bg-gradient-to-l from-amber-500 to-orange-500 px-5 font-extrabold text-zinc-950 shadow-[0_0_16px_rgba(245,158,11,0.35)] hover:from-amber-400 hover:to-orange-400"
              >
                <Zap className="h-4 w-4" />
                تسجيل دخول دلوقتي
              </Button>
              <button
                type="button"
                onClick={dismiss}
                className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white/10"
                aria-label="قفل البانر لليوم"
                title="قفل — بكرة يرجع لو لسه ما دخلتش"
              >
                <X className="h-4 w-4 text-zinc-400" />
              </button>
            </div>
          </div>
          <div className="h-1 bg-gradient-to-l from-transparent via-amber-500 to-transparent opacity-80" />
        </div>
      </motion.div>
    </AnimatePresence>
  )
}

export default ChallengeTeaserBanner
