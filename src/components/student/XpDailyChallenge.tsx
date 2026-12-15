// @ts-nocheck
"use client";
/* ============================================================
   (و138) كرت التحدي الجديد — بالحرف بطلب المستر:
   «تغير الاسئلة تخليها 15 سؤال بنفس التدريج من الاسئله السهله
   للصعبه، نبدا من يوم واحد — والجائزة 200 جنيه زي ما هي».

   - سؤال واحد كل يوم (15 يوم) — الحل الصح بيكمل لليوم اللي بعده.
   - الجواب الغلط ما بيحتسبش — يعيد تاني في نفس اليوم.
   - اللي فوّت يوم حقيقي من غير حل بيرجع من يوم 1 (قاعدة السلسلة).
   - اللي يخلّص الـ15 يوم بيظهر له إنه كسبان — الجائزة 200 جنيه.
   المصدر: /api/xp/challenge — الهوية من رقم الطالب المسجل.
   ============================================================ */
import { useEffect, useState, useCallback } from "react";
import { Trophy, CheckCircle2, XCircle, Loader2, Gift, Flame, Zap } from "lucide-react";
import { toast } from "sonner";
import { getMyPhone } from "@/lib/my-identity";

export function XpDailyChallenge() {
  var [st, setSt] = useState(null);
  var [picked, setPicked] = useState(-1);
  var [busy, setBusy] = useState(false);
  var [wrong, setWrong] = useState(-1);

  var load = useCallback(async function() {
    try {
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
    var onXp = function() {
      setTimeout(load, 600);
    };
    try {
      window.addEventListener("mg-xp-bump", onXp);
    } catch (e) {
    }
    var iv = setInterval(load, 120000);
    return function() {
      try {
        window.removeEventListener("mg-xp-bump", onXp);
      } catch (e2) {
      }
      clearInterval(iv);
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
        toast.success(String(d.message || "صح!"));
        setPicked(-1);
        /* (و139) النقاط اتزودت فورًا — حدّث البانر وساحة التحدي على طول */
        try {
          window.dispatchEvent(new Event("mg-xp-bump"));
        } catch (eE) {
        }
        await load();
      } else if (d && d.ok && !d.correct) {
        setWrong(choice);
        toast.error(String(d.message || "الجواب غلط — جرّب تاني"));
        setTimeout(function() {
          setWrong(-1);
          setPicked(-1);
        }, 900);
      } else {
        toast.error(String((d || {}).error || "مشكلة في التسجيل"));
        setPicked(-1);
        if ((d || {}).solvedToday) await load();
      }
    } catch (e) {
      toast.error("مشكلة في الاتصال");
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

  function ProgressDots() {
    var dots = [];
    /* (و139) المترّس = المحلول فعلًا (pos - 1) — حليت سؤال واحد = نقطة واحدة
       مش اتنين زي ما كان بيحصل — والمربع البرتقالي = سؤال النهاردة لو لسه ما حلّيتش */
    for (var i = 1; i <= total; i++) {
      var filled = i < pos;
      var cls = "h-2.5 rounded-full transition-all ";
      if (filled) cls += "bg-emerald-500 flex-1";
      else if (i === pos && !solvedToday) cls += "bg-orange-500 flex-[1.6]";
      else cls += "bg-muted flex-1";
      dots.push(<div key={i} className={cls} title={"سؤال " + i} />);
    }
    return <div className="flex items-center gap-1" dir="ltr">{dots}</div>;
  }

  /* اللي خلّص الـ15 يوم — كسبان التحدي */
  if (completed) {
    return <div
      className="rounded-xl border border-emerald-500/40 bg-gradient-to-l from-emerald-500/10 via-amber-500/10 to-transparent p-4"
      dir="rtl"
      role="status"
    >
      <div className="flex items-start gap-3">
        <Trophy className="h-6 w-6 text-amber-500 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-black text-foreground">
            خلّصت الـ{total} يوم — انت كسبان التحدي! 🎉
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed mt-1 flex items-center gap-1.5">
            <Gift className="h-3.5 w-3.5 text-amber-600" />
            الجائزة: <span className="font-bold text-amber-700 dark:text-amber-400">{st.prize || "200 جنيه"}</span> — استنى كلام المستر عشان الاستلام
          </p>
        </div>
      </div>
    </div>;
  }

  return <div
      className="rounded-xl border border-orange-500/30 bg-gradient-to-l from-orange-500/10 via-amber-500/10 to-transparent p-4 space-y-3"
      dir="rtl"
    >
      <div className="flex items-center gap-2 flex-wrap">
        <Flame className="h-5 w-5 text-orange-500 shrink-0" />
        <p className="text-sm font-black text-foreground flex-1 min-w-0">
          {solvedToday
            ? <>التحدي الجديد — حلّيت <span dir="ltr" className="text-emerald-600 dark:text-emerald-400">{Math.max(0, pos - 1)}</span> من <span dir="ltr">{total}</span> ✓</>
            : <>التحدي الجديد — سؤال اليوم رقم <span dir="ltr" className="text-orange-600 dark:text-orange-400">{pos}</span> من <span dir="ltr">{total}</span></>}
        </p>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/40 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-400">
          <Zap className="h-3 w-3" /> رصيد نقاطك: <span dir="ltr">{Number(st.xp) || 0}</span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/40 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-400">
          <Gift className="h-3 w-3" /> الجائزة: {st.prize || "200 جنيه"}
        </span>
      </div>

      <ProgressDots />

      {solvedToday ? <div className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5">
          <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 shrink-0 mt-0.5" />
          <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300 leading-relaxed">
            حلّيت سؤال اليوم (سؤال رقم <span dir="ltr">{Math.max(0, pos - 1)}</span> من <span dir="ltr">{total}</span>) ✓ — استنى بكره، سؤال جديد هينزل ليك (سؤال رقم <span dir="ltr">{pos < total ? pos : total}</span>). كمل كل يوم من غير فوّت عشان تخوش على الجائزة!
          </p>
        </div>
        : q ? <div className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="rounded-full bg-stone-900/90 text-white px-2.5 py-0.5 text-[10px] font-bold">{q.level || "سؤال"}</span>
            <span className="text-[11px] text-muted-foreground">سؤال {q.day} من {total} — واحد بس كل يوم، والصح بياخد 10 نقاط فورًا</span>
          </div>
          <p className="text-sm font-bold text-foreground leading-relaxed">{q.question}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(q.options || []).map(function(opt, idx) {
              var base = "rounded-xl border px-3 py-2.5 text-sm font-bold text-right transition-all min-h-[44px] ";
              if (busy && picked === idx) base += "border-primary bg-primary/10 text-primary animate-pulse";
              else if (wrong === idx) base += "border-red-500 bg-red-500/10 text-red-600";
              else base += "border-border bg-background hover:border-orange-400 hover:bg-orange-500/10 active:scale-[0.98]";
              return <button
                key={idx}
                onClick={function() {
                  answer(idx);
                }}
                disabled={busy}
                className={base}
                dir="auto"
              >
                <span className="inline-flex items-center gap-2">
                  {busy && picked === idx ? <Loader2 className="h-4 w-4 animate-spin" /> : wrong === idx ? <XCircle className="h-4 w-4" /> : null}
                  <span dir="ltr">{opt}</span>
                </span>
              </button>;
            })}
          </div>
        </div>
        : <p className="text-xs text-muted-foreground">سؤال اليوم في التحميل...</p>}
    </div>;
}
