// @ts-nocheck
"use client";
/* ============================================================
   (و140 + و145) الكارت الأسود الكبير — يفتح لوحده أول ما الطالب
   يخش صفحة الطالب — بالحرف بطلب المستر:
   «أول ما الطالب بيسجل دخول بيجي له كارت أسود وكان كله بالانجليزي»
   + (و145) «أول ما حد يسجل دخول يظهر له على طول بتاع سؤال اليوم،
   تمام لو حله خلاص» — فبقى بيفتح فورًا من غير أي مهلة، ولما يحل
   سؤال النهاردة خلاص مفيش مودال تاني في نفس اليوم.
   نفس المودال القديم: خلفية سودا + حدود ذهبية + كرة تقدم + شرائح
   أيام برموز الماس 💎 + سؤال إنجليزي + محاولة تانية للغلط + عدّاد
   للسؤال الجاي + كرة عائمة لو قفله من غير حل (درس فيفا).
   المحرك: /api/xp/challenge — التحدي الجديد 15 سؤال.
   ============================================================ */
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Flame, Gift, Loader2, Timer, X, XCircle, Zap } from "lucide-react";
import { Hand } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { getMyPhone } from "@/lib/my-identity";
import { FractionText } from "@/components/FractionText";
/* (و148) تحدي الـ XP في منصة مستر شريف السيد بس — ماث جينيس وذكولا من غيره */
import { isXpChallengePlatform } from "@/lib/xp-challenge-platform";

var CHOICE_LETTERS = ["A", "B", "C", "D"];

function fmtCountdown(totalSec) {
  var s = Math.max(0, Math.floor(totalSec));
  var h = Math.floor(s / 3600);
  var m = Math.floor((s % 3600) / 60);
  var sec = s % 60;
  var pad = function(n) { return (n < 10 ? "0" : "") + n; };
  return pad(h) + ":" + pad(m) + ":" + pad(sec);
}

function DayRing({ day, days }) {
  var r = 30;
  var c = 2 * Math.PI * r;
  var pct = Math.min(1, Math.max(0, day / days));
  return <div className="relative h-[76px] w-[76px] shrink-0">
    <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
      <circle cx="38" cy="38" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
      <circle
        cx="38" cy="38" r={r}
        fill="none"
        stroke="url(#xpModalRingGrad)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        className="transition-[stroke-dashoffset] duration-700"
      />
      <defs>
        <linearGradient id="xpModalRingGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f97316" />
        </linearGradient>
      </defs>
    </svg>
    <div className="absolute inset-0 flex flex-col items-center justify-center">
      <span className="text-lg font-black leading-none text-amber-300">{day}</span>
      <span className="text-[9px] font-bold text-zinc-500">of {days}</span>
    </div>
  </div>;
}

/* شرائح الأيام — المحلول = ماست 💎 زي ما المستر متعود */
function DayChips({ solvedCount, days, solvedToday, todayNo }) {
  return <div className="flex flex-wrap items-center justify-center gap-1">
    {Array.from({ length: days }, function(_, i) {
      var d = i + 1;
      var done = d <= solvedCount;
      var isToday = !solvedToday && d === todayNo;
      return <span
        key={d}
        className={cn(
          "flex h-6 w-6 items-center justify-center rounded-lg border text-[10px] font-extrabold",
          done
            ? "border-amber-400/60 bg-amber-500/25 text-amber-200"
            : isToday
              ? "animate-pulse border-orange-400 bg-orange-500/30 text-orange-100 shadow-[0_0_10px_rgba(249,115,22,0.5)]"
              : "border-zinc-700/70 bg-zinc-800/60 text-zinc-500"
        )}
        title={done ? "Day " + d + " done \u2705" : isToday ? "Today's question" : "Coming soon"}
      >
        {done ? "\u{1F48E}" : d}
      </span>;
    })}
  </div>;
}

