"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Crown,
  FileText,
  GraduationCap,
  Lightbulb,
  Loader2,
  Medal,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  Zap
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DailyInfoAdmin } from "./DailyInfoAdmin";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { GRADES } from "@/stores/app-store";
/* (و148) تحدي الـ XP في منصة مستر شريف السيد بس — ماث جينيس وذكولا من غيره */
import { isXpChallengePlatform } from "@/lib/xp-challenge-platform";
const LETTERS = ["\u0623", "\u0628", "\u062C", "\u062F"];
const MEDALS = ["\u{1F947}", "\u{1F948}", "\u{1F949}"];
const DIFFICULTIES = [
  { value: "easy", label: "\u0633\u0647\u0644" },
  { value: "normal", label: "\u0639\u0627\u062F\u064A" },
  { value: "hard", label: "\u0635\u0639\u0628" }
];
function diffLabel(d) {
  for (let i = 0; i < DIFFICULTIES.length; i++) {
    if (DIFFICULTIES[i].value === d) return DIFFICULTIES[i].label;
  }
  return "\u0639\u0627\u062F\u064A";
}
const CONDITION_LABELS = {
  streak_days: "\u0623\u064A\u0627\u0645 \u0633\u062A\u0631\u064A\u0643 \u0645\u062A\u062A\u0627\u0644\u064A\u0629 \u2265",
  accuracy: "\u062F\u0642\u0629 \u0627\u0644\u062A\u062D\u062F\u064A % \u2265 (\u0639\u0644\u0649 15 \u0645\u062D\u0627\u0648\u0644\u0629+)",
  homework_speed: "\u062A\u0633\u0644\u064A\u0645 \u0648\u0627\u062C\u0628 \u0628\u062F\u0631\u062C\u0629 70%+ \u062E\u0644\u0627\u0644 \u0623\u0648\u0644 (\u0633\u0627\u0639\u0629)",
  xp_total: "\u0645\u062C\u0645\u0648\u0639 XP \u2265",
  challenge_days: "\u0623\u064A\u0627\u0645 \u062A\u062D\u062F\u064A \u0645\u0643\u062A\u0645\u0644\u0629 \u2265",
  // (ر25) شارات تحدي XP اليومي — أيام كاملة 10/10 في كويز الـ 10 أسئلة
  xp_perfect_days: "\u0623\u064A\u0627\u0645 \u0643\u0627\u0645\u0644\u0629 10/10 \u0641\u064A \u062A\u062D\u062F\u064A XP \u0627\u0644\u064A\u0648\u0645\u064A \u2265",
  /* (ر23) شارة من المتجر — الطالب يشتريها بالـ XP والقيمة هنا هي السعر */
  purchase: "\u0634\u0627\u0631\u0629 \u0645\u062A\u062C\u0631 \u2014 \u0633\u0639\u0631\u0647\u0627 \u0628\u0627\u0644\u0640 XP ="
};
function condLabel(t) {
  return CONDITION_LABELS[t] || t;
}
var AR_MONTHS = ["\u064A\u0646\u0627\u064A\u0631", "\u0641\u0628\u0631\u0627\u064A\u0631", "\u0645\u0627\u0631\u0633", "\u0623\u0628\u0631\u064A\u0644", "\u0645\u0627\u064A\u0648", "\u064A\u0648\u0646\u064A\u0648", "\u064A\u0648\u0644\u064A\u0648", "\u0623\u063A\u0633\u0637\u0633", "\u0633\u0628\u062A\u0645\u0628\u0631", "\u0623\u0643\u062A\u0648\u0628\u0631", "\u0646\u0648\u0641\u0645\u0628\u0631", "\u062F\u064A\u0633\u0645\u0628\u0631"];
function fmtDayDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ""));
  if (!m) return String(v || "");
  return String(parseInt(m[3], 10)) + " " + AR_MONTHS[parseInt(m[2], 10) - 1] + " " + m[1];
}
const RARITIES = [
  { value: "common", label: "\u0639\u0627\u062F\u064A\u0629", cls: "bg-slate-500/15 text-slate-600 dark:text-slate-300" },
  { value: "rare", label: "\u0646\u0627\u062F\u0631\u0629", cls: "bg-violet-500/15 text-violet-600 dark:text-violet-300" },
  { value: "legendary", label: "\u0623\u0633\u0637\u0648\u0631\u064A\u0629", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" }
];
function rarityMeta(r) {
  for (let i = 0; i < RARITIES.length; i++) {
    if (RARITIES[i].value === r) return { label: RARITIES[i].label, cls: RARITIES[i].cls };
  }
  return { label: "\u0639\u0627\u062F\u064A\u0629", cls: RARITIES[0].cls };
}
export function GamifyPanel({ adminId = "" }) {
  const adminQAppend = function(path) {
    return path + (path.indexOf("?") >= 0 ? "&" : "?") + "adminId=" + encodeURIComponent(adminId);
  };
  /* (و148) تاب تحدي الـXP بيظهر في منصة مستر شريف السيد بس */
  const [xpPlat, setXpPlat] = useState(false);
  useEffect(function() {
    setXpPlat(isXpChallengePlatform());
  }, []);
  const [tab, setTab] = useState("series");
  const [series, setSeries] = useState([]);
  const [defaultPrize, setDefaultPrize] = useState("");
  const [loading, setLoading] = useState(true);
  const [badges, setBadges] = useState([]);
  const [badgeConditions, setBadgeConditions] = useState([]);
  const [badgesLoading, setBadgesLoading] = useState(true);
  const [academic, setAcademic] = useState([]);
  const [xpRows, setXpRows] = useState([]);
  const [boardLoading, setBoardLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [cTitle, setCTitle] = useState("");
  const [cGrade, setCGrade] = useState("");
  const [cDays, setCDays] = useState("10");
  const [cPrize, setCPrize] = useState("");
  const [editingId, setEditingId] = useState("");
  const [eTitle, setETitle] = useState("");
  const [eGrade, setEGrade] = useState("");
  const [eDays, setEDays] = useState(10);
  const [ePrize, setEPrize] = useState("");
  const [eDayDates, setEDayDates] = useState({});
  const [questions, setQuestions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deleteFor, setDeleteFor] = useState(null);
  const [xpDrafts, setXpDrafts] = useState({});
  const [rowDeleteIdx, setRowDeleteIdx] = useState(-1);
  const [qDialogOpen, setQDialogOpen] = useState(false);
  const [qEditIdx, setQEditIdx] = useState(-1);
  const [qText, setQText] = useState("");
  const [qOpts, setQOpts] = useState(["", "", "", ""]);
  const [qCorrect, setQCorrect] = useState(0);
  const [qCorrectText, setQCorrectText] = useState("");
  const [qXp, setQXp] = useState("20");
  const [qDay, setQDay] = useState("1");
  const [qDiff, setQDiff] = useState("normal");
  const fileRef = useRef(null);
  const [pickedFile, setPickedFile] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [badgeBusy, setBadgeBusy] = useState("");
  const [badgeDialogOpen, setBadgeDialogOpen] = useState(false);
  const [bEditId, setBEditId] = useState("");
  const [bName, setBName] = useState("");
  const [bDesc, setBDesc] = useState("");
  const [bIcon, setBIcon] = useState("\u{1F3C5}");
  const [bRarity, setBRarity] = useState("common");
  const [bCond, setBCond] = useState("streak_days");
  const [bThreshold, setBThreshold] = useState("3");
  const [bSort, setBSort] = useState("99");
  const [bActive, setBActive] = useState(true);
  const [badgeSaving, setBadgeSaving] = useState(false);
  const [badgeDeleteFor, setBadgeDeleteFor] = useState(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [nagGrade, setNagGrade] = useState("");
  const [nagMsg, setNagMsg] = useState("");
  const [nagBusy, setNagBusy] = useState(false);
  const [xpCh, setXpCh] = useState(null);
  const [xpChTop, setXpChTop] = useState([]);
  const [xpChCount, setXpChCount] = useState(0);
  const [xpChLoading, setXpChLoading] = useState(true);
  const [xpChBusy, setXpChBusy] = useState("");
  const [xTitle, setXTitle] = useState("\u062A\u062D\u062F\u064A \u0646\u0642\u0627\u0637 \u0627\u0644\u0640XP");
  const [xPrize, setXPrize] = useState("200");
  const [xTarget, setXTarget] = useState("500");
  const [xEnds, setXEnds] = useState("");
  const [xActive, setXActive] = useState(true);
  const [crownConfirmOpen, setCrownConfirmOpen] = useState(false);
  const load = useCallback(async function() {
    try {
      const res = await fetch(adminQAppend("/api/gamify/admin/series"));
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && Array.isArray(data.series)) {
        setSeries(data.series);
        setDefaultPrize(String(data.defaultPrize || ""));
      } else {
        toast.error(String(data && data.error || "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0633\u0644\u0627\u0633\u0644"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    }
    setLoading(false);
  }, []);
  const loadBadges = useCallback(async function() {
    try {
      const res = await fetch(adminQAppend("/api/gamify/admin/badges"));
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && Array.isArray(data.badges)) {
        setBadges(data.badges);
        setBadgeConditions(Array.isArray(data.conditions) ? data.conditions : []);
      } else {
        toast.error(String(data && data.error || "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0634\u0627\u0631\u0627\u062A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    }
    setBadgesLoading(false);
  }, []);
  const loadBoard = useCallback(async function() {
    try {
      const res = await fetch(adminQAppend("/api/gamify/admin/reset-leaderboard"));
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data) {
        setAcademic(Array.isArray(data.academic) ? data.academic : []);
        setXpRows(Array.isArray(data.xp) ? data.xp : []);
      } else {
        toast.error(String(data && data.error || "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0644\u0648\u062D\u0629"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    }
    setBoardLoading(false);
  }, []);
  const loadXpCh = useCallback(async function() {
    try {
      const res = await fetch(adminQAppend("/api/gamify/admin/xp-challenge"));
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.challenge) {
        setXpCh(data.challenge);
        setXpChTop(Array.isArray(data.top) ? data.top : []);
        setXpChCount(Number(data.participants) || 0);
        setXTitle(String(data.challenge.title || "\u062A\u062D\u062F\u064A \u0646\u0642\u0627\u0637 \u0627\u0644\u0640XP"));
        setXPrize(String(Number(data.challenge.prize) || 200));
        setXTarget(String(Number(data.challenge.targetXp) || 0));
        setXEnds(String(data.challenge.endsAt || ""));
        setXActive(!!data.challenge.active);
      } else {
        toast.error(String(data && data.error || "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u062A\u062D\u062F\u064A \u0627\u0644\u0640XP"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    }
    setXpChLoading(false);
  }, []);
  useEffect(function() {
    const kick = setTimeout(function() {
      load();
      loadBadges();
      loadBoard();
      loadXpCh();
    }, 0);
    return function() {
      clearTimeout(kick);
    };
  }, [load, loadBadges, loadBoard, loadXpCh]);
  const refreshAll = async function() {
    setRefreshing(true);
    await Promise.all([load(), loadBadges(), loadBoard(), loadXpCh()]);
    setRefreshing(false);
    toast.success("\u0627\u062A\u062D\u062F\u062B\u062A \u0643\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u2705");
  };
  const saveXpCh = async function() {
    const prizeNum = Number(xPrize) || 0;
    if (prizeNum <= 0) {
      toast.error("\u0627\u0643\u062A\u0628 \u062C\u0627\u064A\u0632\u0629 \u0635\u062D\u064A\u062D\u0629 \u2014 \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A 200 \u062C\u0646\u064A\u0647 \u{1F4B0}");
      return;
    }
    setXpChBusy("save");
    try {
      const res = await fetch(adminQAppend("/api/gamify/admin/xp-challenge"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId,
          action: "update",
          title: xTitle,
          prize: prizeNum,
          targetXp: Number(xTarget) || 0,
          endsAt: xEnds,
          active: xActive
        })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success("\u0627\u062A\u062D\u0641\u0638 \u062A\u062D\u062F\u064A \u0627\u0644\u0640XP \u2014 \u0627\u0644\u062C\u0627\u064A\u0632\u0629 " + prizeNum + " \u062C\u0646\u064A\u0647 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u2705");
        await loadXpCh();
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u0627\u0644\u062D\u0641\u0638 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setXpChBusy("");
    }
  };
  const announceXpCh = async function() {
    setXpChBusy("announce");
    try {
      const res = await fetch(adminQAppend("/api/gamify/admin/xp-challenge"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, action: "announce" })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success("\u0627\u062A\u0628\u0639\u062A \u0625\u0634\u0639\u0627\u0631 \u062A\u062D\u062F\u064A \u0627\u0644\u0640XP \u0644\u0643\u0644 \u0627\u0644\u0637\u0644\u0627\u0628 \u{1F4E3}");
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u0627\u0644\u0625\u0639\u0644\u0627\u0646 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setXpChBusy("");
    }
  };
  const crownXpCh = async function() {
    setCrownConfirmOpen(false);
    setXpChBusy("crown");
    try {
      const res = await fetch(adminQAppend("/api/gamify/admin/xp-challenge"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, action: "crown" })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success("\u0627\u062A\u0639\u0644\u0646 \u0641\u0627\u064A\u0632 \u062A\u062D\u062F\u064A \u0627\u0644\u0640XP: \xAB" + String(data.winner && data.winner.name || "") + "\xBB \u{1F3C6}");
        await loadXpCh();
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u0625\u0639\u0644\u0627\u0646 \u0627\u0644\u0641\u0627\u064A\u0632 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setXpChBusy("");
    }
  };
  const dayOptions = useMemo(function() {
    const set = /* @__PURE__ */ new Set([7, 10, 14, eDays]);
    return Array.from(set).sort(function(a, b) {
      return a - b;
    });
  }, [eDays]);
  const gradeOptions = useMemo(function() {
    const arr = GRADES.slice();
    if (eGrade && arr.indexOf(eGrade) < 0) arr.unshift(eGrade);
    return arr;
  }, [eGrade]);
  const dayItems = useMemo(function() {
    const out = [];
    for (let i = 1; i <= Math.max(1, eDays); i++) out.push(i);
    return out;
  }, [eDays]);
  const dayGroups = useMemo(function() {
    const map = /* @__PURE__ */ new Map();
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const d = Math.max(1, Number(q.dayNumber) || 1);
      const arr = map.get(d) || [];
      arr.push({ idx: i, q });
      map.set(d, arr);
    }
    return Array.from(map.keys()).sort(function(a, b) {
      return a - b;
    }).map(function(d) {
      return { day: d, items: map.get(d) };
    });
  }, [questions]);
  const maxDay = useMemo(function() {
    let mx = 0;
    for (let i = 0; i < questions.length; i++) mx = Math.max(mx, Number(questions[i].dayNumber) || 1);
    return mx;
  }, [questions]);
  const openCreate = function() {
    setShowCreate(true);
    setEditingId("");
    setCTitle("");
    setCGrade("");
    setCDays("10");
    setCPrize(defaultPrize);
  };
  const create = async function() {
    const title = cTitle.trim();
    if (!title || !cGrade) {
      toast.error("\u0627\u0643\u062A\u0628 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0633\u0644\u0633\u0644\u0629 \u0648\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0635\u0641");
      return;
    }
    setBusy("create");
    try {
      const res = await fetch("/api/gamify/admin/series", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, grade: cGrade, title, totalDays: Number(cDays) || 10, prize: cPrize.trim() || defaultPrize })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success("\u0627\u062A\u0639\u0645\u0644\u062A \u0627\u0644\u0633\u0644\u0633\u0644\u0629 \u2014 \u0636\u064A\u0641 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u062F\u0644\u0648\u0642\u062A\u064A \u{1F3AF}");
        setShowCreate(false);
        setEditingId(String(data.id || ""));
        setETitle(title);
        setEGrade(cGrade);
        setEDays(Number(cDays) || 10);
        setEPrize(cPrize.trim() || defaultPrize);
        setQuestions([]);
        setXpDrafts({});
        await load();
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0633\u0644\u0633\u0644\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setBusy("");
    }
  };
  const seriesAction = async function(id, action, msg) {
    setBusy(action + ":" + id);
    try {
      const res = await fetch("/api/gamify/admin/series", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, id, action })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        if (action === "delete" && editingId === id) closeEditor();
        toast.success(msg);
        await load();
        return true;
      }
      toast.error(String(data && data.error || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      return false;
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
      return false;
    } finally {
      setBusy("");
    }
  };
  const togglePublish = function(s) {
    if (s.active) seriesAction(s.id, "unpublish", "\u0627\u062A\u0648\u0642\u0641\u062A \u0627\u0644\u0633\u0644\u0633\u0644\u0629 \u2014 \u0645\u0634 \u0638\u0627\u0647\u0631\u0629 \u0644\u0644\u0637\u0644\u0627\u0628 \u270B");
    else seriesAction(s.id, "publish", "\u0627\u0646\u0634\u0631\u062A \u0627\u0644\u0633\u0644\u0633\u0644\u0629! \u0627\u0644\u0637\u0644\u0627\u0628 \u0648\u0635\u0644\u0647\u0645 \u0625\u0634\u0639\u0627\u0631 \u{1F3AF}");
  };
  const deleteSeries = async function() {
    if (!deleteFor) return;
    const target = deleteFor;
    setDeleteFor(null);
    await seriesAction(target.id, "delete", "\u0627\u0644\u0633\u0644\u0633\u0644\u0629 \u0627\u062A\u0645\u0633\u062D\u062A \u0628\u0643\u0644 \u0623\u0633\u0626\u0644\u062A\u0647\u0627 \u{1F5D1}\uFE0F");
  };
  const openEditor = function(s) {
    setShowCreate(false);
    setEditingId(s.id);
    setETitle(s.title);
    setEGrade(s.grade || "");
    setEDays(Number(s.totalDays) || 10);
    setEPrize(s.prize || "");
    const dd = {};
    const raw = s.dayDates || {};
    Object.keys(raw).forEach(function(k) {
      const n = parseInt(k, 10);
      const v = String(raw[k] || "");
      if (isFinite(n) && n >= 1 && /^\d{4}-\d{2}-\d{2}$/.test(v)) dd[n] = v;
    });
    setEDayDates(dd);
    setQuestions((s.questions || []).map(function(q) {
      return {
        id: q.id,
        dayNumber: Math.max(1, Number(q.dayNumber) || 1),
        text: String(q.text || ""),
        options: Array.isArray(q.options) ? q.options.slice() : [],
        correctIndex: Number(q.correctIndex),
        correctText: String(q.correctText || ""),
        xpReward: Number(q.xpReward) || 20,
        difficulty: String(q.difficulty || "normal")
      };
    }));
    setXpDrafts({});
  };
  const closeEditor = function() {
    setEditingId("");
    setQuestions([]);
    setXpDrafts({});
    setEDayDates({});
  };
  const save = async function() {
    if (!editingId) return;
    if (!eTitle.trim() || !eGrade) {
      toast.error("\u0627\u0643\u062A\u0628 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0633\u0644\u0633\u0644\u0629 \u0648\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0635\u0641");
      return;
    }
    const clean = questions.filter(function(q) {
      return q.text.trim() !== "";
    }).map(function(q) {
      const filled = [];
      let correct = 0;
      const raw = (q.options || []).slice(0, 4);
      for (let i = 0; i < raw.length; i++) {
        if (!String(raw[i] || "").trim()) continue;
        if (i === q.correctIndex) correct = filled.length;
        filled.push(String(raw[i]));
      }
      const base = {
        dayNumber: Math.max(1, Number(q.dayNumber) || 1),
        text: q.text.trim(),
        xpReward: Math.max(5, Math.round(Number(q.xpReward) || 20)),
        difficulty: q.difficulty || "normal"
      };
      if (filled.length >= 2) {
        return Object.assign({}, base, { options: filled, correctIndex: correct, correctText: "" });
      }
      return Object.assign({}, base, { options: [], correctIndex: -1, correctText: String(q.correctText || "").trim() });
    });
    setSaving(true);
    try {
      const res = await fetch("/api/gamify/admin/series", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        /* (ت1) dayDates — أيام المستر اللي حددها بإيده بتتحفظ مع السلسلة */
        body: JSON.stringify({ adminId, id: editingId, title: eTitle.trim(), grade: eGrade, totalDays: eDays, prize: ePrize.trim(), dayDates: eDayDates, questions: clean })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        const ddCount = Object.keys(eDayDates).length;
        toast.success("\u0627\u062A\u062D\u0641\u0638\u062A " + clean.length + " \u0633\u0624\u0627\u0644 \u0639\u0644\u0649 " + eDays + " \u0623\u064A\u0627\u0645" + (ddCount > 0 ? " + \u062C\u062F\u0648\u0644\u0629 " + ddCount + " \u064A\u0648\u0645 \u0628\u0625\u064A\u062F\u0643 \u2705" : "") + " \u2705");
        await load();
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u0627\u0644\u062D\u0641\u0638 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setSaving(false);
    }
  };
  const setXpDraft = function(idx, v) {
    setXpDrafts(function(prev) {
      const next = Object.assign({}, prev);
      next[idx] = v;
      return next;
    });
  };
  const commitXp = function(idx) {
    const raw = xpDrafts[idx];
    if (raw === void 0) return;
    const n = Math.max(5, Math.round(Number(raw) || 20));
    setQuestions(function(prev) {
      return prev.map(function(x, i) {
        return i === idx ? Object.assign({}, x, { xpReward: n }) : x;
      });
    });
    setXpDrafts(function(prev) {
      const next = Object.assign({}, prev);
      delete next[idx];
      return next;
    });
  };
  const setDayAt = function(idx, v) {
    const d = Math.max(1, Number(v) || 1);
    setQuestions(function(prev) {
      return prev.map(function(x, i) {
        return i === idx ? Object.assign({}, x, { dayNumber: d }) : x;
      });
    });
  };
  const removeQuestionAt = function() {
    if (rowDeleteIdx < 0) return;
    const idx = rowDeleteIdx;
    setRowDeleteIdx(-1);
    setQuestions(function(prev) {
      return prev.filter(function(_, i) {
        return i !== idx;
      });
    });
    setXpDrafts({});
  };
  const openQDialogNew = function() {
    setQEditIdx(-1);
    setQText("");
    setQOpts(["", "", "", ""]);
    setQCorrect(0);
    setQCorrectText("");
    setQXp("20");
    setQDay("1");
    setQDiff("normal");
    setQDialogOpen(true);
  };
  const openQDialogEdit = function(idx) {
    const q = questions[idx];
    if (!q) return;
    setQEditIdx(idx);
    setQText(q.text);
    const opts = ["", "", "", ""];
    for (let i = 0; i < Math.min(4, (q.options || []).length); i++) opts[i] = String(q.options[i] || "");
    setQOpts(opts);
    setQCorrect(q.correctIndex >= 0 && q.correctIndex <= 3 ? q.correctIndex : 0);
    setQCorrectText(q.correctText || "");
    setQXp(String(q.xpReward || 20));
    setQDay(String(Math.max(1, q.dayNumber) || 1));
    setQDiff(q.difficulty || "normal");
    setQDialogOpen(true);
  };
  const applyQuestion = function(q) {
    if (qEditIdx >= 0) {
      setQuestions(function(prev) {
        return prev.map(function(x, i) {
          return i === qEditIdx ? q : x;
        });
      });
    } else {
      setQuestions(function(prev) {
        return prev.concat([q]);
      });
    }
    setQDialogOpen(false);
  };
  const saveQuestion = function() {
    if (!qText.trim()) {
      toast.error("\u0627\u0643\u062A\u0628 \u0646\u0635 \u0627\u0644\u0633\u0624\u0627\u0644");
      return;
    }
    const dayNum = Math.max(1, Number(qDay) || 1);
    const xp = Math.max(5, Math.round(Number(qXp) || 20));
    const filled = qOpts.map(function(o) {
      return o.trim();
    });
    const filledCount = filled.filter(function(o) {
      return o;
    }).length;
    if (filledCount >= 2) {
      if (!filled[qCorrect]) {
        toast.error("\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D \u0645\u0646 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A \u0627\u0644\u0645\u0643\u062A\u0648\u0628\u0629");
        return;
      }
      const payloadOpts = [];
      let payloadCorrect = 0;
      for (let i = 0; i < filled.length; i++) {
        if (!filled[i]) continue;
        if (i === qCorrect) payloadCorrect = payloadOpts.length;
        payloadOpts.push(filled[i]);
      }
      applyQuestion({ dayNumber: dayNum, text: qText.trim(), options: payloadOpts, correctIndex: payloadCorrect, correctText: "", xpReward: xp, difficulty: qDiff });
    } else {
      if (!qCorrectText.trim()) {
        toast.error("\u0644\u0648 \u0645\u0641\u064A\u0634 \u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A \u2014 \u0627\u0643\u062A\u0628 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0635\u064A\u0629 \u0627\u0644\u0635\u062D");
        return;
      }
      applyQuestion({ dayNumber: dayNum, text: qText.trim(), options: [], correctIndex: -1, correctText: qCorrectText.trim(), xpReward: xp, difficulty: qDiff });
    }
  };
  const pickFile = function(f) {
    if (!f) return;
    const name = (f.name || "").toLowerCase();
    if (name.indexOf(".pdf") < 0 && name.indexOf(".png") < 0 && name.indexOf(".jpg") < 0 && name.indexOf(".jpeg") < 0 && name.indexOf(".webp") < 0) {
      toast.error("\u0644\u0627\u0632\u0645 PDF \u0623\u0648 \u0635\u0648\u0631\u0629 (PNG/JPG/WEBP)");
      return;
    }
    setPickedFile(f);
  };
  const extractFromFile = async function() {
    if (!pickedFile) return;
    if (!eGrade) {
      toast.error("\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0635\u0641 \u0627\u0644\u0623\u0648\u0644 \u2014 \u0627\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0628\u064A\u0633\u062A\u062E\u062F\u0645\u0647 \u0644\u0641\u0647\u0645 \u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0623\u0633\u0626\u0644\u0629");
      return;
    }
    setExtracting(true);
    try {
      const fd = new FormData();
      fd.append("file", pickedFile);
      fd.append("type", "daily");
      fd.append("grade", eGrade);
      const res = await fetch("/api/ai/extract-questions", { method: "POST", body: fd });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.success && data.extracted && Array.isArray(data.extracted.questions)) {
        const exQs = data.extracted.questions.map(function(q) {
          return {
            dayNumber: 1,
            text: String(q && q.question || ""),
            options: Array.isArray(q && q.options) ? q.options.slice(0, 4).map(function(o) {
              return String(o);
            }) : [],
            correctIndex: Math.max(0, Math.min(3, Number(q && q.correct) || 0)),
            correctText: "",
            xpReward: 20,
            difficulty: "normal"
          };
        }).filter(function(q) {
          return q.text.trim() !== "";
        });
        if (exQs.length === 0) {
          toast.error("\u0627\u0644\u0640 AI \u0645\u0627\u0642\u062F\u0631\u0634 \u064A\u0633\u062A\u062E\u0631\u062C \u0623\u0633\u0626\u0644\u0629 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641 \u2014 \u062C\u0631\u0628 \u0645\u0644\u0641 \u0623\u0648\u0636\u062D");
        } else {
          setQuestions(function(prev) {
            return prev.concat(exQs);
          });
          toast.success("\u0627\u062A\u0633\u062A\u062E\u0631\u062C " + exQs.length + " \u0633\u0624\u0627\u0644 \u2014 \u0648\u0632\u0651\u0639\u0647\u0645 \u0639\u0644\u0649 \u0627\u0644\u0623\u064A\u0627\u0645 \u062F\u0644\u0648\u0642\u062A\u064A \u2728");
          setPickedFile(null);
          if (fileRef.current) fileRef.current.value = "";
        }
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u0627\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C \u2014 \u062C\u0631\u0628 \u0645\u0644\u0641 \u0623\u0648\u0636\u062D"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0623\u0648 \u0627\u0644\u0645\u0644\u0641 \u0643\u0628\u064A\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setExtracting(false);
    }
  };
  const openBadgeDialogNew = function() {
    setBEditId("");
    setBName("");
    setBDesc("");
    setBIcon("\u{1F3C5}");
    setBRarity("common");
    setBCond("streak_days");
    setBThreshold("3");
    setBSort("99");
    setBActive(true);
    setBadgeDialogOpen(true);
  };
  const openBadgeDialogEdit = function(b) {
    setBEditId(b.id);
    setBName(b.name);
    setBDesc(b.desc);
    setBIcon(b.icon || "\u{1F3C5}");
    setBRarity(b.rarity || "common");
    setBCond(b.conditionType || "streak_days");
    setBThreshold(String(b.threshold || 1));
    setBSort(String(b.sort || 99));
    setBActive(!!b.active);
    setBadgeDialogOpen(true);
  };
  const saveBadge = async function() {
    if (!bName.trim()) {
      toast.error("\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0644\u0634\u0627\u0631\u0629");
      return;
    }
    if (!bIcon.trim()) {
      toast.error("\u0627\u062E\u062A\u0627\u0631 \u0625\u064A\u0645\u0648\u062C\u064A \u0644\u0644\u0634\u0627\u0631\u0629 \u2014 \u062D\u0631\u0641 \u0648\u0627\u062D\u062F \u0643\u0641\u0627\u064A\u0629");
      return;
    }
    setBadgeSaving(true);
    try {
      const payload = {
        name: bName.trim(),
        desc: bDesc.trim(),
        icon: bIcon.trim().slice(0, 8),
        rarity: bRarity,
        conditionType: bCond,
        threshold: Math.max(1, Number(bThreshold) || 1),
        active: bActive,
        sort: Math.round(Number(bSort) || 99)
      };
      if (bEditId) payload.id = bEditId;
      payload.adminId = adminId;
      const res = await fetch("/api/gamify/admin/badges", {
        method: bEditId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success(bEditId ? "\u0627\u0644\u0634\u0627\u0631\u0629 \u0627\u062A\u062D\u0641\u0638\u062A \u2705" : "\u0627\u0644\u0634\u0627\u0631\u0629 \u0627\u062A\u0636\u0627\u0641\u062A \u2705");
        setBadgeDialogOpen(false);
        await loadBadges();
      } else {
        toast.error(String(data && data.error || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setBadgeSaving(false);
    }
  };
  const toggleBadgeActive = async function(b) {
    setBadgeBusy("toggle:" + b.id);
    try {
      const res = await fetch("/api/gamify/admin/badges", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, id: b.id, name: b.name, desc: b.desc, icon: b.icon, rarity: b.rarity, conditionType: b.conditionType, threshold: b.threshold, active: !b.active, sort: b.sort })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success(!b.active ? "\u0627\u0644\u0634\u0627\u0631\u0629 \u0628\u0642\u062A \u0645\u0641\u0639\u0651\u0644\u0629 \u2705" : "\u0627\u0644\u0634\u0627\u0631\u0629 \u0627\u062A\u0648\u0642\u0641\u062A \u2014 \u0645\u0634 \u0647\u062A\u062A\u0645\u0646\u062D \u0644\u062D\u062F");
        await loadBadges();
      } else {
        toast.error(String(data && data.error || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setBadgeBusy("");
    }
  };
  const deleteBadge = async function() {
    if (!badgeDeleteFor) return;
    const target = badgeDeleteFor;
    setBadgeDeleteFor(null);
    setBadgeBusy("del:" + target.id);
    try {
      const res = await fetch(adminQAppend("/api/gamify/admin/badges?id=" + encodeURIComponent(target.id)), { method: "DELETE" });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success("\u0627\u0644\u0634\u0627\u0631\u0629 \u0627\u062A\u0645\u0633\u062D\u062A \u2014 \u0648\u0627\u062A\u0634\u0627\u0644\u062A \u0645\u0646 \u0643\u0644 \u0627\u0644\u0637\u0644\u0627\u0628 \u{1F5D1}\uFE0F");
        await loadBadges();
      } else {
        toast.error(String(data && data.error || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setBadgeBusy("");
    }
  };
  const resetBoard = async function() {
    setResetConfirmOpen(false);
    setResetBusy(true);
    try {
      const res = await fetch("/api/gamify/admin/reset-leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success("\u0627\u062A\u0635\u0641\u0651\u0631\u062A \u0627\u0644\u0644\u0648\u062D\u0629 \u2014 \u0627\u062A\u062E\u0641\u0649 " + String(data.frozen || 0) + " \u0635\u0641 \u0646\u0642\u0627\u0637 \u0642\u062F\u064A\u0645\u0629 \u{1F9F9}");
        setBoardLoading(true);
        await loadBoard();
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u0627\u0644\u062A\u0635\u0641\u064A\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setResetBusy(false);
    }
  };
  const sendNag = async function() {
    setNagBusy(true);
    try {
      const res = await fetch("/api/gamify/admin/nag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, grade: nagGrade.trim() || void 0, message: nagMsg.trim() || void 0 })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success("\u0627\u062A\u0628\u0639\u062A \u0644\u0640 " + String(data.notified || 0) + " \u0637\u0627\u0644\u0628 \u26A1");
        setNagMsg("");
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u062A\u0646\u0628\u064A\u0647 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setNagBusy(false);
    }
  };
  return <div className="space-y-4">
      {
    /* هيدر البانل */
  }
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="shrink-0 h-9 w-9 rounded-xl bg-amber-500/10 flex items-center justify-center">
            <Crown className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-bold">الجوائز والتحدي</h3>
            <p className="text-xs text-muted-foreground">تحدي يومي بـ XP + شارات + لوحة ترتيب — التحكم الكامل من هنا</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={refreshAll} disabled={refreshing} className="gap-1.5">
          {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          تحديث
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1">
          <TabsTrigger value="series" className="text-xs sm:text-sm gap-1 text-amber-600 dark:text-amber-400"><Zap className="h-4 w-4" />التحدي اليومي</TabsTrigger>
          {xpPlat && <TabsTrigger value="xp-challenge" className="text-xs sm:text-sm gap-1 text-amber-600 dark:text-amber-400"><Crown className="h-4 w-4" />تحدي الـXP</TabsTrigger>}
          <TabsTrigger value="daily-info" className="text-xs sm:text-sm gap-1 text-sky-600 dark:text-sky-400"><Lightbulb className="h-4 w-4" />معلومة اليوم</TabsTrigger>
          <TabsTrigger value="badges" className="text-xs sm:text-sm gap-1 text-amber-600 dark:text-amber-400"><Medal className="h-4 w-4" />الشارات</TabsTrigger>
          <TabsTrigger value="board" className="text-xs sm:text-sm gap-1 text-amber-600 dark:text-amber-400"><Trophy className="h-4 w-4" />لوحة الترتيب</TabsTrigger>
        </TabsList>

        {
    /* ============ تاب 1: التحدي اليومي ============ */
  }
        <TabsContent value="series" className="space-y-4">
          {!showCreate && !editingId ? <Button onClick={openCreate} className="w-full bg-amber-600 text-white hover:bg-amber-700 sm:w-auto gap-1.5"><Plus className="h-4 w-4" />سلسلة جديدة</Button> : null}

          {
    /* ===== فورم إنشاء سلسلة ===== */
  }
          {showCreate ? <Card className="border-amber-300/70 dark:border-amber-700/70">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><Plus className="h-5 w-5 text-amber-600" />سلسلة تحدي جديدة</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">عنوان السلسلة</label>
                    <Input value={cTitle} onChange={function(e) {
    setCTitle(e.target.value);
  }} placeholder="مثال: تحدي الجبر — سبتمبر" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">الصف</label>
                    <Select value={cGrade} onValueChange={setCGrade}>
                      <SelectTrigger className="w-full"><SelectValue placeholder="اختار الصف" /></SelectTrigger>
                      <SelectContent>
                        {GRADES.map(function(g) {
    return <SelectItem key={g} value={g}>{g}</SelectItem>;
  })}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">عدد الأيام</label>
                    <Select value={cDays} onValueChange={setCDays}>
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["7", "10", "14"].map(function(d) {
    return <SelectItem key={d} value={d}>{d} أيام</SelectItem>;
  })}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium">نص الجايزة (بيظهر للطالب)</label>
                    <Textarea rows={3} value={cPrize} onChange={function(e) {
    setCPrize(e.target.value);
  }} placeholder="نص الجايزة…" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={create} disabled={busy === "create"} className="bg-amber-600 text-white hover:bg-amber-700 gap-1.5">
                    {busy === "create" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    أنشئ السلسلة
                  </Button>
                  <Button variant="ghost" onClick={function() {
    setShowCreate(false);
  }}>إلغاء</Button>
                </div>
                <p className="text-[11px] text-muted-foreground">بعد الإنشاء المحرر هيفتح على طول عشان تضيف الأسئلة وتوزعها على الأيام.</p>
              </CardContent>
            </Card> : null}

          {
    /* ===== محرر السلسلة ===== */
  }
          {editingId ? <Card className="border-amber-300/70 dark:border-amber-700/70">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between gap-2 text-lg">
                  <span className="flex min-w-0 items-center gap-2"><Pencil className="h-5 w-5 shrink-0 text-amber-600" /><span className="truncate">تعديل السلسلة</span></span>
                  <Button variant="ghost" size="sm" onClick={closeEditor} className="shrink-0">قفل المحرر</Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {
    /* بيانات السلسلة */
  }
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">عنوان السلسلة</label>
                    <Input value={eTitle} onChange={function(e) {
    setETitle(e.target.value);
  }} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">الصف</label>
                    <Select value={eGrade} onValueChange={setEGrade}>
                      <SelectTrigger className="w-full"><SelectValue placeholder="اختار الصف" /></SelectTrigger>
                      <SelectContent>
                        {gradeOptions.map(function(g) {
    return <SelectItem key={g} value={g}>{g}</SelectItem>;
  })}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">عدد الأيام</label>
                    <Select value={String(eDays)} onValueChange={function(v) {
    setEDays(Math.max(1, Number(v) || 10));
  }}>
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {dayOptions.map(function(d) {
    return <SelectItem key={d} value={String(d)}>{d} أيام</SelectItem>;
  })}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium">نص الجايزة</label>
                    <Textarea rows={2} value={ePrize} onChange={function(e) {
    setEPrize(e.target.value);
  }} />
                  </div>
                </div>

                {
    /* ===== (ت1) تحديد أيام التحدي بإيدك — طلب المستر الحرفي:
       «عاوز احدد الايام بايدي الايام بتاعتي بايدي» —
       كل يوم له تاريخ من اختيارك، واليوم بيفتح لطلاب الصف في تاريخه بالظبط.
       أيام من غير تاريخ بتفتح مع أقرب يوم قبلها متحدد التاريخ */
  }
                <div className="rounded-xl border border-sky-300/60 bg-sky-50/60 dark:border-sky-700/50 dark:bg-sky-950/20 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-sm font-bold text-sky-700 dark:text-sky-300"><CalendarDays className="h-4 w-4" />تحديد أيام التحدي بإيدك 📅</label>
                    {Object.keys(eDayDates).length > 0 ? <Button type="button" variant="ghost" size="sm" className="h-7 text-[11px] text-red-600 hover:bg-red-500/10" onClick={function() {
    setEDayDates({});
  }}>مسح كل التواريخ</Button> : null}
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    اختار تاريخ لكل يوم من أيام السلسلة — اليوم بيفتح للطلاب في تاريخه بالظبط مهما كان تتابع الحل.
                    لو سبت يوم من غير تاريخ هيفتح مع أقرب يوم قبله متحدد التاريخ، ولو سبت الكل كله بيشتغل تتابع عادي (يوم ورا يوم).
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {dayItems.map(function(d) {
    const v = eDayDates[d] || "";
    return <div key={d} className="flex items-center gap-2 rounded-lg border bg-card px-2 py-1.5">
                          <Badge className="shrink-0 border-0 bg-sky-600 text-white text-[10px]">يوم {d}</Badge>
                          <Input
      type="date"
      dir="ltr"
      className="h-8 flex-1 text-xs"
      value={v}
      onChange={function(e) {
        const val = e.target.value || "";
        setEDayDates(function(prev) {
          const next = Object.assign({}, prev);
          if (val) next[d] = val;
          else delete next[d];
          return next;
        });
      }}
      aria-label={"\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u064A\u0648\u0645 " + d}
    />
                          {v ? <span className="shrink-0 text-[10px] font-bold text-sky-700 dark:text-sky-300">{fmtDayDate(v)}</span> : <span className="shrink-0 text-[10px] text-muted-foreground">تلقائي</span>}
                        </div>;
  })}
                  </div>
                </div>

                {
    /* سطر الجوائز — إزاي الطالب بيكسب XP */
  }
                <p className="rounded-lg border border-amber-300/60 bg-amber-50/60 dark:border-amber-700/50 dark:bg-amber-950/30 px-3 py-2 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  💰 الطالب يجاوب صح = يكسب XP السؤال — غلط = مفيش XP. أول إجابة صح بس بتتاحسب.
                </p>

                {
    /* ===== استخراج من ملف/كتاب ===== */
  }
                <div className="rounded-xl border border-amber-300/60 bg-amber-50/50 dark:border-amber-700/60 dark:bg-amber-950/20 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="flex items-center gap-1.5 text-sm font-bold text-amber-700 dark:text-amber-300"><FileText className="h-4 w-4" />استخراج من ملف/كتاب 📄</label>
                    {pickedFile ? <Badge variant="outline" className="text-[10px] font-bold" dir="ltr">📎 {pickedFile.name.slice(0, 28)}</Badge> : null}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    ارفع PDF أو صورة صفحات الكتاب — الـ AI هيستخرج الأسئلة والاختيارات ويضيفهم للقايمة تحت (كل سؤال بـ 20 XP على اليوم الأول — وزّعهم بعد كده).
                  </p>
                  <input
    ref={fileRef}
    type="file"
    accept=".pdf,.png,.jpg,.jpeg,.webp"
    className="hidden"
    onChange={function(e) {
      pickFile(e.target.files && e.target.files[0]);
    }}
    aria-hidden="true"
    tabIndex={-1}
  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={extracting} onClick={function() {
    fileRef.current?.click();
  }} className="min-h-9 gap-1.5">
                      {extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      اختار ملف
                    </Button>
                    <Button type="button" size="sm" disabled={!pickedFile || extracting || !eGrade} onClick={extractFromFile} className="min-h-9 gap-1.5 bg-amber-600 text-white hover:bg-amber-700">
                      {extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      استخرج الأسئلة من الملف
                    </Button>
                  </div>
                  {extracting ? <p className="flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      جاري استخراج الأسئلة من الملف… ممكن ياخد لحد دقيقة ⏳
                    </p> : null}
                </div>

                {
    /* ===== قايمة الأسئلة ===== */
  }
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="flex items-center gap-1.5 text-sm font-bold"><Medal className="h-4 w-4 text-amber-600" />الأسئلة ({questions.length})</h4>
                    <Button variant="outline" size="sm" onClick={openQDialogNew} className="min-h-9 gap-1.5"><Plus className="h-3.5 w-3.5" />إضافة سؤال يدوي</Button>
                  </div>

                  {
    /* تلميح التوزيع + تحذير أيام خارج النطاق */
  }
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-md bg-muted px-2 py-1 font-medium text-muted-foreground">
                      عندك {questions.length} سؤال — لو وزعتهم على {eDays} أيام يبقى ~{Math.ceil(questions.length / Math.max(1, eDays))} سؤال في اليوم
                    </span>
                    {maxDay > eDays ? <span className="rounded-md bg-amber-500/15 px-2 py-1 font-bold text-amber-700 dark:text-amber-300">
                        ⚠️ فيه أسئلة على يوم {maxDay} وعدد الأيام {eDays} — وزعهم تاني قبل الحفظ
                      </span> : null}
                  </div>

                  {questions.length === 0 ? <div className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                      مفيش أسئلة لسه — استخرجهم من ملف فوق أو ضيف سؤال يدوي ✍️
                    </div> : <div className="space-y-4">
                      {dayGroups.map(function(g) {
    const dayXp = g.items.reduce(function(acc, it) {
      return acc + (Number(it.q.xpReward) || 0);
    }, 0);
    return <div key={g.day} className="space-y-1.5">
                            {
      /* هيدر اليوم */
    }
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge className="border-0 bg-amber-600 text-white">اليوم {g.day}</Badge>
                              <Badge variant="outline" className="text-[10px]">{g.items.length} أسئلة</Badge>
                              <Badge variant="outline" className="text-[10px]">مجموع {dayXp} XP</Badge>
                            </div>
                            {
      /* صفوف الأسئلة */
    }
                            {g.items.map(function(it) {
      const q = it.q;
      const hasOpts = (q.options || []).length >= 2;
      return <div key={it.idx} className="rounded-lg border bg-card p-2.5 space-y-2">
                                  <div className="flex items-start gap-2">
                                    <p className="min-w-0 flex-1 text-sm font-medium leading-snug">{q.text}</p>
                                    <div className="flex shrink-0 gap-1">
                                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-amber-600" onClick={function() {
        openQDialogEdit(it.idx);
      }} aria-label="تعديل السؤال" title="تعديل السؤال">
                                        <Pencil className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-red-600" onClick={function() {
        setRowDeleteIdx(it.idx);
      }} aria-label="مسح السؤال" title="مسح السؤال">
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  </div>
                                  {
        /* الاختيارات أو الإجابة النصية — الصح متعلّم ✅ */
      }
                                  {hasOpts ? <div className="flex flex-wrap gap-1">
                                      {q.options.map(function(o, i) {
        const isCorrect = i === q.correctIndex;
        return <span
          key={i}
          className={"inline-flex max-w-full items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] " + (isCorrect ? "border-emerald-400 bg-emerald-50 font-bold text-emerald-800 dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-200" : "border-border text-muted-foreground")}
        >
                                            {LETTERS[i]}) <span className="truncate">{o}</span>
                                            {isCorrect ? <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" /> : null}
                                          </span>;
      })}
                                    </div> : <p className="flex items-center gap-1 text-[11px]">
                                      <span className="font-bold text-emerald-700 dark:text-emerald-300">الإجابة:</span>
                                      <span className="text-muted-foreground">{q.correctText || "\u2014"}</span>
                                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                    </p>}
                                  {
        /* تعديل سريع: XP + اليوم + الصعوبة */
      }
                                  <div className="flex flex-wrap items-center gap-2 border-t pt-2">
                                    <div className="flex items-center gap-1">
                                      <span className="text-[10px] font-bold text-muted-foreground">XP</span>
                                      <Input
        type="number"
        min={5}
        dir="ltr"
        className="h-7 w-16 text-xs"
        value={xpDrafts[it.idx] !== void 0 ? xpDrafts[it.idx] : String(q.xpReward)}
        onChange={function(e) {
          setXpDraft(it.idx, e.target.value);
        }}
        onBlur={function() {
          commitXp(it.idx);
        }}
        aria-label="XP السؤال"
      />
                                    </div>
                                    <Select value={String(q.dayNumber)} onValueChange={function(v) {
        setDayAt(it.idx, v);
      }}>
                                      <SelectTrigger className="h-7 w-[100px] text-xs" aria-label="يوم السؤال"><SelectValue /></SelectTrigger>
                                      <SelectContent>
                                        {dayItems.map(function(d) {
        return <SelectItem key={d} value={String(d)} className="text-xs">يوم {d}</SelectItem>;
      })}
                                      </SelectContent>
                                    </Select>
                                    <Badge variant="outline" className="text-[10px]">{diffLabel(q.difficulty)}</Badge>
                                  </div>
                                </div>;
    })}
                          </div>;
  })}
                    </div>}
                </div>

                {
    /* ===== الحفظ ===== */
  }
                <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                  <Button onClick={save} disabled={saving} className="bg-amber-600 text-white hover:bg-amber-700 gap-1.5">
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    حفظ السلسلة والأسئلة
                  </Button>
                  <p className="text-[11px] text-muted-foreground">⚠️ الأسئلة بتتستبدل للأيام اللي موجودة في القايمة</p>
                </div>
              </CardContent>
            </Card> : null}

          {
    /* ===== قايمة السلاسل ===== */
  }
          {loading ? <div className="space-y-3">
              {[0, 1, 2].map(function(i) {
    return <Skeleton key={i} className="h-28 w-full rounded-xl" />;
  })}
            </div> : series.length === 0 && !showCreate ? <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">مفيش سلاسل لسه — ابدأ بواحدة جديدة 👆</CardContent>
            </Card> : <div className="space-y-3">
              {series.map(function(s) {
    const perDayKeys = Object.keys(s.perDay || {}).sort(function(a, b) {
      return Number(a) - Number(b);
    });
    return <Card key={s.id} className={s.active ? "border-emerald-400/60 dark:border-emerald-600/60" : void 0}>
                    <CardContent>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Crown className="h-4 w-4 shrink-0 text-amber-600" />
                            <span className="text-sm font-bold">{s.title}</span>
                            {s.active ? <Badge className="border-0 bg-emerald-500/15 text-[10px] font-black text-emerald-700 dark:text-emerald-300">نشر</Badge> : <Badge className="border-0 bg-slate-500/15 text-[10px] font-black text-slate-600 dark:text-slate-300">مسودة</Badge>}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <Badge variant="secondary" className="gap-1 text-[10px]"><GraduationCap className="h-3 w-3" />{s.grade || "\u2014"}</Badge>
                            <Badge variant="outline" className="text-[10px]">{s.totalDays} أيام</Badge>
                            <Badge variant="outline" className="text-[10px]">{s.questionCount} سؤال</Badge>
                          </div>
                          {perDayKeys.length > 0 ? <div className="flex flex-wrap gap-1">
                              {perDayKeys.map(function(d) {
      const dd = (s.dayDates || {})[d];
      return <span key={d} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">يوم {d}: {s.perDay[d]} أسئلة{dd ? " \u2014 " + fmtDayDate(dd) : ""}</span>;
    })}
                            </div> : null}
                          {
      /* (ت1) محطات الجدولة اليدوية — لو المستر حدد تواريخ */
    }
                          {s.dayDates && Object.keys(s.dayDates).length > 0 ? <p className="flex flex-wrap items-center gap-1 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                              <CalendarDays className="h-3 w-3" />
                              جدولة بإيدك: {Object.keys(s.dayDates).sort(function(a, b) {
      return Number(a) - Number(b);
    }).slice(0, 5).map(function(d) {
      return "\u064A\u0648\u0645 " + d + " (" + fmtDayDate(String(s.dayDates[d] || "")) + ")";
    }).join(" \u2022 ")}{Object.keys(s.dayDates).length > 5 ? " \u2026" : ""}
                            </p> : null}
                          {s.prize ? <p className="truncate text-[11px] text-muted-foreground">🎁 {s.prize}</p> : null}
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <Button
      variant="outline"
      size="sm"
      className="h-8 gap-1 text-xs"
      onClick={function() {
        togglePublish(s);
      }}
      disabled={busy === "publish:" + s.id || busy === "unpublish:" + s.id}
    >
                            {busy === "publish:" + s.id || busy === "unpublish:" + s.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5 text-amber-600" />}
                            {s.active ? "\u0625\u064A\u0642\u0627\u0641" : "\u0646\u0634\u0631"}
                          </Button>
                          <Button variant="outline" size="sm" className="h-8 gap-1 text-xs" onClick={function() {
      openEditor(s);
    }}>
                            <Pencil className="h-3.5 w-3.5" />تعديل
                          </Button>
                          <Button
      variant="ghost"
      size="sm"
      className="h-8 gap-1 text-xs text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400"
      onClick={function() {
        setDeleteFor(s);
      }}
    >
                            <Trash2 className="h-3.5 w-3.5" />حذف
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>;
  })}
            </div>}
        </TabsContent>

        {
    /* ============ تاب معلومة اليوم (ت4) ============ */
  }
        {
    /* ============ (ر24) تاب تحدي نقاط الـXP — الجايزة الكبرى
       (و148) في منصة مستر شريف السيد بس ============ */
  }
        {xpPlat && <TabsContent value="xp-challenge" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {
    /* إعدادات التحدي */
  }
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  <Crown className="h-4 w-4 text-amber-600" />
                  تحدي نقاط الـXP — الجايزة الكبرى
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    {xpCh ? (Number(xpCh.prize) || 200) + " \u062C\u0646\u064A\u0647 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u{1F4B0}" : "\u2026"}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {xpChLoading ? <div className="space-y-2">
                    {[0, 1, 2, 3].map(function(i) {
    return <Skeleton key={i} className="h-10 w-full rounded-md" />;
  })}
                  </div> : <>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium">عنوان التحدي</label>
                      <Input value={xTitle} onChange={function(e) {
    setXTitle(e.target.value);
  }} placeholder="تحدي نقاط الـXP" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1.5 block text-sm font-medium">الجايزة (جنيه) 💰</label>
                        <Input inputMode="numeric" value={xPrize} onChange={function(e) {
    setXPrize(e.target.value);
  }} placeholder="200" />
                        <p className="mt-1 text-[10px] text-muted-foreground">افتراضي 200 جنيه كاش من مستر شريف السيد</p>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-sm font-medium">هدف الـXP (اختياري) 🎯</label>
                        <Input inputMode="numeric" value={xTarget} onChange={function(e) {
    setXTarget(e.target.value);
  }} placeholder="500" />
                        <p className="mt-1 text-[10px] text-muted-foreground">لو فاضي → التحدي على أعلى XP من غير هدف</p>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium">تاريخ القفل (اختياري) 📅</label>
                      <Input type="date" value={xEnds} onChange={function(e) {
    setXEnds(e.target.value);
  }} />
                      <p className="mt-1 text-[10px] text-muted-foreground">لو تحدد → الطلاب يشوفوا العدّ التنازلي بالأيام</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl border p-3">
                      <div>
                        <p className="text-sm font-semibold">التحدي ظاهر للطلاب</p>
                        <p className="text-[11px] text-muted-foreground">لو مطفي — بطاقة الجايزة بتختفي من غرفة التحدي</p>
                      </div>
                      <Switch checked={xActive} onCheckedChange={setXActive} aria-label="تشغيل تحدي الـXP" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                      <Button onClick={saveXpCh} disabled={xpChBusy === "save"} className="gap-1.5 bg-amber-600 text-white hover:bg-amber-700">
                        {xpChBusy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                        حفظ التحدي
                      </Button>
                      <Button variant="outline" onClick={announceXpCh} disabled={xpChBusy === "announce"} className="gap-1.5">
                        {xpChBusy === "announce" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        أعلن للطلاب
                      </Button>
                      <p className="text-[10px] text-muted-foreground">«أعلن للطلاب» بيبعت إشعار للكل بالتحدي والجايزة</p>
                    </div>
                  </>}
              </CardContent>
            </Card>

            {
    /* الوقفة الحالية + تويج الفايز */
  }
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-amber-600" />
                  وقفة التحدي دلوقتي
                  <span className="text-xs font-normal text-muted-foreground">({xpChCount} طالب شارك بالـXP)</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {xpChLoading ? <div className="space-y-1.5">
                    {[0, 1, 2, 3, 4].map(function(i) {
    return <Skeleton key={i} className="h-9 w-full rounded-md" />;
  })}
                  </div> : xpChTop.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">لسه مفيش طالب جمع XP — أول اللي يحل سؤال اليوم هيظهر هنا 🚀</p> : <div className="max-h-72 space-y-1.5 overflow-y-auto pl-1">
                    {xpChTop.map(function(r, i) {
    return <div key={i} className={"flex items-center justify-between gap-2 rounded-lg border px-3 py-2 " + (r.rank === 1 ? "border-amber-500/50 bg-amber-500/10" : "")}>
                          <span className="flex items-center gap-2">
                            <span className="w-6 text-center text-sm font-bold text-muted-foreground">{MEDALS[r.rank - 1] || r.rank}</span>
                            <span className="truncate text-sm font-bold">{r.name}</span>
                            <span className="text-[10px] text-muted-foreground">{r.grade}</span>
                          </span>
                          <span className="flex items-center gap-1 text-sm font-extrabold text-amber-700 dark:text-amber-300">
                            {r.xp} XP
                            {Number(r.streak) > 0 && <span className="text-[10px] text-orange-500">🔥{r.streak}</span>}
                          </span>
                        </div>;
  })}
                  </div>}
                {xpChTop.length > 0 && <div className="space-y-1.5 border-t pt-3">
                    <Button variant="destructive" onClick={function() {
    setCrownConfirmOpen(true);
  }} disabled={xpChBusy === "crown"} className="w-full gap-1.5">
                      {xpChBusy === "crown" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />}
                      أعلن «{xpChTop[0] ? xpChTop[0].name : "\u0627\u0644\u0641\u0627\u064A\u0632"}» فايز بالجايزة
                    </Button>
                    <p className="text-[10px] leading-relaxed text-muted-foreground">
                      بيتعلن صاحب أعلى XP دلوقتي فايز بجايزة التحدي — بيتحفظ اسمه كفايز التحدي الماضي ويتبعت إشعار لكل الطلاب.
                      متبقاش بيها غير لما التحدي يخلص فعلًا.
                    </p>
                    {xpCh && xpCh.winnerName ? <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">آخر فايز معلن: {xpCh.winnerName} 🏆</p> : null}
                  </div>}
              </CardContent>
            </Card>
          </div>
        </TabsContent>}

        <TabsContent value="daily-info" className="space-y-4">
          <DailyInfoAdmin adminId={adminId} />
        </TabsContent>

        {
    /* ============ تاب 2: الشارات ============ */
  }
        <TabsContent value="badges" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button onClick={openBadgeDialogNew} className="bg-amber-600 text-white hover:bg-amber-700 gap-1.5"><Plus className="h-4 w-4" />شارة جديدة</Button>
            <p className="text-[11px] text-muted-foreground">ℹ️ شارة «المقامر الشجاع» اتحذفت من النظام نهائيًا — يظهر هنا بس اللي بتضيفه.</p>
          </div>

          {badgesLoading ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map(function(i) {
    return <Skeleton key={i} className="h-36 w-full rounded-xl" />;
  })}
            </div> : badges.length === 0 ? <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">مفيش شارات لسه — ضيف أول شارة 👆</CardContent>
            </Card> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {badges.map(function(b) {
    const rar = rarityMeta(b.rarity);
    return <div key={b.id} className="rounded-xl border bg-card p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-2xl leading-none">{b.icon || "\u{1F3C5}"}</span>
                        <div className="min-w-0 space-y-1">
                          <p className="truncate text-sm font-bold">{b.name}</p>
                          <Badge className={"border-0 text-[10px] font-bold " + rar.cls}>{rar.label}</Badge>
                        </div>
                      </div>
                      <Switch checked={b.active} onCheckedChange={function() {
      toggleBadgeActive(b);
    }} disabled={badgeBusy === "toggle:" + b.id} aria-label="تفعيل الشارة" />
                    </div>
                    {b.desc ? <p className="text-xs leading-relaxed text-muted-foreground">{b.desc}</p> : null}
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      <Crown className="h-3 w-3 shrink-0" />
                      {condLabel(b.conditionType)} {b.threshold}
                    </p>
                    <div className="flex items-center justify-between gap-2 border-t pt-2">
                      <span className="text-[10px] text-muted-foreground">ترتيب العرض: {b.sort}</span>
                      <div className="flex items-center gap-1">
                        <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={function() {
      openBadgeDialogEdit(b);
    }}>
                          <Pencil className="h-3 w-3" />تعديل
                        </Button>
                        <Button
      variant="ghost"
      size="sm"
      className="h-7 gap-1 text-xs text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400"
      onClick={function() {
        setBadgeDeleteFor(b);
      }}
    >
                          <Trash2 className="h-3 w-3" />حذف
                        </Button>
                      </div>
                    </div>
                  </div>;
  })}
            </div>}
        </TabsContent>

        {
    /* ============ تاب 3: لوحة الترتيب ============ */
  }
        <TabsContent value="board" className="space-y-4">
          {
    /* معاينة اللوحتين — جنب بعض على الديسكتوب وتحت بعض على الموبايل */
  }
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-amber-600" />
                  النقاط الدراسية
                  <span className="text-xs font-normal text-muted-foreground">(بعد التصفير)</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {boardLoading ? <div className="space-y-1.5">
                    {[0, 1, 2, 3].map(function(i) {
    return <Skeleton key={i} className="h-9 w-full rounded-md" />;
  })}
                  </div> : academic.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">مفيش نقاط ظاهرة دلوقتي — أي امتحان/واجب جديد هيبدأ يتراكم هنا 📈</p> : <div className="max-h-80 space-y-1.5 overflow-y-auto pl-1">
                    <div className="grid grid-cols-[28px_minmax(0,1fr)_auto_auto] items-center gap-2 px-2.5 text-[10px] font-bold text-muted-foreground">
                      <span className="text-center">#</span><span>الطالب</span><span>الصف</span><span>النقاط</span>
                    </div>
                    {academic.map(function(r, i) {
    return <div key={i} className="grid grid-cols-[28px_minmax(0,1fr)_auto_auto] items-center gap-2 rounded-md border bg-card px-2.5 py-1.5 text-sm">
                          <span className="text-center">{i < 3 ? MEDALS[i] : "#" + (i + 1)}</span>
                          <span className="truncate font-medium">{r.name}</span>
                          <span className="whitespace-nowrap text-[10px] text-muted-foreground">{r.grade || "\u2014"}</span>
                          <span className="whitespace-nowrap text-xs font-bold text-emerald-600 dark:text-emerald-400">{Number(r.totalPoints) || 0} نقطة</span>
                        </div>;
  })}
                  </div>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base"><Zap className="h-4 w-4 text-amber-600" />XP التحدي</CardTitle>
              </CardHeader>
              <CardContent>
                {boardLoading ? <div className="space-y-1.5">
                    {[0, 1, 2, 3].map(function(i) {
    return <Skeleton key={i} className="h-9 w-full rounded-md" />;
  })}
                  </div> : xpRows.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">مفيش XP متسجل لسه — أول ما الطلاب يحلوا التحدي هيظهر هنا 🔥</p> : <div className="max-h-80 space-y-1.5 overflow-y-auto pl-1">
                    <div className="grid grid-cols-[28px_minmax(0,1fr)_auto_auto_auto] items-center gap-2 px-2.5 text-[10px] font-bold text-muted-foreground">
                      <span className="text-center">#</span><span>الطالب</span><span>الصف</span><span>XP</span><span>ستريك</span>
                    </div>
                    {xpRows.map(function(r, i) {
    return <div key={i} className="grid grid-cols-[28px_minmax(0,1fr)_auto_auto_auto] items-center gap-2 rounded-md border bg-card px-2.5 py-1.5 text-sm">
                          <span className="text-center">{i < 3 ? MEDALS[i] : "#" + (i + 1)}</span>
                          <span className="truncate font-medium">{r.name}</span>
                          <span className="whitespace-nowrap text-[10px] text-muted-foreground">{r.grade || "\u2014"}</span>
                          <span className="whitespace-nowrap text-xs font-bold text-amber-600 dark:text-amber-400">{Number(r.xp) || 0} XP</span>
                          <span className="whitespace-nowrap text-[11px] text-orange-600 dark:text-orange-400" title={"\u0623\u062D\u0633\u0646 \u0633\u062A\u0631\u064A\u0643: " + (Number(r.bestStreak) || 0)}>🔥 {Number(r.streak) || 0}</span>
                        </div>;
  })}
                  </div>}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {
    /* ===== التصفير التدميري ===== */
  }
            <Card className="border-red-300 dark:border-red-800">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-red-600 dark:text-red-400"><AlertTriangle className="h-4 w-4" />تصفير لوحة الترتيب الدراسية</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  الضغط على الزر هيخفي كل النقاط الحالية من اللوحات فورًا — وبعدها أي امتحان/واجب جديد بيتجمع عادي من الصفر.
                  النقاط القديمة مش بتنمسح من الدفاتر، بس مش هتظهر في اللوحة.
                </p>
                <Button onClick={function() {
    setResetConfirmOpen(true);
  }} disabled={resetBusy} className="w-full bg-red-600 text-white hover:bg-red-700 sm:w-auto gap-1.5">
                  {resetBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  🗑️ امسح اللوحة حالًا
                </Button>
              </CardContent>
            </Card>

            {
    /* ===== تنبيه الحل الجماعي ===== */
  }
            <Card className="border-amber-300/70 dark:border-amber-700/70">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base"><Send className="h-4 w-4 text-amber-600" />تنبيه الحل الجماعي</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">الصف</label>
                  <Input value={nagGrade} onChange={function(e) {
    setNagGrade(e.target.value);
  }} placeholder="اتركه فاضي = كل الصفوف" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium">رسالة التنبيه (اختياري)</label>
                  <Textarea rows={3} value={nagMsg} onChange={function(e) {
    setNagMsg(e.target.value);
  }} placeholder="⚡ خش حل السؤال اليومي بسرعة!…" />
                </div>
                <Button onClick={sendNag} disabled={nagBusy} className="w-full bg-amber-600 text-white hover:bg-amber-700 sm:w-auto gap-1.5">
                  {nagBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  بعت التنبيه للطلاب اللي ما حلّوش
                </Button>
                <p className="text-[11px] text-muted-foreground">التنبيه بيروح لكل طالب لسه ما حلّش سؤال النهاردة + إشعار لولي أمره.</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {
    /* ============ دايلوج السؤال (إضافة/تعديل) ============ */
  }
      <Dialog open={qDialogOpen} onOpenChange={setQDialogOpen}>
        <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{qEditIdx >= 0 ? "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0633\u0624\u0627\u0644" : "\u0625\u0636\u0627\u0641\u0629 \u0633\u0624\u0627\u0644 \u064A\u062F\u0648\u064A"}</DialogTitle>
            <DialogDescription>السؤال هيتحفظ مع السلسلة لما تضغط «حفظ السلسلة والأسئلة».</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">نص السؤال</label>
              <Textarea rows={3} value={qText} onChange={function(e) {
    setQText(e.target.value);
  }} placeholder="اكتب السؤال هنا…" />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium">الاختيارات — علّم على الصح ✅ (اختارين على الأقل)</label>
              {qOpts.map(function(o, i) {
    return <div key={i} className="flex items-center gap-2">
                    <span className="w-5 shrink-0 text-center text-sm font-bold text-muted-foreground">{LETTERS[i]}</span>
                    <Input
      value={o}
      onChange={function(e) {
        const next = qOpts.slice();
        next[i] = e.target.value;
        setQOpts(next);
      }}
      placeholder={"\u0627\u062E\u062A\u064A\u0627\u0631 " + LETTERS[i]}
    />
                    <label className="flex shrink-0 cursor-pointer items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      <input type="radio" name="gp-correct" className="accent-emerald-600" checked={qCorrect === i} onChange={function() {
      setQCorrect(i);
    }} />
                      الصح
                    </label>
                  </div>;
  })}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">الإجابة النصية (لو مفيش اختيارات)</label>
              <Input value={qCorrectText} onChange={function(e) {
    setQCorrectText(e.target.value);
  }} placeholder="مثال: 12 سم" />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium">XP السؤال</label>
                <Input type="number" min={5} dir="ltr" value={qXp} onChange={function(e) {
    setQXp(e.target.value);
  }} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">اليوم</label>
                <Select value={qDay} onValueChange={setQDay}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {dayItems.map(function(d) {
    return <SelectItem key={d} value={String(d)}>يوم {d}</SelectItem>;
  })}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">الصعوبة</label>
                <Select value={qDiff} onValueChange={setQDiff}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DIFFICULTIES.map(function(d) {
    return <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>;
  })}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button onClick={saveQuestion} className="bg-amber-600 text-white hover:bg-amber-700 gap-1.5">
                <CheckCircle2 className="h-4 w-4" />حفظ السؤال
              </Button>
              <Button variant="ghost" onClick={function() {
    setQDialogOpen(false);
  }}>إلغاء</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {
    /* ============ دايلوج الشارة (إضافة/تعديل) ============ */
  }
      <Dialog open={badgeDialogOpen} onOpenChange={setBadgeDialogOpen}>
        <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{bEditId ? "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0634\u0627\u0631\u0629" : "\u0634\u0627\u0631\u0629 \u062C\u062F\u064A\u062F\u0629"}</DialogTitle>
            <DialogDescription>الشارة بتتمنح للطالب تلقائيًا أول ما يحقق الشرط.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium">اسم الشارة</label>
                <Input value={bName} onChange={function(e) {
    setBName(e.target.value);
  }} placeholder="مثال: نجم الستريك" />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">الإيموجي</label>
                <Input value={bIcon} onChange={function(e) {
    setBIcon(e.target.value);
  }} placeholder="🏅" />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">الوصف</label>
              <Textarea rows={2} value={bDesc} onChange={function(e) {
    setBDesc(e.target.value);
  }} placeholder="وصف قصير يظهر للطالب…" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium">الندرة</label>
                <Select value={bRarity} onValueChange={setBRarity}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {RARITIES.map(function(r) {
    return <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>;
  })}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">شرط الفتح</label>
                <Select value={bCond} onValueChange={setBCond}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(badgeConditions.length ? badgeConditions : Object.keys(CONDITION_LABELS)).map(function(c) {
    return <SelectItem key={c} value={c}>{condLabel(c)} …</SelectItem>;
  })}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">قيمة الشرط</label>
                <Input type="number" min={1} dir="ltr" value={bThreshold} onChange={function(e) {
    setBThreshold(e.target.value);
  }} />
                <p className="mt-1 text-[11px] text-muted-foreground">{condLabel(bCond)} {Math.max(1, Number(bThreshold) || 1)}</p>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">ترتيب العرض</label>
                <Input type="number" dir="ltr" value={bSort} onChange={function(e) {
    setBSort(e.target.value);
  }} />
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
              <Switch checked={bActive} onCheckedChange={setBActive} aria-label="تفعيل الشارة" />
              <span className="text-sm font-medium">{bActive ? "\u0645\u0641\u0639\u0651\u0644\u0629 \u2014 \u0645\u0645\u0643\u0646 \u062A\u062A\u0645\u0646\u062D \u0644\u0644\u0637\u0644\u0627\u0628" : "\u0645\u062A\u0648\u0642\u0641\u0629 \u2014 \u0645\u0634 \u0647\u062A\u062A\u0645\u0646\u062D"}</span>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button onClick={saveBadge} disabled={badgeSaving} className="bg-amber-600 text-white hover:bg-amber-700 gap-1.5">
                {badgeSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                حفظ الشارة
              </Button>
              <Button variant="ghost" onClick={function() {
    setBadgeDialogOpen(false);
  }}>إلغاء</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {
    /* ============ تأكيد حذف سلسلة ============ */
  }
      <AlertDialog open={!!deleteFor} onOpenChange={function(v) {
    if (!v) setDeleteFor(null);
  }}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تمسح السلسلة نهائيًا؟</AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              «{deleteFor?.title || ""}» — هيتمسح السلسلة وكل أسئلتها ومحاولات الطلاب فيها. الحذف مفيش له رجعة.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>سيبك — متمسحوش</AlertDialogCancel>
            <AlertDialogAction onClick={function(e) {
    e.preventDefault();
    deleteSeries();
  }} className="bg-destructive text-white hover:bg-destructive/90">
              <Trash2 className="h-4 w-4 ml-1.5" />امسحها نهائيًا
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {
    /* ============ تأكيد حذف سؤال من المحرر ============ */
  }
      <AlertDialog open={rowDeleteIdx >= 0} onOpenChange={function(v) {
    if (!v) setRowDeleteIdx(-1);
  }}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تمسح السؤال من القايمة؟</AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              السؤال هيتشال من قايمة المحرر — ولو حفظت بعد كده هيتشال من السلسلة على السيرفر كمان.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>سيبه</AlertDialogCancel>
            <AlertDialogAction onClick={function(e) {
    e.preventDefault();
    removeQuestionAt();
  }} className="bg-destructive text-white hover:bg-destructive/90">
              <Trash2 className="h-4 w-4 ml-1.5" />امسحه
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {
    /* ============ تأكيد حذف شارة ============ */
  }
      <AlertDialog open={!!badgeDeleteFor} onOpenChange={function(v) {
    if (!v) setBadgeDeleteFor(null);
  }}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تمسح الشارة نهائيًا؟</AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              «{badgeDeleteFor?.name || ""}» — هيتمسح الشارة وبتتشال تلقائيًا من كل الطلاب اللي كسبوها. الحذف مفيش له رجعة.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>سيبك — متمسحوش</AlertDialogCancel>
            <AlertDialogAction onClick={function(e) {
    e.preventDefault();
    deleteBadge();
  }} className="bg-destructive text-white hover:bg-destructive/90">
              <Trash2 className="h-4 w-4 ml-1.5" />امسحها نهائيًا
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {
    /* (ر24) تأكيد إعلان فايز تحدي الـXP */
  }
      <AlertDialog open={crownConfirmOpen} onOpenChange={setCrownConfirmOpen}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-amber-600 dark:text-amber-400">تعلن فايز تحدي الـXP دلوقتي؟ 🏆</AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              {xpChTop[0] ? "\u0647\u064A\u062A\u0639\u0644\u0646 \xAB" + xpChTop[0].name + "\xBB (\u0631\u0635\u064A\u062F " + xpChTop[0].xp + " XP) \u0641\u0627\u064A\u0632 \u0628\u062C\u0627\u064A\u0632\u0629 " + (Number(xPrize) || 200) + " \u062C\u0646\u064A\u0647 \u0645\u0646 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u2014 \u0648\u064A\u062A\u0628\u0639\u062A \u0625\u0634\u0639\u0627\u0631 \u0644\u0643\u0644 \u0627\u0644\u0637\u0644\u0627\u0628." : "\u0645\u0641\u064A\u0634 \u0645\u0634\u0627\u0631\u0643\u064A\u0646 \u0628\u0627\u0644\u0640XP \u0644\u0633\u0647."}
              الاسم بيتحفظ كفايز التحدي الماضي وبيظهر للطلاب أسبوع بعد الإعلان — استخدمها لما التحدي يخلص فعلًا.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>لا — استنى</AlertDialogCancel>
            <AlertDialogAction onClick={function(e) {
    e.preventDefault();
    crownXpCh();
  }} disabled={xpChBusy === "crown"} className="bg-amber-600 text-white hover:bg-amber-700">
              <Crown className="h-4 w-4 ml-1.5" />أيوه — أعلن الفايز
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {
    /* ============ تأكيد تصفير لوحة الترتيب ============ */
  }
      <AlertDialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-600 dark:text-red-400">تصفّر لوحة الترتيب الدراسية حالًا؟</AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              كل النقاط الحالية هتختفي من اللوحات فورًا — وبعدها أي امتحان/واجب جديد بيتجمع عادي من الصفر.
              النقاط القديمة مش بتنمسح من الدفاتر، بس مش هتظهر في اللوحة. الخطوة دي تدميرية — اتأكد قبل ما تضغط.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>لا — سيبها زي ما هي</AlertDialogCancel>
            <AlertDialogAction onClick={function(e) {
    e.preventDefault();
    resetBoard();
  }} disabled={resetBusy} className="bg-destructive text-white hover:bg-destructive/90">
              <Trash2 className="h-4 w-4 ml-1.5" />أيوه — امسح اللوحة
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>;
}
