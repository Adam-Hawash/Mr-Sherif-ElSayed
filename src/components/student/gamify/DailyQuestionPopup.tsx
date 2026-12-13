"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, X, Zap, Trophy } from "lucide-react";
import { useGamifyState } from "./useGamifyState";
import BidiText from "@/components/BidiText";
export function DailyQuestionPopup({ studentId, grade, suppressed }) {
  const { state, refresh } = useGamifyState(studentId, grade);
  const [visible, setVisible] = useState(true);
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState(null);
  const [textAnswer, setTextAnswer] = useState("");
  const [result, setResult] = useState(null);
  const closedRef = useRef(false);
  const series = state ? state.series : null;
  const day = state ? Number(state.unlockedDay) || 0 : 0;
  const pending = state ? (state.dayQuestions || []).filter(function(q) {
    return !q.alreadyRewarded && !q.locked;
  }) : [];
  const dismissed = state ? !!state.popupDismissed : false;
  const scheduledOk = state ? !state.scheduledMode || !!state.isScheduledToday : true;
  const show = !!(!suppressed && visible && !closedRef.current && state && series && day > 0 && pending.length > 0 && !dismissed && scheduledOk);
  const current = pending.length > 0 ? pending[0] : null;
  const remaining = pending.length;
  useEffect(function() {
    closedRef.current = false;
    setVisible(true);
    setChoice(null);
    setTextAnswer("");
    setResult(null);
  }, [day, current ? current.id : ""]);
  const dismiss = useCallback(async function() {
    closedRef.current = true;
    setVisible(false);
    if (!series || !current) return;
    try {
      await fetch("/api/gamify/popup-dismiss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, seriesId: series.id, day })
      });
    } catch (e) {
    }
  }, [series, current, studentId, day]);
  const answer = useCallback(async function(choiceIndex, answerText) {
    if (!series || !current || busy) return;
    setBusy(true);
    setChoice(choiceIndex);
    try {
      const res = await fetch("/api/gamify/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          seriesId: series.id,
          questionId: current.id,
          choiceIndex,
          answerText
        })
      });
      const data = await res.json();
      if (res.ok && data && data.ok) {
        setResult({ correct: !!data.correct, message: String(data.message || "") });
        toast[data.correct ? "success" : "error"](String(data.message || ""), { duration: 4500 });
        try {
          window.dispatchEvent(new Event("gamify-state-updated"));
        } catch (e) {
        }
        setTimeout(async function() {
          setChoice(null);
          setTextAnswer("");
          setResult(null);
          await refresh();
          try {
            const re = await fetch("/api/gamify/state?studentId=" + encodeURIComponent(studentId), { cache: "no-store" });
            const reData = await re.json();
            const stillPending = (reData && reData.dayQuestions || []).filter(function(q) {
              return !q.alreadyRewarded && !q.locked;
            });
            if (stillPending.length === 0) {
              closedRef.current = true;
              setVisible(false);
            }
          } catch (e) {
          }
        }, 1600);
      } else {
        toast.error(String(data && data.error || "\u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
        setChoice(null);
      }
    } catch (e) {
      toast.error("\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
      setChoice(null);
    }
    setBusy(false);
  }, [series, current, busy, studentId, refresh]);
  if (!show || !current || !series) return null;
  const urgent = !!(state && (state.windowUrgent || state.streakReset));
  return <div
    dir="rtl"
    role="alert"
    className="fixed top-3 left-1/2 -translate-x-1/2 z-[60] w-[min(94vw,540px)] animate-in slide-in-from-top-4 fade-in duration-300"
  >
      <div className="relative overflow-hidden rounded-2xl border-2 border-amber-500/70 bg-zinc-950 shadow-[0_0_30px_rgba(245,158,11,0.35)]">
        {
    /* شريط التحفيز — نيون نابض لو الوقت بيجري أو الستريك اتكسر */
  }
        {urgent && <div className="bg-red-500/15 border-b border-red-500/40 px-3 py-1.5 animate-pulse">
            <p className="text-[11px] font-bold text-red-300 text-center">🚨 خش حل السؤال اليومي بسرعة — سلسلتك في خطر!</p>
          </div>}
        <div className="p-3 sm:p-4">
          {
    /* رأس الإشعار */
  }
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="shrink-0 h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-base" aria-hidden>🎯</span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-amber-200 truncate">
                  {series.title || "\u0627\u0644\u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645\u064A"} — اليوم {day}
                </p>
                <p className="text-[10px] text-zinc-400 flex items-center gap-1 flex-wrap">
                  <span className="inline-flex items-center gap-0.5"><Zap className="h-3 w-3 text-amber-400" /> +{current.xpReward} XP لو صح</span>
                  {
    /* (وN8) المحاولات المتبقية واضحة — طلب المستر: محاولتين لكل سؤال */
  }
                  {typeof current.attemptsLeft === "number" && current.attemptsLeft === 1 && <span className="font-bold text-orange-400">محاولة واحدة باقية!</span>}
                  {remaining > 1 && <span className="text-zinc-500">• باقي {remaining} أسئلة النهاردة</span>}
                </p>
              </div>
            </div>
            <button
    type="button"
    onClick={dismiss}
    className="shrink-0 h-8 w-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
    aria-label="قفل الإشعار — مش هيظهر تاني النهاردة"
    title="قفل — مش هيظهر تاني"
  >
              <X className="h-4 w-4 text-zinc-300" />
            </button>
          </div>

          {
    /* (وN8) شريط تقدم الدور — نقاط 1..10 زي طلب المستر: «حل دور» من 10 أيام */
  }
          <div className="mb-2 flex items-center justify-center gap-1" aria-label={"\u062A\u0642\u062F\u0645 \u0627\u0644\u062F\u0648\u0631: \u0627\u0644\u064A\u0648\u0645 " + day + " \u0645\u0646 " + (series.totalDays || 10)}>
            {Array.from({ length: Math.max(1, Math.min(20, Number(series.totalDays) || 10)) }, function(_, i) {
    const n = i + 1;
    const done = n < day;
    const active = n === day;
    return <span
      key={"dot" + n}
      className={"flex h-5 min-w-5 items-center justify-center rounded-full border px-1 text-[9px] font-extrabold transition-colors " + (active ? "border-amber-400 bg-amber-400 text-zinc-950 shadow-[0_0_8px_rgba(245,158,11,0.6)]" : done ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300" : "border-zinc-700 bg-zinc-900 text-zinc-600")}
    >
                  {done ? "\u2713" : n}
                </span>;
  })}
          </div>

          {
    /* نتيجة الإجابة السابقة */
  }
          {result ? <div className="text-center py-4">
              <div className="text-3xl mb-1">{result.correct ? "\u{1F389}" : "\u{1F4AA}"}</div>
              <p className={"text-sm font-extrabold " + (result.correct ? "text-emerald-300" : "text-red-300")}>
                <BidiText text={result.message} />
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">تقدمك محفوظ ✓</p>
            </div> : <>
              {
    /* نص السؤال */
  }
              <div className="rounded-xl bg-black/50 border border-white/10 p-3 mb-2">
                <p className="text-sm font-bold leading-relaxed text-zinc-100">
                  <BidiText text={current.text} />
                </p>
              </div>
              {
    /* اختيارات / إجابة نصية */
  }
              {current.options && current.options.length > 0 ? <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {current.options.map(function(opt, i) {
    return <button
      key={"dqo" + i}
      type="button"
      disabled={busy}
      onClick={function() {
        answer(i, "");
      }}
      className="text-right rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-xs sm:text-sm text-zinc-200 hover:border-amber-500/60 hover:bg-amber-500/10 transition-all cursor-pointer disabled:opacity-50 min-h-[44px]"
    >
                        <span className="inline-flex items-center gap-2">
                          <span className="h-5 w-5 shrink-0 rounded-full border border-amber-500/50 text-[10px] flex items-center justify-center text-amber-300 font-bold">{i + 1}</span>
                          <BidiText text={opt} />
                        </span>
                      </button>;
  })}
                </div> : <div className="flex gap-1.5">
                  <input
    value={textAnswer}
    onChange={function(e) {
      setTextAnswer(e.target.value);
    }}
    onKeyDown={function(e) {
      if (e.key === "Enter" && textAnswer.trim()) answer(-1, textAnswer);
    }}
    placeholder="اكتب إجابتك هنا…"
    disabled={busy}
    className="flex-1 min-h-[44px] rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500/60"
    dir="auto"
  />
                  <button
    type="button"
    disabled={busy || !textAnswer.trim()}
    onClick={function() {
      answer(-1, textAnswer);
    }}
    className="shrink-0 rounded-xl border-2 border-amber-500 bg-amber-500/20 px-4 text-xs font-extrabold text-amber-200 hover:bg-amber-500/30 transition-colors cursor-pointer disabled:opacity-40 min-h-[44px]"
  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "\u062C\u0627\u0648\u0628"}
                  </button>
                </div>}
              {
    /* الكلام الواضح — طلب المستر: «خلي الكلام واضح عشان لما بدوس على الـ X» */
  }
              <p className="text-[10px] text-zinc-500 mt-2 leading-relaxed">
                لو قفلت الإشعار بالـ ✕ مش هيظهر تاني — والسؤال يفضل محفوظ ليك في تاب «التحدي اليومي» وتقدر تحله في أي وقت.
              </p>
              {
    /* الجوايز — نص المستر الحرفي */
  }
              <p className="text-[10px] text-amber-200/70 mt-1 flex items-center gap-1">
                <Trophy className="h-3 w-3 shrink-0" />
                <span className="line-clamp-1"><BidiText text={series.prize || "\u062C\u0648\u0627\u0626\u0632 \u0645\u0627\u062F\u064A\u0629 \u0642\u0648\u064A\u0629 \u0645\u0646 \u0627\u0644\u0645\u0633\u062A\u0631 \u2014 \u0623\u0639\u0644\u0649 \u0646\u0642\u0627\u0637 \u064A\u0643\u0633\u0628 \u0627\u0644\u062C\u0627\u0626\u0632\u0629 \u0627\u0644\u0643\u0628\u0631\u0649 \u{1F4B0}"} /></span>
              </p>
            </>}
        </div>
        <div className="h-1 bg-gradient-to-l from-transparent via-amber-500 to-transparent opacity-70" />
      </div>
    </div>;
}
export default DailyQuestionPopup;
