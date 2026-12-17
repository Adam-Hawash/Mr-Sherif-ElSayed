"use client";
/* ============================================================
   (و145) كارت فتح المنصة — أي جهاز يفتح المنصة في وقت التحدي
   يجيله كارت على الشاشة — بالحرف بطلب المستر:
   «أنا عايز أي جهاز يفتح المنصة مثلا لما وقت التحدي يجيب له زي
   حاجة كده زي كارت مثلا في الشاشة يقول له مثلا خش حل سؤال التحدي
   اليومي النهاردة عشان تكسب 200 جنيه كاش من مستر شريف» +
   «اللي هي بتاعة 200 جنيه كاش من مستر شريف دي هتبقى بالعربي بس
   لكن الباقي كله بالإنجليزية — لأعلى حد هيجمع نقاط الـ XP».

   - الكارت الأسود/الذهبي بنفس هوية تحدي XP — كله بالإنجليزي
     ما عدا سطر الجايزة العربي الواحد (200 جنيه كاش من مستر شريف).
   - بيظهر لأي جهاز يفتح المنصة (زائر أو طالب) — وبيتقفل لليوم
     بضغطة واحدة (X أو Maybe later).
   - الزرار: طالب متسجل من قبل؟ بيرجع لصفحته على طول (والكارت
     الأسود بتاع سؤال اليوم هيفتح له لوحده هناك) — مش متسجل؟
     بيوصل لتسجيل الدخول.
   ============================================================ */
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Zap, Trophy, Gem } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/stores/app-store";
/* (و148) تحدي الـ XP في منصة مستر شريف السيد بس — ماث جينيس وذكولا من غيره */
import { isXpChallengePlatform } from "@/lib/xp-challenge-platform";

function cairoTodayKey() {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());
  } catch (e) {
    return new Date().toISOString().slice(0, 10);
  }
}
const DISMISS_KEY = "mg_teaser_dismiss_day";

export function ChallengeTeaserBanner() {
  var setView = useAppStore().setView;
  const [mounted, setMounted] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(function() {
    /* (و148) منصة مستر شريف السيد بس — على ماث جينيس وذكولا الكارت
       مش بيتولد خالص بطلب المستر: «خليه موجود بس في منصة مستر شريف السيد» */
    if (!isXpChallengePlatform()) {
      setMounted(true);
      return;
    }
    try {
      /* (و145) أي جهاز يفتح المنصة — الكارت بيجي في وقت التحدي،
         وبيتقفل لليوم بس لما المستخدم يقفله بنفسه */
      var dismissedDay = String(localStorage.getItem(DISMISS_KEY) || "");
      if (dismissedDay !== cairoTodayKey()) setShow(true);
    } catch (e) {
      setShow(true);
    }
    setMounted(true);
  }, []);

  const dismiss = useCallback(function() {
    setShow(false);
    try {
      localStorage.setItem(DISMISS_KEY, cairoTodayKey());
    } catch (e) {
    }
  }, []);

  /* (و145) Solve & Win — طالب متسجل من قبل؟ يوديه على صفحته على
     طول (الكارت الأسود هيفتح لوحده) — غير كده على تسجيل الدخول */
  const goSolve = useCallback(function() {
    setShow(false);
    try {
      var raw = localStorage.getItem("mg_student");
      if (raw) {
        var s2 = JSON.parse(raw);
        if (s2 && s2.id) {
          useAppStore.getState().setCurrentStudent(s2);
          setView("student-portal");
          return;
        }
      }
    } catch (e) {
    }
    setView("auth-login");
  }, [setView]);

  if (!mounted || !show) return null;
  return <AnimatePresence>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-[88] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={dismiss}
      role="dialog"
      aria-modal="true"
      aria-label="Daily XP Challenge — Solve and win 200 EGP cash from Mr. Sherif"
    >
      <motion.div
        initial={{ scale: 0.9, y: 24, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.94, y: 12, opacity: 0 }}
        transition={{ type: "spring", damping: 24, stiffness: 300 }}
        onClick={function(e) { e.stopPropagation(); }}
        className="relative w-[min(94vw,520px)] overflow-hidden rounded-3xl border-2 border-amber-500/60 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black p-5 shadow-[0_0_60px_rgba(245,158,11,0.35)] sm:p-6"
      >
        {/* توهج متحرك — نفس لغة كارت التحدي */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-l from-transparent via-amber-500/10 to-transparent"
          animate={{ x: ["-100%", "100%"] }}
          transition={{ repeat: Infinity, duration: 3.2, ease: "linear" }}
        />

        <div className="relative" dir="ltr">
          {/* الترويسة — إنجليزي + زرار القفل */}
          <div className="mb-3 flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/50 bg-amber-500/15 px-3 py-1 text-[11px] font-black tracking-wide text-amber-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-400" />
              </span>
              DAILY CHALLENGE — LIVE NOW
            </span>
            <button
              type="button"
              onClick={dismiss}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800/80 text-zinc-400 transition-colors hover:bg-zinc-700 hover:text-zinc-100"
              aria-label="Close — hidden for today"
              title="Close — hidden for today"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-3xl" aria-hidden>{"\u{1F48E}"}</span>
            <h2 className="bg-gradient-to-l from-amber-300 via-yellow-200 to-orange-400 bg-clip-text text-xl font-black text-transparent sm:text-2xl">
              Daily XP Challenge
            </h2>
          </div>

          {/* السطر العربي الواحد — جايزة 200 جنيه كاش من مستر شريف */}
          <p
            dir="rtl"
            lang="ar"
            className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 text-center text-[15px] font-black leading-relaxed text-amber-200 sm:text-base"
          >
            خش حل سؤال التحدي اليومي النهاردة عشان تكسب
            <span className="mx-1 inline-block animate-pulse rounded-lg bg-gradient-to-l from-amber-500 to-orange-500 px-2 py-0.5 text-[16px] text-zinc-950 sm:text-lg">200 جنيه كاش</span>
            من مستر شريف 💰
          </p>

          {/* الباقي كله إنجليزي — نقاط الـ XP */}
          <ul className="mt-4 space-y-2 text-[13px] font-bold leading-relaxed text-zinc-300">
            <li className="flex items-start gap-2">
              <Gem className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              One question every day — <span className="font-black text-amber-300">1st try +20 XP 💎 · 2nd try +10 XP 💎</span> — only 2 attempts!
            </li>
            <li className="flex items-start gap-2">
              <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              Collect XP points to the max — <span className="font-black text-amber-300">the highest XP wins the cash prize!</span>
            </li>
          </ul>

          <Button
            onClick={goSolve}
            className="mt-5 min-h-12 w-full gap-2 border-0 bg-gradient-to-l from-amber-500 to-orange-500 text-base font-black text-zinc-950 shadow-[0_0_20px_rgba(245,158,11,0.4)] hover:from-amber-400 hover:to-orange-400"
          >
            <Zap className="h-4.5 w-4.5" />
            Solve &amp; Win 200 EGP 💰
          </Button>
          <button
            type="button"
            onClick={dismiss}
            className="mt-2 min-h-11 w-full rounded-xl text-sm font-bold text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200"
          >
            Maybe later
          </button>
        </div>

        <div className="h-1 bg-gradient-to-l from-transparent via-amber-500 to-transparent opacity-80" />
      </motion.div>
    </motion.div>
  </AnimatePresence>;
}
export default ChallengeTeaserBanner;
