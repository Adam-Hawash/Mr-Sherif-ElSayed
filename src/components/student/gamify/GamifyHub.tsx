"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  Clock,
  Flame,
  Gift,
  Loader2,
  Lock,
  Medal,
  RefreshCw,
  Shield,
  Target,
  Trophy,
  Zap
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useGamifyState } from "./useGamifyState";
import { XpChallengeCard } from "./XpChallengeCard";
import { XpStreakCard } from "./XpStreakCard";
export function GamifyHub({ studentId, grade }) {
  const { state, loading, error, refresh } = useGamifyState(studentId, grade);
  if (!studentId) return null;
  return <div className="mx-auto max-w-3xl space-y-4 sm:space-y-5">
      {
    /* ترويسة «غرفة التحدي» */
  }
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-lg sm:text-xl font-extrabold">
          <span className="bg-gradient-to-l from-amber-300 via-yellow-200 to-orange-400 bg-clip-text text-transparent">غرفة التحدي</span>
          <Flame className="h-5 w-5 text-orange-400" />
        </h1>
        {state && <span className="text-[11px] text-zinc-500">{formatToday(state.today)}</span>}
      </div>

      {
    /* شريط إحصائيات الطالب — (وN12) رصيد واحد حاكم: الرقم هنا نفس رقم
       بطاقة الجايزة والتوقعات بالحرف (الدفتر الحاكم بيبصلّح الكاش على السيرفر) */
  }
      {state && <div className="grid grid-cols-4 gap-2">
          <StatChip icon={<Zap className="h-3.5 w-3.5" />} label="رصيد نقاطك" value={Number(state.profile.xp) || 0} cls="border-amber-500/40 bg-amber-500/15 text-amber-300" />
          <StatChip icon={<Flame className="h-3.5 w-3.5" />} label="ستريك" value={Number(state.profile.streak) || 0} cls="border-emerald-500/40 bg-emerald-500/15 text-emerald-300" />
          <StatChip icon={<Trophy className="h-3.5 w-3.5" />} label="أفضل سلسلة" value={Number(state.profile.bestStreak) || 0} cls="border-zinc-600 bg-zinc-800/80 text-zinc-200" />
          <StatChip icon={<Shield className="h-3.5 w-3.5" />} label="درع" value={Number(state.profile.shield) || 0} cls="border-violet-500/40 bg-violet-500/15 text-violet-300" />
        </div>}

      {
    /* 0) (ر24) تحدي نقاط الـXP — الجايزة الكبرى أول حاجة في الغرفة */
  }
      <XpChallengeCard studentId={studentId} />

      {
    /* 0-ب) (ر29) تحدي الستريك اليومي — سؤال إنجليزي واحد كل يوم × 10 أيام + شاشة تفتح لوحدها */
  }
      <XpStreakCard studentId={studentId} onChanged={refresh} />

      {
    /* سكيليتون أول تحميل */
  }
      {loading && !state && <HubSkeleton />}

      {
    /* خطأ من غير حالة — إعادة محاولة */
  }
      {error && !state && <Card className="items-center gap-3 rounded-2xl border-red-500/30 bg-red-950/40 py-6 text-center text-zinc-100">
          <CardContent className="flex flex-col items-center gap-3 px-4">
            <span className="text-3xl">😵</span>
            <p className="text-sm font-bold text-red-200">{error}</p>
            <Button onClick={refresh} variant="outline" className="min-h-11 gap-2 border-red-500/40 bg-red-500/10 text-red-200 hover:bg-red-500/20">
              <RefreshCw className="h-4 w-4" />
              حاول تاني
            </Button>
          </CardContent>
        </Card>}

      {state && <>
          {
    /* (وN12) «سؤال اليوم» القديم (سلسلة المستر) اتشال من الغرفة خالص —
       علاج لخبطة المستر: «جالي إشعار بالسؤال الخامس ودخلت جوه يقول لي
       أنت في السؤال الأول» — سؤال التحدي الوحيد دلوقتي = كارت تحدي
       الستريك فوق (بالإنجليزي، اليوم 1..10، والمودال الكبير يفتح لوحده) */
  }

          {
    /* 2) صندوق الكنز */
  }
          <MysteryBoxCard studentId={studentId} state={state} refresh={refresh} />

          {
    /* 3) حائط الشارات — مع (ر23) متجر شارات الشراء بالـ XP */
  }
          <BadgeWall
    studentId={studentId}
    grade={grade}
    xp={Number(state.profile.xp) || 0}
    badges={Array.isArray(state.badges) ? state.badges : []}
    progress={state.badgeProgress || {}}
    onBought={function() {
      refresh();
      try {
        window.dispatchEvent(new Event("gamify-state-updated"));
      } catch (e) {
      }
    }}
  />

          {
    /* 4) ضاعف نقاطك (ت7) */
  }
          <BetSection studentId={studentId} grade={grade} onChanged={function() {
    refresh();
    try {
      window.dispatchEvent(new Event("gamify-state-updated"));
    } catch (e) {
    }
  }} />

          {
    /* 5) لوحات الترتيب */
  }
          <LeaderboardsSection />
        </>}
    </div>;
}
function MysteryBoxCard({ studentId, state, refresh }) {
  const [phase, setPhase] = useState("idle");
  const [reward, setReward] = useState(null);
  const [bursting, setBursting] = useState(false);
  const [cooldownMs, setCooldownMs] = useState(Number(state.boxCooldownMs) || 0);
  const refreshedAfterCooldown = useRef(false);
  const [lastSyncKey, setLastSyncKey] = useState("");
  const syncKey = String(state.boxCooldownMs) + "|" + String(state.boxReady);
  if (lastSyncKey !== syncKey) {
    setLastSyncKey(syncKey);
    setCooldownMs(Number(state.boxCooldownMs) || 0);
    if (state.boxReady) {
      setPhase("idle");
      setReward(null);
    }
  }
  useEffect(function() {
    if (state.boxReady) refreshedAfterCooldown.current = false;
  }, [state.boxReady]);
  useEffect(function() {
    if (state.boxReady) return;
    const timer = setInterval(function() {
      setCooldownMs(function(ms) {
        return Math.max(0, ms - 1e3);
      });
    }, 1e3);
    return function() {
      clearInterval(timer);
    };
  }, [state.boxReady]);
  useEffect(function() {
    if (!state.boxReady && cooldownMs <= 0 && !refreshedAfterCooldown.current) {
      refreshedAfterCooldown.current = true;
      refresh();
      try {
        window.dispatchEvent(new Event("gamify-state-updated"));
      } catch (e) {
      }
    }
  }, [cooldownMs, state.boxReady, refresh]);
  async function openBox() {
    if (!state.boxReady || phase === "opening") return;
    setPhase("opening");
    setBursting(true);
    try {
      const res = await fetch("/api/gamify/box", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId })
      });
      const data = await res.json();
      if (res.status === 429 && data && data.error === "cooldown") {
        setCooldownMs(Number(data.remainingMs) || 0);
        toast.error("\u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0644\u0633\u0647 \u0645\u0627 \u0631\u062C\u0639\u0634 \u2014 \u0627\u0633\u062A\u0646\u0649 \u0634\u0648\u064A\u0629 \u23F3");
        setPhase("idle");
        setBursting(false);
        return;
      }
      if (!res.ok || !(data && data.ok)) throw new Error(String(data && data.error || "\u062E\u0637\u0623 \u0641\u064A \u0641\u062A\u062D \u0627\u0644\u0635\u0646\u062F\u0648\u0642"));
      const r = data.reward;
      setTimeout(function() {
        setBursting(false);
        setReward(r);
        setPhase("revealed");
        toast.success(String(r.label || "\u062C\u0627\u064A\u0632\u0629!") + " \u{1F389}");
        refresh();
        try {
          window.dispatchEvent(new Event("gamify-state-updated"));
        } catch (e) {
        }
      }, 900);
    } catch (e) {
      setPhase("idle");
      setBursting(false);
      toast.error(e instanceof Error ? e.message : "\u062E\u0637\u0623 \u0641\u064A \u0641\u062A\u062D \u0627\u0644\u0635\u0646\u062F\u0648\u0642");
    }
  }
  const ready = state.boxReady && phase !== "opening";
  return <Card className="gap-3 rounded-2xl border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-900/95 to-zinc-900 py-4 text-zinc-100">
      <CardHeader className="px-4 pb-0">
        <CardTitle className="flex items-center gap-2 text-base font-extrabold text-amber-200">
          <Gift className="h-5 w-5 text-amber-400" />
          صندوق الكنز
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-3 px-4">
        {
    /* الصندوق نفسه — تعويم/هز idle + انفجار عند التفتيح */
  }
        <motion.button
    onClick={openBox}
    disabled={!state.boxReady || phase === "opening"}
    title={state.boxReady ? "\u0627\u0641\u062A\u062D \u0627\u0644\u0635\u0646\u062F\u0648\u0642! \u{1F381}" : "\u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0628\u064A\u0631\u062C\u0639 \u0628\u0639\u062F 24 \u0633\u0627\u0639\u0629"}
    animate={bursting ? { scale: [1, 1.3, 1.1, 1.35, 1], rotate: [0, -10, 10, -8, 8, 0] } : ready ? { y: [0, -7, 0], rotate: [-2, 2, -2] } : { y: 0, rotate: 0 }}
    transition={bursting ? { duration: 0.9, ease: "easeInOut" } : { repeat: Infinity, duration: 2.6, ease: "easeInOut" }}
    className={cn(
      "relative flex h-36 w-36 items-center justify-center rounded-3xl border-2 transition-colors sm:h-44 sm:w-44",
      state.boxReady ? "border-amber-400/60 bg-gradient-to-b from-amber-500/20 to-orange-600/10 shadow-[0_0_40px_rgba(245,158,11,0.45)] hover:border-amber-300" : "border-zinc-700 bg-zinc-800/50"
    )}
  >
          <span className={cn("text-6xl sm:text-7xl", state.boxReady ? "drop-shadow-[0_0_18px_rgba(245,158,11,0.6)]" : "opacity-50 grayscale")}>
            🎁
          </span>
          {phase === "opening" && <Loader2 className="absolute h-6 w-6 animate-spin text-amber-300" />}
        </motion.button>

        {
    /* الحالة تحت الصندوق */
  }
        {state.boxReady && phase !== "revealed" && <p className="text-sm font-extrabold text-amber-300">{phase === "opening" ? "\u0628\u064A\u0641\u062A\u062D\u2026 \u{1F932}" : "\u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u062C\u0627\u0647\u0632! \u062F\u0648\u0633 \u0639\u0644\u064A\u0647 \u{1F389}"}</p>}
        {!state.boxReady && <p className="text-sm font-bold text-zinc-400">
            الصندوق بيرجع بعد <span className="font-extrabold tabular-nums text-amber-300">{fmtCountdown(cooldownMs)}</span> ⏳
          </p>}

        {
    /* كشف الجايزة — تلوين بالندرة */
  }
        <AnimatePresence>
          {phase === "revealed" && reward && <motion.div
    initial={{ opacity: 0, scale: 0.6, y: 12 }}
    animate={{ opacity: 1, scale: 1, y: 0 }}
    exit={{ opacity: 0 }}
    className={cn(
      "flex w-full max-w-xs flex-col items-center gap-1.5 rounded-2xl border px-5 py-4 text-center",
      rewardClasses(reward)
    )}
  >
              <span className="text-4xl">{reward.type === "shield" ? "\u{1F6E1}\uFE0F" : reward.type === "cosmetic" ? "\u{1F48E}" : "\u26A1"}</span>
              <span className="text-base font-extrabold">{reward.label}</span>
              {reward.rarity === "rare" && <span className="text-xs font-bold text-amber-300">نادرة! ✨</span>}
              {reward.rarity === "legendary" && <span className="text-xs font-bold text-amber-300">أسطورية!! 👑</span>}
            </motion.div>}
        </AnimatePresence>

        <p className="text-center text-xs leading-relaxed text-zinc-400">
          فيه جوايز XP… وأندر جايزة هي 60 XP 💎 — بس دي مش هتيجي بسهولة!
        </p>
        <p className="text-center text-[11px] text-zinc-500">كل 24 ساعة فرصة جديدة</p>
      </CardContent>
    </Card>;
}
function rewardClasses(r) {
  if (r.type === "shield") return "border-violet-500/60 bg-violet-500/15 text-violet-200 shadow-[0_0_24px_rgba(139,92,246,0.3)]";
  if (r.rarity === "legendary") return "border-amber-400/70 bg-amber-500/20 text-amber-200 shadow-[0_0_28px_rgba(245,158,11,0.5)]";
  if (r.rarity === "rare") return "border-amber-400/60 bg-amber-500/15 text-amber-200 shadow-[0_0_24px_rgba(245,158,11,0.4)]";
  if (r.rarity === "uncommon") return "border-emerald-500/60 bg-emerald-500/15 text-emerald-200";
  return "border-zinc-600 bg-zinc-800/80 text-zinc-200";
}
const STUDENT_COND_LABELS = {
  streak_days: "\u0623\u064A\u0627\u0645 \u0633\u062A\u0631\u064A\u0643 \u0645\u062A\u062A\u0627\u0644\u064A\u0629",
  accuracy: "\u062F\u0642\u0629 \u0627\u0644\u062A\u062D\u062F\u064A %",
  homework_speed: "\u062A\u0633\u0644\u064A\u0645 \u0648\u0627\u062C\u0628 \u0628\u062F\u0631\u062C\u0629 70%+ \u062E\u0644\u0627\u0644 \u0623\u0648\u0644 24 \u0633\u0627\u0639\u0629",
  xp_total: "\u0645\u062C\u0645\u0648\u0639 XP",
  challenge_days: "\u0623\u064A\u0627\u0645 \u062A\u062D\u062F\u064A \u0645\u0643\u062A\u0645\u0644\u0629",
  // (ر25) شارات تحدي XP اليومي
  xp_perfect_days: "\u062F\u0648\u0631\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0641\u064A \u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643",
  // (وN12) الدفعة الجديدة من الشارات
  xp_streak_correct: "\u0625\u062C\u0627\u0628\u0627\u062A \u0635\u062D \u0641\u064A \u062A\u062D\u062F\u064A \u0627\u0644\u0633\u062A\u0631\u064A\u0643",
  xp_streak_best_day: "\u0623\u0639\u0644\u0649 \u064A\u0648\u0645 \u0648\u0635\u0644\u062A\u0647 \u0641\u064A \u062F\u0648\u0631\u0629 \u0627\u0644\u0633\u062A\u0631\u064A\u0643",
  bets_won: "\u062A\u0648\u0642\u0639\u0627\u062A \u0645\u0638\u0628\u0648\u0637\u0629 (\u0636\u0627\u0639\u0641 \u0646\u0642\u0627\u0637\u0643)",
  mystery_box: "\u0645\u0631\u0627\u062A \u0641\u062A\u062D \u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0643\u0646\u0632",
  homework_done: "\u0648\u0627\u062C\u0628\u0627\u062A \u0645\u0633\u0644\u0651\u0645\u0629",
  exams_done: "\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0645\u062D\u0644\u0648\u0644\u0629"
};
function BadgeWall({ studentId, grade, xp, badges, progress, onBought }) {
  const [buying, setBuying] = useState(null);
  async function buyBadge(badgeId) {
    setBuying(badgeId);
    try {
      const res = await fetch("/api/gamify/badge/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, grade, badgeId })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (!res.ok || !(data && data.ok)) throw new Error(String(data && data.error || "\u062E\u0637\u0623 \u0641\u064A \u0634\u0631\u0627\u0621 \u0627\u0644\u0634\u0627\u0631\u0629"));
      toast.success("\u0645\u0628\u0631\u0648\u0643! \u0627\u0634\u062A\u0631\u064A\u062A \u0627\u0644\u0634\u0627\u0631\u0629 \u0648\u0633\u0639\u0631\u0647\u0627 \u0627\u062A\u062E\u0635\u0645 \u0645\u0646 \u0631\u0635\u064A\u062F\u0643 \u26A1");
      onBought();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "\u062E\u0637\u0623 \u0641\u064A \u0634\u0631\u0627\u0621 \u0627\u0644\u0634\u0627\u0631\u0629");
    } finally {
      setBuying(null);
    }
  }
  return <Card className="gap-3 rounded-2xl border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-900/95 to-zinc-900 py-4 text-zinc-100">
      <CardHeader className="flex-row items-center justify-between px-4 pb-0">
        <CardTitle className="flex items-center gap-2 text-base font-extrabold text-amber-200">
          <Medal className="h-5 w-5 text-amber-400" />
          الشارات
        </CardTitle>
        <Badge className="border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
          {badges.filter(function(b) {
    return b.unlocked;
  }).length} / {badges.length}
        </Badge>
      </CardHeader>
      <CardContent className="px-4">
        {badges.length === 0 ? <p className="py-3 text-center text-xs text-zinc-500">لسه مفيش شارات — حل سؤال اليوم وابدأ جمعها! 🏅</p> : <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {badges.map(function(b) {
    const unlocked = b.unlocked;
    return <div
      key={b.id}
      className={cn(
        "relative rounded-xl border p-3 text-center transition-all",
        unlocked ? b.rarity === "legendary" ? "border-amber-400/60 bg-amber-500/10 shadow-[0_0_24px_rgba(245,158,11,0.35)]" : b.rarity === "rare" ? "border-violet-500/60 bg-violet-500/10 shadow-[0_0_16px_rgba(139,92,246,0.25)]" : "border-slate-500/50 bg-slate-500/10" : "border-zinc-800 bg-zinc-900/60 opacity-60 grayscale"
      )}
    >
                  {!unlocked && <Lock className="absolute right-2 top-2 h-3.5 w-3.5 text-zinc-500" />}
                  {unlocked && b.rarity === "legendary" && <span className="absolute left-1.5 top-1.5 text-[9px] font-extrabold text-amber-400">⭐ أسطورية</span>}
                  <div className="text-3xl leading-none">{b.icon || "\u{1F3C5}"}</div>
                  <div className="mt-1.5 text-sm font-bold text-zinc-100">{b.name}</div>
                  <div className="mt-1 flex justify-center">
                    <span className={cn("rounded-full border px-2 py-0.5 text-[9px] font-bold", rarityChip(b.rarity, unlocked))}>
                      {rarityLabel(b.rarity)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">{unlocked ? b.desc : "\u0647\u062F\u0641: " + b.desc}</p>
                  {
      /* (ت3) شرط الفتح الواضح + تقدم الطالب الحي — و(ر23) شارات المتجر بالشراء */
    }
                  {unlocked ? <p className="mt-1 text-[10px] font-bold text-emerald-400">✅ خلّصت الشرط — مبروك!</p> : b.conditionType === "purchase" ? <div className="mt-1.5 space-y-1">
                      <p className="text-[10px] font-extrabold text-amber-300">
                        🛒 السعر: {b.threshold} XP — عندك {xp}
                      </p>
                      <Button
      size="sm"
      className="h-8 w-full gap-1 border-amber-500/50 bg-amber-500/15 text-[11px] font-extrabold text-amber-200 hover:bg-amber-500/25"
      disabled={xp < b.threshold || buying === b.id}
      onClick={function() {
        buyBadge(b.id);
      }}
    >
                        {buying === b.id ? "\u062C\u0627\u0631\u064A \u0627\u0644\u0634\u0631\u0627\u0621\u2026" : xp < b.threshold ? "\u0631\u0635\u064A\u062F\u0643 \u0645\u0634 \u0643\u0641\u0627\u064A\u0629" : `\u0627\u0634\u062A\u0631\u0650\u0647\u0627 \u0628\u0640 ${b.threshold} XP`}
                      </Button>
                    </div> : b.conditionType === "homework_speed" ? <p className="mt-1 text-[10px] font-bold text-amber-300/90">⚡ الشرط: {STUDENT_COND_LABELS.homework_speed}</p> : <div className="mt-1.5 space-y-1">
                      <p className="text-[10px] font-bold text-amber-300/90">
                        الشرط: {STUDENT_COND_LABELS[b.conditionType] || b.conditionType} {b.threshold} — عندك {Number(progress[b.conditionType] || 0)}
                      </p>
                      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
                        <div
      className="h-full rounded-full bg-gradient-to-l from-amber-400 to-emerald-400 transition-all"
      style={{ width: Math.min(100, Math.round(Number(progress[b.conditionType] || 0) / Math.max(1, b.threshold || 1) * 100)) + "%" }}
    />
                      </div>
                    </div>}
                </div>;
  })}
          </div>}
      </CardContent>
    </Card>;
}
function rarityLabel(r) {
  if (r === "legendary") return "\u0623\u0633\u0637\u0648\u0631\u064A\u0629";
  if (r === "rare") return "\u0646\u0627\u062F\u0631\u0629";
  if (r === "uncommon") return "\u063A\u064A\u0631 \u0634\u0627\u0626\u0639\u0629";
  if (r === "common") return "\u0639\u0627\u062F\u064A\u0629";
  return r;
}
function rarityChip(r, unlocked) {
  if (!unlocked) return "border-zinc-700 bg-zinc-800 text-zinc-500";
  if (r === "legendary") return "border-amber-500/50 bg-amber-500/20 text-amber-300";
  if (r === "rare") return "border-violet-500/50 bg-violet-500/20 text-violet-300";
  return "border-slate-500/50 bg-slate-500/20 text-slate-300";
}
function BetSection({ studentId, grade, onChanged }) {
  const [bets, setBets] = useState([]);
  const [available, setAvailable] = useState([]);
  const [xp, setXp] = useState(0);
  const [loading, setLoading] = useState(true);
  const [stakes, setStakes] = useState({});
  const [preds, setPreds] = useState({});
  const [placing, setPlacing] = useState(null);
  const load = useCallback(async function() {
    try {
      const res = await fetch("/api/gamify/bet?studentId=" + encodeURIComponent(studentId), { cache: "no-store" });
      const data = await res.json();
      setBets(Array.isArray(data && data.bets) ? data.bets : []);
      setAvailable(Array.isArray(data && data.available) ? data.available : []);
      setXp(Number(data && data.xp) || 0);
    } catch (e) {
    } finally {
      setLoading(false);
    }
  }, [studentId]);
  useEffect(function() {
    if (!studentId) return;
    const kick = setTimeout(function() {
      load();
    }, 0);
    return function() {
      clearTimeout(kick);
    };
  }, [studentId, load]);
  async function placeBet(exam) {
    const stake = safeStake(stakes[exam.id], xp);
    const predRaw = preds[exam.id];
    if (predRaw == null) {
      toast.error("\u0627\u062E\u062A\u0627\u0631 \u062A\u0648\u0642\u0639\u0643 \u0627\u0644\u0623\u0648\u0644 \u2014 \u062A\u0648\u0642\u0639 \u0639\u062F\u062F \u0625\u062C\u0627\u0628\u0627\u062A\u0643 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u{1F3AF}");
      return;
    }
    setPlacing(exam.id);
    try {
      const res = await fetch("/api/gamify/bet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, grade, targetId: exam.id, targetType: exam.type || "exam", stake, prediction: Number(predRaw) })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (!res.ok || !(data && data.ok)) throw new Error(String((data && data.error) || ("\u062A\u0639\u0630\u0651\u0631 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062A\u0648\u0642\u0639 \u2014 HTTP " + res.status)));
      /* (و137) بطلب المستر الحرفي: «أول ما أدوس رهان وتوقع يدخلني على الواجب ده» */
      if (String(exam.type || "") === "homework") {
        try {
          window.dispatchEvent(new CustomEvent("mg:open-homework", { detail: { homeworkId: String(exam.id) } }));
        } catch (eOpen) {
        }
        toast.success("\u062B\u0628\u0651\u062A \u062A\u0648\u0642\u0639\u0643 " + stake + " XP \u2014 \u0648\u0641\u062A\u062D\u0646\u0627\u0644\u0643 \u0627\u0644\u0648\u0627\u062C\u0628 \u0623\u0645\u0627\u0645\u0643 \u062D\u0627\u0644\u064B\u0627\u060C \u062D\u0644\u0647 \u0648\u062A\u0643\u0633\u0628 \u0636\u0627\u0639\u0641 \u0646\u0642\u0627\u0637\u0643! \u{1F340}");
      } else {
        toast.success("\u062B\u0628\u0651\u062A \u062A\u0648\u0642\u0639\u0643 " + stake + " XP \u0639\u0644\u0649 \xAB" + exam.title + "\xBB \u2014 \u0628\u0627\u0644\u062A\u0648\u0641\u064A\u0642! \u{1F340}");
      }
      load();
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "\u062E\u0637\u0623 \u0641\u064A \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062A\u0648\u0642\u0639");
    } finally {
      setPlacing(null);
    }
  }
  return <Card className="gap-3 rounded-2xl border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-900/95 to-zinc-900 py-4 text-zinc-100">
      <CardHeader className="px-4 pb-0">
        <CardTitle className="flex items-center gap-2 text-base font-extrabold text-amber-200">
          <Target className="h-5 w-5 text-amber-400" />
          {
    /* (ت7) الاسم بقى «ضاعف نقاطك» بطلب المستر — «توقع واربح» ما عجبوش — وجنبه بخط صغير no risk, no fun. */
  }
          <span>ضاعف نقاطك</span>
          <span dir="ltr" className="text-[10px] font-medium text-zinc-500">no risk, no fun.</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 px-4">
        {
    /* قواعد تحدي التوقع — (وN9) كل الواجبات ما حلهاش بتظهر هنا */
  }
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200/90">
          كل واجباتك وامتحاناتك اللي ما حلهاش متاحة للتوقع 📚📝 — توقع تام = ضعف النقاط ×2 • فارق سؤال واحد = رجوع نقاطك • توقع بعيد = نقاط المشاركة بتحرق 🔥
        </div>

        {
    /* المتاح للتوقع — واجبات وامتحانات (الاثنين مع بعض بطلب المستر) */
  }
        {loading ? <div className="space-y-2">
            <Skeleton className="h-24 w-full rounded-xl bg-zinc-800" />
            <Skeleton className="h-24 w-full rounded-xl bg-zinc-800" />
          </div> : available.length === 0 ? <p className="py-2 text-center text-xs text-zinc-500">مفيش واجبات أو امتحانات متاحة للتوقع دلوقتي — أول ما المستر ينزل حاجة هتلاقيها هنا 👀</p> : <div className="space-y-3">
            {
    /* (ج2) مجموعتين واضحتين: واجبات 📚 وامتحانات 📝 — سهلة الفهم
       (وN9) كل الواجبات غير المحلولة بتظهر دلوقتي — القايمة الطويلة
       بتتمر جوه حد ارتفاع بتمرير نضيف عشان الصفحة ما تطلعش لتحت للأبد */
  }
            {["homework", "exam"].map(function(groupType) {
    const group = available.filter(function(a) {
      return (a.type || "exam") === groupType;
    });
    if (group.length === 0) return null;
    const longList = group.length > 3;
    return <div key={groupType} className="space-y-2">
                  <p className="text-[11px] font-extrabold text-zinc-400">
                    {groupType === "exam" ? "\u{1F4DD} \u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A" : "\u{1F4DA} \u0648\u0627\u062C\u0628\u0627\u062A \u0645\u0627 \u062D\u0644\u0647\u0627\u0634"}
                    <span className="text-zinc-600"> ({group.length})</span>
                  </p>
                  <div className={longList ? "max-h-[26rem] space-y-2 overflow-y-auto custom-scrollbar pr-1" : "space-y-2"}>
                    {group.map(function(ex) {
      return <BetTargetCard
        key={ex.id}
        ex={ex}
        xp={xp}
        placing={placing}
        stakes={stakes}
        preds={preds}
        setStakes={setStakes}
        setPreds={setPreds}
        placeBet={placeBet}
      />;
    })}
                  </div>
                </div>;
  })}
          </div>}
        {
    /* توقعاتي */
  }
        <div className="space-y-2">
          <h3 className="text-sm font-extrabold text-zinc-200">توقعاتي</h3>
          {bets.length === 0 ? <p className="text-xs text-zinc-500">لسه مفيش توقعات — جرّب أول توقع من فوق 👆</p> : bets.map(function(b) {
    return <div key={b.id} className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-zinc-100 sm:text-sm">{String(b.targetType || "exam") === "homework" ? "\u{1F4DA} " : "\u{1F4DD} "}{b.examTitle}</div>
                    <div className="text-[11px] text-zinc-400">
                      شاركت بـ {b.stake} XP • توقعت {b.prediction} من {b.totalQuestions}
                    </div>
                  </div>
                  <BetStatusChip b={b} />
                </div>;
  })}
        </div>
      </CardContent>
    </Card>;
}
function BetTargetCard({ ex, xp, placing, stakes, preds, setStakes, setPreds, placeBet }) {
  const MIN_STAKE = 5;
  const maxStake = Math.max(MIN_STAKE, Math.floor(Number(xp) || 0));
  const stake = safeStake(stakes[ex.id], xp);
  const pred = preds[ex.id] == null ? "" : String(preds[ex.id]);
  const canBet = xp >= MIN_STAKE;
  function setStake(raw) {
    const v = Math.floor(Number(raw) || 0);
    if (isNaN(v)) return;
    setStakes(function(prev) {
      return { ...prev, [ex.id]: Math.min(Math.max(MIN_STAKE, v), maxStake) };
    });
  }
  const quick = [5, 10, 15, 20].filter(function(n) {
    return n <= maxStake;
  });
  return <div className="space-y-3 rounded-xl border border-zinc-700/70 bg-zinc-900/60 p-3">
      <div className="min-w-0">
        <div className="truncate text-sm font-bold text-zinc-100">{ex.type === "homework" ? "\u{1F4DA} " : "\u{1F4DD} "}{ex.title}</div>
        <div className="text-[11px] text-zinc-400">عدد الأسئلة: {ex.totalQuestions}</div>
      </div>

      {
    /* قيمة المشاركة — إدخال يدوي حر + شرائح سريعة (وN12) */
  }
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs text-zinc-300">
          <span>قيمة المشاركة</span>
          <span className="font-extrabold text-amber-300">{stake} XP</span>
        </div>
        <div className="flex items-center gap-2">
          <Input
    type="number"
    inputMode="numeric"
    min={MIN_STAKE}
    max={maxStake}
    step={1}
    value={String(stake)}
    onChange={function(e) {
      setStake(Number(e.target.value));
    }}
    onBlur={function() {
      setStake(stake);
    }}
    disabled={!canBet || placing === ex.id}
    aria-label="حدد عدد النقاط اللي هتشارك بيها"
    className="min-h-12 w-24 rounded-xl border-zinc-700 bg-zinc-800/60 text-center text-base font-black text-amber-300 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
  />
          <div className="flex flex-1 flex-wrap gap-1.5">
            {quick.map(function(n) {
    return <button
      key={n}
      type="button"
      onClick={function() {
        setStake(n);
      }}
      disabled={!canBet || placing === ex.id}
      className={cn(
        "min-h-9 rounded-lg border px-2.5 text-[11px] font-extrabold transition-colors disabled:opacity-50",
        stake === n ? "border-amber-400 bg-amber-500/25 text-amber-200" : "border-zinc-700 bg-zinc-800/60 text-zinc-300 hover:border-amber-500/50 hover:text-amber-300"
      )}
    >
                  {n}
                </button>;
  })}
            {maxStake >= MIN_STAKE && <button
    type="button"
    onClick={function() {
      setStake(maxStake);
    }}
    disabled={!canBet || placing === ex.id}
    className={cn(
      "min-h-9 rounded-lg border px-2.5 text-[11px] font-extrabold transition-colors disabled:opacity-50",
      stake === maxStake ? "border-amber-400 bg-amber-500/25 text-amber-200" : "border-zinc-700 bg-zinc-800/60 text-zinc-300 hover:border-amber-500/50 hover:text-amber-300"
    )}
  >
                اللي معايا ({maxStake})
              </button>}
          </div>
        </div>
        <Slider
    className="mt-2"
    min={MIN_STAKE}
    max={maxStake}
    step={1}
    value={[stake]}
    onValueChange={function(v) {
      const val = Array.isArray(v) ? Number(v[0]) : MIN_STAKE;
      setStakes(function(prev) {
        return { ...prev, [ex.id]: isNaN(val) ? MIN_STAKE : val };
      });
    }}
    disabled={!canBet || placing === ex.id}
  />
        <div className="mt-1 flex justify-between text-[10px] text-zinc-500">
          <span>{MIN_STAKE} XP</span>
          <span>الأقصى — {maxStake} XP (نقاطك اللي معاك)</span>
        </div>
      </div>

      {
    /* توقع النتيجة */
  }
      <Select
    value={pred}
    onValueChange={function(v) {
      setPreds(function(prev) {
        return { ...prev, [ex.id]: v };
      });
    }}
    disabled={!canBet || placing === ex.id}
  >
        <SelectTrigger className="min-h-12 w-full rounded-xl border-zinc-700 bg-zinc-800/60 text-zinc-100">
          <SelectValue placeholder="توقع عدد إجاباتك الصحيحة" />
        </SelectTrigger>
        <SelectContent className="max-h-60 border-zinc-700 bg-zinc-900 text-zinc-100">
          {Array.from({ length: ex.totalQuestions - Math.ceil(ex.totalQuestions / 2) + 1 }, function(_, k) {
    const i = Math.ceil(ex.totalQuestions / 2) + k;
    return <SelectItem key={i} value={String(i)}>
                {i}{i === ex.totalQuestions ? " \u2014 \u0643\u0644\u0647\u0645! \u{1F525}" : ""}
              </SelectItem>;
  })}
        </SelectContent>
      </Select>

      <Button
    onClick={() => placeBet(ex)}
    disabled={!canBet || placing === ex.id || pred === ""}
    className="min-h-12 w-full gap-2 border-0 bg-gradient-to-l from-amber-500 to-orange-500 font-bold text-zinc-950 shadow-[0_0_16px_rgba(245,158,11,0.25)] hover:from-amber-400 hover:to-orange-400"
  >
        {placing === ex.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
        ثبّت توقعك {stake} XP
      </Button>
      {!canBet && <p className="text-[11px] text-orange-300">محتاج {MIN_STAKE} XP على الأقل عشان تشارك في التحدي — حل سؤال النهاردة الأول ⚡</p>}
    </div>;
}
function safeStake(raw, xp) {
  const MIN_STAKE = 5;
  const maxStake = Math.max(MIN_STAKE, Math.floor(Number(xp) || 0));
  const base = Math.floor(Number(raw) || MIN_STAKE);
  return Math.min(Math.max(MIN_STAKE, base), maxStake);
}
function BetStatusChip({ b }) {
  if (b.status === "won") return <Badge className="shrink-0 border-emerald-500/50 bg-emerald-500/15 text-emerald-300">كسب {b.payout} XP ✅</Badge>;
  if (b.status === "lost") return <Badge className="shrink-0 border-red-500/50 bg-red-500/15 text-red-300">التوقع اتلقى بعيد 🔥</Badge>;
  if (b.status === "push") return <Badge className="shrink-0 border-zinc-500/50 bg-zinc-500/15 text-zinc-300">رجعت نقاطك ↩️</Badge>;
  return <Badge className="shrink-0 border-amber-500/50 bg-amber-500/15 text-amber-300">
      <Clock className="h-3 w-3" />
      شغال
    </Badge>;
}
const RANK_MEDALS = { 1: "\u{1F947}", 2: "\u{1F948}", 3: "\u{1F949}" };
function LeaderboardsSection() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(function() {
    let alive = true;
    (async function() {
      try {
        const res = await fetch("/api/gamify/leaderboards?limit=10", { cache: "no-store" });
        const j = await res.json();
        if (alive) setData({
          academic: Array.isArray(j && j.academic) ? j.academic : [],
          xp: Array.isArray(j && j.xp) ? j.xp : []
        });
      } catch (e) {
        if (alive) setData({ academic: [], xp: [] });
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return function() {
      alive = false;
    };
  }, []);
  return <Card className="gap-3 rounded-2xl border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-900/95 to-zinc-900 py-4 text-zinc-100">
      <CardHeader className="px-4 pb-0">
        <CardTitle className="flex items-center gap-2 text-base font-extrabold text-amber-200">
          <Trophy className="h-5 w-5 text-amber-400" />
          لوحات الترتيب
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4">
        {loading ? <Skeleton className="h-48 w-full rounded-xl bg-zinc-800" /> : <Tabs defaultValue="academic">
            <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-900">
              <TabsTrigger
    value="academic"
    className="data-[state=active]:border-amber-500/40 data-[state=active]:bg-amber-500/15 data-[state=active]:text-amber-300 dark:data-[state=active]:text-amber-300"
  >
                النقاط الدراسية 📚
              </TabsTrigger>
              <TabsTrigger
    value="xp"
    className="data-[state=active]:border-emerald-500/40 data-[state=active]:bg-emerald-500/15 data-[state=active]:text-emerald-300 dark:data-[state=active]:text-emerald-300"
  >
                XP التحدي ⚡
              </TabsTrigger>
            </TabsList>

            {
    /* لوحة النقاط الدراسية */
  }
            <TabsContent value="academic" className="mt-3">
              <div className="overflow-hidden rounded-xl border border-zinc-800">
                <Table>
                  <TableHeader>
                    <TableRow className="border-zinc-800 hover:bg-transparent">
                      <TableHead className="w-12 text-right text-zinc-400">#</TableHead>
                      <TableHead className="text-right text-zinc-400">الاسم</TableHead>
                      <TableHead className="text-right text-zinc-400">الصف</TableHead>
                      <TableHead className="text-right text-zinc-400">النقاط</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data && data.academic.length > 0 ? data.academic.map(function(r) {
    return <TableRow
      key={r.rank + "-" + r.name}
      className={cn("border-zinc-800 hover:bg-zinc-800/50", r.rank === 1 ? "bg-amber-500/15" : r.rank === 2 ? "bg-amber-500/10" : r.rank === 3 ? "bg-amber-500/5" : "")}
    >
                            <TableCell className="text-right text-sm">{RANK_MEDALS[r.rank] || r.rank}</TableCell>
                            <TableCell className="text-right text-sm font-bold text-zinc-100">{r.name}</TableCell>
                            <TableCell className="text-right text-xs text-zinc-400">{r.grade}</TableCell>
                            <TableCell className="text-right text-sm font-extrabold text-amber-300">{r.points}</TableCell>
                          </TableRow>;
  }) : <TableRow className="border-zinc-800 hover:bg-transparent">
                        <TableCell colSpan={4} className="py-4 text-center text-xs text-zinc-500">لسه مفيش ترتيب — كن انت الأول! 🚀</TableCell>
                      </TableRow>}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            {
    /* لوحة XP التحدي — منفصلة تمامًا */
  }
            <TabsContent value="xp" className="mt-3">
              <div className="overflow-hidden rounded-xl border border-zinc-800">
                <Table>
                  <TableHeader>
                    <TableRow className="border-zinc-800 hover:bg-transparent">
                      <TableHead className="w-12 text-right text-zinc-400">#</TableHead>
                      <TableHead className="text-right text-zinc-400">الاسم</TableHead>
                      <TableHead className="text-right text-zinc-400">الصف</TableHead>
                      <TableHead className="text-right text-zinc-400">XP</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data && data.xp.length > 0 ? data.xp.map(function(r) {
    return <TableRow
      key={r.rank + "-" + r.name}
      className={cn("border-zinc-800 hover:bg-zinc-800/50", r.rank === 1 ? "bg-emerald-500/15" : r.rank === 2 ? "bg-emerald-500/10" : r.rank === 3 ? "bg-emerald-500/5" : "")}
    >
                            <TableCell className="text-right text-sm">{RANK_MEDALS[r.rank] || r.rank}</TableCell>
                            <TableCell className="text-right text-sm font-bold text-zinc-100">{r.name}</TableCell>
                            <TableCell className="text-right text-xs text-zinc-400">{r.grade}</TableCell>
                            <TableCell className="text-right text-sm font-extrabold text-emerald-300">
                              {r.xp}
                              {Number(r.streak) > 0 && <span className="ms-1 text-[10px] text-orange-400">🔥{r.streak}</span>}
                            </TableCell>
                          </TableRow>;
  }) : <TableRow className="border-zinc-800 hover:bg-transparent">
                        <TableCell colSpan={4} className="py-4 text-center text-xs text-zinc-500">لسه مفيش ترتيب — حل سؤال النهاردة واصعد! ⚡</TableCell>
                      </TableRow>}
                  </TableBody>
                </Table>
              </div>
              <p className="mt-2 text-[11px] text-zinc-500">لوحة نقاط التحدي اليومي — منفصلة تمامًا عن درجات الامتحانات</p>
            </TabsContent>
          </Tabs>}
      </CardContent>
    </Card>;
}
function StatChip({ icon, label, value, cls }) {
  return <div className={cn("flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 text-center", cls)}>
      <span className="flex items-center gap-1 text-sm font-extrabold">{icon}{value}</span>
      <span className="text-[10px] opacity-80">{label}</span>
    </div>;
}
function fmtCountdown(ms) {
  const s = Math.max(0, Math.floor(Number(ms) / 1e3));
  const h = Math.floor(s / 3600);
  const m = Math.floor(s % 3600 / 60);
  const sec = s % 60;
  return [h, m, sec].map(function(v) {
    return String(v).padStart(2, "0");
  }).join(":");
}
function formatToday(key) {
  const parts = String(key || "").split("-");
  if (parts.length === 3) return parts[2] + "/" + parts[1] + "/" + parts[0];
  return key;
}
function HubSkeleton() {
  return <div className="space-y-4">
      <Skeleton className="h-20 w-full rounded-2xl bg-zinc-800/80" />
      <Skeleton className="h-48 w-full rounded-2xl bg-zinc-800/80" />
      <Skeleton className="h-64 w-full rounded-2xl bg-zinc-800/80" />
      <Skeleton className="h-40 w-full rounded-2xl bg-zinc-800/80" />
    </div>;
}
