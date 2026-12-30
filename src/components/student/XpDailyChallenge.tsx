// @ts-nocheck
"use client";
/* ============================================================
   (و140) كارت التحدي الأسود — رجع بالحرف بطلب المستر:
   «هو مش كان بيجي في كارت أسود وأول ما الطالب بيسجل دخول بيجي له
   كارت أسود وكان كله بالانجليزي؟ أنت ليه غيرته؟ خليته كله بالعربي
   والرموز مش رموز الماس اللي احنا متعودين عليها وشكله وحش.
   أنا عاوز أول ما الطالب يخش صفحة الطالب يجي له الكارت الأسود ده
   اللي احنا متعودين عليه اللي كنت عامله لي».

   - نفس تصميم الكارت الأسود القديم: خلفية سودا (zinc-900 → black)
     + حدود ذهبية + هالة ذهبية + كرة التقدم + شرائح الأيام.
   - كله بالإنجليزي: Daily XP Challenge — Question X of 15.
   - رموز الماس 💎: الأيام المحلولة بتبقى ماست بدل الشعلة، والنقاط
     بقت 💎 بدل السهم.
   - نفس محرك التحدي الجديد: /api/xp/challenge — 15 سؤال من السهل
     للصعب، الغلط ما بيحتسبش، الصح +10 نقاط فورًا، الجائزة 200 جنيه.
   ============================================================ */
import { useEffect, useState, useCallback } from "react";
import { Trophy, CheckCircle2, XCircle, Loader2, Gift, Zap, Timer, Flame } from "lucide-react";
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
  return <div className="relative h-[70px] w-[70px] shrink-0">
    <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
      <circle cx="38" cy="38" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
      <circle
        cx="38" cy="38" r={r}
        fill="none"
        stroke="url(#xpChallengeRingGrad)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        className="transition-[stroke-dashoffset] duration-700"
      />
      <defs>
        <linearGradient id="xpChallengeRingGrad" x1="0" y1="0" x2="1" y2="1">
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

/* شرائح الأيام — المحلول = ماست 💎 زي الكارت الأسود اللي احنا متعودين عليه */
function DayChips({ solvedCount, days, solvedToday, todayNo }) {
  return <div className="flex flex-wrap items-center gap-1">
    {Array.from({ length: days }, function(_, i) {
      var d = i + 1;
      var done = d <= solvedCount;
      var isToday = !solvedToday && d === todayNo;
      return <span
        key={d}
        className={
          "flex h-6 w-6 items-center justify-center rounded-lg border text-[10px] font-extrabold " +
          (done
            ? "border-amber-400/60 bg-amber-500/25 text-amber-200"
            : isToday
              ? "animate-pulse border-orange-400 bg-orange-500/30 text-orange-100 shadow-[0_0_10px_rgba(249,115,22,0.5)]"
              : "border-zinc-700/70 bg-zinc-800/60 text-zinc-500")
        }
        title={done ? "Day " + d + " done" : isToday ? "Today's question" : "Coming soon"}
      >
        {done ? "\u{1F48E}" : d}
      </span>;
    })}
  </div>;
}

