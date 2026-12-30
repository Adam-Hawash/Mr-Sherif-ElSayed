// @ts-nocheck
"use client";
/* ============================================================
   (و160) بانر إشعار تحدي الـ XP الدائم — في نفس مستوى البانر العلوي
   بطلب المستر الحرفي: «الاشعار عايزه يجي في نفس مستوى البانر —
   انت دلوقتي بتقولي بيجي وكلام وخلاص مفيش اي افعال» — بانر واضح
   فوق صفحة الطالب بيظهر في كل دخول للمنصة ويوضح حالة التحدي
   بالظبط: سؤال النهاردة جاهز / حلّيت اليوم / المحاولتين خلصوا /
   مبروك خلصت التحدي الأول + التحدي التاني والأخير (20 يوم) بدأ
   تلقائيًا / خلصت التحديين. الدوس عليه بيفتح الكارت الأسود فورًا.
   ============================================================ */
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Hourglass, PartyPopper, Rocket, Trophy, Zap } from "lucide-react";
import { getMyPhone } from "@/lib/my-identity";
import { isXpChallengePlatform } from "@/lib/xp-challenge-platform";

export function XpEntryBanner() {
  var [st, setSt] = useState(null);
  var load = useCallback(async function() {
    try {
      if (!isXpChallengePlatform()) return;
      var phone = getMyPhone();
      if (!phone) return;
      var r = await fetch("/api/xp/challenge?phone=" + encodeURIComponent(phone), { cache: "no-store" });
      if (!r.ok) return;
      var d = await r.json();
      if (d && d.ok) setSt(d);
    } catch (e) {
    }
  }, []);

  useEffect(function() {
    load();
    var onBump = function() {
      setTimeout(load, 600);
    };
    try {
      window.addEventListener("mg-xp-bump", onBump);
    } catch (e) {
    }
    return function() {
      try {
        window.removeEventListener("mg-xp-bump", onBump);
      } catch (e2) {
      }
    };
  }, [load]);

  if (!st || !st.ok) return null;
  var phase = st.phase === 2 ? 2 : 1;
  var total = phase === 2 ? (Number(st.phaseTotalDays) || 20) : (Number(st.phaseTotalDays) || 15);
  var pos = Number(st.pos) || 1;
  var xp = Number(st.xp) || 0;
  var solved = !!st.solvedToday;
  var exhausted = !!st.exhausted;
  var completed = !!st.completed;
  var allDone = !!st.allDone;
  var c2Ready = !!st.challenge2Ready;
  var c2Auto = !!st.challenge2AutoStarted;
  var prize = String(st.prize || "");

  var Icon = Rocket;
  var tone = "amber";
  var title = "";
  var sub = "";

  if (allDone || (completed && phase === 2)) {
    Icon = Trophy;
    tone = "emerald";
    title = "مبروك! خلصت التحديين بالكامل (15 + 20) — انت من أبطال المنصة! 🏆";
    sub = "الجائزة: " + prize + " 💰 — مستنى منك الجديد في التحدي الجاي";
  } else if (completed && phase === 1 && c2Ready) {
    Icon = PartyPopper;
    tone = "emerald";
    title = "مبروك! خلصت التحدي الأول 15/15 🎉 — التحدي التاني والأخير (20 يوم) بدأ تلقائيًا";
    sub = "دوس هنا وابدأ — سؤال يومك الأول جاهز دلوقتي 🚀";
  } else if (phase === 2 && solved) {
    Icon = CheckCircle2;
    tone = "emerald";
    title = "حلّيت سؤال النهاردة — اليوم " + Math.max(1, Math.min(pos - 1, total)) + " من " + total + " (التحدي التاني والأخير)";
    sub = "نقاطك: " + xp + " 💎 — السؤال الجاي بكرة الساعة 12 بالليل — كمّل!";
  } else if (phase === 2) {
    Icon = Rocket;
    tone = "amber";
    title = (exhausted ? "خلصت محاولتيك النهاردة — اليوم " + pos + " من " + total + " في التحدي التاني والأخير" : "التحدي التاني والأخير — اليوم " + pos + " من " + total + " — سؤال النهاردة جاهز!") + (c2Auto || pos === 1 ? " (بدأ تلقائيًا بعد ما خلصت الأول 🎉)" : "");
    sub = exhausted ? "محاولتين خلصوا — رجوع بكرة بسؤال جديد — متسيبش بكره!" : "أول إجابة صح +20 نقطة 💎 — تانية +10 — دوس وابدأ دلوقتي";
  } else if (solved) {
    Icon = CheckCircle2;
    tone = "emerald";
    title = "حلّيت سؤال النهاردة — اليوم " + Math.max(1, Math.min(pos - 1, total)) + " من " + total + " في تحدي الـ XP";
    sub = "نقاطك: " + xp + " 💎 — السؤال الجاي بكرة الساعة 12 بالليل — يوم من غير حل بيرجعك من الأول فمتفوّتش!";
  } else if (exhausted) {
    Icon = Hourglass;
    tone = "orange";
    title = "خلصت المحاولتين النهاردة — اليوم " + pos + " من " + total + " في تحدي الـ XP";
    sub = "رجوع بكرة بسؤال جديد — سلسلتك في خطر لو غبت! 🔥";
  } else {
    Icon = Rocket;
    tone = "amber";
    title = "تحدي الـ XP — اليوم " + pos + " من " + total + " — سؤال النهاردة جاهز! 💎";
    sub = "أول إجابة صح +20 نقطة — تانية +10 — دوس هنا وابدأ دلوقتي قبل ما تضيع";
  }

  var toneCls = tone === "emerald"
    ? "border-emerald-500/50 bg-gradient-to-l from-emerald-500/15 via-teal-500/10 to-transparent"
    : tone === "orange"
      ? "border-orange-500/50 bg-gradient-to-l from-orange-500/15 via-amber-500/10 to-transparent"
      : "border-amber-500/60 bg-gradient-to-l from-amber-500/20 via-orange-500/10 to-transparent";
  var iconCls = tone === "emerald" ? "text-emerald-500" : tone === "orange" ? "text-orange-500" : "text-amber-500";

  return <button
    type="button"
    onClick={function() {
      try {
        window.dispatchEvent(new Event("xp-challenge-open"));
      } catch (e) {
      }
    }}
    className={"w-full rounded-2xl border-2 px-4 py-3 text-right transition-all hover:scale-[1.01] active:scale-[0.99] " + toneCls}
    dir="rtl"
    role="status"
    aria-live="polite"
  >
    <div className="flex items-start gap-3">
      <Icon className={"h-6 w-6 shrink-0 mt-0.5 animate-pulse " + iconCls} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-black leading-relaxed text-foreground">{title}</p>
        <p className="text-[11px] font-bold text-muted-foreground leading-relaxed mt-1">{sub}</p>
      </div>
      <Zap className={"h-4 w-4 shrink-0 mt-1 " + iconCls} />
    </div>
  </button>;
}
