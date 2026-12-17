"use client";
import { useEffect, useState } from "react";
import { Crown, Gift, Target, Trophy, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
/* (و148) تحدي الـ XP في منصة مستر شريف السيد بس — ماث جينيس وذكولا من غيره */
import { isXpChallengePlatform } from "@/lib/xp-challenge-platform";
const AR_MONTHS = ["\u064A\u0646\u0627\u064A\u0631", "\u0641\u0628\u0631\u0627\u064A\u0631", "\u0645\u0627\u0631\u0633", "\u0623\u0628\u0631\u064A\u0644", "\u0645\u0627\u064A\u0648", "\u064A\u0648\u0646\u064A\u0648", "\u064A\u0648\u0644\u064A\u0648", "\u0623\u063A\u0633\u0637\u0633", "\u0633\u0628\u062A\u0645\u0628\u0631", "\u0623\u0643\u062A\u0648\u0628\u0631", "\u0646\u0648\u0641\u0645\u0628\u0631", "\u062F\u064A\u0633\u0645\u0628\u0631"];
function fmtEnd(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ""));
  if (!m) return "";
  return String(parseInt(m[3], 10)) + " " + AR_MONTHS[parseInt(m[2], 10) - 1];
}
function daysLeft(v) {
  try {
    const t = (/* @__PURE__ */ new Date(v + "T23:59:59+02:00")).getTime();
    return Math.max(0, Math.ceil((t - Date.now()) / 864e5));
  } catch (e) {
    return 0;
  }
}
export function XpChallengeCard({ studentId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  /* (و148) منصة مستر شريف السيد بس — البداية مخفي على السيرفر والعميل
     عشان مفيش hydration mismatch ولا سكيليتون وميض على المنصات التانية */
  const [allowed, setAllowed] = useState(false);
  useEffect(function() {
    setAllowed(isXpChallengePlatform());
  }, []);
  useEffect(function() {
    if (!allowed) return;
    let alive = true;
    const fetchIt = async function() {
      try {
        const res = await fetch("/api/gamify/xp-challenge?studentId=" + encodeURIComponent(studentId));
        const json = await res.json().catch(function() {
          return null;
        });
        if (alive && res.ok && json) setData(json);
      } catch (e) {
      }
      if (alive) setLoading(false);
    };
    const kick = setTimeout(fetchIt, 0);
    const onXp = function() {
      fetchIt();
    };
    try {
      window.addEventListener("gamify-state-updated", onXp);
    } catch (e) {
    }
    return function() {
      alive = false;
      clearTimeout(kick);
      try {
        window.removeEventListener("gamify-state-updated", onXp);
      } catch (e) {
      }
    };
  }, [allowed, studentId]);
  if (!allowed) return null;
  if (loading) return <Skeleton className="h-44 w-full rounded-2xl bg-zinc-800/80" />;
  if (!data || !data.challenge || !data.challenge.active) return null;
  const ch = data.challenge;
  const myXp = Number(data.myXp) || 0;
  const myRank = Number(data.myRank) || 0;
  const pct = ch.targetXp > 0 ? Math.min(100, Math.round(myXp / ch.targetXp * 100)) : 0;
  const leader = data.top && data.top.length ? data.top[0] : null;
  const left = ch.endsAt ? daysLeft(ch.endsAt) : -1;
  const crownedRecent = ch.crownedAt && ch.winnerName ? Date.now() - (/* @__PURE__ */ new Date(String(ch.crownedAt).replace(" ", "T") + (String(ch.crownedAt).includes("Z") ? "" : "Z"))).getTime() < 7 * 864e5 : false;
  return <Card className="overflow-hidden rounded-2xl border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-zinc-900 to-zinc-900 shadow-[0_0_28px_rgba(245,158,11,0.15)]">
      <CardContent className="space-y-3 px-4 py-4">
        {
    /* إعلان الجايزة */
  }
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-6 w-6 text-amber-300" />
            <div>
              <h2 className="bg-gradient-to-l from-amber-300 via-yellow-200 to-orange-400 bg-clip-text text-base font-extrabold text-transparent sm:text-lg">
                {ch.title}
              </h2>
              <p className="text-[10px] text-zinc-400">من مستر شريف السيد — اللي يجمع أعلى نقاط XP يكسب الجايزة</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-center rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-center">
            <span className="flex items-center gap-1 text-[10px] font-bold text-amber-200"><Gift className="h-3 w-3" />الجايزة</span>
            <span className="animate-pulse text-lg font-black leading-tight text-amber-300">{ch.prize}</span>
            <span className="text-[9px] text-amber-200/80">جنيه كاش من مستر شريف</span>
          </div>
        </div>

        {
    /* رصيدك + ترتيبك + الهدف */
  }
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-2 py-2">
            <p className="flex items-center justify-center gap-1 text-[10px] text-amber-200/80"><Zap className="h-3 w-3" />رصيدك</p>
            <p className="text-sm font-extrabold text-amber-300">{myXp} XP</p>
          </div>
          <div className="rounded-xl border border-zinc-700 bg-zinc-800/60 px-2 py-2">
            <p className="flex items-center justify-center gap-1 text-[10px] text-zinc-400"><Crown className="h-3 w-3" />ترتيبك</p>
            <p className="text-sm font-extrabold text-zinc-100">{myRank > 0 ? "#" + myRank : "\u2014"}</p>
          </div>
          <div className="rounded-xl border border-zinc-700 bg-zinc-800/60 px-2 py-2">
            <p className="flex items-center justify-center gap-1 text-[10px] text-zinc-400"><Target className="h-3 w-3" />الهدف</p>
            <p className="text-sm font-extrabold text-zinc-100">{ch.targetXp > 0 ? ch.targetXp + " XP" : "\u0623\u0639\u0644\u0649 XP \u{1F947}"}</p>
          </div>
        </div>

        {
    /* شريط التقدم للهدف */
  }
        {ch.targetXp > 0 && <div className="space-y-1">
            <Progress value={pct} className="h-2.5 bg-zinc-800 [&>div]:bg-gradient-to-l [&>div]:from-amber-400 [&>div]:to-orange-400" />
            <p className="text-[10px] text-zinc-400">
              {myXp >= ch.targetXp ? "\u0648\u0635\u0644\u062A \u0647\u062F\u0641 \u0627\u0644\u0640XP \u2705 \u2014 \u062F\u0627\u0641\u0639 \u0639\u0644\u0649 \u0627\u0644\u0635\u062F\u0627\u0631\u0629 \u0644\u062D\u062F \u0625\u0639\u0644\u0627\u0646 \u0627\u0644\u0641\u0627\u064A\u0632!" : "\u0628\u0627\u0642\u064A " + (ch.targetXp - myXp) + " XP \u0639\u0644\u0649 \u0627\u0644\u0647\u062F\u0641 \u2014 \u0627\u0643\u0633\u0628 \u0645\u0646 \u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645 \u26A1 \u0648\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0643\u0646\u0632 \u{1F48E} \u0648\u0636\u0627\u0639\u0641 \u0646\u0642\u0627\u0637\u0643 \u{1F3AF}"}
            </p>
          </div>}

        {
    /* اللي قدّام دلوقتي + تاريخ القفل */
  }
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          {leader ? <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-200">
              اللي قدّام دلوقتي: <b className="text-amber-300">{leader.name}</b> — {leader.xp} XP
            </span> : <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">الصدرة فاضية — كن انت الأول! 🚀</span>}
          {ch.endsAt && <span className={cn("rounded-full border px-2.5 py-1", left <= 3 ? "border-red-500/40 bg-red-500/10 text-red-300" : "border-zinc-700 bg-zinc-800/60 text-zinc-300")}>
              التحدي بيقفل يوم {fmtEnd(ch.endsAt)}{left >= 0 ? " (\u0641\u0627\u0636\u0644 " + left + " \u064A\u0648\u0645)" : ""}
            </span>}
        </div>

        {
    /* فايز التحدي الماضي */
  }
        {crownedRecent && <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-center text-[11px] font-bold text-amber-200">
            🏆 فايز التحدي الماضي: {ch.winnerName} — الجايزة الجاية مستنياك! 💰
          </p>}
      </CardContent>
    </Card>;
}