export function XpDailyChallenge() {
  var [st, setSt] = useState(null);
  var [picked, setPicked] = useState(-1);
  var [busy, setBusy] = useState(false);
  var [wrong, setWrong] = useState(-1);
  var [secondsLeft, setSecondsLeft] = useState(0);

  var load = useCallback(async function() {
    try {
      var phone = getMyPhone();
      if (!phone) return;
      var r = await fetch("/api/xp/challenge?phone=" + encodeURIComponent(phone), { cache: "no-store" });
      if (!r.ok) return;
      var d = await r.json();
      if (d && d.ok) {
        setSt(d);
        /* عدّاد السؤال الجاي — لحد منتصف الليل بتوقيت القاهرة */
        try {
          var nowCairo = new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
          var midnight = new Date(nowCairo);
          midnight.setHours(24, 0, 0, 0);
          setSecondsLeft(Math.max(0, Math.floor((midnight.getTime() - nowCairo.getTime()) / 1000)));
        } catch (eT) { }
      }
    } catch (e) {
    }
  }, []);

  useEffect(function() {
    /* (و148) منصة مستر شريف السيد بس — على ماث جينيس وذكولا الكارت
       مش بيتحمل خالص (مفيش نداء للـ API ولا مؤقتات) */
    if (!isXpChallengePlatform()) return;
    var kick = setTimeout(load, 0);
    var onXp = function() {
      setTimeout(load, 600);
    };
    var onOpen = function() {
      try {
        window.dispatchEvent(new Event("xp-challenge-open"));
      } catch (eO) { }
    };
    try {
      window.addEventListener("mg-xp-bump", onXp);
      window.addEventListener("xp-challenge-refresh", onXp);
    } catch (e) {
    }
    var iv = setInterval(function() {
      setSecondsLeft(function(s2) { return Math.max(0, s2 - 1); });
    }, 1000);
    var rl = setInterval(load, 120000);
    return function() {
      clearTimeout(kick);
      try {
        window.removeEventListener("mg-xp-bump", onXp);
        window.removeEventListener("xp-challenge-refresh", onXp);
      } catch (e2) {
      }
      clearInterval(iv);
      clearInterval(rl);
    };
  }, [load]);

  async function answer(choice) {
    if (busy || !st || !st.question) return;
    setBusy(true);
    setPicked(choice);
    setWrong(-1);
    try {
      var phone = getMyPhone();
      var r = await fetch("/api/xp/challenge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone, day: st.question.day, choice: choice })
      });
      var d = await r.json();
      if (d && d.ok && d.correct) {
        toast.success(String(d.message || "Correct! +" + (Number(d.attemptNo) === 1 ? 20 : 10) + " points \u{1F48E}"));
        setPicked(-1);
        /* النقاط اتزودت فورًا — حدّث البانر والرصيد على طول (و139) */
        try {
          window.dispatchEvent(new Event("mg-xp-bump"));
        } catch (eE) {
        }
        await load();
      } else if (d && d.ok && !d.correct) {
        setWrong(choice);
        /* (و147) المحاولتين — أول غلط فاضل محاولة، تاني غلط خلاص النهاردة */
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

  if (!st || !st.ok) return null;
  var q = st.question;
  var total = Number(st.totalDays || 15);
  var pos = Number(st.pos || 1);
  var solvedToday = !!st.solvedToday;
  var completed = !!st.completed;
  /* (و147) المحاولتين — أول صح = 20 نقطة، تاني صح = 10 نقاط */
  var exhausted = !!st.exhausted;
  var attemptsUsed = Number(st.attemptsUsed) || 0;
  var maxAttempts = Number(st.maxAttempts) || 2;
  var pointsIfCorrect = Number(st.pointsIfCorrect) || (attemptsUsed === 0 ? 20 : 10);
  var awardedToday = Number(st.awardedToday) || 0;
  /* (و139) المحلول فعلًا = pos - 1 — حليت سؤال واحد = ماست واحدة */
  var solvedCount = Math.max(0, Math.min(total, solvedToday ? pos - 1 : pos - 1));
  var todayNo = solvedToday ? Math.min(total, pos - 1) : pos;
  var xp = Number(st.xp) || 0;
  var streak = Number(st.streak) || 0;
  /* (و146) الجايزة بالعربي في الكارت الإنجليزي — بطلب المستر الحرفي */
  var prizeAr = String(st.prize || "200 جنيه");

  /* اللي خلّص الـ15 — كسبان التحدي (ماست كاملة) */
  if (completed) {
    return <div
      className="rounded-2xl border border-amber-500/50 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black p-4 shadow-[0_0_30px_rgba(245,158,11,0.2)]"
      dir="ltr"
      role="status"
    >
      <div className="flex items-start gap-3">
        <Trophy className="h-6 w-6 shrink-0 mt-0.5 text-amber-400" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-black text-amber-200">
            {st.phase === 2 ? "\u{1F48E} You completed BOTH challenges — 20/20! 🎉" : "\u{1F48E} You completed Challenge 1 — 15/15! 🎉"}
          </p>
          {st.phase === 1 && st.challenge2Ready ? <button
            type="button"
            onClick={function() {
              try {
                window.dispatchEvent(new Event("xp-challenge-open"));
              } catch (eO) { }
            }}
            className="mt-2 min-h-11 w-full rounded-xl bg-gradient-to-l from-emerald-500 to-teal-500 text-sm font-black text-zinc-950 hover:from-emerald-400 hover:to-teal-400"
            dir="rtl"
          >
            ادخل على التحدي التاني والأخير — 20 يوم 🚀
          </button> : null}
          <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-amber-300/90" dir="rtl">
            <Gift className="h-3.5 w-3.5" />
            الجائزة: {prizeAr} كاش من مستر شريف 💰 — إنت كسبان!
          </p>
          <p className="mt-1 text-[11px] font-bold text-zinc-400">
            Your points: <span className="text-amber-300">{"\u{1F48E}"} {xp}</span>
          </p>
        </div>
      </div>
    </div>;
  }

  return <div
    className="rounded-2xl border border-amber-500/50 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black p-4 shadow-[0_0_30px_rgba(245,158,11,0.15)] space-y-3"
    dir="ltr"
  >
    {/* الترويسة — بالإنجليزي زي الكارت القديم بالحرف */}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="text-lg">{"\u{1F48E}"}</span>
        <div>
          <h3 className="bg-gradient-to-l from-amber-300 via-yellow-200 to-orange-400 bg-clip-text text-base font-black text-transparent">
            Daily XP Challenge
          </h3>
          <p className="text-[10px] font-bold text-zinc-500">New challenge — one question per day × {total}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
          <Zap className="h-3 w-3" /> Your points: {xp} {"\u{1F48E}"}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300" dir="rtl">
          <Gift className="h-3 w-3" /> الجائزة: {prizeAr} كاش
        </span>
      </div>
    </div>

    {/* الكرة + شرائح الأيام + السلسلة */}
    <div className="flex items-center gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 px-3 py-3">
      <DayRing day={todayNo} days={total} />
      <div className="min-w-0 flex-1 space-y-2">
        <DayChips solvedCount={solvedCount} days={total} solvedToday={solvedToday} todayNo={todayNo} />
        <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-300">
            <Flame className="h-3 w-3" /> Streak: {streak} day{streak === 1 ? "" : "s"}
          </span>
          <span className="rounded-full border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
            Solved: {solvedCount} / {total}
          </span>
        </div>
      </div>
    </div>

    {solvedToday
      ? <div className="space-y-2">
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5" dir="ltr">
          <CheckCircle2 className="h-4.5 w-4.5 mt-0.5 shrink-0 text-emerald-400" />
          <p className="text-xs font-bold leading-relaxed text-emerald-300">
            Solved today (Question {todayNo} of {total}) ✓ {"\u{1F48E}"} +{awardedToday > 0 ? awardedToday : "\u2026"} points added instantly to your balance.
            Come back tomorrow for Question {Math.min(total, pos)}!
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5" dir="ltr">
          <Timer className="h-4 w-4 text-amber-300" />
          <p className="text-xs font-extrabold text-amber-200">
            Next question in <span className="font-black tabular-nums text-amber-300">{fmtCountdown(secondsLeft)}</span>
          </p>
        </div>
      </div>
      : exhausted ? <div className="space-y-2">
        {/* (و147) خلص المحاولتين من غير صح — خلاص النهاردة */}
        <div className="flex items-start gap-2 rounded-xl border border-orange-500/40 bg-orange-500/10 px-3 py-2.5" dir="ltr">
          <Timer className="h-4.5 w-4.5 mt-0.5 shrink-0 text-orange-400" />
          <p className="text-xs font-bold leading-relaxed text-orange-200">
            Both tries used for today! 1st try = +20 {"\u{1F48E}"} · 2nd try = +10 {"\u{1F48E}"} — come back tomorrow for a fresh question (Day {Math.min(total, pos)}).
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5" dir="ltr">
          <Timer className="h-4 w-4 text-amber-300" />
          <p className="text-xs font-extrabold text-amber-200">
            Next question in <span className="font-black tabular-nums text-amber-300">{fmtCountdown(secondsLeft)}</span>
          </p>
        </div>
      </div>
      : q ? <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/25 bg-zinc-900/80 p-3">
          <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-extrabold text-amber-300">
            {q.level || ("Day " + q.day)}
          </span>
          <span className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-500">
            <span className="rounded-full border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 font-extrabold text-orange-200">
              Attempt {Math.min(attemptsUsed + 1, maxAttempts)} of {maxAttempts} = +{pointsIfCorrect} {"\u{1F48E}"}
            </span>
            1st try = +20 {"\u{1F48E}"} · 2nd = +10 {"\u{1F48E}"}
          </span>
        </div>
        <p dir="ltr" className="text-left text-base font-extrabold leading-relaxed text-white sm:text-lg"><FractionText text={q.question} /></p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(q.options || []).map(function(opt, idx) {
            var cls =
              busy && picked === idx
                ? "animate-pulse border-amber-400 bg-amber-500/15 text-amber-200"
                : wrong === idx
                  ? "border-red-500 bg-red-500/15 text-red-300"
                  : "border-zinc-700 bg-zinc-800/60 text-zinc-100 hover:border-amber-400/70 hover:bg-zinc-800 active:scale-[0.99]";
            return <button
              key={idx}
              onClick={function() { answer(idx); }}
              disabled={busy}
              className={"flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all " + cls}
              dir="ltr"
            >
              <span className={
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-black " +
                (wrong === idx ? "border-red-400 bg-red-500 text-white" : "border-amber-500/40 bg-amber-500/10 text-amber-300")
              }>
                {CHOICE_LETTERS[idx]}
              </span>
              <span dir="ltr" className="min-w-0 flex-1 break-words text-sm font-bold"><FractionText text={opt} /></span>
              {busy && picked === idx ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : wrong === idx ? <XCircle className="h-4 w-4 shrink-0" /> : null}
            </button>;
          })}
        </div>
      </div>
      : <p dir="ltr" className="text-xs font-bold text-zinc-500">Loading today's question...</p>}
  </div>;
}
