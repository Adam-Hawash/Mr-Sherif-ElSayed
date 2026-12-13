// eslint-disable-next-line react-hooks/exhaustive-deps
"use client";
import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Gamepad2,
  Plus,
  Trash2,
  Save,
  Loader2,
  RefreshCw,
  Zap,
  Gift,
  Coins,
  Medal,
  Trophy,
  Flame,
  Check,
  Settings2,
  ListPlus,
  Crown,
  Brain,
  Rocket,
  CalendarCheck,
  Target,
  Sparkles,
  Award
} from "lucide-react";
import { toast } from "sonner";
import { useAppStore, gradesFromConfig } from "@/stores/app-store";
import { useT } from "@/lib/i18n";
var BADGE_ICONS = {
  Rocket,
  Flame,
  Gift,
  CalendarCheck,
  Coins,
  Target,
  Sparkles,
  Brain,
  Crown,
  Award
};
function emptyQuestion() {
  return { text: "", options: ["", "", "", ""], correctIndex: 0, xp: 0 };
}
export function GameZonePanel({ adminId }) {
  const T = useT();
  const siteConfig = useAppStore(function(s) {
    return s.siteConfig;
  });
  var gradesList = gradesFromConfig(siteConfig);
  const [loading, setLoading] = useState(true);
  const [configs, setConfigs] = useState([]);
  const [days, setDays] = useState([]);
  const [badges, setBadges] = useState([]);
  const [badgeCounts, setBadgeCounts] = useState({});
  const [stats, setStats] = useState({ activeStreaks: 0, totalXpIssued: 0, boxesOpened: 0, openBets: 0, dailySolves: 0, betWins: 0, betLosses: 0 });
  const [cfgGrade, setCfgGrade] = useState("");
  const [cycleDays, setCycleDays] = useState("7");
  const [xpPerCorrect, setXpPerCorrect] = useState("10");
  const [mysteryEnabled, setMysteryEnabled] = useState(true);
  const [bettingEnabled, setBettingEnabled] = useState(true);
  const [savingCfg, setSavingCfg] = useState(false);
  const [bGrade, setBGrade] = useState("");
  const [bDay, setBDay] = useState(1);
  const [dayRows, setDayRows] = useState([emptyQuestion()]);
  const [savingDay, setSavingDay] = useState(false);
  const loadAll = useCallback(async function() {
    if (!adminId) return;
    try {
      const res = await fetch("/api/game/admin?adminId=" + encodeURIComponent(adminId));
      var data = await res.json();
      if (!res.ok) {
        toast.error(String(data.error || "\u062D\u0635\u0644 \u062E\u0637\u0623"));
        return;
      }
      setConfigs(Array.isArray(data.configs) ? data.configs : []);
      setDays(Array.isArray(data.days) ? data.days : []);
      setBadges(Array.isArray(data.badges) ? data.badges : []);
      setBadgeCounts(data.badgeCounts || {});
      setStats(data.stats || stats);
    } catch (e) {
      toast.error("\u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0636\u0639\u064A\u0641 \u2014 \u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A");
    }
    setLoading(false);
  }, [adminId]);
  useEffect(function() {
    setLoading(true);
    loadAll();
  }, [adminId]);
  var gradeNames = [];
  for (var gi = 0; gi < gradesList.length; gi++) gradeNames.push(gradesList[gi].ar);
  for (var ci = 0; ci < configs.length; ci++) {
    if (configs[ci].grade && gradeNames.indexOf(configs[ci].grade) === -1) gradeNames.push(configs[ci].grade);
  }
  function configFor(grade) {
    for (var i = 0; i < configs.length; i++) if (configs[i].grade === grade) return configs[i];
    return null;
  }
  function dayFor(grade, day) {
    for (var i = 0; i < days.length; i++) if (days[i].grade === grade && days[i].dayNumber === day) return days[i];
    return null;
  }
  var builderCycleDays = bGrade ? configFor(bGrade) ? configFor(bGrade).cycleDays : 7 : 7;
  useEffect(function() {
    var rec = bGrade ? dayFor(bGrade, bDay) : null;
    if (rec && rec.questions.length > 0) setDayRows(rec.questions.map(function(q) {
      return { text: q.text, options: q.options.slice(0, 4).concat(Array(4).fill("")).slice(0, 4), correctIndex: q.correctIndex, xp: q.xp };
    }));
    else setDayRows([emptyQuestion()]);
  }, [bGrade, bDay, days]);
  async function saveConfig() {
    if (!cfgGrade) {
      toast.error(T("\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0635\u0641 \u0627\u0644\u0623\u0648\u0644", "Pick a grade first"));
      return;
    }
    var cd = Math.floor(Number(cycleDays) || 0);
    var xc = Math.floor(Number(xpPerCorrect) || 0);
    if (cd < 1 || cd > 30) {
      toast.error(T("\u0639\u062F\u062F \u0623\u064A\u0627\u0645 \u0627\u0644\u062F\u0648\u0631\u0629 \u0645\u0646 1 \u0644\u0640 30", "Cycle days must be 1\u201330"));
      return;
    }
    if (xc < 1) {
      toast.error(T("XP \u0644\u0643\u0644 \u0625\u062C\u0627\u0628\u0629 \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 1 \u0623\u0648 \u0623\u0643\u062A\u0631", "XP per correct must be \u2265 1"));
      return;
    }
    setSavingCfg(true);
    try {
      const res = await fetch("/api/game/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, action: "saveConfig", grade: cfgGrade, cycleDays: cd, xpPerCorrect: xc, mysteryEnabled, bettingEnabled })
      });
      var data = await res.json();
      if (!res.ok) {
        toast.error(String(data.error || "\u062D\u0635\u0644 \u062E\u0637\u0623"));
        return;
      }
      toast.success("\u{1F3AE} " + T("\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0635\u0641 \u0627\u062A\u0633\u062C\u0644\u062A", "Grade config saved") + " \u2014 " + cfgGrade);
      await loadAll();
    } catch (e) {
      toast.error("\u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0636\u0639\u064A\u0641");
    }
    setSavingCfg(false);
  }
  async function saveDay() {
    if (!bGrade) {
      toast.error(T("\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0635\u0641 \u0627\u0644\u0623\u0648\u0644", "Pick a grade first"));
      return;
    }
    var clean = [];
    for (var i = 0; i < dayRows.length; i++) {
      var r = dayRows[i];
      if (!String(r.text || "").trim()) continue;
      var opts = (r.options || []).map(function(o) {
        return String(o || "").trim();
      }).filter(function(o) {
        return o !== "";
      });
      if (opts.length < 2) {
        toast.error(T("\u0627\u0644\u0633\u0624\u0627\u0644 \u0631\u0642\u0645", "Question") + " " + (i + 1) + " " + T("\u0644\u0627\u0632\u0645 \u064A\u0628\u0642\u0649 \u0644\u0647 \u0627\u062E\u062A\u064A\u0627\u0631\u064A\u0646 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644", "needs at least 2 options"));
        return;
      }
      clean.push({ text: String(r.text).trim(), options: opts, correctIndex: Math.min(r.correctIndex, opts.length - 1), xp: Math.max(0, Math.floor(Number(r.xp) || 0)) });
    }
    if (clean.length === 0) {
      toast.error(T("\u0644\u0627\u0632\u0645 \u0633\u0624\u0627\u0644 \u0648\u0627\u062D\u062F \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644", "Need at least one question"));
      return;
    }
    setSavingDay(true);
    try {
      const res = await fetch("/api/game/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, action: "saveDay", grade: bGrade, dayNumber: bDay, questions: clean })
      });
      var data = await res.json();
      if (!res.ok) {
        toast.error(String(data.error || "\u062D\u0635\u0644 \u062E\u0637\u0623"));
        return;
      }
      toast.success("\u2705 " + T("\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u064A\u0648\u0645", "Questions for day") + " " + bDay + " " + T("\u0627\u062A\u0633\u062C\u0644\u062A (" + clean.length + " \u0633\u0624\u0627\u0644)", "saved (" + clean.length + ")"));
      await loadAll();
    } catch (e) {
      toast.error("\u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0636\u0639\u064A\u0641");
    }
    setSavingDay(false);
  }
  async function deleteDay() {
    if (!bGrade) return;
    try {
      const res = await fetch("/api/game/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, action: "deleteDay", grade: bGrade, dayNumber: bDay })
      });
      var data = await res.json();
      if (!res.ok) {
        toast.error(String(data.error || "\u062D\u0635\u0644 \u062E\u0637\u0623"));
        return;
      }
      toast.success(T("\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u064A\u0648\u0645 \u0627\u062A\u0645\u0633\u062D\u062A", "Day questions deleted"));
      setDayRows([emptyQuestion()]);
      await loadAll();
    } catch (e) {
      toast.error("\u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0636\u0639\u064A\u0641");
    }
  }
  function updateRow(idx, patch) {
    setDayRows(function(prev) {
      var nx = prev.slice();
      nx[idx] = { ...nx[idx], ...patch };
      return nx;
    });
  }
  if (loading) {
    return <div className="flex items-center justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  }
  var totalBuiltDays = days.reduce(function(acc, d) {
    return acc + (d.questions.length > 0 ? 1 : 0);
  }, 0);
  return <div className="space-y-4">
      {
    /* إحصائيات سريعة فوق */
  }
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {[
    { label: T("\u0633\u062A\u0631\u064A\u0643\u0627\u062A \u0646\u0634\u064A\u0637\u0629", "Active streaks"), value: stats.activeStreaks, icon: Flame, cls: "text-orange-500" },
    { label: T("\u062D\u0644\u0648\u0644 \u064A\u0648\u0645\u064A\u0629", "Daily solves"), value: stats.dailySolves, icon: Zap, cls: "text-primary" },
    { label: T("XP \u0645\u0635\u0631\u0648\u0641", "XP issued"), value: stats.totalXpIssued, icon: Coins, cls: "text-amber-500" },
    { label: T("\u0635\u0646\u0627\u062F\u064A\u0642 \u0627\u062A\u0641\u062A\u062D\u062A", "Boxes opened"), value: stats.boxesOpened, icon: Gift, cls: "text-fuchsia-500" },
    { label: T("\u0645\u0631\u0627\u0647\u0646\u0627\u062A \u0645\u0641\u062A\u0648\u062D\u0629", "Open bets"), value: stats.openBets, icon: Target, cls: "text-emerald-500" },
    { label: T("\u0623\u064A\u0627\u0645 \u0645\u0628\u0646\u064A\u0629", "Built days"), value: totalBuiltDays, icon: ListPlus, cls: "text-violet-500" }
  ].map(function(s, i) {
    var Icon = s.icon;
    return <Card key={i} className="p-3">
              <div className="flex items-center gap-2">
                <Icon className={"h-4 w-4 " + s.cls} />
                <div>
                  <div className="text-lg font-black leading-none tabular-nums">{s.value.toLocaleString("en-US")}</div>
                  <div className="text-[10px] text-muted-foreground">{s.label}</div>
                </div>
              </div>
            </Card>;
  })}
      </div>

      <Tabs defaultValue="config" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1">
          <TabsTrigger value="config" className="text-xs sm:text-sm gap-1"><Settings2 className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062F\u0648\u0631\u0629", "Cycles")}</span></TabsTrigger>
          <TabsTrigger value="builder" className="text-xs sm:text-sm gap-1"><ListPlus className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0628\u0627\u0646\u064A \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u064A\u0648\u0645\u064A\u0629", "Daily Builder")}</span></TabsTrigger>
          <TabsTrigger value="badges" className="text-xs sm:text-sm gap-1"><Medal className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0634\u0627\u0631\u0627\u062A", "Badges")}</span></TabsTrigger>
        </TabsList>

        {
    /* ============ إعدادات الدورة لكل صف ============ */
  }
        <TabsContent value="config" className="space-y-4">
          <Card>
            <CardContent className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-5 w-5 text-primary" />
                <div>
                  <div className="font-black">{T("\u062F\u0648\u0631\u0629 \u0627\u0644\u062A\u062D\u062F\u064A \u0644\u0643\u0644 \u0635\u0641", "Challenge cycle per grade")}</div>
                  <div className="text-[11px] text-muted-foreground">{T("\u0627\u0644\u0645\u0633\u062A\u0631 \u0628\u064A\u062D\u062F\u062F \u0639\u062F\u062F \u0623\u064A\u0627\u0645 \u0627\u0644\u062F\u0648\u0631\u0629 (\u0645\u062B\u0627\u0644 7 \u0623\u0648 10) \u0648XP \u0644\u0643\u0644 \u0625\u062C\u0627\u0628\u0629 \u0635\u062D \u2014 \u0648\u0643\u0644 \u0635\u0641 \u0644\u0648\u062D\u062F\u0647", "Set the cycle length (e.g., 7 or 10 days) and XP per correct answer \u2014 independently per grade")}</div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>{T("\u0627\u0644\u0635\u0641", "Grade")}</Label>
                <div className="flex flex-wrap gap-1.5">
                  {gradeNames.length === 0 && <p className="text-xs text-muted-foreground">{T("\u0645\u0641\u064A\u0634 \u0635\u0641\u0648\u0641 \u0645\u062A\u0627\u062D\u0629", "No grades available")}</p>}
                  {gradeNames.map(function(g) {
    var rec = configFor(g);
    return <button
      key={g}
      onClick={function() {
        setCfgGrade(g);
      }}
      className={"rounded-full border px-3 py-2 text-xs font-bold transition-all min-h-[40px] " + (cfgGrade === g ? "border-primary bg-primary/10 text-primary" : "border-muted-foreground/25 hover:border-primary/50")}
    >
                        {g}
                        {rec && <span className="ms-1 text-[9px] opacity-70">• {rec.cycleDays}{T(" \u064A\u0648\u0645", "d")}</span>}
                      </button>;
  })}
                </div>
              </div>

              {cfgGrade && <div className="space-y-4 rounded-xl border p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>{T("\u0623\u064A\u0627\u0645 \u0627\u0644\u062F\u0648\u0631\u0629", "Cycle days")}</Label>
                      <div className="flex items-center gap-2">
                        <Input type="number" min={1} max={30} value={cycleDays} onChange={function(e) {
    setCycleDays(e.target.value);
  }} className="h-11 w-24 text-center font-black" dir="ltr" />
                        {[7, 10].map(function(q) {
    return <Button key={q} size="sm" variant="outline" className="h-10 px-3 text-xs" onClick={function() {
      setCycleDays(String(q));
    }}>{q} {T("\u064A\u0648\u0645", "days")}</Button>;
  })}
                      </div>
                      <p className="text-[10px] text-muted-foreground">{T("\u0628\u0639\u062F \u0622\u062E\u0631 \u064A\u0648\u0645 \u0627\u0644\u062F\u0648\u0631\u0629 \u062A\u0628\u062F\u0623 \u0645\u0646 \u0627\u0644\u0623\u0648\u0644 \u062A\u0627\u0646\u064A \u0648\u0627\u0644\u0633\u062A\u0631\u064A\u0643 \u0628\u064A\u0643\u0645\u0644", "After the final day the cycle loops and the streak keeps going")}</p>
                    </div>
                    <div className="space-y-1.5">
                      <Label>{T("XP \u0644\u0643\u0644 \u0625\u062C\u0627\u0628\u0629 \u0635\u062D", "XP per correct answer")}</Label>
                      <Input type="number" min={1} max={500} value={xpPerCorrect} onChange={function(e) {
    setXpPerCorrect(e.target.value);
  }} className="h-11 w-24 text-center font-black" dir="ltr" />
                      <p className="text-[10px] text-muted-foreground">{T("\u0644\u0648 \u0627\u0644\u0633\u0624\u0627\u0644 \u0644\u0647 XP \u0645\u062E\u0635\u0635 \u0628\u064A\u062A\u0642\u062F\u0651\u0645 \u0639\u0644\u0649 \u0627\u0644\u0631\u0642\u0645 \u062F\u0647", "Per-question XP overrides this value")}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-6">
                    <div className="flex items-center gap-3">
                      <Gift className="h-4 w-4 text-fuchsia-500" />
                      <div>
                        <div className="text-sm font-bold">{T("\u0635\u0646\u0627\u062F\u064A\u0642 \u0627\u0644\u0623\u0633\u0631\u0627\u0631", "Mystery boxes")}</div>
                        <div className="text-[10px] text-muted-foreground">{mysteryEnabled ? T("\u0645\u0641\u0639\u0651\u0644\u0629 \u0644\u0644\u0635\u0641", "Enabled") : T("\u0645\u0642\u0641\u0648\u0644\u0629 \u0644\u0644\u0635\u0641", "Disabled")}</div>
                      </div>
                      <Switch checked={mysteryEnabled} onCheckedChange={setMysteryEnabled} />
                    </div>
                    <div className="flex items-center gap-3">
                      <Coins className="h-4 w-4 text-emerald-500" />
                      <div>
                        <div className="text-sm font-bold">{T("\u0627\u0644\u0645\u0631\u0627\u0647\u0646\u0627\u062A", "XP betting")}</div>
                        <div className="text-[10px] text-muted-foreground">{bettingEnabled ? T("\u0645\u0641\u0639\u0651\u0644\u0629 \u0644\u0644\u0635\u0641", "Enabled") : T("\u0645\u0642\u0641\u0648\u0644\u0629 \u0644\u0644\u0635\u0641", "Disabled")}</div>
                      </div>
                      <Switch checked={bettingEnabled} onCheckedChange={setBettingEnabled} />
                    </div>
                  </div>
                  <Button onClick={saveConfig} disabled={savingCfg} className="w-full sm:w-auto h-11 font-black">
                    {savingCfg ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {T("\u0627\u062D\u0641\u0638 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0635\u0641", "Save grade config")}
                  </Button>
                </div>}

              {
    /* الإعدادات المحفوظة */
  }
              {configs.length > 0 && <div className="space-y-1.5">
                  <div className="text-xs font-bold text-muted-foreground">{T("\u0627\u0644\u0635\u0641\u0648\u0641 \u0627\u0644\u0645\u0636\u0628\u0648\u0637\u0629", "Configured grades")}</div>
                  {configs.map(function(c) {
    return <div key={c.grade} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs flex-wrap">
                        <span className="font-bold">{c.grade}</span>
                        <span className="text-muted-foreground">
                          {T("\u062F\u0648\u0631\u0629", "Cycle")} <b className="text-foreground">{c.cycleDays}</b> {T("\u064A\u0648\u0645", "d")} • <b className="text-foreground">+{c.xpPerCorrect}</b> XP/{"\u0625\u062C\u0627\u0628\u0629"} • {c.mysteryEnabled ? "\u{1F381}" : "\u{1F6AB}\u{1F381}"} {c.bettingEnabled ? "\u{1F3B2}" : "\u{1F6AB}\u{1F3B2}"}
                        </span>
                      </div>;
  })}
                </div>}
            </CardContent>
          </Card>
        </TabsContent>

        {
    /* ============ باني الأسئلة اليومية ============ */
  }
        <TabsContent value="builder" className="space-y-4">
          <Card>
            <CardContent className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <ListPlus className="h-5 w-5 text-primary" />
                <div>
                  <div className="font-black">{T("\u0628\u0627\u0646\u064A \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u064A\u0648\u0645\u064A\u0629 \u0627\u0644\u0645\u062A\u062F\u0631\u062C\u0629", "Progressive daily question builder")}</div>
                  <div className="text-[11px] text-muted-foreground">{T("\u0627\u0644\u062A\u0648\u0635\u064A\u0629 \u0627\u0644\u062C\u064A\u0645\u0646\u062C: \u064A\u0648\u0645 1 \u0633\u0624\u0627\u0644 \u0648\u0627\u062D\u062F\u060C \u064A\u0648\u0645 2 \u0633\u0624\u0627\u0644\u064A\u0646\u060C \u0635\u0639\u0648\u0628\u0629 \u062A\u0632\u064A\u062F \u062A\u062F\u0631\u064A\u062C\u064A\u064B\u0627 \u2014 \u0643\u0644 \u064A\u0648\u0645 \u0644\u0647 \u0635\u0641\u062A\u0647 \u0627\u0644\u062E\u0627\u0635\u0629", "Gaming recipe: Day 1 has 1 question, Day 2 has 2 \u2014 difficulty escalates. Each day has its own set")}</div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>{T("\u0627\u0644\u0635\u0641", "Grade")}</Label>
                <div className="flex flex-wrap gap-1.5">
                  {gradeNames.length === 0 && <p className="text-xs text-muted-foreground">{T("\u0645\u0641\u064A\u0634 \u0635\u0641\u0648\u0641 \u0645\u062A\u0627\u062D\u0629", "No grades available")}</p>}
                  {gradeNames.map(function(g) {
    var built = days.filter(function(d) {
      return d.grade === g && d.questions.length > 0;
    }).length;
    return <button
      key={g}
      onClick={function() {
        setBGrade(g);
      }}
      className={"rounded-full border px-3 py-2 text-xs font-bold transition-all min-h-[40px] " + (bGrade === g ? "border-primary bg-primary/10 text-primary" : "border-muted-foreground/25 hover:border-primary/50")}
    >
                        {g}
                        {built > 0 && <span className="ms-1 text-[9px] opacity-70">• {built} {T("\u064A\u0648\u0645 \u0645\u0628\u0646\u0651\u064A", "built")}</span>}
                      </button>;
  })}
                </div>
              </div>

              {bGrade && <>
                  {
    /* اختيار اليوم */
  }
                  <div className="space-y-2">
                    <Label>{T("\u064A\u0648\u0645 \u0627\u0644\u062F\u0648\u0631\u0629 (1 \u2014", "Cycle day (1 \u2013")} {builderCycleDays})</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({ length: builderCycleDays }, function(_, i) {
    return i + 1;
  }).map(function(d) {
    var rec = dayFor(bGrade, d);
    var built = rec && rec.questions.length > 0;
    return <button
      key={d}
      onClick={function() {
        setBDay(d);
      }}
      className={"relative rounded-lg border px-3 py-2 text-xs font-bold transition-all min-h-[40px] min-w-[44px] " + (bDay === d ? "border-primary bg-primary/10 text-primary" : built ? "border-emerald-500/50 text-emerald-600" : "border-muted-foreground/25 text-muted-foreground hover:border-primary/50")}
    >
                            {d}
                            {built && <Check className="absolute -top-1 -end-1 h-3.5 w-3.5 rounded-full bg-emerald-500 text-white p-0.5" />}
                          </button>;
  })}
                    </div>
                    {dayFor(bGrade, bDay) && dayFor(bGrade, bDay).questions.length > 0 && dayFor(bGrade, bDay).questions.length < bDay && <p className="text-[11px] font-bold text-amber-500">💡 {T("\u0627\u0644\u062A\u0648\u0635\u064A\u0629: \u064A\u0648\u0645", "Recipe tip: day")} {bDay} {T("\u064A\u0641\u0636\u0651\u0644 \u064A\u0643\u0648\u0646 \u0641\u064A\u0647", "works best with")} {bDay} {T("\u0623\u0633\u0626\u0644\u0629 \u2014 \u062D\u0627\u0644\u064A\u064B\u0627 \u0641\u064A\u0647", "questions \u2014 it currently has")} {dayFor(bGrade, bDay).questions.length}</p>}
                  </div>

                  {
    /* محرر الأسئلة */
  }
                  <div className="space-y-3">
                    {dayRows.map(function(row, ri) {
    return <div key={ri} className="space-y-2 rounded-xl border p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-primary">{T("\u0633\u0624\u0627\u0644", "Q")} {ri + 1}</span>
                            {dayRows.length > 1 && <Button size="sm" variant="ghost" className="h-8 text-rose-500 hover:bg-rose-500/10" onClick={function() {
      setDayRows(function(p) {
        return p.filter(function(_x, xi) {
          return xi !== ri;
        });
      });
    }}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>}
                          </div>
                          <Input placeholder={T("\u0646\u0635 \u0627\u0644\u0633\u0624\u0627\u0644 (\u0628\u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u062D\u0633\u0628 \u0633\u064A\u0627\u0633\u0629 \u0627\u0644\u0645\u0646\u0635\u0629 \u0644\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u0631\u062C\u0629 \u2014 \u0623\u0648 \u0628\u0627\u0644\u0639\u0631\u0628\u064A \u0644\u0648 \u062D\u0627\u0628\u0628)", "Question text")} value={row.text} onChange={function(e) {
      updateRow(ri, { text: e.target.value });
    }} className="h-11 font-bold" />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {row.options.map(function(opt, oi) {
      return <label key={oi} className={"flex items-center gap-2 rounded-lg border px-2 py-1.5 cursor-pointer transition-colors " + (row.correctIndex === oi ? "border-emerald-500 bg-emerald-500/10" : "border-muted-foreground/25")}>
                                  <input
        type="radio"
        name={"correct_" + ri}
        checked={row.correctIndex === oi}
        onChange={function() {
          updateRow(ri, { correctIndex: oi });
        }}
        className="accent-emerald-600"
        aria-label={T("\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629", "Correct answer") + " " + String.fromCharCode(65 + oi)}
      />
                                  <Input
        placeholder={T("\u0627\u062E\u062A\u064A\u0627\u0631", "Option") + " " + String.fromCharCode(65 + oi)}
        value={opt}
        onChange={function(e) {
          var nx = row.options.slice();
          nx[oi] = e.target.value;
          updateRow(ri, { options: nx });
        }}
        className="h-9 border-0 bg-transparent shadow-none focus-visible:ring-0 font-medium"
      />
                                </label>;
    })}
                          </div>
                          <div className="flex items-center gap-2">
                            <Label className="text-xs text-muted-foreground">{T("XP \u0645\u062E\u0635\u0635 (\u0627\u062E\u062A\u064A\u0627\u0631\u064A)", "Custom XP (optional)")}</Label>
                            <Input type="number" min={0} max={1e3} value={row.xp || ""} placeholder={T("\u0627\u0641\u062A\u0631\u0627\u0636\u064A", "default")} onChange={function(e) {
      updateRow(ri, { xp: Math.floor(Number(e.target.value) || 0) });
    }} className="h-9 w-20 text-center" dir="ltr" />
                          </div>
                        </div>;
  })}
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" className="h-11 font-bold" onClick={function() {
    setDayRows(function(p) {
      return p.concat([emptyQuestion()]);
    });
  }}>
                        <Plus className="h-4 w-4" />{T("\u0636\u064A\u0641 \u0633\u0624\u0627\u0644", "Add question")}
                      </Button>
                      <Button onClick={saveDay} disabled={savingDay} className="h-11 font-black bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white">
                        {savingDay ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {T("\u0627\u062D\u0641\u0638 \u064A\u0648\u0645", "Save day")} {bDay}
                      </Button>
                      {dayFor(bGrade, bDay) && <Button variant="outline" className="h-11 text-rose-500 border-rose-400/40 hover:bg-rose-500/10" onClick={deleteDay}>
                          <Trash2 className="h-4 w-4" />{T("\u0645\u0633\u062D \u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u064A\u0648\u0645", "Delete day questions")}
                        </Button>}
                    </div>
                  </div>
                </>}
            </CardContent>
          </Card>
        </TabsContent>

        {
    /* ============ الشارات ============ */
  }
        <TabsContent value="badges" className="space-y-4">
          <Card>
            <CardContent className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Medal className="h-5 w-5 text-primary" />
                <div className="font-black">{T("\u0634\u0627\u0631\u0627\u062A \u0627\u0644\u0625\u0646\u062C\u0627\u0632 \u2014 \u0627\u0644\u062B\u0644\u0627\u062B \u0646\u062F\u0631\u0627\u062A", "Achievement badges \u2014 three rarity tiers")}</div>
              </div>
              <p className="text-[11px] text-muted-foreground">{T("\u0627\u0644\u0634\u0627\u0631\u0627\u062A \u0628\u062A\u062A\u0641\u062A\u062D \u0623\u0648\u062A\u0648\u0645\u0627\u062A\u064A\u0643 \u0644\u0645\u0627 \u0627\u0644\u0637\u0627\u0644\u0628 \u064A\u062D\u0642\u0642 \u0627\u0644\u0634\u0631\u0637 \u2014 \u0627\u0644\u0623\u062F\u0645\u0646 \u0628\u064A\u0634\u062A\u063A\u0644 \u0628\u0633 \u0627\u0644\u0645\u0634\u0627\u0647\u062F\u0629 \u0648\u0627\u0644\u0625\u062D\u0635\u0627\u0626\u064A\u0627\u062A", "Badges unlock automatically when students hit their milestone \u2014 admin view shows counts")}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {badges.map(function(b) {
    var Icon = BADGE_ICONS[b.icon || "Award"] || Award;
    var rc = b.rarity === "legendary" ? { cls: "game-card-legendary text-amber-500", label: "\u0623\u0633\u0637\u0648\u0631\u064A\u0629" } : b.rarity === "rare" ? { cls: "game-card-rare text-violet-500", label: "\u0646\u0627\u062F\u0631\u0629" } : { cls: "game-card-common text-slate-400", label: "\u0639\u0627\u062F\u064A\u0629" };
    var count = badgeCounts[b.code] || 0;
    return <div key={b.code} className={"flex items-center gap-3 rounded-xl border p-3 " + rc.cls}>
                      <Icon className="h-7 w-7 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-black">{b.name} <span className="text-[9px] opacity-60">({rc.label})</span></div>
                        <div className="text-[10px] text-muted-foreground truncate">{b.description}</div>
                      </div>
                      <Badge variant="outline" className="shrink-0 tabular-nums">{count} {T("\u0637\u0627\u0644\u0628", "students")}</Badge>
                    </div>;
  })}
              </div>
            </CardContent>
          </Card>

          {
    /* إحصائيات التفصيلية */
  }
          <Card>
            <CardContent className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-black flex items-center gap-2"><Trophy className="h-5 w-5 text-amber-500" />{T("\u0625\u062D\u0635\u0627\u0626\u064A\u0627\u062A \u0627\u0644\u0623\u0644\u0639\u0627\u0628", "Gaming stats")}</div>
                <Button size="sm" variant="outline" className="min-h-[40px]" onClick={loadAll}><RefreshCw className="h-3.5 w-3.5" />{T("\u062A\u062D\u062F\u064A\u062B", "Refresh")}</Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                {[
    { label: T("\u0643\u0633\u0628 \u0645\u0631\u0627\u0647\u0646\u0627\u062A", "Bets won"), value: stats.betWins, cls: "text-emerald-500" },
    { label: T("\u062E\u0633\u0627\u0626\u0631 \u0645\u0631\u0627\u0647\u0646\u0627\u062A", "Bets lost"), value: stats.betLosses, cls: "text-rose-500" },
    { label: T("\u0645\u0641\u062A\u0648\u062D\u0629 \u062D\u0627\u0644\u064A\u064B\u0627", "Currently open"), value: stats.openBets, cls: "text-amber-500" },
    { label: T("XP \u0645\u0635\u0631\u0648\u0641 \u0643\u0644\u064A\u064B\u0627", "Total XP issued"), value: stats.totalXpIssued, cls: "text-primary" }
  ].map(function(s, i) {
    return <div key={i} className="rounded-xl border p-3">
                      <div className={"text-2xl font-black tabular-nums " + s.cls}>{s.value.toLocaleString("en-US")}</div>
                      <div className="text-[10px] text-muted-foreground">{s.label}</div>
                    </div>;
  })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>;
}
