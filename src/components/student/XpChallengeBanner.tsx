"use client";
/* ============================================================
   (وN17) تحدي XP اليومي — بانر بسيط فوق صفحة الطالب:
   «سلسلتك N يوم — لازم تحل سؤال كل يوم عشان تكمل — لو ما
   حلّتش يوم يرجع من الأول» + حالة النهاردة (يوم الاستثناء).
   (و139) الاسم بقى «تحدي XP اليومي» — XP بالإنجليزي بطلب المستر
   الحرفي: «كاتب لي تحدي الـ XP اليومي، لا خلي الـ XP بالإنجليزي»
   المصدر: /api/xp/streak — الهوية من رقم الطالب المسجل في
   الستور (نفس قواعد الملكية بتاعة المنصة).
   ============================================================ */
import { useEffect, useState, useCallback } from "react";
import { Flame, CheckCircle2, CircleDashed, Info } from "lucide-react";
import { getMyPhone } from "@/lib/my-identity";

export function XpChallengeBanner() {
  var [st, setSt] = useState(null);
  var [hidden, setHidden] = useState(false);

  var load = useCallback(async function() {
    try {
      var phone = getMyPhone();
      if (!phone) return;
      var r = await fetch("/api/xp/streak?phone=" + encodeURIComponent(phone), { cache: "no-store" });
      if (!r.ok) return;
      var d = await r.json();
      if (d && d.ok) setSt(d);
    } catch (e) {
    }
  }, []);

  useEffect(function() {
    load();
    var onXp = function() {
      setTimeout(load, 800);
    };
    try {
      window.addEventListener("mg-xp-bump", onXp);
    } catch (e) {
    }
    var iv = setInterval(load, 90000);
    return function() {
      try {
        window.removeEventListener("mg-xp-bump", onXp);
      } catch (e2) {
      }
      clearInterval(iv);
    };
  }, [load]);

  if (hidden || !st || !st.ok || !st.streak && !st.exemptToday) return null;
  var streak = Number(st.streak || 0);
  var best = Math.max(streak, Number(st.best || 0));
  var solved = !!st.solvedToday;
  var exempt = !!st.exemptToday;
  return <div
      className="mb-4 rounded-xl border px-4 py-3 flex items-start gap-3 bg-gradient-to-l from-orange-500/10 via-amber-500/10 to-transparent border-amber-500/40"
      dir="rtl"
      role="status"
      aria-live="polite"
    >
      <Flame className={"h-5 w-5 shrink-0 mt-0.5 " + (streak > 0 ? "text-orange-500" : "text-muted-foreground")} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-foreground leading-relaxed">
          تحدي XP اليومي — التحدي الجديد <span dir="ltr" className="text-orange-600 dark:text-orange-400">15</span> يوم والجائزة <span dir="ltr">200</span> جنيه{streak > 0 ? <> — سلسلتك: <span dir="ltr" className="text-orange-600 dark:text-orange-400">{streak}</span> يوم</> : null}
          <span className="text-muted-foreground font-medium"> · أفضل سلسلة: <span dir="ltr">{best}</span></span>
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed mt-1 flex items-center gap-1.5 flex-wrap">
          {solved
            ? <><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> حلّيت سؤال النهاردة — سلسلتك في أمان، كمل كده!</>
            : exempt && streak > 0
              ? <><Info className="h-3.5 w-3.5 text-amber-600 shrink-0" /> النهاردة يوم استثناء (العطل الفني) — سلسلتك محفوظة وبتكمل من حيث وقفت. من بكره لازم تحل سؤال كل يوم!</>
              : <><CircleDashed className="h-3.5 w-3.5 text-amber-600 shrink-0" /> لازم تحل سؤال التحدي النهاردة (الكرت اللي تحت) عشان سلسلتك تكمّل — يوم من غير حل بترجع من الأول.</>}
        </p>
      </div>
      <button
        onClick={function() {
          setHidden(true);
        }}
        className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        aria-label="إخفاء بانر التحدي"
        title="إخفاء"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>;
}