export function XpChallengeModal({ studentName, onSettled }) {
  var [state, setState] = useState(null);
  var [open, setOpen] = useState(false);
  var [busy, setBusy] = useState(false);
  var [picked, setPicked] = useState(-1);
  var [wrong, setWrong] = useState(-1);
  var [secondsLeft, setSecondsLeft] = useState(0);
  var skipKeyRef = useRef("");
  var settledRef = useRef(false);
  var answeredHereRef = useRef(false);
  var onSettledRef = useRef(onSettled);
  useEffect(function() {
    onSettledRef.current = onSettled;
  }, [onSettled]);

  var fireSettled = useCallback(function() {
    if (settledRef.current) return;
    settledRef.current = true;
    try {
      if (onSettledRef.current) onSettledRef.current();
    } catch (e) {
    }
  }, []);

  var load = useCallback(async function() {
    var phone = getMyPhone();
    if (!phone) return null;
    try {
      var res = await fetch("/api/xp/challenge?phone=" + encodeURIComponent(phone), { cache: "no-store" });
      var data = await res.json();
      if (res.ok && data && data.ok) {
        setState(data);
        try {
          var nowCairo = new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
          var midnight = new Date(nowCairo);
          midnight.setHours(24, 0, 0, 0);
          var secs = Math.max(0, Math.floor((midnight.getTime() - nowCairo.getTime()) / 1000));
          setTimeout(function() {
            setSecondsLeft(secs);
          }, 0);
        } catch (eT) { }
        skipKeyRef.current = "xp_challenge_skip_" + String(phone) + "_" + String(data.today || "");
        /* (و145) أول ما الطالب يسجل دخول — الكارت الأسود يظهر له على طول
           بالحرف بطلب المستر: «أول ما حد يسجل دخول يظهر له على طول بتاع
           سؤال اليوم، تمام لو حله خلاص» — ومن غير أي تأخير
           (و147) لو خلص المحاولتين من غير صح مفيش فتح تلقائي */
        /* (و158) الإشعار أول ما الطالب يفتح المنصة — سؤال اليوم جاهز،
           واللي خلص التحدي الأول يشوف مبروك + التحدي التاني والأخير (20 يوم) */
        var c2Offer = !!(data.completed && data.challenge2Ready);
        if (!data.solvedToday && !data.exhausted && (!data.completed || c2Offer)) {
          if (typeof window !== "undefined" && !window.sessionStorage.getItem(skipKeyRef.current)) {
            setOpen(true);
          }
        } else {
          fireSettled();
        }
        return data;
      }
    } catch (e) {
    }
    return null;
  }, [fireSettled]);

  useEffect(function() {
    /* (و148) منصة مستر شريف السيد بس — على ماث جينيس وذكولا المودال
       والكرة العائمة مش بيتولدوا خالص (مفيش نداء للـ API ولا فتح تلقائي) */
    if (!isXpChallengePlatform()) return;
    /* (و145) فورًا — من غير مهلة 1200ms: الكارت الأسود أول ما صفحة
       الطالب تفتح يظهر على طول (طلب المستر الحرفي) */
    load();
    var onOpen = function() {
      setOpen(true);
    };
    var onRefresh = function() {
      load();
    };
    try {
      window.addEventListener("xp-challenge-open", onOpen);
      window.addEventListener("xp-challenge-refresh", onRefresh);
      window.addEventListener("mg-xp-bump", onRefresh);
    } catch (e) {
    }
    return function() {
      try {
        window.removeEventListener("xp-challenge-open", onOpen);
        window.removeEventListener("xp-challenge-refresh", onRefresh);
        window.removeEventListener("mg-xp-bump", onRefresh);
      } catch (e2) {
      }
    };
  }, [load]);

  useEffect(function() {
    if (!open) return;
    var t = setInterval(function() {
      setSecondsLeft(function(s2) { return Math.max(0, s2 - 1); });
    }, 1000);
    return function() {
      clearInterval(t);
    };
  }, [open]);

  var close = function() {
    setOpen(false);
    setWrong(-1);
    setPicked(-1);
    if (state && !state.solvedToday && skipKeyRef.current) {
      try {
        window.sessionStorage.setItem(skipKeyRef.current, "1");
      } catch (e) {
      }
    }
    fireSettled();
  };

  async function answer(choice) {
    if (!state || busy || state.solvedToday) return;
    setBusy(true);
    setPicked(choice);
    setWrong(-1);
    try {
      var phone = getMyPhone();
      var r = await fetch("/api/xp/challenge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone, day: state.question.day, choice: choice })
      });
      var d = await r.json();
      if (d && d.ok && d.correct) {
        answeredHereRef.current = true;
        toast.success(String(d.message || "Correct! +" + (Number(d.attemptNo) === 1 ? 20 : 10) + " points \u{1F48E}"));
        try {
          window.dispatchEvent(new Event("mg-xp-bump"));
        } catch (eE) {
        }
        await load();
      } else if (d && d.ok && !d.correct) {
        setWrong(choice);
        /* (و147) المحاولتين — أول غلط: فاضل محاولة، تاني غلط: خلاص النهاردة */
        toast.error(String(d.message || (Number(d.attemptNo) >= 2 ? "Both tries used — come back tomorrow!" : "Wrong — 1 try left!")));
        if (d.exhausted) {
          setTimeout(function() {
            setWrong(-1);
            setPicked(-1);
            load();
          }, 900);
        } else {
          setTimeout(function() {
            setWrong(-1);
            setPicked(-1);
          }, 900);
        }
      } else {
        toast.error(String((d || {}).error || "Something went wrong"));
        setPicked(-1);
        if ((d || {}).solvedToday) await load();
      }
    } catch (e) {
      toast.error("Connection problem");
      setPicked(-1);
    } finally {
      setBusy(false);
    }
  }

  /* (و158) دخول التحدي التاني والأخير — للطلاب اللي خلصوا 15/15 */
  async function enterC2() {
    if (busy) return;
    setBusy(true);
    try {
      var phone = getMyPhone();
      var r = await fetch("/api/xp/challenge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone, action: "enter_challenge2" })
      });
      var d = await r.json();
      if (d && d.ok) {
        toast.success(String(d.message || "The Final Challenge started — 20 days! 🚀"));
        try {
          window.dispatchEvent(new Event("mg-xp-bump"));
        } catch (eE) { }
        await load();
      } else {
        toast.error(String((d || {}).error || "Couldn't start the final challenge"));
      }
    } catch (e) {
      toast.error("Connection problem");
    } finally {
      setBusy(false);
    }
  }

  if (!state || !state.ok) return null;
  var q = state.question;
  var total = Number(state.totalDays || 15);
  var pos = Number(state.pos || 1);
  var solvedToday = !!state.solvedToday;
  var completed = !!state.completed;
  /* (و147) المحاولتين */
  var exhausted = !!state.exhausted;
  var attemptsUsed = Number(state.attemptsUsed) || 0;
  var maxAttempts = Number(state.maxAttempts) || 2;
  var pointsIfCorrect = Number(state.pointsIfCorrect) || (attemptsUsed === 0 ? 20 : 10);
  var awardedToday = Number(state.awardedToday) || 0;
  var solvedCount = Math.max(0, pos - 1);
  var todayNo = solvedToday ? Math.min(total, pos - 1) : pos;
  var xp = Number(state.xp) || 0;
  var phase = state.phase === 2 ? 2 : 1;
  /* (و146) الجايزة بالعربي — بالحرف بطلب المستر: «ال 200 جنيه دي اللي هي
     حل واكسب 200 جنيه كاش كاتبها بالانجليزي انا عايزها بالعربي» —
     وباقي الكارت كله بالإنجليزي زي ما هو */
  var prizeAr = String(state.prize || "200 جنيه");
  /* (و160) التجديد التلقائي — مبروك فوق سؤال يوم التحدي التاني الأول */
  var c2AutoStrip = phase === 2 && !completed && (state.challenge2AutoStarted || (pos === 1 && !solvedToday && !exhausted));

  return <>
    {/* الكرة العائمة — لو الطالب قفل الكارت من غير حل (مستحيل ينسى — درس فيفا)
        (و147) بتختفي كمان لو خلص المحاولتين بتاع النهاردة */}
    {!solvedToday && !completed && !exhausted && !open && <button
      onClick={function() { setOpen(true); }}
      className="fixed bottom-[calc(3.75rem+env(safe-area-inset-bottom))] left-4 z-[70] flex min-h-[44px] items-center gap-2 rounded-full border-2 border-amber-500/60 bg-gradient-to-l from-amber-500 to-orange-500 px-4 py-2 text-sm font-extrabold text-zinc-950 shadow-[0_4px_20px_rgba(245,158,11,0.45)] transition-transform hover:scale-105 active:scale-95"
      aria-label="Open the Daily XP Challenge"
      dir="ltr"
    >
      <span className="animate-pulse">{"\u{1F48E}"}</span>
      <span>Question {todayNo} of {total} — solve today's!</span>
    </button>}

    <AnimatePresence>
      {open && <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
        onClick={close}
        role="dialog"
        aria-modal="true"
        aria-label="Daily XP Challenge"
      >
        <motion.div
          initial={{ scale: 0.9, y: 24, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.94, y: 12, opacity: 0 }}
          transition={{ type: "spring", damping: 24, stiffness: 300 }}
          onClick={function(e) { e.stopPropagation(); }}
          className="max-h-[90dvh] w-[min(94vw,560px)] overflow-y-auto rounded-3xl border-2 border-amber-500/50 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black p-4 shadow-[0_0_60px_rgba(245,158,11,0.3)] sm:p-6"
          dir="ltr"
        >
          {/* ترويسة المودال — الكارت الأسود بالإنجليزي */}
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{"\u{1F48E}"}</span>
              <div>
                <h2 className="bg-gradient-to-l from-amber-300 via-yellow-200 to-orange-400 bg-clip-text text-base font-black text-transparent sm:text-lg">
                  Daily XP Challenge
                </h2>
                <p className="text-[10px] font-bold text-zinc-500">One question per day × {total} — collect the diamonds!</p>
                <p className="text-[10px] font-black text-orange-300">{state.phase === 2 ? "FINAL CHALLENGE — Day " + pos + " of " + total : "Challenge 1 of 2"}</p>
              </div>
            </div>
            {studentName ? <span className="flex max-w-[45%] items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-extrabold text-emerald-200">
              <Hand className="h-3 w-3 shrink-0" />
              <span className="truncate">Welcome, {studentName}</span>
            </span> : null}
            <button
              onClick={close}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800/80 text-zinc-400 transition-colors hover:bg-zinc-700 hover:text-zinc-100"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* الكرة + شرائح الأيام + النقاط */}
          <div className="mb-3 flex items-center gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 px-3 py-3">
            <DayRing day={todayNo} days={total} />
            <div className="min-w-0 flex-1 space-y-2">
              <DayChips solvedCount={solvedCount} days={total} solvedToday={solvedToday} todayNo={todayNo} />
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-300">
                  <Zap className="mr-1 inline h-3 w-3" />Your points: {xp} {"\u{1F48E}"}
                </span>
                <span className="rounded-full border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                  Solved: {solvedCount} / {total}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                  <Flame className="h-3 w-3 text-orange-400" />Streak: {Number(state.streak) || 0}
                </span>
              </div>
            </div>
          </div>

          {/* شريط الجايزة — بالعربي (و146) */}
          <div className="mb-3 flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-gradient-to-l from-amber-500/20 to-orange-500/10 px-3 py-2" dir="rtl">
            <Gift className="h-5 w-5 shrink-0 text-amber-300" />
            <p className="text-[12px] font-extrabold leading-snug text-amber-200">
              الجائزة: <span className="animate-pulse text-base font-black text-amber-300">{prizeAr} كاش</span> من مستر شريف 💰 — اللي يجمع أكبر عدد نقاط يكسبها!
            </p>
          </div>

          {/* (و160) مبروك التجديد التلقائي — التحدي التاني والأخير بدأ لوحده */}
          {c2AutoStrip ? <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="mb-3 flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2" dir="rtl">
            <span className="text-xl">{"\u{1F389}"}</span>
            <p className="text-[12px] font-extrabold leading-snug text-emerald-200">
              مبروك! خلصت التحدي الأول 15/15 — التحدي التاني والأخير (20 يوم) بدأ تلقائيًا 🚀 — ده سؤال يومك الأول!
            </p>
          </motion.div> : null}

          {completed ? (
            /* خلّص الـ15 — كسبان */
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3">
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-6 text-center">
                <motion.span className="text-5xl" animate={{ scale: [1, 1.2, 1], rotate: [0, -8, 8, 0] }} transition={{ repeat: 3, duration: 0.9 }}>
                  {"\u{1F48E}"}
                </motion.span>
                {state.phase === 2 ? <>
                  <p className="text-lg font-black text-amber-200">20/20 — You completed BOTH challenges! 🎉</p>
                  <p dir="rtl" className="text-[12px] font-extrabold text-amber-300">مبروك! خلصت التحدي التاني والأخير — انت من أبطال المنصة! 🏆</p>
                </> : <>
                  <p className="text-lg font-black text-amber-200">15/15 — You completed Challenge 1! 🎉</p>
                  <p dir="rtl" className="text-[12px] font-extrabold text-amber-300">مبروك! خلصت التحدي الأول — ادخل على التحدي التاني والأخير، بتاع عشرين يوم! 🚀</p>
                </>}
                <p dir="rtl" className="text-[12px] font-extrabold text-amber-300">الجائزة: {prizeAr} كاش من مستر شريف 💰 — مستر شريف هيكلمك!</p>
              </div>
              {state.phase === 1 ? <button
                onClick={enterC2}
                disabled={busy}
                className="min-h-12 w-full rounded-2xl bg-gradient-to-l from-emerald-500 to-teal-500 text-base font-black text-zinc-950 hover:from-emerald-400 hover:to-teal-400"
              >
                {busy ? "..." : "ادخل على التحدي التاني والأخير — 20 يوم 🚀"}
              </button> : null}
              <button
                onClick={close}
                className="min-h-12 w-full rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 text-base font-black text-zinc-950 hover:from-amber-400 hover:to-orange-400"
              >
                Awesome! 🔥
              </button>
            </motion.div>
          ) : solvedToday ? (
            /* النتيجة — اليوم مقفول */
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3">
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-zinc-700/70 bg-zinc-900/70 px-4 py-5 text-center">
                <motion.span className="text-5xl" animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: 3, duration: 0.9 }}>
                  {"\u2705"}
                </motion.span>
                <p className="text-lg font-black text-emerald-300">Solved today! +{awardedToday > 0 ? awardedToday : "\u2026"} points {"\u{1F48E}"}</p>
                <p className="text-[11px] font-bold text-zinc-400">
                  Question {todayNo} of {total} — Your points: {xp} {"\u{1F48E}"}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                <Timer className="h-4 w-4 text-amber-300" />
                <p className="text-xs font-extrabold text-amber-200">
                  Next question (Day {Math.min(total, pos)}) in <span className="font-black tabular-nums text-amber-300">{fmtCountdown(secondsLeft)}</span>
                </p>
              </div>
              <button
                onClick={close}
                className="min-h-12 w-full rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 text-base font-black text-zinc-950 hover:from-amber-400 hover:to-orange-400"
              >
                Awesome — see you tomorrow! 🔥
              </button>
            </motion.div>
          ) : exhausted ? (
            /* (و147) خلص المحاولتين من غير صح — خلاص النهاردة، بكره سؤال جديد */
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3">
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-orange-500/40 bg-orange-500/10 px-4 py-5 text-center">
                <motion.span className="text-4xl" animate={{ rotate: [0, 8, -8, 0] }} transition={{ repeat: 3, duration: 1 }}>
                  {"\u23F3"}
                </motion.span>
                <p className="text-lg font-black text-orange-200">Both tries used for today!</p>
                <p className="text-[11px] font-bold text-zinc-400">
                  1st try = +20 {"\u{1F48E}"} · 2nd try = +10 {"\u{1F48E}"} — come back tomorrow for a fresh question!
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                <Timer className="h-4 w-4 text-amber-300" />
                <p className="text-xs font-extrabold text-amber-200">
                  Next question (Day {Math.min(total, pos)}) in <span className="font-black tabular-nums text-amber-300">{fmtCountdown(secondsLeft)}</span>
                </p>
              </div>
              <button
                onClick={close}
                className="min-h-12 w-full rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 text-base font-black text-zinc-950 hover:from-amber-400 hover:to-orange-400"
              >
                Got it — see you tomorrow! 🔥
              </button>
            </motion.div>
          ) : q ? (
            /* سؤال النهاردة — إنجليزي LTR زي الكارت القديم */
            <div className="space-y-3">
              <p className="rounded-xl border border-zinc-700/70 bg-zinc-800/60 px-3 py-2 text-center text-[10px] font-bold leading-relaxed text-zinc-300">
                1st try correct = <b className="text-amber-300">+20 points {"\u{1F48E}"}</b> • 2nd try correct = <b className="text-amber-300">+10 points {"\u{1F48E}"}</b> • Only 2 attempts per day!
              </p>
              <div className="rounded-2xl border border-amber-500/25 bg-zinc-900/80 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-extrabold text-amber-300">
                    {q.level || ("Day " + q.day)}
                  </span>
                  <span className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-500">
                    <span className="rounded-full border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 font-extrabold text-orange-200">
                      Attempt {Math.min(attemptsUsed + 1, maxAttempts)} of {maxAttempts} = +{pointsIfCorrect} {"\u{1F48E}"}
                    </span>
                    Question {pos} of {total}
                  </span>
                </div>
                <p dir="ltr" className="text-left text-lg font-extrabold leading-relaxed text-white sm:text-xl"><FractionText text={q.question} /></p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {(q.options || []).map(function(opt, i) {
                  var isWrong = wrong === i;
                  return <button
                    key={i}
                    onClick={function() { answer(i); }}
                    disabled={busy}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 py-2.5 transition-all",
                      isWrong
                        ? "animate-pulse border-orange-500/70 bg-orange-500/15 text-orange-100"
                        : "border-zinc-700 bg-zinc-800/60 text-zinc-100 hover:border-amber-400/70 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
                    )}
                  >
                    <span className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-black",
                      isWrong ? "border-orange-400 bg-orange-500 text-zinc-950" : "border-amber-500/40 bg-amber-500/10 text-amber-300"
                    )}>
                      {CHOICE_LETTERS[i]}
                    </span>
                    <span dir="ltr" className="min-w-0 flex-1 break-words text-left text-sm font-bold"><FractionText text={opt} /></span>
                    {busy && picked === i ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : isWrong ? <XCircle className="h-4 w-4 shrink-0" /> : null}
                  </button>;
                })}
              </div>
            </div>
          ) : null}
        </motion.div>
      </motion.div>}
    </AnimatePresence>
  </>;
}
