"use client";
import { useAppStore, gradesFromConfig } from "@/stores/app-store";
import { chunkedUpload } from "@/lib/chunked-upload";
import { PlatformLoader } from "@/components/PlatformLoader";
import { QuestionsEditorDialog, EditQuestionsButton, RegradeButton, RegradeAllButton, OverrideButton } from "@/components/admin/QuestionsEditor";
import FigureCropEditor from "./FigureCropEditor";
import { GradesSchedulePanel } from "@/components/admin/GradesSchedulePanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RejectedStudentsPanel } from "./RejectedStudentsPanel";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Users,
  UserCheck,
  Clock,
  ClipboardList,
  FileText,
  Megaphone,
  Plus,
  Check,
  X,
  Trash2,
  LogOut,
  Loader2,
  Wrench,
  Flame,
  BarChart3,
  RefreshCw,
  Settings,
  Upload,
  MessageSquare,
  Link2,
  Activity,
  Eye,
  ImagePlus,
  Trophy,
  UserX,
  Camera,
  PlayCircle,
  Film,
  Search,
  FileDown,
  PictureInPicture2,
  Save,
  Sparkles,
  Wallet,
  Video as VideoIcon,
  LinkIcon,
  ChevronLeft,
  Smartphone,
  RotateCcw,
  ShieldCheck,
  ShieldBan,
  Monitor,
  Tablet,
  Flag,
  GraduationCap,
  UsersRound,
  PieChart,
  BookOpen,
  ChevronDown,
  MessageCircle,
  MonitorPlay,
  Brain,
  Swords,
  Crown,
  EyeOff,
  Zap
} from "lucide-react";
import { AdminComplaints } from "./AdminComplaints";
import { CMSPanel } from "./CMSPanel";
import { VideoProtectionSettings } from "./VideoProtectionSettings";
import { FractionText, hasMathMarkup } from "@/components/FractionText";
import { SocialLinksPanel } from "./SocialLinksPanel";
import { GroupsManager } from "./GroupsManager";
import { AdminItemAnalytics } from "./AdminItemAnalytics";
import { ParentsManager } from "./ParentsManager";
import { GroupTargetPicker } from "./GroupTargetPicker";
import { VideoGroupScheduleDialog } from "./VideoGroupScheduleDialog";
import { HomeworkGroupScheduleDialog } from "./HomeworkGroupScheduleDialog";
import { CommunityPanel } from "./CommunityPanel";
import { ActivityPanel } from "./ActivityPanel";
import { PaymentsPanel } from "@/components/PaymentsPanel";
import { StudentTargetPicker, parseTargetStudentIds } from "@/components/admin/StudentTargetPicker";
import { MathKeyboard } from "@/components/student/MathKeyboard";
import { openPdf, renderPageToJpeg } from "@/lib/pdf-pages";
import { isDriveUrl, isDriveFolderUrl, extractDriveFileId } from "@/lib/drive";
import { ensureFigureUrls, isWritingQuestion } from "@/lib/question-figures";
import BidiText from "@/components/BidiText";
import { useT } from "@/lib/i18n";
import { WorksheetTableReadonly, WorksheetFigure, parseTableValuesFromText } from "@/components/worksheet/WorksheetParts";
import { BooksManager } from "./BooksManager";
import { WhatsAppParentDialog } from "./WhatsAppParentDialog";
import { MindMapStudio } from "./MindMapStudio";
import { TeacherChallengePanel } from "./TeacherChallengePanel";
import { GamifyPanel } from "./GamifyPanel";
import { XpAdminTool } from "./XpAdminTool";
import { InstallPwaButton } from "@/components/InstallPwaButton";
import { useState, useEffect, useRef, useMemo, Fragment } from "react";
import Image from "next/image";
import { toast } from "sonner";
function useGradesList() {
  const siteConfig = useAppStore(function(s) {
    return s.siteConfig;
  });
  return useMemo(function() {
    return gradesFromConfig(siteConfig);
  }, [siteConfig]);
}
function extractAllImagePaths(text) {
  if (!text || typeof text !== "string") return [];
  var matches = text.match(/\[📷\s*صورة\s*مرفقة:\s*([^\]]+?)\]/g) || [];
  var paths = [];
  matches.forEach(function(m) {
    var idMatch = m.match(/\[📷\s*صورة\s*مرفقة:\s*([^\]]+?)\]/);
    if (idMatch && idMatch[1]) {
      var raw = idMatch[1].trim().replace(/^["']|["']$/g, "");
      if (raw) paths.push(raw);
    }
  });
  return paths;
}
function extractFirstImagePath(text) {
  if (!text || typeof text !== "string") return "";
  var m = text.match(/\[📷\s*صورة\s*مرفقة:\s*([^\]]+?)\]/);
  if (m && m[1]) {
    var path = m[1].trim().replace(/^["']|["']$/g, "");
    return path;
  }
  return "";
}
function writingVerdictBadge(aq) {
  if (aq.needsGrading) return { cls: "bg-gray-500/10 text-gray-600", text: "\u0628\u064A\u062A\u0635\u062D\u062D \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A\u2026" };
  if (aq.aiIsCorrect === true) return { cls: "bg-emerald-500/10 text-emerald-600", text: "AI: \u0635\u062D" };
  var awarded = Number(aq.awardedPoints || 0);
  var maxP = Number(aq.maxPoints || aq.points || 0);
  if (awarded > 0) return { cls: "bg-amber-500/10 text-amber-600", text: "\u062F\u0631\u062C\u0629 \u0645\u0624\u0642\u062A\u0629 (" + awarded + "/" + maxP + ") \u2014 \u0631\u0627\u062C\u0639\u0647\u0627 \u0648\u0639\u062F\u0651\u0644\u0647\u0627" };
  return { cls: "bg-red-500/10 text-red-600", text: "AI: \u063A\u0644\u0637" };
}
function formatEgyptian(d) {
  if (!d) return "";
  try {
    var dt = new Date(d);
    if (isNaN(dt.getTime())) return "";
    return dt.toLocaleString("ar-EG", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  } catch (e) {
    return "";
  }
}
function toLocalInputValue(d) {
  if (!d) return "";
  try {
    var dt = new Date(d);
    if (isNaN(dt.getTime())) return "";
    var pad = function(n) {
      return (n < 10 ? "0" : "") + n;
    };
    return dt.getFullYear() + "-" + pad(dt.getMonth() + 1) + "-" + pad(dt.getDate()) + "T" + pad(dt.getHours()) + ":" + pad(dt.getMinutes());
  } catch (e) {
    return "";
  }
}
function isScheduledFuture(d) {
  if (!d) return false;
  try {
    var t = new Date(d).getTime();
    return !isNaN(t) && t > Date.now();
  } catch (e) {
    return false;
  }
}
function ImageModal({ imageSrc, onClose }) {
  if (!imageSrc) return null;
  return <div
    className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80"
    onClick={onClose}
  >
      <div className="relative max-w-[90vw] max-h-[90vh]" onClick={function(e) {
    e.stopPropagation();
  }}>
        <button
    type="button"
    onClick={onClose}
    className="absolute -top-2 -right-2 z-10 h-9 w-9 rounded-full bg-red-500 text-white hover:bg-red-600 flex items-center justify-center shadow-lg"
    aria-label="إغلاق"
  >
          <X className="h-5 w-5" />
        </button>
        {
    /* eslint-disable-next-line @next/next/no-img-element */
  }
        <img
    src={imageSrc}
    alt="Student answer"
    className="max-w-[90vw] max-h-[90vh] object-contain rounded-lg shadow-2xl"
    onError={function(e) {
      var t = e.currentTarget;
      if (t.parentElement) {
        t.parentElement.innerHTML = '<div class="bg-white text-black p-8 rounded-lg text-center">\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0635\u0648\u0631\u0629</div>';
      }
    }}
  />
      </div>
    </div>;
}
export function AdminDashboard() {
  const { adminTab, setAdminTab, logout, currentAdmin, setCurrentAdmin } = useAppStore();
  const T = useT();
  const [stats, setStats] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [imageModalSrc, setImageModalSrc] = useState(null);
  const [settingsOldPass, setSettingsOldPass] = useState("");
  const [settingsEmail, setSettingsEmail] = useState("");
  const [settingsNewPass, setSettingsNewPass] = useState("");
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [resendApiKey, setResendApiKey] = useState("");
  const [resendSaving, setResendSaving] = useState(false);
  const [heroDevUrl, setHeroDevUrl] = useState("");
  const [heroDevSaving, setHeroDevSaving] = useState(false);
  const [vodafoneCash, setVodafoneCash] = useState("");
  const [instapay, setInstapay] = useState("");
  const [fawry, setFawry] = useState("");
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [autoApprove, setAutoApprove] = useState(true);
  const [autoApproveSaving, setAutoApproveSaving] = useState(false);
  const [newComplaints, setNewComplaints] = useState(0);
  useEffect(function() {
    var alive = true;
    async function loadComplaintCount() {
      try {
        var r = await fetch("/api/complaints?status=new");
        var d = await r.json();
        if (alive) setNewComplaints(Number(d.newCount || 0));
      } catch (e) {
      }
    }
    loadComplaintCount();
    var t = setInterval(loadComplaintCount, 6e4);
    return function() {
      alive = false;
      clearInterval(t);
    };
  }, []);
  const [pendingPayments, setPendingPayments] = useState(0);
  useEffect(function() {
    var alive = true;
    async function loadPendingCount() {
      try {
        var r = await fetch("/api/payments?status=pending&pageSize=1");
        var d = await r.json();
        if (alive) setPendingPayments(Number(d.counts && d.counts.pending || 0));
      } catch (e) {
      }
    }
    loadPendingCount();
    var t = setInterval(loadPendingCount, 6e4);
    function onPaymentsChanged() {
      loadPendingCount();
    }
    window.addEventListener("mg_payments_changed", onPaymentsChanged);
    return function() {
      alive = false;
      clearInterval(t);
      window.removeEventListener("mg_payments_changed", onPaymentsChanged);
    };
  }, []);
  const [newCommunityCount, setNewCommunityCount] = useState(0);
  const adminCommunitySeenKey = "mg_admin_community_seen";
  useEffect(function() {
    var alive = true;
    var check = async function() {
      try {
        var r = await fetch("/api/discussions?pageSize=100", { cache: "no-store" });
        var j = await r.json();
        var list = Array.isArray(j && j.discussions) ? j.discussions : [];
        if (!alive) return;
        var seen = "";
        try {
          seen = localStorage.getItem(adminCommunitySeenKey) || "";
        } catch (e) {
        }
        if (adminTab === "community") {
          try {
            localStorage.setItem(adminCommunitySeenKey, (/* @__PURE__ */ new Date()).toISOString());
          } catch (e) {
          }
          setNewCommunityCount(0);
          return;
        }
        if (!seen) {
          try {
            localStorage.setItem(adminCommunitySeenKey, (/* @__PURE__ */ new Date()).toISOString());
          } catch (e) {
          }
          return;
        }
        var seenTime = new Date(seen).getTime();
        if (isNaN(seenTime)) return;
        var n = list.filter(function(d) {
          if (!d || d.isAdminReply || d.studentId === "admin") return false;
          var t = new Date(d.createdAt || "").getTime();
          return isFinite(t) && t > seenTime;
        }).length;
        setNewCommunityCount(n);
      } catch (e) {
      }
    };
    check();
    var t2 = setInterval(check, 6e4);
    return function() {
      alive = false;
      clearInterval(t2);
    };
  }, [adminTab]);
  const fetchStats = async () => {
    try {
      const res = await fetch("/api/stats");
      const data = await res.json();
      /* الكروت بتفضل فاضية لو الرد كان {error:forbidden} بدون فحص —
         مفيش إحصائيات من غير جلسة أدمن صالحة (كروت فاضية = علة ظاهرة) */
      if (res.ok && data && typeof data.totalStudents === "number") {
        setStats(data);
      } else {
        setStats(null);
      }
    } catch {
    }
  };
  useEffect(() => {
    fetchStats();
  }, []);
  const whoamiRanRef = useRef(false);
  useEffect(() => {
    if (whoamiRanRef.current) return;
    whoamiRanRef.current = true;
    fetch("/api/admin/whoami", { cache: "no-store" }).then(function(r) {
      if (!r.ok) {
        try {
          localStorage.removeItem("mg_admin");
        } catch (e) {
        }
        window.location.href = "/";
      }
    }).catch(function() {
    });
  }, []);
  const sweepRanRef = useRef(false);
  useEffect(() => {
    if (sweepRanRef.current) return;
    sweepRanRef.current = true;
    (async () => {
      let sweptAny = false;
      try {
        for (let i = 0; i < 4; i++) {
          const res = await fetch("/api/grading/sweep", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ limit: 5 })
          });
          const data = await res.json();
          if (data && (data.fixed > 0 || data.cleanedOrphans && (data.cleanedOrphans.homework > 0 || data.cleanedOrphans.exam > 0))) sweptAny = true;
          if (!data || data.done || data.remaining === 0) break;
          await new Promise((r) => setTimeout(r, 1e3));
        }
      } catch {
      }
      if (sweptAny) fetchStats();
    })();
  }, []);
  const openSettings = async () => {
    setShowSettings(true);
    setSettingsLoading(true);
    var settingsPromise = fetch("/api/admin/settings").then(function(r) {
      return r.json();
    }).catch(function() {
      return null;
    });
    var configPromise = fetch("/api/config?fresh=" + Date.now()).then(function(r) {
      return r.json();
    }).catch(function() {
      return null;
    });
    try {
      const [data, cfgData] = await Promise.all([settingsPromise, configPromise]);
      if (data && data.admin) {
        setSettingsEmail(data.admin.email || "");
        if (data.admin.email && setCurrentAdmin) setCurrentAdmin({ ...currentAdmin, email: data.admin.email });
      }
      if (cfgData) {
        setResendApiKey(cfgData.resend_api_key || "");
        setHeroDevUrl(cfgData.hero_developer_url || "");
        setVodafoneCash(cfgData.payment_vodafone_cash || "");
        setInstapay(cfgData.payment_instapay || "");
        setFawry(cfgData.payment_fawry || "");
        setAutoApprove(String(cfgData.student_auto_approve ?? "1") !== "0");
      }
    } catch {
    }
    setSettingsLoading(false);
  };
  const saveSettings = async () => {
    if (!settingsOldPass) {
      toast.error("\u0623\u062F\u062E\u0644 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u0627\u0644\u062D\u0627\u0644\u064A\u0629");
      return;
    }
    setSettingsSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldPassword: settingsOldPass, newEmail: settingsEmail, newPassword: settingsNewPass })
      });
      if (res.ok) {
        const data = await res.json();
        toast.success("\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A");
        if (data.admin && setCurrentAdmin) setCurrentAdmin(data.admin);
        setSettingsOldPass("");
        setSettingsNewPass("");
        setShowSettings(false);
      } else {
        try {
          const d = await res.json();
          toast.error(d.error || "\u062E\u0637\u0623");
        } catch {
          toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631");
        }
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setSettingsSaving(false);
  };
  return <div className="flex-1 py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">{T("\u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645", "Admin Dashboard")}</h1>
            <p className="text-sm text-muted-foreground mt-1">{T("\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0646\u0635\u0629 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0628\u0627\u0644\u0643\u0627\u0645\u0644", "Manage the full education platform")}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchStats}><RefreshCw className="h-4 w-4 ml-1" />{T("\u062A\u062D\u062F\u064A\u062B", "Refresh")}</Button>
            <Button variant="outline" size="sm" onClick={openSettings}><Settings className="h-4 w-4 ml-1" />{T("\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A", "Settings")}</Button>
            <Button variant="outline" size="sm" onClick={logout}><LogOut className="h-4 w-4 ml-1" />{T("\u062E\u0631\u0648\u062C", "Logout")}</Button>
          </div>
        </div>

        {stats && <div className="grid gap-4 grid-cols-2 lg:grid-cols-5 mb-6">
            <StatCard icon={Users} label={T("\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0637\u0644\u0627\u0628", "Total Students")} value={stats.totalStudents} color="bg-[#EA580C]/10 text-[#EA580C]" />
            <StatCard icon={Clock} label={T("\u0628\u0627\u0646\u062A\u0638\u0627\u0631 \u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0629", "Pending Approval")} value={stats.pendingStudents} color="bg-amber-500/10 text-amber-600 dark:text-amber-400" />
            <StatCard icon={UserCheck} label={T("\u0637\u0644\u0627\u0628 \u0645\u0641\u0639\u0644\u064A\u0646", "Active Students")} value={stats.approvedStudents} color="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" />
            <StatCard icon={VideoIcon} label={T("\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A", "Total Videos")} value={stats.totalVideos} color="bg-purple-500/10 text-purple-600 dark:text-purple-400" />
            <StatCard icon={Wallet} label={T("\u0645\u062F\u0641\u0648\u0639\u0627\u062A \u0645\u0639\u0644\u0642\u0629", "Pending Payments")} value={stats.pendingPayments || 0} color="bg-amber-500/10 text-amber-600 dark:text-amber-400" />
          </div>}

        <Tabs value={adminTab} onValueChange={setAdminTab} className="space-y-6">
          <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1">
            <TabsTrigger value="students" className="text-xs sm:text-sm gap-1"><Users className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0637\u0644\u0627\u0628", "Students")}</span></TabsTrigger>
            <TabsTrigger value="rejected-students" className="text-xs sm:text-sm gap-1 text-red-600 dark:text-red-400"><ShieldBan className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0645\u0631\u0641\u0648\u0636\u064A\u0646", "Rejected")}</span></TabsTrigger>
            {
    /* (2026-ز19) تاب أولياء الأمور — مين موجود ومين ابنه — زي وائل */
  }
            <TabsTrigger value="parents" className="text-xs sm:text-sm gap-1"><UserCheck className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0623\u0648\u0644\u064A\u0627\u0621 \u0627\u0644\u0623\u0645\u0648\u0631", "Parents")}</span></TabsTrigger>
            {
    /* (2026-و29) تاب المجموعات — طلب المستر: تقسيم الطلاب مجموعات بأسماء الأيام */
  }
            <TabsTrigger value="groups" className="text-xs sm:text-sm gap-1"><UsersRound className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A", "Groups")}</span></TabsTrigger>
            <TabsTrigger value="my-students" className="text-xs sm:text-sm gap-1"><BarChart3 className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0637\u0644\u0627\u0628\u064A", "My Students")}</span></TabsTrigger>
            <TabsTrigger value="videos" className="text-xs sm:text-sm gap-1"><VideoIcon className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A", "Videos")}</span></TabsTrigger>
            <TabsTrigger value="homework" className="text-xs sm:text-sm gap-1"><ClipboardList className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A", "Homework")}</span></TabsTrigger>
            <TabsTrigger value="exams" className="text-xs sm:text-sm gap-1"><FileText className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A", "Exams")}</span></TabsTrigger>
            {
    /* (2026-و38) تحليلات الأسئلة — أكتر سؤال الطلاب غلطت فيه + أساميهم — طلب المستر */
  }
            <TabsTrigger value="item-analytics" className="text-xs sm:text-sm gap-1 text-violet-600 dark:text-violet-400"><PieChart className="h-4 w-4" /><span className="hidden sm:inline">{T("\u062A\u062D\u0644\u064A\u0644\u0627\u062A \u0627\u0644\u0623\u0633\u0626\u0644\u0629", "Analytics")}</span></TabsTrigger>
            {
    /* (2026-و40) الكتب والملازم — مكتبة PDF الطالب يفتحها/يحملها */
  }
            <TabsTrigger value="books" className="text-xs sm:text-sm gap-1 text-sky-600 dark:text-sky-400"><BookOpen className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0643\u062A\u0628 \u0648\u0627\u0644\u0645\u0644\u0627\u0632\u0645", "Books")}</span></TabsTrigger>
            {
    /* (2026-و66) الخرائط الذهنية — استوديو توليد خرائط الدروس */
  }
            <TabsTrigger value="mindmaps" className="text-xs sm:text-sm gap-1 text-violet-600 dark:text-violet-400"><Brain className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u062E\u0631\u0627\u0626\u0637 \u0627\u0644\u0630\u0647\u0646\u064A\u0629", "Mind Maps")}</span></TabsTrigger>
            {
    /* (2026-و66) تحدي المستر — نزّل تحدي وادخل بنفسك */
  }
            <TabsTrigger value="teacher-challenge" className="text-xs sm:text-sm gap-1 text-amber-600 dark:text-amber-400"><Swords className="h-4 w-4" /><span className="hidden sm:inline">{T("\u062A\u062D\u062F\u064A \u0627\u0644\u0645\u0633\u062A\u0631", "Challenge")}</span></TabsTrigger>
            <TabsTrigger value="xp-tool" className="text-xs sm:text-sm gap-1 text-orange-600 dark:text-orange-400"><Flame className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0623\u062F\u0627\u0629 \u0627\u0644\u0625\u0643\u0633 \u0628\u064A", "XP Tool")}</span></TabsTrigger>
            {
    /* تاب الجوائز والتحدي — سلاسل + أوسمة + لوحة الترتيب */
  }
            <TabsTrigger value="gamify" className="text-xs sm:text-sm gap-1 text-amber-600 dark:text-amber-400"><Crown className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u062C\u0648\u0627\u0626\u0632 \u0648\u0627\u0644\u062A\u062D\u062F\u064A", "Gamification")}</span></TabsTrigger>
            <TabsTrigger value="announcements" className="text-xs sm:text-sm gap-1"><Megaphone className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0625\u0639\u0644\u0627\u0646\u0627\u062A", "Announcements")}</span></TabsTrigger>
            <TabsTrigger value="community" className="text-xs sm:text-sm gap-1"><MessageSquare className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0645\u062C\u062A\u0645\u0639\u0627\u062A", "Communities")}</span>{newCommunityCount > 0 && <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-white text-[10px] font-bold">{newCommunityCount > 99 ? "99+" : newCommunityCount}</span>}</TabsTrigger>
            <TabsTrigger value="activity" className="text-xs sm:text-sm gap-1"><Activity className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0645\u062A\u0627\u0628\u0639\u0629", "Activity")}</span></TabsTrigger>
            <TabsTrigger value="gallery" className="text-xs sm:text-sm gap-1"><Camera className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0645\u0639\u0631\u0636 \u0627\u0644\u0635\u0648\u0631", "Gallery")}</span></TabsTrigger>
            <TabsTrigger value="cms" className="text-xs sm:text-sm gap-1"><Settings className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0645\u062D\u062A\u0648\u0649", "Content")}</span></TabsTrigger>
            <TabsTrigger value="social" className="text-xs sm:text-sm gap-1"><Link2 className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0631\u0648\u0627\u0628\u0637", "Links")}</span></TabsTrigger>
            <TabsTrigger value="payments" className="text-xs sm:text-sm gap-1 text-amber-600 dark:text-amber-400"><Wallet className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0645\u062F\u0641\u0648\u0639\u0627\u062A", "Payments")}</span>{pendingPayments > 0 && <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold">{pendingPayments}</span>}</TabsTrigger>
            <TabsTrigger value="ai-extract" className="text-xs sm:text-sm gap-1 text-purple-600 dark:text-purple-400"><Sparkles className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0633\u062A\u062E\u0631\u0627\u062C AI", "AI Extract")}</span></TabsTrigger>
            <TabsTrigger value="complaints" className="text-xs sm:text-sm gap-1 text-red-600 dark:text-red-400"><Flag className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0634\u0643\u0627\u0648\u064A", "Complaints")}</span>{newComplaints > 0 && <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold">{newComplaints}</span>}</TabsTrigger>
            {
    /* (ز15) الصفوف الدراسية + مواعيد السنتر — زي Maths-Genius */
  }
            <TabsTrigger value="grades-schedule" className="text-xs sm:text-sm gap-1 text-emerald-600 dark:text-emerald-400"><GraduationCap className="h-4 w-4" /><span className="hidden sm:inline">{T("\u0627\u0644\u0635\u0641\u0648\u0641 \u0648\u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F", "Grades")}</span></TabsTrigger>
          </TabsList>

          <TabsContent value="students"><StudentsManager onStatsRefresh={fetchStats} onViewImage={setImageModalSrc} /></TabsContent>
          <TabsContent value="rejected-students"><RejectedStudentsPanel onStatsRefresh={fetchStats} /></TabsContent>
          {
    /* (2026-ز19) تاب أولياء الأمور */
  }
          <TabsContent value="parents"><ParentsManager adminId={currentAdmin && currentAdmin.id || ""} /></TabsContent>
          {
    /* (2026-و29) تاب المجموعات */
  }
          <TabsContent value="groups"><GroupsManager /></TabsContent>
          <TabsContent value="my-students"><MyStudentsPanel onViewImage={setImageModalSrc} /></TabsContent>
          <TabsContent value="videos"><VideoManager onStatsRefresh={fetchStats} /></TabsContent>
          <TabsContent value="homework">
            <ContentManager
    title="إدارة الواجبات | Homework"
    apiPath="/api/homework"
    itemName="homework"
    fields={{ title: { label: "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0648\u0627\u062C\u0628 | HW Title", type: "text" }, content: { label: "\u0627\u0644\u0645\u062D\u062A\u0648\u0649 | Content", type: "textarea" } }}
    renderTitle={(item) => item.title}
    renderSubtitle={(item) => item.content?.substring(0, 80) || (item.filePath ? `\u{1F4CE} ${item.fileType}` : "")}
    supportFileUpload
    fileCategory="homework"
    acceptedTypes=".pdf,.doc,.docx,image/*"
    supportAnswerKey
    supportThumbnail
    supportMCQ
    onRefresh={fetchStats}
  />
          </TabsContent>
          <TabsContent value="exams"><ExamTrackingPanel onViewImage={setImageModalSrc} /></TabsContent>
          <TabsContent value="item-analytics"><AdminItemAnalytics /></TabsContent>
          {
    /* (2026-و40) الكتب والملازم */
  }
          <TabsContent value="books"><BooksManager /></TabsContent>
          {
    /* (2026-و66) الخرائط الذهنية — لينك يوتيوب/نص → خريطة تفاعلية للطالب */
  }
          <TabsContent value="mindmaps"><MindMapStudio /></TabsContent>
          {
    /* (2026-و66) تحدي المستر — سؤال صعب أسبوعي + لوحة ترتيب + دخول المستر بنفسه */
  }
          <TabsContent value="teacher-challenge"><TeacherChallengePanel /></TabsContent>
          <TabsContent value="xp-tool"><XpAdminTool /></TabsContent>
          {
    /* تاب الجوائز والتحدي — GamifyPanel */
  }
          <TabsContent value="gamify"><GamifyPanel adminId={currentAdmin && currentAdmin.id || ""} /></TabsContent>
          <TabsContent value="announcements">
            <ContentManager
    title="إدارة الإعلانات | Announcements"
    apiPath="/api/announcements"
    itemName="announcements"
    fields={{ title: { label: "\u0639\u0646\u0648\u0627\u0646 | Title", type: "text" }, content: { label: "\u0627\u0644\u0645\u062D\u062A\u0648\u0649 | Content", type: "textarea" } }}
    renderTitle={(item) => item.title}
    renderSubtitle={(item) => item.content?.substring(0, 100) + "..."}
    onRefresh={fetchStats}
  />
          </TabsContent>
          <TabsContent value="community"><CommunityPanel /></TabsContent>
          <TabsContent value="activity"><ActivityPanel /></TabsContent>
          <TabsContent value="gallery"><GalleryManager /></TabsContent>
          <TabsContent value="cms"><CMSPanel /></TabsContent>
          <TabsContent value="social"><SocialLinksPanel /></TabsContent>
          <TabsContent value="payments"><PaymentsPanel onRefresh={fetchStats} /></TabsContent>
          <TabsContent value="ai-extract"><AIExtractionPanel onRefresh={fetchStats} adminId={currentAdmin && currentAdmin.id || ""} /></TabsContent>
          <TabsContent value="complaints"><AdminComplaints /></TabsContent>
          {
    /* (ز15) لوحة الصفوف الدراسية + مواعيد السنتر */
  }
          <TabsContent value="grades-schedule"><GradesSchedulePanel /></TabsContent>
        </Tabs>

        {
    /* Admin Settings Dialog */
  }
        {showSettings && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowSettings(false)}>
            <div className="bg-card border rounded-2xl p-6 w-full max-w-md mx-4 shadow-2xl max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-bold flex items-center gap-2"><Settings className="h-5 w-5 text-primary" />إعدادات الحساب</h3>
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setShowSettings(false)}><X className="h-4 w-4" /></Button>
              </div>
              {settingsLoading ? <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">البريد الإلكتروني الجديد</Label>
                    <Input value={settingsEmail} onChange={(e) => setSettingsEmail(e.target.value)} placeholder="admin@example.com" dir="ltr" type="email" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">كلمة المرور الجديدة (اختياري)</Label>
                    <Input value={settingsNewPass} onChange={(e) => setSettingsNewPass(e.target.value)} placeholder="6 حروف على الأقل" type="password" />
                  </div>
                  <div className="border-t pt-4">
                    <p className="text-[10px] text-muted-foreground mb-2">لكي تحفظ التغييرات، أدخل كلمة المرور الحالية:</p>
                    <div className="space-y-1.5">
                      <Label className="text-xs">كلمة المرور الحالية *</Label>
                      <Input value={settingsOldPass} onChange={(e) => setSettingsOldPass(e.target.value)} placeholder="أدخل كلمة المرور الحالية" type="password" className="border-destructive/30 focus-visible:ring-destructive/30" />
                    </div>
                  </div>
                  {
    /* Resend API Key */
  }
                  <div className="border-t pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-muted-foreground">مفتاح Resend API للإيميلات</p>
                      <Button size="sm" variant="outline" onClick={async () => {
    setResendSaving(true);
    try {
      await fetch("/api/config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resend_api_key: resendApiKey }) });
      toast.success("\u062A\u0645 \u062D\u0641\u0638 \u0645\u0641\u062A\u0627\u062D Resend");
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
    }
    setResendSaving(false);
  }} disabled={resendSaving}>
                        {resendSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                      </Button>
                    </div>
                    <Input value={resendApiKey} onChange={(e) => setResendApiKey(e.target.value)} placeholder="re_xxxxxxxxxxxx" dir="ltr" type="password" className="font-mono text-xs" />
                    <p className="text-[10px] text-muted-foreground">يُستخدم لإرسال إشعارات بالبريد للطلاب. احصل عليه من resend.com</p>
                  </div>
                  {
    /* Hero Developer Portfolio URL */
  }
                  <div className="border-t pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-muted-foreground">رابط Hero Developer Portfolio</p>
                      <Button size="sm" variant="outline" onClick={async () => {
    setHeroDevSaving(true);
    try {
      const res = await fetch("/api/config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hero_developer_url: heroDevUrl }) });
      if (res.ok) {
        const cfg = useAppStore.getState().siteConfig;
        useAppStore.getState().setSiteConfig({ ...cfg, hero_developer_url: heroDevUrl });
        toast.success("\u062A\u0645 \u062D\u0641\u0638 \u0631\u0627\u0628\u0637 Hero Developer");
      } else {
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
    }
    setHeroDevSaving(false);
  }} disabled={heroDevSaving}>
                        {heroDevSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                      </Button>
                    </div>
                    <Input value={heroDevUrl} onChange={(e) => setHeroDevUrl(e.target.value)} placeholder="https://hero-developer-portfolio-11.vercel.app" dir="ltr" type="url" className="font-mono text-xs" />
                    <p className="text-[10px] text-muted-foreground">الرابط يظهر في الهيدر (Hero Developer) والفوتر (Developed by Adam Hawash). غيّره في أي وقت وبيتنعكس فوراً.</p>
                  </div>
                  {
    /* Payment Numbers */
  }
                  <div className="border-t pt-4 space-y-3">
                    <p className="text-xs font-semibold text-muted-foreground">أرقام الدفع (تظهر للطالب عند الدفع)</p>
                    <div className="space-y-1.5">
                      <Label className="text-xs">فودافون كاش</Label>
                      <Input value={vodafoneCash} onChange={(e) => setVodafoneCash(e.target.value)} placeholder="01012345678" dir="ltr" className="font-mono text-xs" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">إنستا باي</Label>
                      <Input value={instapay} onChange={(e) => setInstapay(e.target.value)} placeholder="@username" dir="ltr" className="font-mono text-xs" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">فوري</Label>
                      <Input value={fawry} onChange={(e) => setFawry(e.target.value)} placeholder="01098765432" dir="ltr" className="font-mono text-xs" />
                    </div>
                    <Button size="sm" variant="outline" onClick={async () => {
    setPaymentSaving(true);
    try {
      const res = await fetch("/api/config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payment_vodafone_cash: vodafoneCash, payment_instapay: instapay, payment_fawry: fawry }) });
      if (res.ok) {
        const cfg = useAppStore.getState().siteConfig;
        useAppStore.getState().setSiteConfig({ ...cfg, payment_vodafone_cash: vodafoneCash, payment_instapay: instapay, payment_fawry: fawry });
        toast.success("\u062A\u0645 \u062D\u0641\u0638 \u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062F\u0641\u0639");
      } else {
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
    }
    setPaymentSaving(false);
  }} disabled={paymentSaving}>
                      {paymentSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                    </Button>
                  </div>
                  {
    /* (Z-30) القبول التلقائي للطلاب الجدد — طلب المستر */
  }
                  <div className="border-t pt-4 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">قبول الطلاب الجدد تلقائيًا</p>
                        <p className="text-[10px] text-muted-foreground leading-relaxed">لما يكون مفعّل: أي طالب يسجل يدخل المنصة فورًا من غير انتظار موافقتك. لما يتقفل: التسجيلات تبقى «قيد المراجعة» وتوافق عليها بنفسك من تاب الطلاب.</p>
                      </div>
                      <Switch checked={autoApprove} onCheckedChange={async (v) => {
    setAutoApprove(v);
    setAutoApproveSaving(true);
    try {
      const res = await fetch("/api/config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ student_auto_approve: v ? "1" : "0" }) });
      if (res.ok) {
        const cfg = useAppStore.getState().siteConfig;
        useAppStore.getState().setSiteConfig({ ...cfg, student_auto_approve: v ? "1" : "0" });
        toast.success(v ? "\u0627\u0644\u0642\u0628\u0648\u0644 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0645\u0641\u0639\u0651\u0644 \u2014 \u0627\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u062C\u062F\u062F \u064A\u062F\u062E\u0644\u0648\u0627 \u0641\u0648\u0631\u064B\u0627" : "\u0627\u0644\u0642\u0628\u0648\u0644 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0645\u062A\u0642\u0641\u0644 \u2014 \u0627\u0644\u062A\u0633\u062C\u064A\u0644\u0627\u062A \u062A\u0633\u062A\u0646\u0649 \u0645\u0648\u0627\u0641\u0642\u062A\u0643");
      } else {
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
        setAutoApprove(!v);
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
      setAutoApprove(!v);
    }
    setAutoApproveSaving(false);
  }} disabled={autoApproveSaving} aria-label="قبول الطلاب الجدد تلقائيًا" />
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button onClick={saveSettings} disabled={settingsSaving || !settingsOldPass} className="flex-1">
                      {settingsSaving ? <Loader2 className="h-4 w-4 ml-1 animate-spin" /> : <Save className="h-4 w-4 ml-1" />}
                      {settingsSaving ? "\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638..." : "\u062D\u0641\u0638 \u0627\u0644\u062A\u063A\u064A\u064A\u0631\u0627\u062A"}
                    </Button>
                    <Button variant="outline" onClick={() => {
    setShowSettings(false);
    setSettingsOldPass("");
    setSettingsNewPass("");
  }}>إلغاء</Button>
                  </div>
                </div>}
            </div>
          </div>}
      </div>
      {
    /* Image modal for viewing student answer images */
  }
      <ImageModal imageSrc={imageModalSrc} onClose={function() {
    setImageModalSrc(null);
  }} />
    </div>;
}
function StatCard({ icon: Icon, label, value, color }) {
  return <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${color}`}><Icon className="h-5 w-5" /></div>
        <div><p className="text-2xl font-bold">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div>
      </CardContent>
    </Card>;
}
function StudentsManager({ onStatsRefresh, onViewImage }) {
  const gradesList = useGradesList();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");
  const [filterGrade, setFilterGrade] = useState("");
  const [autoApproveBar, setAutoApproveBar] = useState(null);
  const [autoApproveBarBusy, setAutoApproveBarBusy] = useState(false);
  useEffect(() => {
    var alive = true;
    fetch("/api/config?fresh=1").then(function(r) {
      return r.json();
    }).then(function(cfg) {
      if (alive) setAutoApproveBar(String((cfg && cfg.student_auto_approve) ?? "1") !== "0");
    }).catch(function() {
      if (alive) setAutoApproveBar(true);
    });
    return function() {
      alive = false;
    };
  }, []);
  const toggleAutoApproveBar = async (vArg) => {
    var v = typeof vArg === "boolean" ? vArg : !(autoApproveBar !== false);
    setAutoApproveBar(v);
    setAutoApproveBarBusy(true);
    try {
      const res = await fetch("/api/config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ student_auto_approve: v ? "1" : "0" }) });
      if (res.ok) {
        const cfg = useAppStore.getState().siteConfig;
        useAppStore.getState().setSiteConfig({ ...cfg, student_auto_approve: v ? "1" : "0" });
        toast.success(v ? "\u0627\u0644\u0642\u0628\u0648\u0644 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0645\u0641\u0639\u0651\u0644 \u2014 \u0627\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u062C\u062F\u062F \u064A\u062F\u062E\u0644\u0648\u0627 \u0641\u0648\u0631\u064B\u0627" : "\u0627\u0644\u0642\u0628\u0648\u0644 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0645\u062A\u0642\u0641\u0644 \u2014 \u0627\u0644\u062A\u0633\u062C\u064A\u0644\u0627\u062A \u062A\u0633\u062A\u0646\u0649 \u0645\u0648\u0627\u0641\u0642\u062A\u0643 \u0645\u0646 \u062A\u0627\u0628 \xAB\u0628\u0627\u0646\u062A\u0638\u0627\u0631\xBB");
      } else {
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
        setAutoApproveBar(!v);
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
      setAutoApproveBar(!v);
    }
    setAutoApproveBarBusy(false);
  };
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentProgress, setStudentProgress] = useState(null);
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [search, setSearch] = useState("");
  const filteredStudents = search.trim() ? students.filter(function(s) {
    var q = search.trim().toLowerCase();
    return (s.name || "").toLowerCase().indexOf(q) !== -1 || (s.phone || "").indexOf(q) !== -1 || (s.parentName || "").toLowerCase().indexOf(q) !== -1 || (s.parentPhone || "").indexOf(q) !== -1 || (s.grade || "").toLowerCase().indexOf(q) !== -1;
  }) : students;
  const [waFor, setWaFor] = useState(null);
  const currentAdminIdDup = useAppStore(function(s) {
    return s.currentAdmin && s.currentAdmin.id || "";
  });
  const [dupOpen, setDupOpen] = useState(false);
  const [dupLoading, setDupLoading] = useState(false);
  const [dupGroups, setDupGroups] = useState([]);
  const [dupBusy, setDupBusy] = useState("");
  const scanDuplicates = async () => {
    setDupOpen(true);
    setDupLoading(true);
    setDupGroups([]);
    try {
      const res = await fetch("/api/students/duplicates?adminId=" + encodeURIComponent(currentAdminIdDup));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0641\u062D\u0635");
      setDupGroups(Array.isArray(data.groups) ? data.groups : []);
      if (!data.groups || data.groups.length === 0) toast.success("\u0645\u0641\u064A\u0634 \u0623\u064A \u062D\u0633\u0627\u0628\u0627\u062A \u0645\u0643\u0631\u0631\u0629 \u0645\u0646 \u0646\u0641\u0633 \u0627\u0644\u062C\u0647\u0627\u0632 \u2014 \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u0646\u0636\u064A\u0641\u0629 \u2705");
    } catch (e) {
      toast.error(e.message || "\u062E\u0637\u0623 \u0641\u064A \u0641\u062D\u0635 \u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0627\u0644\u0645\u0643\u0631\u0631\u0629");
    }
    setDupLoading(false);
  };
  const deleteDuplicateSet = async (groupId, deleteIds) => {
    if (!deleteIds.length) return;
    if (!window.confirm("\u062D\u0630\u0641 " + deleteIds.length + " \u062D\u0633\u0627\u0628 \u0645\u0643\u0631\u0631 \u0646\u0647\u0627\u0626\u064A\u064B\u0627\u061F \u0647\u064A\u062A\u062A\u0645\u0633\u062D\u0648\u0627 \u0645\u0646 \u0643\u0644 \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0643\u0644 \u0628\u064A\u0627\u0646\u0627\u062A\u0647\u0645 (\u0646\u0642\u0637/\u0646\u062A\u0627\u064A\u062C/\u0625\u0634\u0639\u0627\u0631\u0627\u062A...) \u0648\u0645\u0627 \u0647\u064A\u0628\u0642\u0627\u0634 \u0645\u0648\u062C\u0648\u062F\u064A\u0646 \u0623\u0635\u0644\u064B\u0627.")) return;
    setDupBusy("g" + groupId);
    try {
      const res = await fetch("/api/students/duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId: currentAdminIdDup, deleteIds })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0630\u0641");
      toast.success("\u062A\u0645 \u062D\u0630\u0641 " + (data.deleted || deleteIds.length) + " \u062D\u0633\u0627\u0628 \u0645\u0643\u0631\u0631 \u0646\u0647\u0627\u0626\u064A\u064B\u0627 \u0645\u0646 \u0643\u0644 \u0627\u0644\u0645\u0646\u0635\u0629 \u{1F5D1}\uFE0F");
      await scanDuplicates();
      loadStudents(false);
      onStatsRefresh();
    } catch (e) {
      toast.error(e.message || "\u062E\u0637\u0623 \u0641\u064A \u062D\u0630\u0641 \u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0627\u0644\u0645\u0643\u0631\u0631\u0629");
    }
    setDupBusy("");
  };
  const deleteOneDuplicate = async (mId, mName) => {
    if (!window.confirm("\u062D\u0630\u0641 \u062D\u0633\u0627\u0628 \xAB" + mName + "\xBB \u0646\u0647\u0627\u0626\u064A\u064B\u0627\u061F \u0647\u064A\u062A\u062A\u0645\u0633\u062D \u0645\u0646 \u0643\u0644 \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0643\u0644 \u0628\u064A\u0627\u0646\u0627\u062A\u0647 \u0648\u0645\u0627 \u0647\u064A\u0628\u0642\u0627\u0634 \u0645\u0648\u062C\u0648\u062F \u0623\u0635\u0644\u064B\u0627.")) return;
    setDupBusy(mId);
    try {
      const res = await fetch("/api/students/duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId: currentAdminIdDup, deleteIds: [mId] })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0630\u0641");
      toast.success("\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u062D\u0633\u0627\u0628 \u0646\u0647\u0627\u0626\u064A\u064B\u0627");
      await scanDuplicates();
      loadStudents(false);
      onStatsRefresh();
    } catch (e) {
      toast.error(e.message || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0630\u0641");
    }
    setDupBusy("");
  };
  const loadStudents = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const params = new URLSearchParams({ pageSize: "1000" });
      if (filter !== "all") params.set("status", filter);
      if (filterGrade) params.set("grade", filterGrade);
      const res = await fetch(`/api/students?${params}`);
      const data = await res.json();
      setStudents(data.students || []);
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0637\u0644\u0627\u0628");
    }
    setLoading(false);
  };
  useEffect(() => {
    loadStudents();
  }, [filter, filterGrade]);
  const loadStudentProgress = async (studentId) => {
    setSelectedStudentId(studentId);
    setLoadingProgress(true);
    try {
      const res = await fetch(`/api/students/${studentId}/progress`);
      const data = await res.json();
      setStudentProgress(data);
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0637\u0627\u0644\u0628");
    }
    setLoadingProgress(false);
  };
  const closeStudentDetails = () => {
    setSelectedStudentId(null);
    setStudentProgress(null);
  };
  const handleAction = async (id, status) => {
    try {
      await fetch(`/api/students/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      toast.success(status === "approved" ? "\u062A\u0645 \u0642\u0628\u0648\u0644 \u0627\u0644\u0637\u0627\u0644\u0628 - \u0645\u062C\u0627\u0646\u064A" : status === "paid" ? "\u062A\u0645 \u062A\u062D\u0648\u064A\u0644 \u0627\u0644\u0637\u0627\u0644\u0628 \u0644\u0628\u0641\u0644\u0648\u0633" : "\u062A\u0645 \u0631\u0641\u0636 \u0627\u0644\u0637\u0627\u0644\u0628 - \u0645\u0634 \u0647\u064A\u062F\u062E\u0644 \u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u0635\u0629 \u062A\u0627\u0646\u064A");
      loadStudents(false);
      onStatsRefresh();
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u062F\u064A\u062B \u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628");
    }
  };
  const handleRejectDelete = async (id) => {
    if (!window.confirm("\u062D\u0630\u0641 \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0647\u0627\u0626\u064A\u064B\u0627\u061F \u0647\u064A\u062A\u062A\u0645\u0633\u062D \u0645\u0646 \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0643\u0644 \u0628\u064A\u0627\u0646\u0627\u062A\u0647 \u0648\u0645\u0627 \u0647\u064A\u0628\u0642\u0627\u0634 \u0645\u0648\u062C\u0648\u062F \u0623\u0635\u0644\u064B\u0627.")) return;
    try {
      const res = await fetch(`/api/students/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0647\u0627\u0626\u064A\u064B\u0627 \u0645\u0646 \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F \u0623\u0635\u0644\u064B\u0627 \u062F\u0644\u0648\u0642\u062A\u064A");
      loadStudents(false);
      onStatsRefresh();
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062D\u0630\u0641 \u0627\u0644\u0637\u0627\u0644\u0628");
    }
  };
  const handleUnbind = async (id) => {
    if (!window.confirm("\u0641\u0643 \u0631\u0628\u0637 \u0627\u0644\u062C\u0647\u0627\u0632\u061F \u0628\u0639\u062F \u0643\u062F\u0647 \u0623\u0648\u0644 \u062C\u0647\u0627\u0632 \u064A\u0639\u0645\u0644\u0647 \u0627\u0644\u0637\u0627\u0644\u0628 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0647\u064A\u0628\u0642\u0649 \u0647\u0648 \u062C\u0647\u0627\u0632 \u062D\u0633\u0627\u0628\u0647 \u0644\u0644\u0623\u0628\u062F.")) return;
    try {
      const res = await fetch(`/api/students/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resetDevice: true }) });
      if (!res.ok) throw new Error();
      toast.success("\u062A\u0645 \u0641\u0643 \u0627\u0644\u0631\u0628\u0637 \u2014 \u0623\u0648\u0644 \u062C\u0647\u0627\u0632 \u064A\u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u0628\u0639\u062F \u0643\u062F\u0647 \u0647\u064A\u0628\u0642\u0649 \u0647\u0648 \u062C\u0647\u0627\u0632 \u0627\u0644\u062D\u0633\u0627\u0628 \u0644\u0644\u0623\u0628\u062F");
      loadStudents(false);
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0641\u0643 \u0627\u0644\u0631\u0628\u0637 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    }
  };
  const statusColors = { pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", approved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400", paid: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", refused: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" };
  const deviceTypeLabels = { mobile: "\u0645\u0648\u0628\u0627\u064A\u0644", tablet: "\u062A\u0627\u0628\u0644\u062A", computer: "\u0643\u0645\u0628\u064A\u0648\u062A\u0631" };
  const deviceIcon = (t) => t === "computer" ? <Monitor className="h-2.5 w-2.5" /> : t === "tablet" ? <Tablet className="h-2.5 w-2.5" /> : <Smartphone className="h-2.5 w-2.5" />;
  const statusLabels = { pending: "\u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629", approved: "\u0645\u0642\u0628\u0648\u0644 (\u0645\u062C\u0627\u0646\u064A)", paid: "\u0628\u0641\u0644\u0648\u0633", rejected: "Rejected", refused: "Refused" };
  if (selectedStudentId && studentProgress) {
    const { summary, videoProgress: vp, examResults: er } = studentProgress;
    return <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">تفاصيل الطالب: {studentProgress.student.name}</CardTitle>
            <Button variant="outline" size="sm" onClick={closeStudentDetails}>رجوع</Button>
          </div>
          <p className="text-xs text-muted-foreground">الصف: {studentProgress.student.grade}</p>
        </CardHeader>
        <CardContent className="space-y-6">
          {
      /* Summary Stats */
    }
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="text-center p-3 rounded-lg bg-purple-500/10"><p className="text-xl font-bold text-purple-600 dark:text-purple-400">{summary.totalVideosWatched}</p><p className="text-[10px] text-muted-foreground">فيديو شاهده</p></div>
            <div className="text-center p-3 rounded-lg bg-blue-500/10"><p className="text-xl font-bold text-blue-600 dark:text-blue-400">{summary.avgWatchPercent}%</p><p className="text-[10px] text-muted-foreground">متوسط المشاهدة</p></div>
            <div className="text-center p-3 rounded-lg bg-emerald-500/10"><p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{summary.avgExamScore}</p><p className="text-[10px] text-muted-foreground">متوسط الامتحانات</p></div>
            <div className="text-center p-3 rounded-lg bg-amber-500/10"><p className="text-xl font-bold text-amber-600 dark:text-amber-400">{summary.examsPassed}/{summary.totalExamsTaken}</p><p className="text-[10px] text-muted-foreground">ناجح/إجمالي</p></div>
          </div>

          {
      /* Video Progress */
    }
          <div>
            <h4 className="font-semibold text-sm mb-3 flex items-center gap-2"><PlayCircle className="h-4 w-4 text-purple-500" />تقدم الفيديوهات ({summary.completedVideos} مكتمل من {summary.totalVideosWatched})</h4>
            {vp.length === 0 ? <p className="text-xs text-muted-foreground text-center py-4">لم يشاهد أي فيديو بعد</p> : <div className="space-y-2 max-h-[250px] overflow-y-auto custom-scrollbar">
                {vp.map((v) => <div key={v.id} className="flex items-center gap-3 p-2 rounded-lg border bg-card">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{v.videoTitle}</p>
                      <p className="text-[10px] text-muted-foreground">{v.videoGrade} | آخر مشاهدة: {new Date(v.lastWatchedAt).toLocaleDateString("ar-EG")}</p>
                    </div>
                    <div className="shrink-0 text-left" style={{ minWidth: "60px" }}>
                      <div className={`text-xs font-bold ${v.percent >= 90 ? "text-emerald-600" : v.percent >= 50 ? "text-amber-600" : "text-red-500"}`}>{v.percent}%</div>
                      <div className="h-1.5 w-full bg-muted rounded-full mt-1"><div className={`h-full rounded-full ${v.percent >= 90 ? "bg-emerald-500" : v.percent >= 50 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${v.percent}%` }} /></div>
                    </div>
                  </div>)}
              </div>}
          </div>

          {
      /* Exam Results */
    }
          <div>
            <h4 className="font-semibold text-sm mb-3 flex items-center gap-2"><Trophy className="h-4 w-4 text-amber-500" />نتائج الامتحانات</h4>
            {er.length === 0 ? <p className="text-xs text-muted-foreground text-center py-4">لم يؤدِ أي امتحان بعد</p> : <div className="space-y-2 max-h-[250px] overflow-y-auto custom-scrollbar">
                {er.map((e) => <div key={e.id} className="flex items-center gap-3 p-2 rounded-lg border bg-card">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{e.examTitle}</p>
                      <p className="text-[10px] text-muted-foreground">{e.examGrade} | {new Date(e.submittedAt).toLocaleDateString("ar-EG")}</p>
                    </div>
                    <div className="shrink-0 text-left" style={{ minWidth: "60px" }}>
                      <div className={`text-xs font-bold ${e.passed ? "text-emerald-600" : "text-red-500"}`}>{e.score}/{e.maxScore}</div>
                      <Badge className={`text-[9px] mt-1 ${e.passed ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{e.passed ? "\u0646\u0627\u062C\u062D" : "\u0639\u0627\u064A\u0632 \u0645\u0631\u0627\u062C\u0639\u0629"}</Badge>
                    </div>
                  </div>)}
              </div>}
          </div>
        </CardContent>
      </Card>;
  }
  if (selectedStudentId && loadingProgress) {
    return <Card>
        <CardContent className="flex justify-center py-10"><PlatformLoader variant="compact" label="جاري تحميل بيانات الطالب..." /></CardContent>
      </Card>;
  }
  return <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <CardTitle className="text-lg">إدارة الطلاب</CardTitle>
          <div className="flex gap-1 flex-wrap items-center">
            {
    /* (2026-ص2) بحث الطلاب — بالاسم أو رقم الطالب أو ولي الأمر */
  }
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              <input
    type="text"
    value={search}
    onChange={(e) => setSearch(e.target.value)}
    placeholder="🔍 ابحث باسم الطالب أو رقمه..."
    className="h-8 rounded-md border border-input bg-transparent pl-3 pr-8 text-xs min-w-[190px]"
    aria-label="ابحث عن طالب بالاسم أو رقم الهاتف أو ولي الأمر"
  />
            </div>
            <select value={filterGrade} onChange={(e) => setFilterGrade(e.target.value)} className="h-8 rounded-md border border-input bg-transparent px-2 text-xs">
              <option value="">كل الصفوف</option>
              {gradesList.map((g) => <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>)}
            </select>
            <div className="flex gap-1 bg-muted rounded-lg p-1">
              {["pending", "all", "approved", "paid"].map((f) => <Button key={f} variant={filter === f ? "default" : "ghost"} size="sm" className="text-xs h-7 px-2" onClick={() => setFilter(f)}>
                  {f === "pending" ? "\u0628\u0627\u0646\u062A\u0638\u0627\u0631" : f === "approved" ? "\u0645\u0642\u0628\u0648\u0644 (\u0645\u062C\u0627\u0646\u064A)" : f === "paid" ? "\u0628\u0641\u0644\u0648\u0633" : "\u0627\u0644\u0643\u0644"}
                </Button>)}
            </div>
            {
    /* (Z-36c) القبول التلقائي بقى سويتش حقيقي في تاب الطلاب — طلب المستر حرفيًا:
      «عايز الزرار يبقى زي سويتش زي بتاع زيكولا ماث» — نفس سويتش شاشة الإعدادات
      (Z-30) ونفس المفتاح student_auto_approve — مفتاح واحد لكل حتة */
  }
            <div
    className="flex items-center gap-2 h-8 pl-2.5 pr-2 rounded-lg border bg-card"
    title="لما يكون مفعّل: أي طالب يسجل يدخل المنصة فورًا. لما يتقفل: التسجيلات تبقى «قيد المراجعة» وتوافق عليها من تاب «بانتظار»"
  >
              {autoApproveBarBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" /> : <Zap className={"h-3.5 w-3.5 shrink-0 " + (autoApproveBar ? "text-emerald-500" : "text-muted-foreground")} />}
              <span className="text-xs font-medium whitespace-nowrap">القبول التلقائي</span>
              <Switch
    checked={autoApproveBar === true}
    onCheckedChange={function(v) {
      toggleAutoApproveBar(v);
    }}
    disabled={autoApproveBarBusy || autoApproveBar === null}
    aria-label="قبول الطلاب الجدد تلقائيًا"
  />
              <span className={"text-[10px] font-bold whitespace-nowrap " + (autoApproveBar ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
                {autoApproveBar === null ? "..." : autoApproveBar ? "\u0645\u0641\u0639\u0651\u0644" : "\u0645\u062A\u0642\u0641\u0644"}
              </span>
            </div>
            {
    /* (وN9 — طلب المستر) أداة الحسابات المكررة من نفس الجهاز — فحص + حذف نهائي */
  }
            <Button
    size="sm"
    variant="outline"
    className="h-8 gap-1 text-xs"
    onClick={scanDuplicates}
    title="فحص الطلاب اللي عندهم أكتر من حساب على نفس الجهاز"
  >
              <UsersRound className="h-3.5 w-3.5" />
              حسابات مكررة
            </Button>
            {
    /* (ز19) فلتر Rejected اتشال — الحذف بقى نهائي حقيقي ومفيش رفض خالص (طلب المستر) */
  }
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : students.length === 0 ? <p className="text-center text-muted-foreground py-10 text-sm">لا يوجد طلاب</p> : filteredStudents.length === 0 ? <p className="text-center text-muted-foreground py-10 text-sm">مفيش طالب مطابق للبحث — جرب اسم أو رقم تاني</p> : <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar">
            {filteredStudents.map((s) => <div key={s.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 rounded-lg border bg-card">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm">{s.name}</span>
                    <Badge variant="secondary" className={`text-[10px] ${statusColors[s.status]}`}>{statusLabels[s.status]}</Badge>
                    {s.allowAllDevices === true ? <Badge className="text-[9px] bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 flex items-center gap-0.5"><ShieldCheck className="h-2.5 w-2.5" />سماح كل الأجهزة</Badge> : s.deviceId || s.creationDeviceId ? <Badge variant="outline" className="text-[9px] border-primary/40 text-primary flex items-center gap-0.5">{deviceIcon(s.deviceType)}مربوط بجهاز{deviceTypeLabels[s.deviceType] ? " \u2014 " + deviceTypeLabels[s.deviceType] : ""}</Badge> : <Badge variant="outline" className="text-[9px] text-muted-foreground">هيتربط بأول جهاز يدخل بيه</Badge>}
                    {s.loginCount > 0 && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><Eye className="h-3 w-3" />{s.loginCount} دخول</span>}
                    {s.watchedVideoCount > 0 && <span className="text-[10px] text-purple-600 dark:text-purple-400 flex items-center gap-0.5"><VideoIcon className="h-3 w-3" />{s.watchedVideoCount} فيديو</span>}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap" dir="ltr">
                    <p className="text-xs text-muted-foreground">{s.phone}</p>
                    {
    /* (2026-و29) طلب المستر الحرفي: الرقم والباسورد اللي الطالب دخل بيه
       ظاهرين في اللوحة عشان نساعده لما ينسى — زرار نسخ جنب كل واحد */
  }
                    {s.password ? <button
    type="button"
    className="text-[10px] font-mono bg-muted hover:bg-muted/70 border border-border rounded px-1.5 py-0.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
    title="اضغط لنسخ كلمة السر"
    onClick={function() {
      try {
        navigator.clipboard.writeText(String(s.password || ""));
        toast.success("\u062A\u0645 \u0646\u0633\u062E \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 \u2014 \u0627\u0628\u0639\u062A\u0647\u0627 \u0644\u0644\u0637\u0627\u0644\u0628");
      } catch (e) {
        toast.error("\u0627\u0646\u0633\u062E\u0647\u0627 \u064A\u062F\u0648\u064A\u064B\u0627: " + s.password);
      }
    }}
  >🔑 {s.password}</button> : <span className="text-[10px] text-muted-foreground">🔑 —</span>}
                  </div>
                  <p className="text-xs text-muted-foreground">ولي الأمر: {s.parentName} <span dir="ltr">({s.parentPhone})</span></p>
                  <div className="flex items-center gap-3 flex-wrap">
                    <Badge variant="outline" className="text-[10px]">{s.grade}</Badge>
                    {s.lastLogin && <p className="text-[10px] text-muted-foreground">آخر دخول: {new Date(s.lastLogin).toLocaleDateString("ar-EG")}</p>}
                  </div>
                  {
    /* محاولات الدخول الممنوعة — سطر نظيف بالعربي من غير أي أكواد تقنية */
  }
                  {s.lastDeviceBlock?.createdAt && s.allowAllDevices !== true && <p className="text-[10px] text-red-600 dark:text-red-400 leading-relaxed">
                      ⛔ في محاولات دخول من جهاز تاني اترفضت — آخر محاولة: {new Date(s.lastDeviceBlock.createdAt).toLocaleString("ar-EG", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </p>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20" onClick={() => loadStudentProgress(s.id)} title="تفاصيل"><BarChart3 className="h-4 w-4" /></Button>
                  {
    /* (و81) رسالة واتساب لولي الأمر — نتايج الامتحانات والواجبات ونسبة المشاهدة في رسالة قابلة للتعديل */
  }
                  <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs gap-1 border-green-500 text-green-700 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-900/20" onClick={() => setWaFor(s)} title="رسالة واتساب لولي الأمر بنتايج الامتحانات والواجبات ونسبة المشاهدة">
                    <MessageCircle className="h-3.5 w-3.5" />
                    رسالة لولي الأمر
                  </Button>
                  {
    /* فك الربط — التحكم الوحيد: بعد الفك أول جهاز يدخل بيبقى جهاز الحساب للأبد */
  }
                  {(s.deviceId || s.creationDeviceId) && s.allowAllDevices !== true && <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs border-amber-400 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400" onClick={() => handleUnbind(s.id)} title="فك ربط الجهاز — أول جهاز يسجل دخول بعد كده هيبقى هو جهاز الحساب الجديد للأبد"><RotateCcw className="h-3.5 w-3.5" />فك الربط</Button>}
                  {s.status === "pending" && <>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20" onClick={() => handleAction(s.id, "approved")} title="مقبول - مجاني"><Check className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20" onClick={() => handleAction(s.id, "paid")} title="بفلوس"><span className="text-sm font-bold">$</span></Button>
                                      </>}
                  {s.status === "approved" && <>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20" onClick={() => handleAction(s.id, "paid")} title="تحويل لبفلوس"><span className="text-sm font-bold">$</span></Button>
                                          </>}
                  {s.status === "paid" && <>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20" onClick={() => handleAction(s.id, "approved")} title="تحويل لمجاني"><Check className="h-4 w-4" /></Button>
                                          </>}
                  {s.status === "rejected" && <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20" onClick={() => handleAction(s.id, "approved")} title="Un-reject and approve student"><Check className="h-4 w-4" /></Button>}
                  {
    /* (ز19 — طلب المستر): زرار الباسكت = حذف نهائي حقيقي — الطالب مش موجود أصلًا */
  }
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleRejectDelete(s.id)} title="حذف نهائي من النظام"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>)}
          </div>}
      </CardContent>
      {
    /* (وN9 — طلب المستر) دايلوج الحسابات المكررة من نفس الجهاز — الأدلة + الحذف */
  }
      <Dialog open={dupOpen} onOpenChange={setDupOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto custom-scrollbar sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <UsersRound className="h-4 w-4 text-primary" />
              الحسابات المكررة من نفس الجهاز
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs leading-relaxed text-muted-foreground">
            فحص كل الطلاب اللي بيشاركوا نفس هوية الجهاز أو نفس بصمة الجهاز. الاحتفاظ المقترح = الحساب الأصلي (الأقدم والأكثر دخولًا والمربوط فعلاً بالجهاز). الحذف نهائي من كل المنصة بكل بيانات الطالب.
          </p>
          {dupLoading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : dupGroups.length === 0 ? <p className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900/40 dark:bg-emerald-950/30 px-4 py-6 text-center text-sm font-bold text-emerald-700 dark:text-emerald-300">
              مفيش أي حسابات مكررة — كل طالب ليه جهازه بس ✅
            </p> : <div className="space-y-3">
              {dupGroups.map((g, gi) => <div key={gi} className="rounded-xl border bg-card p-3">
                  <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <Badge variant="outline" className={g.strength === "strong" ? "border-red-300 text-red-600 dark:text-red-400" : "border-amber-300 text-amber-600 dark:text-amber-400"}>
                      {g.strength === "strong" ? "\u0646\u0641\u0633 \u0647\u0648\u064A\u0629 \u0627\u0644\u062C\u0647\u0627\u0632" : "\u0628\u0635\u0645\u0629 \u0645\u062A\u0634\u0627\u0628\u0647\u0629 (\u0645\u062D\u062A\u0627\u062C \u062A\u0623\u0643\u064A\u062F\u0643)"}
                    </Badge>
                    {g.sameName && <Badge variant="outline" className="border-red-300 text-red-600 dark:text-red-400">نفس الاسم</Badge>}
                    {g.sameParentPhone && <Badge variant="outline" className="border-red-300 text-red-600 dark:text-red-400">نفس ولي الأمر</Badge>}
                    <span className="text-muted-foreground">{g.members.length} حسابات</span>
                  </div>
                  <div className="space-y-1.5">
                    {g.members.map((m) => <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-2.5 py-1.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-bold">
                            {m.id === g.suggestedKeepId && <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">احتفظ</Badge>}
                            {m.allowAllDevices && <Badge variant="outline" className="text-[9px]">سماح كل الأجهزة</Badge>}
                            <span className="truncate">{m.name}</span>
                            <span className="text-[10px] text-muted-foreground" dir="ltr">{m.phone}</span>
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {m.grade || "\u2014"} • {m.loginCount} دخول • اتعمل {m.createdAt ? new Date(m.createdAt).toLocaleDateString("ar-EG") : "\u2014"}
                          </div>
                        </div>
                        {m.id !== g.suggestedKeepId ? <Button
    size="sm"
    variant="outline"
    className="h-7 shrink-0 gap-1 border-red-200 text-[11px] text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
    disabled={dupBusy === m.id || dupBusy === "g" + gi}
    onClick={() => deleteOneDuplicate(m.id, m.name)}
  >
                            {dupBusy === m.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                            حذف
                          </Button> : <Badge variant="outline" className="shrink-0 text-[9px] text-emerald-600 dark:text-emerald-400">الأصلي</Badge>}
                      </div>)}
                  </div>
                  {g.suggestedDeleteIds.length > 0 && <Button
    size="sm"
    variant="outline"
    className="mt-2 h-8 w-full gap-1 border-red-200 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
    disabled={dupBusy === "g" + gi}
    onClick={() => deleteDuplicateSet(gi, g.suggestedDeleteIds)}
  >
                      {dupBusy === "g" + gi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      احذف المكرر تلقائيًا ({g.suggestedDeleteIds.length})
                    </Button>}
                </div>)}
            </div>}
        </DialogContent>
      </Dialog>
      {
    /* (و81) رسالة واتساب لولي الأمر — نص جاهز قابل للتعديل + إرسال أو نسخ */
  }
      <WhatsAppParentDialog student={waFor} onOpenChange={(v) => {
    if (!v) setWaFor(null);
  }} />
    </Card>;
}
function VideoManager({ onStatsRefresh }) {
  const gradesList = useGradesList();
  const currentAdminId = useAppStore(function(s) {
    return s.currentAdmin?.id || "";
  });
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formGrade, setFormGrade] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formFile, setFormFile] = useState(null);
  const [formThumbnail, setFormThumbnail] = useState(null);
  const [formThumbnailUrl, setFormThumbnailUrl] = useState("");
  const [autoThumbRef, setAutoThumbRef] = useState("");
  const [thumbCapturing, setThumbCapturing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [filterGrade, setFilterGrade] = useState("");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [selectedVideoForSchedule, setSelectedVideoForSchedule] = useState(null);
  const [groupScheduleOpen, setGroupScheduleOpen] = useState(false);
  const [selectedVideoForGroups, setSelectedVideoForGroups] = useState(null);
  const [scheduleStudents, setScheduleStudents] = useState([]);
  const [hiddenStudents, setHiddenStudents] = useState([]);
  const [scheduleUnlockAt, setScheduleUnlockAt] = useState("");
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [allStudents, setAllStudents] = useState([]);
  const videoFileRef = useRef(null);
  const thumbFileRef = useRef(null);
  const [formIsMulti, setFormIsMulti] = useState(false);
  const [formGroupKey, setFormGroupKey] = useState("");
  const [formGroupTitle, setFormGroupTitle] = useState("");
  const [formGroupGrade, setFormGroupGrade] = useState("");
  const [expandedGroup, setExpandedGroup] = useState("");
  const [movingOrder, setMovingOrder] = useState(false);
  const [noteTarget, setNoteTarget] = useState(null);
  const [noteText, setNoteText] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const loadVideos = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const params = new URLSearchParams({ pageSize: "100" });
      if (currentAdminId) params.set("adminId", currentAdminId);
      if (filterGrade) params.set("grade", filterGrade);
      const res = await fetch(`/api/videos?${params}`);
      if (!res.ok) {
        try {
          const errData = await res.json();
          toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A: " + (errData.error || ""), { duration: 8e3 });
        } catch {
          toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631", { duration: 8e3 });
        }
      } else {
        const data = await res.json();
        setVideos(data.videos || []);
      }
    } catch (err) {
      toast.error("\u062E\u0637\u0623: " + (err.message || ""), { duration: 8e3 });
    }
    setLoading(false);
  };
  useEffect(() => {
    loadVideos();
  }, [filterGrade]);
  const saveLessonNote = async () => {
    if (!noteTarget) return;
    setNoteSaving(true);
    try {
      const results = await Promise.all(noteTarget.ids.map(function(id) {
        return fetch("/api/videos/" + id, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ adminId: currentAdminId, note: noteText })
        });
      }));
      const failed = results.filter(function(r) {
        return !r.ok;
      }).length;
      if (failed > 0) {
        toast.error("\u0627\u062A\u062D\u0641\u0638\u062A \u0628\u0639\u0636 \u0627\u0644\u0623\u062C\u0632\u0627\u0621 \u0628\u0633 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A", { duration: 6e3 });
      } else {
        toast.success(noteText.trim() ? "\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0629 \u2014 \u0647\u062A\u0638\u0647\u0631 \u0644\u0644\u0637\u0644\u0627\u0628 \u0623\u0648\u0644 \u0645\u0627 \u064A\u0641\u062A\u062D\u0648\u0627 \u0627\u0644\u062F\u0631\u0633" : "\u062A\u0645 \u0645\u0633\u062D \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0629");
      }
      setNoteTarget(null);
      loadVideos(false);
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    }
    setNoteSaving(false);
  };
  const uploadFileWithProgress = async (file, category, onProgress, statusMsg) => {
    const result = await chunkedUpload(file, category, onProgress, statusMsg);
    return result.filePath;
  };
  const handleSubmit = async () => {
    if (formGroupKey) {
      if (!formGrade) {
        toast.error("\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0635\u0641 \u0627\u0644\u0623\u0648\u0644 \u2014 \u0628\u0646\u0641\u0633 \u0635\u0641 \u0627\u0644\u062F\u0631\u0633 \u0627\u0644\u0623\u0635\u0644\u064A");
        return;
      }
      if (!formUrl && !formFile) {
        toast.error("\u0623\u062F\u062E\u0644 \u0631\u0627\u0628\u0637 \u0641\u064A\u062F\u064A\u0648 (\u064A\u0648\u062A\u064A\u0648\u0628 \u0623\u0648 \u0623\u064A \u0645\u0648\u0642\u0639) \u0623\u0648 \u0627\u0631\u0641\u0639 \u0645\u0644\u0641 \u0641\u064A\u062F\u064A\u0648");
        return;
      }
    } else {
      if (!formTitle.trim() || !formGrade) {
        toast.error("\u0623\u062F\u062E\u0644 \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0648\u0627\u062E\u062A\u0631 \u0627\u0644\u0635\u0641");
        return;
      }
      if (!formUrl && !formFile) {
        toast.error("\u0623\u062F\u062E\u0644 \u0631\u0627\u0628\u0637 \u0641\u064A\u062F\u064A\u0648 (\u064A\u0648\u062A\u064A\u0648\u0628 \u0623\u0648 \u0623\u064A \u0645\u0648\u0642\u0639) \u0623\u0648 \u0627\u0631\u0641\u0639 \u0645\u0644\u0641 \u0641\u064A\u062F\u064A\u0648");
        return;
      }
    }
    setSubmitting(true);
    setUploading(true);
    try {
      let videoPath = "";
      let videoType = "";
      let thumbnailPath = "";
      if (formFile) {
        setUploadStatus("\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648...");
        videoPath = await uploadFileWithProgress(formFile, "videos", setUploadProgress, setUploadStatus);
        videoType = formFile.type;
      }
      if (formThumbnail) {
        setUploadStatus("\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629...");
        setUploadProgress(0);
        thumbnailPath = await uploadFileWithProgress(formThumbnail, "thumbnails", setUploadProgress, setUploadStatus);
      }
      setUploadStatus("\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638...");
      const body = {
        title: formTitle.trim(),
        grade: formGrade,
        url: formUrl.trim(),
        price: formPrice.trim() || "0"
      };
      if (videoPath) {
        body.filePath = videoPath;
        body.fileType = videoType;
      }
      if (thumbnailPath) {
        body.thumbnail = thumbnailPath;
      } else if (formThumbnailUrl.trim()) {
        body.thumbnail = formThumbnailUrl.trim();
      }
      body.adminId = currentAdminId;
      if (formGroupKey) {
        body.groupKey = formGroupKey;
        if (!formTitle.trim()) body.title = "\u0627\u0644\u062C\u0632\u0621 " + ((videos.filter(function(x) {
          return x.groupKey === formGroupKey;
        }).length || 0) + 1);
      } else if (formIsMulti) {
        body.isMulti = "1";
      }
      const res = await fetch("/api/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        toast.success(formGroupKey ? "\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u062C\u0632\u0621 \u0644\u0644\u062F\u0631\u0633 \u0628\u0646\u062C\u0627\u062D!" : "\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0628\u0646\u062C\u0627\u062D! \u0633\u064A\u0638\u0647\u0631 \u0644\u0644\u0635\u0641 " + formGrade);
        setShowForm(false);
        setFormTitle("");
        setFormUrl("");
        setFormGrade("");
        setFormPrice("");
        setFormFile(null);
        setFormThumbnail(null);
        setFormThumbnailUrl("");
        setAutoThumbRef("");
        setFormIsMulti(false);
        setFormGroupKey("");
        setFormGroupTitle("");
        setFormGroupGrade("");
        loadVideos(false);
        onStatsRefresh();
      } else {
        var errDetail = "";
        try {
          const d = await res.json();
          errDetail = String(d.error || d.detail || "");
        } catch {
          errDetail = "\u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0631\u062C\u0651\u0639 \u0643\u0648\u062F " + res.status;
        }
        toast.error(errDetail ? "\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0627 \u0627\u062A\u0636\u0627\u0641\u0634: " + errDetail : "\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0627 \u0627\u062A\u0636\u0627\u0641\u0634 \u2014 \u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631\u060C \u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A", { duration: 1e4 });
      }
    } catch (err) {
      var netMsg = String(err && err.message ? err.message : "");
      toast.error("\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0627 \u0627\u062A\u0636\u0627\u0641\u0634 \u2014 \u0645\u0634\u0643\u0644\u0629 \u0627\u062A\u0635\u0627\u0644 \u0628\u0627\u0644\u0633\u064A\u0631\u0641\u0631: " + (netMsg || "\u0627\u0644\u0634\u0628\u0643\u0629 \u0645\u0642\u0637\u0648\u0639\u0629"), { duration: 1e4 });
    }
    setSubmitting(false);
    setUploading(false);
    setUploadProgress(0);
    setUploadStatus("");
  };
  const handleDelete = async (id) => {
    try {
      await fetch(`/api/videos/${id}?adminId=${encodeURIComponent(currentAdminId)}`, { method: "DELETE" });
      toast.success("\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0641\u064A\u062F\u064A\u0648");
      loadVideos(false);
      onStatsRefresh();
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0630\u0641");
    }
  };
  const movePart = async function(groupVideos, idx, dir) {
    if (!groupVideos.length) return;
    const target = idx + dir;
    if (target < 0 || target >= groupVideos.length) return;
    const arr = groupVideos.slice();
    const tmp = arr[idx];
    arr[idx] = arr[target];
    arr[target] = tmp;
    const orders = arr.map(function(v, i) {
      return { id: v.id, orderIndex: i };
    });
    setMovingOrder(true);
    try {
      const res = await fetch("/api/videos/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId: currentAdminId, orders })
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u062A\u0631\u062A\u064A\u0628");
        await loadVideos(false);
      } else {
        var d = null;
        try {
          d = await res.json();
        } catch {
        }
        toast.error("\u0641\u0634\u0644 \u062D\u0641\u0638 \u0627\u0644\u062A\u0631\u062A\u064A\u0628: " + (d && d.error ? d.error : "\u062E\u0637\u0623 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641"));
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setMovingOrder(false);
  };
  const unitList = useMemo(function() {
    const units = [];
    const seen = /* @__PURE__ */ new Set();
    videos.forEach(function(v) {
      const k = String(v.groupKey || "");
      if (!k) {
        units.push({ type: "single", v, grade: String(v.grade || "") });
        return;
      }
      if (seen.has(k)) return;
      seen.add(k);
      const parts = videos.filter(function(x) {
        return String(x.groupKey || "") === k;
      }).slice().sort(function(a, b) {
        return (a.orderIndex || 0) - (b.orderIndex || 0);
      });
      units.push({ type: "group", key: k, title: parts[0] ? parts[0].title : k, grade: parts[0] ? String(parts[0].grade || "") : "", price: parts[0] ? Number(parts[0].price || 0) : 0, parts });
    });
    return units;
  }, [videos]);
  const moveLesson = async function(unitIdx, dir) {
    const units = unitList.slice();
    const target = unitIdx + dir;
    if (target < 0 || target >= units.length) return;
    const tmp = units[unitIdx];
    units[unitIdx] = units[target];
    units[target] = tmp;
    setMovingOrder(true);
    try {
      const res = await fetch("/api/videos/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId: currentAdminId,
          mode: "lessons",
          units: units.map(function(u) {
            return u.type === "group" ? u.parts.map(function(p) {
              return p.id;
            }) : [u.v.id];
          })
        })
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u062A\u0631\u062A\u064A\u0628");
        await loadVideos(false);
      } else {
        var d = null;
        try {
          d = await res.json();
        } catch {
        }
        toast.error("\u0641\u0634\u0644 \u062D\u0641\u0638 \u0627\u0644\u062A\u0631\u062A\u064A\u0628: " + (d && d.error ? d.error : "\u062E\u0637\u0623 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641"));
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setMovingOrder(false);
  };
  const loadStudentsForSchedule = async (grade) => {
    try {
      var res = await fetch("/api/students?pageSize=200" + (grade ? "&grade=" + encodeURIComponent(grade) : ""));
      var data = await res.json();
      setAllStudents((data.students || []).filter(function(s) {
        return s.status === "approved" || s.status === "paid";
      }));
    } catch {
      setAllStudents([]);
    }
  };
  const [lessonHideOpen, setLessonHideOpen] = useState(false);
  const [lessonHideGroup, setLessonHideGroup] = useState(null);
  const [lessonHideStudents, setLessonHideStudents] = useState([]);
  const [lessonHideSelected, setLessonHideSelected] = useState([]);
  const [lessonHideSaving, setLessonHideSaving] = useState(false);
  const [lessonPriceOpen, setLessonPriceOpen] = useState(false);
  const [lessonPriceGroup, setLessonPriceGroup] = useState(null);
  const [lessonPriceValue, setLessonPriceValue] = useState("");
  const [lessonPriceSaving, setLessonPriceSaving] = useState(false);
  const openLessonPrice = function(key, grade, title, price, videoId) {
    setLessonPriceGroup({ key, grade, title, price, videoId: videoId || "" });
    setLessonPriceValue(price > 0 ? String(price) : "");
    setLessonPriceOpen(true);
  };
  const handleLessonPriceSave = async function() {
    if (!lessonPriceGroup) return;
    setLessonPriceSaving(true);
    try {
      var res = await fetch("/api/videos/lesson-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupKey: lessonPriceGroup.key, videoId: lessonPriceGroup.videoId || "", price: Number(lessonPriceValue) || 0 })
      });
      var data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "failed");
      toast.success("\u2713 Price saved: " + (Number(lessonPriceValue) || 0) + " EGP" + (lessonPriceGroup.key ? " \u2014 applied to all parts of the lesson" : " \u2014 this video is now paid for free-tier students"));
      setLessonPriceOpen(false);
      loadVideos(false);
    } catch (e) {
      toast.error("Could not save the lesson price \u2014 try again");
    } finally {
      setLessonPriceSaving(false);
    }
  };
  const openLessonHide = async function(gKey, grade, title, parts) {
    setLessonHideGroup({ key: gKey, title, grade, parts });
    setLessonHideOpen(true);
    setLessonHideStudents([]);
    try {
      var res = await fetch("/api/students?pageSize=200&grade=" + encodeURIComponent(grade));
      var data = await res.json();
      setLessonHideStudents((data.students || []).filter(function(s) {
        return s.status === "approved" || s.status === "paid";
      }));
    } catch {
      setLessonHideStudents([]);
    }
    try {
      var r2 = await fetch("/api/lesson-hide?groupKey=" + encodeURIComponent(gKey));
      var d2 = await r2.json();
      setLessonHideSelected(d2.studentIds || []);
    } catch {
      setLessonHideSelected([]);
    }
  };
  const handleLessonHideSave = async function() {
    if (!lessonHideGroup) return;
    setLessonHideSaving(true);
    try {
      var res = await fetch("/api/lesson-hide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupKey: lessonHideGroup.key, grade: lessonHideGroup.grade, studentIds: lessonHideSelected })
      });
      if (res.ok) {
        toast.success(lessonHideSelected.length > 0 ? "Lesson hidden from the selected students \u2014 they will not see it at all" : "Lesson unhidden \u2014 it is visible to everyone again");
        setLessonHideOpen(false);
      } else {
        toast.error("Failed to save");
      }
    } catch {
      toast.error("Connection error");
    }
    setLessonHideSaving(false);
  };
  const loadExistingSchedule = async (videoId) => {
    try {
      var res = await fetch("/api/video-schedule?videoId=" + videoId);
      var data = await res.json();
      if (data.schedules && data.schedules.length > 0) {
        var sch = data.schedules[0];
        setScheduleStudents(sch.studentIds || []);
        setHiddenStudents(sch.hiddenStudentIds || []);
        if (sch.unlockAt) {
          var d = new Date(sch.unlockAt);
          var local = new Date(d.getTime() - d.getTimezoneOffset() * 6e4);
          setScheduleUnlockAt(local.toISOString().slice(0, 16));
        } else {
          setScheduleUnlockAt("");
        }
      } else {
        setScheduleStudents([]);
        setHiddenStudents([]);
        setScheduleUnlockAt("");
      }
    } catch {
    }
  };
  const handleScheduleSave = async () => {
    if (!selectedVideoForSchedule) return;
    if (!scheduleUnlockAt && scheduleStudents.length === 0 && hiddenStudents.length === 0) {
      toast.error("\u062D\u062F\u062F \u0648\u0642\u062A \u0623\u0648 \u0637\u0644\u0627\u0628 \u0644\u0644\u062C\u062F\u0648\u0644\u0629 \u0623\u0648 \u0627\u0644\u0625\u062E\u0641\u0627\u0621");
      return;
    }
    setScheduleSaving(true);
    try {
      var res = await fetch("/api/video-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId: selectedVideoForSchedule.id,
          studentIds: scheduleStudents,
          unlockAt: scheduleUnlockAt ? new Date(scheduleUnlockAt).toISOString() : null,
          hiddenStudentIds: hiddenStudents
        })
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0627\u0644\u062D\u0641\u0638 - \u0627\u0644\u062C\u062F\u0648\u0644\u0629 \u0648\u0627\u0644\u0625\u062E\u0641\u0627\u0621");
        setScheduleOpen(false);
        setScheduleStudents([]);
        setHiddenStudents([]);
        setScheduleUnlockAt("");
      } else {
        toast.error("\u0641\u0634\u0644 \u0627\u0644\u062D\u0641\u0638");
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setScheduleSaving(false);
  };
  const getYouTubeId = (url) => {
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/|live\/))([\w-]{11})/);
    return match ? match[1] : null;
  };
  const applyAutoThumb = function(val) {
    setAutoThumbRef(val);
    setFormThumbnailUrl(val);
  };
  const handleVideoUrlChange = function(val) {
    setFormUrl(val);
    var ytId = getYouTubeId(val);
    var nextAuto = ytId ? "https://i.ytimg.com/vi/" + ytId + "/hqdefault.jpg" : "";
    if (nextAuto) {
      applyAutoThumb(nextAuto);
    } else if (autoThumbRef && formThumbnailUrl === autoThumbRef) {
      applyAutoThumb("");
    }
  };
  const captureVideoFrame = async function(file) {
    return new Promise(function(resolve) {
      var url = "";
      try {
        url = URL.createObjectURL(file);
      } catch (e) {
        resolve("");
        return;
      }
      var v = document.createElement("video");
      v.preload = "metadata";
      v.muted = true;
      var settled = false;
      var done = function(val) {
        if (settled) return;
        settled = true;
        try {
          URL.revokeObjectURL(url);
        } catch (e) {
        }
        resolve(val);
      };
      var timer = setTimeout(function() {
        done("");
      }, 1e4);
      v.onloadedmetadata = function() {
        try {
          var t = isFinite(v.duration) && v.duration > 0 ? Math.min(Math.max(v.duration * 0.1, 0.5), 3) : 1;
          v.onseeked = function() {
            try {
              var w = 640;
              var ratio = v.videoWidth && v.videoHeight ? v.videoHeight / v.videoWidth : 0.5625;
              var canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = Math.max(1, Math.round(w * ratio));
              var ctx = canvas.getContext("2d");
              if (!ctx) {
                clearTimeout(timer);
                done("");
                return;
              }
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
              var dataUrl = canvas.toDataURL("image/jpeg", 0.82);
              clearTimeout(timer);
              done(dataUrl);
            } catch (e) {
              clearTimeout(timer);
              done("");
            }
          };
          v.currentTime = t;
        } catch (e) {
          clearTimeout(timer);
          done("");
        }
      };
      v.onerror = function() {
        clearTimeout(timer);
        done("");
      };
      v.src = url;
    });
  };
  const handleVideoFilePick = async function(f) {
    setFormFile(f);
    if (!f) return;
    setThumbCapturing(true);
    try {
      var dataUrl = await captureVideoFrame(f);
      if (dataUrl) {
        var blob = await (await fetch(dataUrl)).blob();
        var asFile = new File([blob], "video-thumb.jpg", { type: "image/jpeg" });
        var up = await chunkedUpload(asFile, "thumbnails");
        if (up && up.filePath) applyAutoThumb(up.filePath);
      }
    } catch (e) {
    }
    setThumbCapturing(false);
  };
  return <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <CardTitle className="text-lg flex items-center gap-2"><Film className="h-5 w-5 text-primary" />إدارة الفيديوهات</CardTitle>
          <div className="flex gap-2 items-center flex-wrap">
            <select value={filterGrade} onChange={(e) => setFilterGrade(e.target.value)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm">
              <option value="">كل الصفوف</option>
              {gradesList.map((g) => <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>)}
            </select>
            <Button size="sm" onClick={() => setShowForm(!showForm)}><Plus className="h-4 w-4 ml-1" />إضافة فيديو</Button>
            {
    /* (2026-و106) تثبيت المنصة كتطبيق على الموبايل — PWA */
  }
            <InstallPwaButton variant="outline" className="h-8 text-xs" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {
    /* حماية الفيديوهات — الووترمارك الذكي + منظومة التذاكر */
  }
        <VideoProtectionSettings />

        {
    /* Add Video Form */
  }
        {showForm && <div className="p-4 rounded-lg border bg-muted/30 space-y-3">
            <h4 className="font-semibold text-sm flex items-center gap-2"><Plus className="h-4 w-4" />إضافة فيديو جديد</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">الصف الدراسي *</Label>
                <select value={formGrade} onChange={(e) => setFormGrade(e.target.value)} className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                  <option value="">اختر الصف</option>{gradesList.map((g) => <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{formGroupKey ? "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u062C\u0632\u0621 (\u0627\u062E\u062A\u064A\u0627\u0631\u064A \u2014 \u0623\u0648\u062A\u0648\u0645\u0627\u062A\u064A\u0643\u064A \xAB\u0627\u0644\u062C\u0632\u0621 N\xBB)" : "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u062F\u0631\u0633 *"}</Label>
                <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder={formGroupKey ? "\u0627\u0644\u062C\u0632\u0621 \u0662 \u2014 \u0627\u0644\u0634\u0631\u062D \u0627\u0644\u0643\u0627\u0645\u0644" : "\u0645\u062B\u0627\u0644: \u0627\u0644\u0628\u0627\u0628 \u0627\u0644\u0623\u0648\u0644 - \u0627\u0644\u0643\u0633\u0648\u0631"} />
              </div>
              {!formGroupKey && <div className="space-y-1.5">
                  <Label className="text-xs">السعر (ج.م) — اتركه فاضي للمجاني</Label>
                  <Input value={formPrice} onChange={(e) => setFormPrice(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0" dir="ltr" type="number" min="0" step="0.01" />
                </div>}
            </div>

            {
    /* (2026-و106) الدرس فيه أكتر من فيديو؟ */
  }
            {formGroupKey ? <div className="rounded-lg border border-sky-500/40 bg-sky-500/5 p-3">
                <p className="text-xs font-bold text-sky-700 dark:text-sky-300">بنتضيف فيديو جديد للدرس: {formGroupTitle} <Badge variant="secondary" className="mr-1 text-[10px]">{formGroupGrade}</Badge></p>
                <p className="text-[10px] text-muted-foreground mt-1">هيتحط آخر واحد في الترتيب — وبعد الحفظ تقدر تغيّر الترتيب من كارت الدرس بالأسهم</p>
              </div> : <div className="flex items-center justify-between gap-3 rounded-lg border p-3 bg-background">
                <div className="min-w-0">
                  <p className="text-sm font-medium">الدرس ده فيه أكتر من فيديو؟</p>
                  <p className="text-[10px] text-muted-foreground">فعّله لو الدرس مقسّم لأجزاء — الطالب هيشوف الدرس كارت واحد فيه كل الأجزاء بالترتيب، وبعد الحفظ تزوّد الأجزاء التانية من زرار «ضيف فيديو تاني» على كارت الدرس</p>
                </div>
                <Switch checked={formIsMulti} onCheckedChange={setFormIsMulti} />
              </div>}

            {
    /* YouTube URL */
  }
            <div className="space-y-1.5">
              <Label className="text-xs">رابط الفيديو — يوتيوب أو أي لينك من أي موقع (Cloudinary / Drive / Dropbox / mp4 مباشر…) — أو ارفع ملف فيديو. للتحكم في الجودات: ارفع على Cloudinary وهتلاقي قايمة جودات في المشغل</Label>
              <Input value={formUrl} onChange={(e) => handleVideoUrlChange(e.target.value)} placeholder="https://youtube.com/watch?v=… أو https://res.cloudinary.com/…/video/upload/v…/name.mp4" dir="ltr" />
              {getYouTubeId(formUrl) && !/<\s*iframe/i.test(formUrl) && <div className="mt-2 w-40 aspect-video rounded-lg overflow-hidden border relative">
                  <Image src={`https://img.youtube.com/vi/${getYouTubeId(formUrl)}/mqdefault.jpg`} alt="thumbnail" fill className="object-cover" sizes="400px" unoptimized />
                </div>}
            </div>

            {
    /* Video File Upload */
  }
            <div className="space-y-1.5">
              <Label className="text-xs">أو ارفع ملف فيديو</Label>
              <div className="flex items-center gap-2">
                <input ref={videoFileRef} type="file" accept="video/*" className="hidden" onChange={(e) => {
    handleVideoFilePick(e.target.files?.[0] || null);
  }} />
                <Button type="button" variant="outline" size="sm" onClick={() => videoFileRef.current?.click()} disabled={thumbCapturing}>
                  {thumbCapturing ? <Loader2 className="h-4 w-4 ml-1 animate-spin" /> : <Upload className="h-4 w-4 ml-1" />}{formFile ? formFile.name : "\u0627\u062E\u062A\u0631 \u0641\u064A\u062F\u064A\u0648"}
                </Button>
                {formFile && <span className="text-xs text-muted-foreground">{(formFile.size / 1024 / 1024).toFixed(1)} MB</span>}
              </div>
              <p className="text-[10px] text-muted-foreground">لو الفيديو ملف مرفوع، هتاخد صورة مصغرة أوتوماتيك من وسط الفيديو نفسه — وتقدر تغيرها من خانة الصورة المصغرة لو عايز</p>
            </div>

            {
    /* Thumbnail Upload */
  }
            <div className="space-y-1.5">
              <Label className="text-xs">صورة مصغرة للفيديو (اختياري — بتتعمل أوتوماتيك لو سبتها فاضية)</Label>
              <div className="flex items-center gap-3">
                <input ref={thumbFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
    setFormThumbnail(e.target.files?.[0] || null);
  }} />
                <Button type="button" variant="outline" size="sm" onClick={() => thumbFileRef.current?.click()}>
                  <PictureInPicture2 className="h-4 w-4 ml-1" />{formThumbnail ? formThumbnail.name : "\u0627\u062E\u062A\u0631 \u0635\u0648\u0631\u0629"}
                </Button>
                {formThumbnail && <div className="w-16 h-10 rounded border overflow-hidden relative">
                    <Image src={URL.createObjectURL(formThumbnail)} alt="thumb" fill className="object-cover" unoptimized />
                  </div>}
              </div>
            </div>

            {
    /* Thumbnail URL */
  }
            <div className="space-y-1.5">
              <Label className="text-xs">أو رابط صورة مصغرة (اختياري — أوتوماتيك من اليوتيوب لو سبتها فاضي)</Label>
              <Input value={formThumbnailUrl} onChange={(e) => setFormThumbnailUrl(e.target.value)} placeholder="https://example.com/thumbnail.jpg" dir="ltr" />
              {formThumbnailUrl && <div className="mt-2 w-40 aspect-video rounded-lg overflow-hidden border relative">
                  <Image src={formThumbnailUrl} alt="thumbnail" fill className="object-cover" sizes="400px" unoptimized />
                </div>}
            </div>

            {
    /* Upload Progress */
  }
            {uploading && <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {uploadStatus || "\u062C\u0627\u0631\u064A \u0627\u0644\u0631\u0641\u0639..."} {uploadProgress}%
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all duration-200" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>}

            <div className="flex gap-2">
              <Button size="sm" onClick={handleSubmit} disabled={submitting || uploading}>
                {submitting || uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : "\u062D\u0641\u0638 \u0648\u0646\u0634\u0631"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => {
    setShowForm(false);
    setFormTitle("");
    setFormUrl("");
    setFormGrade("");
    setFormFile(null);
    setFormThumbnail(null);
    setFormThumbnailUrl("");
    setAutoThumbRef("");
    setFormIsMulti(false);
    setFormGroupKey("");
    setFormGroupTitle("");
    setFormGroupGrade("");
  }}>إلغاء</Button>
            </div>
          </div>}

        {
    /* Video List — (2026-و106) الدروس المتعددة بتظهر كروت مجمعة بالأجزاء */
  }
        {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : videos.length === 0 ? <p className="text-center text-muted-foreground py-10 text-sm">لا توجد فيديوهات. أضف أول فيديو!</p> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {unitList.map((u, ui) => {
    const sameGrade = unitList.map((x, xi) => ({ x, xi })).filter(function(t) {
      return t.x.grade === u.grade;
    });
    const gradeTotal = sameGrade.length;
    const gradePos = sameGrade.findIndex(function(t) {
      return t.xi === ui;
    }) + 1;
    let prevSame = -1;
    let nextSame = -1;
    for (let j = 0; j < sameGrade.length; j++) {
      if (sameGrade[j].xi < ui) prevSame = sameGrade[j].xi;
      if (nextSame === -1 && sameGrade[j].xi > ui) nextSame = sameGrade[j].xi;
    }
    if (u.type === "group") {
      const g = u;
      const isExp = expandedGroup === g.key;
      return <div key={g.key} className="rounded-lg border-2 border-primary/30 bg-primary/5 overflow-hidden sm:col-span-2 lg:col-span-3">
                  <div className="p-3 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <MonitorPlay className="h-4 w-4 text-primary shrink-0" />
                      <p className="font-bold text-sm truncate">{g.title}</p>
                      <Badge variant="outline" className="text-[10px] shrink-0">{g.grade}</Badge>
                      <Badge className="text-[10px] shrink-0">{g.parts.length} فيديوهات</Badge>
                      <Badge variant={g.price > 0 ? "default" : "secondary"} className="text-[10px] shrink-0">{g.price > 0 ? g.price + " \u062C.\u0645" : "\u0645\u062C\u0627\u0646\u064A"}</Badge>
                      <Badge variant="secondary" className="text-[10px] shrink-0">درس {gradePos} من {gradeTotal}</Badge>
                      {
        /* (2026-ص2) بادج الملاحظة — الدرس ده عليه ملاحظة للطلاب */
      }
                      {g.parts.some(function(p) {
        return String(p.note || "").trim();
      }) && <Badge className="text-[10px] shrink-0 bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400">📝 عليه ملاحظة</Badge>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {
        /* (2026-ص) ترتيب الدروس ▲▼ */
      }
                      <Button size="sm" variant="ghost" className="h-7 px-1.5" disabled={movingOrder || prevSame === -1} onClick={() => moveLesson(ui, -1)} aria-label="طلوع الدرس فوق">↑</Button>
                      <Button size="sm" variant="ghost" className="h-7 px-1.5" disabled={movingOrder || nextSame === -1} onClick={() => moveLesson(ui, 1)} aria-label="تنزيل الدرس تحت">↓</Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => {
        setFormGroupKey(g.key);
        setFormGroupTitle(g.title);
        setFormGroupGrade(g.grade);
        setFormGrade(g.grade);
        setFormTitle("");
        setFormUrl("");
        setFormPrice("");
        setFormFile(null);
        setFormThumbnailUrl("");
        setShowForm(true);
      }}>
                        <Plus className="h-3.5 w-3.5 ml-1" />ضيف فيديو تاني للدرس ده
                      </Button>
                      {
        /* (ز18) سعر الدرس كله — مرة واحدة على كل الأجزاء */
      }
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={function() {
        openLessonPrice(g.key, g.grade, g.title, g.price);
      }} title="Set one price for the whole lesson — paying once unlocks ALL its parts">
                        💰 سعر الدرس كله
                      </Button>
                      {
        /* (2026-ص2) ملاحظة الدرس — بتظهر للطالب أول ما يفتح الدرس بزرار تمام */
      }
                      <Button size="sm" variant="outline" className="h-7 text-xs text-sky-700 dark:text-sky-400" onClick={function() {
        setNoteTarget({ ids: g.parts.map(function(p) {
          return p.id;
        }), title: g.title });
        setNoteText(String(g.parts[0]?.note || ""));
      }} title="اكتب ملاحظة بتظهر للطالب أول ما يفتح الدرس">
                        📝 ملاحظة
                      </Button>
                      {g.key ? <Button size="sm" variant="ghost" className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 text-xs h-7" onClick={() => openLessonHide(g.key, g.grade, g.title, g.parts.length)} title="Hide the whole lesson (all its videos) from selected students">
                          <EyeOff className="h-3.5 w-3.5 mr-1" />Hide full lesson
                        </Button> : null}
                      <Button size="sm" variant="ghost" className="h-7 px-1.5" onClick={() => setExpandedGroup(isExp ? "" : g.key)} aria-label={isExp ? "\u0625\u062E\u0641\u0627\u0621 \u0627\u0644\u0623\u062C\u0632\u0627\u0621" : "\u0639\u0631\u0636 \u0627\u0644\u0623\u062C\u0632\u0627\u0621"}>
                        <ChevronDown className={"h-4 w-4 transition-transform " + (isExp ? "rotate-180" : "")} />
                      </Button>
                    </div>
                  </div>
                  {isExp && <div className="divide-y border-t bg-card">
                      {g.parts.map((p, i) => {
        const ytIdP = getYouTubeId(p.url);
        const thumbP = p.thumbnail || (ytIdP ? `https://img.youtube.com/vi/${ytIdP}/mqdefault.jpg` : null);
        return <div key={p.id} className="flex items-center gap-3 p-2.5">
                            <div className="w-20 h-12 rounded overflow-hidden bg-black/80 relative shrink-0">
                              {thumbP ? <Image src={thumbP} alt={p.title} fill className="object-cover" sizes="80px" unoptimized /> : <VideoIcon className="h-4 w-4 text-white/40 absolute inset-0 m-auto" />}
                            </div>
                            <span className="text-xs font-bold w-5 shrink-0 text-primary">{i + 1}.</span>
                            <span className="text-sm truncate flex-1 min-w-0">{p.title}</span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <Button size="sm" variant="ghost" className="h-7 px-1.5" disabled={movingOrder || i === 0} onClick={() => movePart(g.parts, i, -1)} aria-label="طلوع جزء">↑</Button>
                              <Button size="sm" variant="ghost" className="h-7 px-1.5" disabled={movingOrder || i === g.parts.length - 1} onClick={() => movePart(g.parts, i, 1)} aria-label="تنزيل جزء">↓</Button>
                              <Button size="sm" variant="ghost" className="h-7 px-1.5 text-destructive" onClick={() => handleDelete(p.id)} aria-label="حذف جزء"><Trash2 className="h-3.5 w-3.5" /></Button>
                            </div>
                          </div>;
      })}
                    </div>}
                </div>;
    }
    const v = u.v;
    const ytId = getYouTubeId(v.url);
    const thumb = v.thumbnail || (ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : null);
    return <div key={v.id} className="rounded-lg border bg-card overflow-hidden group">
                  <div className="relative aspect-video bg-black">
                    {thumb ? <Image src={thumb} alt={v.title} fill className="object-cover" sizes="200px" unoptimized /> : <div className="w-full h-full flex items-center justify-center"><VideoIcon className="h-8 w-8 text-white/30" /></div>}
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <PlayCircle className="h-10 w-10 text-white" />
                    </div>
                  </div>
                  <div className="p-3 space-y-1.5">
                    <p className="font-semibold text-sm truncate">{v.title}</p>
                    {
      /* (2026-ص2) بادج الملاحظة — الفيديو ده عليه ملاحظة للطلاب */
    }
                    {String(v.note || "").trim() && <Badge className="text-[10px] w-fit bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400">📝 عليه ملاحظة</Badge>}
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-[10px]">{v.grade}</Badge>
                      <div className="flex items-center gap-1">
                        {v.filePath && <Badge variant="secondary" className="text-[10px]">📎 ملف</Badge>}
                        {v.url && !v.filePath && <Badge variant="secondary" className="text-[10px]">▶ YouTube</Badge>}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[10px] text-muted-foreground">{new Date(v.createdAt).toLocaleDateString("ar-EG")}</p>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <Badge variant="secondary" className="text-[9px] h-4 px-1">درس {gradePos}/{gradeTotal}</Badge>
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" disabled={movingOrder || prevSame === -1} onClick={() => moveLesson(ui, -1)} aria-label="طلوع الدرس فوق">↑</Button>
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" disabled={movingOrder || nextSame === -1} onClick={() => moveLesson(ui, 1)} aria-label="تنزيل الدرس تحت">↓</Button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" className="flex-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/20 text-xs h-7" onClick={() => {
      setSelectedVideoForSchedule(v);
      setScheduleOpen(true);
      loadStudentsForSchedule(v.grade);
      loadExistingSchedule(v.id);
    }}>
                        <Clock className="h-3.5 w-3.5 mr-1" />جدولة
                      </Button>
                      {
      /* (2026-و29) جدولة المجموعات — كل مجموعة بميعادها والفيديو مخفي قبل الميعاد بدون عداد */
    }
                      <Button size="sm" variant="ghost" className="flex-1 text-teal-600 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-900/20 text-xs h-7" onClick={() => {
      setSelectedVideoForGroups(v);
      setGroupScheduleOpen(true);
    }}>
                        <UsersRound className="h-3.5 w-3.5 mr-1" />المجموعات
                      </Button>
                      {
      /* (2026-ص2) ملاحظة الفيديو — بتظهر للطالب أول ما يفتحه */
    }
                      <Button size="sm" variant="ghost" className="flex-1 text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-sky-900/20 text-xs h-7" onClick={function() {
      setNoteTarget({ ids: [v.id], title: v.title });
      setNoteText(String(v.note || ""));
    }}>
                        📝 ملاحظة
                      </Button>
                      <Button size="sm" variant="ghost" className="flex-1 text-destructive hover:text-destructive hover:bg-destructive/10 text-xs h-7" onClick={() => handleDelete(v.id)}>
                        <Trash2 className="h-3.5 w-3.5 mr-1" />حذف
                      </Button>
                      {
      /* (ز18-ب) سعر الفيديو المفرد — نفس نافذة السعر بس بـ videoId */
    }
                      <Button size="sm" variant="ghost" className="w-full text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-900/20 text-xs h-7" onClick={function() {
      openLessonPrice("", v.grade, v.title, Number(v.price || 0), v.id);
    }} title="Set the price for this video — free students see it as paid content">
                        💰 سعر الفيديو
                      </Button>
                    </div>
                  </div>
                </div>;
  })}
          </div>}
      </CardContent>

      {
    /* Schedule popup - select students + unlock time (الجدولة القديمة زي ما كانت) */
  }
      {scheduleOpen && selectedVideoForSchedule && <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setScheduleOpen(false)}>
          <div className="bg-card border border-border rounded-xl p-5 shadow-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto" onClick={function(e) {
    e.stopPropagation();
  }}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-sm">جدولة فيديو: {selectedVideoForSchedule.title}</h3>
                <p className="text-[10px] text-muted-foreground">حدد الطلاب اللي مش هتشوف الفيديو غير بعد الوقت ده</p>
              </div>
              <button type="button" onClick={() => setScheduleOpen(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>

            {
    /* Unlock time */
  }
            <div className="mb-3">
              <Label className="text-xs font-semibold">وقت فتح الفيديو</Label>
              <Input
    type="datetime-local"
    value={scheduleUnlockAt}
    onChange={function(e) {
      setScheduleUnlockAt(e.target.value);
    }}
    className="mt-1"
  />
              <p className="text-[10px] text-muted-foreground mt-1">الطلاب المحددين هيشوفوا عداد تنازلي لحد الوقت ده</p>
            </div>

            {
    /* Select students for scheduling */
  }
            <div className="mb-3">
              <div className="flex items-center justify-between mb-2">
                <Label className="text-xs font-semibold">جدولة: الطلاب اللي هيشوفوا عداد ({scheduleStudents.length})</Label>
                <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => {
    loadStudentsForSchedule(selectedVideoForSchedule.grade);
    loadExistingSchedule(selectedVideoForSchedule.id);
  }}>
                  تحميل + عرض الموجود
                </Button>
              </div>
              <div className="max-h-[150px] overflow-y-auto border rounded-md p-2 space-y-1">
                {allStudents.length === 0 ? <p className="text-[10px] text-muted-foreground text-center py-4">اضغط "تحميل" لعرض الطلاب</p> : allStudents.map(function(s) {
    var isSelected = scheduleStudents.includes(s.id);
    return <button
      key={s.id}
      type="button"
      onClick={function() {
        if (isSelected) {
          setScheduleStudents(scheduleStudents.filter(function(id) {
            return id !== s.id;
          }));
        } else {
          setScheduleStudents([...scheduleStudents, s.id]);
        }
      }}
      className={"w-full flex items-center gap-2 p-2 rounded-md text-xs transition-colors " + (isSelected ? "bg-blue-50 dark:bg-blue-900/20 border border-blue-500/30" : "bg-muted/30 hover:bg-muted/50")}
    >
                        <div className={"h-4 w-4 rounded border-2 flex items-center justify-center " + (isSelected ? "border-blue-500 bg-blue-500" : "border-muted-foreground/30")}>
                          {isSelected && <Check className="h-3 w-3 text-white" />}
                        </div>
                        <span className="font-medium">{s.name}</span>
                      </button>;
  })}
              </div>
            </div>

            {
    /* Hide video from students */
  }
            <div className="mb-3">
              <Label className="text-xs font-semibold text-red-600">إخفاء الفيديو عن طلاب ({hiddenStudents.length})</Label>
              <p className="text-[10px] text-muted-foreground mb-2">الطلاب دول مش هيشوفوا الفيديو خالص</p>
              <div className="max-h-[150px] overflow-y-auto border rounded-md p-2 space-y-1">
                {allStudents.length === 0 ? <p className="text-[10px] text-muted-foreground text-center py-4">اضغط "تحميل" فوق</p> : allStudents.map(function(s) {
    var isHidden = hiddenStudents.includes(s.id);
    return <button
      key={"hide-" + s.id}
      type="button"
      onClick={function() {
        if (isHidden) {
          setHiddenStudents(hiddenStudents.filter(function(id) {
            return id !== s.id;
          }));
        } else {
          setHiddenStudents([...hiddenStudents, s.id]);
        }
      }}
      className={"w-full flex items-center gap-2 p-2 rounded-md text-xs transition-colors " + (isHidden ? "bg-red-50 dark:bg-red-900/20 border border-red-500/30" : "bg-muted/30 hover:bg-muted/50")}
    >
                        <div className={"h-4 w-4 rounded border-2 flex items-center justify-center " + (isHidden ? "border-red-500 bg-red-500" : "border-muted-foreground/30")}>
                          {isHidden && <Check className="h-3 w-3 text-white" />}
                        </div>
                        <span className="font-medium">{s.name}</span>
                      </button>;
  })}
              </div>
            </div>

            <div className="flex gap-2">
              <Button onClick={handleScheduleSave} disabled={scheduleSaving} className="flex-1">
                {scheduleSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "\u062D\u0641\u0638 \u0627\u0644\u062C\u062F\u0648\u0644\u0629"}
              </Button>
              <Button variant="outline" onClick={() => setScheduleOpen(false)}>إلغاء</Button>
            </div>
          </div>
        </div>}

      {
    /* (2026-ز13) إخفاء درس كامل عن طلاب — كل فيديوهات الدرس بتختفي */
  }
      {lessonHideOpen && lessonHideGroup && <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setLessonHideOpen(false)}>
          <div className="bg-card border border-border rounded-xl p-5 shadow-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto" onClick={function(e) {
    e.stopPropagation();
  }}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-sm">Hide lesson: {lessonHideGroup.title}</h3>
                <p className="text-[10px] text-muted-foreground">The whole lesson ({lessonHideGroup.parts} videos) will be hidden from the selected students — they will not see it until you unhide it</p>
              </div>
              <button type="button" onClick={() => setLessonHideOpen(false)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            <div className="mb-3">
              <Label className="text-xs font-semibold text-red-600">Grade {lessonHideGroup.grade} students — selected ({lessonHideSelected.length})</Label>
              <div className="max-h-[220px] overflow-y-auto border rounded-md p-2 space-y-1 mt-2">
                {lessonHideStudents.length === 0 ? <p className="text-[10px] text-muted-foreground text-center py-4">No students in this grade</p> : lessonHideStudents.map(function(s) {
    var isSel = lessonHideSelected.includes(s.id);
    return <button
      key={"lh-" + s.id}
      type="button"
      onClick={function() {
        if (isSel) {
          setLessonHideSelected(lessonHideSelected.filter(function(id) {
            return id !== s.id;
          }));
        } else {
          setLessonHideSelected([...lessonHideSelected, s.id]);
        }
      }}
      className={"w-full flex items-center gap-2 p-2 rounded-md text-xs transition-colors " + (isSel ? "bg-red-50 dark:bg-red-900/20 border border-red-500/30" : "bg-muted/30 hover:bg-muted/50")}
    >
                        <div className={"h-4 w-4 rounded border-2 flex items-center justify-center " + (isSel ? "border-red-500 bg-red-500" : "border-muted-foreground/30")}>
                          {isSel && <Check className="h-3 w-3 text-white" />}
                        </div>
                        <span className="font-medium">{s.name}</span>
                      </button>;
  })}
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">The selected students will have the whole lesson hidden — leave them empty and press Save to unhide it</p>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleLessonHideSave} disabled={lessonHideSaving} className="flex-1">
                {lessonHideSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
              <Button variant="outline" onClick={() => setLessonHideOpen(false)}>Cancel</Button>
            </div>
          </div>
        </div>}

      {
    /* (ز18) Lesson price dialog — one price for the whole lesson */
  }
      {lessonPriceOpen && lessonPriceGroup && <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={function() {
    setLessonPriceOpen(false);
  }}>
          <div className="bg-card border border-border rounded-xl p-5 shadow-2xl w-full max-w-sm" onClick={function(e) {
    e.stopPropagation();
  }}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-sm">💰 Lesson price: {lessonPriceGroup.title}</h3>
                <p className="text-[10px] text-muted-foreground">{lessonPriceGroup.key ? "The price applies to the whole lesson (" + lessonPriceGroup.grade + ") \u2014 paying once unlocks ALL its parts." : "This video is priced on its own \u2014 free students see it as paid content."} 0 = free.</p>
              </div>
              <button type="button" onClick={function() {
    setLessonPriceOpen(false);
  }} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            <div className="mb-3">
              <Label className="text-xs font-semibold">Price (EGP)</Label>
              <Input type="number" min="0" step="1" value={lessonPriceValue} onChange={function(e) {
    setLessonPriceValue(e.target.value);
  }} placeholder="e.g. 50" className="mt-1" />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleLessonPriceSave} disabled={lessonPriceSaving} className="flex-1">
                {lessonPriceSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
              <Button variant="outline" onClick={function() {
    setLessonPriceOpen(false);
  }}>Cancel</Button>
            </div>
          </div>
        </div>}

      {
    /* (2026-و29) نافذة جدولة المجموعات — كل مجموعة بميعادها، والفيديو مخفي قبل الميعاد بدون عداد */
  }
      {selectedVideoForGroups && <VideoGroupScheduleDialog
    open={groupScheduleOpen}
    onOpenChange={setGroupScheduleOpen}
    videoId={selectedVideoForGroups.id}
    videoTitle={selectedVideoForGroups.title}
  />}

      {
    /* (2026-ص2) نافذة ملاحظة الدرس — بتظهر للطالب أول ما يفتح الدرس */
  }
      {noteTarget && <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={function() {
    if (!noteSaving) setNoteTarget(null);
  }}>
          <div className="bg-card border border-border rounded-xl p-5 shadow-2xl w-full max-w-lg" onClick={function(e) {
    e.stopPropagation();
  }}>
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-bold text-sm flex items-center gap-2 flex-wrap">📝 ملاحظة على: <span className="text-primary">{noteTarget.title}</span></h3>
              <button type="button" onClick={function() {
    setNoteTarget(null);
  }} className="text-muted-foreground hover:text-foreground" aria-label="إغلاق">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground mb-3">اكتب الملاحظة اللي عايزها — هتظهر للطالب أول ما يفتح الدرس ده في مودال «ملاحظة خد بالك» وزرار تمام. لو سبتها فاضية هتتمسح خالص</p>
            <Textarea
    value={noteText}
    onChange={function(e) {
      setNoteText(e.target.value);
    }}
    placeholder="مثال: ملاحظة خد بالك — الواجب بتاع الدرس ده لازم يتسلم قبل يوم الخميس..."
    rows={5}
    className="text-sm mb-3"
    aria-label="نص الملاحظة"
  />
            <div className="flex gap-2">
              <Button onClick={saveLessonNote} disabled={noteSaving} className="flex-1">
                {noteSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "\u062D\u0641\u0638 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0629"}
              </Button>
              <Button variant="outline" disabled={noteSaving} onClick={function() {
    setNoteText("");
  }}>مسح النص</Button>
              <Button variant="ghost" disabled={noteSaving} onClick={function() {
    setNoteTarget(null);
  }}>إلغاء</Button>
            </div>
          </div>
        </div>}
    </Card>;
}
function ExamSettingsRow({ exam, adminId, onChanged }) {
  const [showResult, setShowResult] = useState(!!exam.showResult);
  const [toggling, setToggling] = useState(false);
  const [timeLimit, setTimeLimit] = useState(Number(exam.timeLimitMin) > 0 ? String(exam.timeLimitMin) : "");
  const [schedVal, setSchedVal] = useState(toLocalInputValue(exam.scheduledAt));
  const [savingSched, setSavingSched] = useState(false);
  const scheduled = isScheduledFuture(exam.scheduledAt);
  const [targetOpen, setTargetOpen] = useState(false);
  const targetIds = parseTargetStudentIds(exam.targetStudentIds);
  const [groupTargetOpen, setGroupTargetOpen] = useState(false);
  const targetGids = parseTargetStudentIds(exam.targetGroupIds);
  const patchExam = async function(payload, okMsg) {
    if (!adminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A", { duration: 8e3 });
      return false;
    }
    try {
      var res = await fetch("/api/exams/" + exam.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, ...payload })
      });
      if (res.ok) {
        toast.success(okMsg);
        return true;
      }
      var d = {};
      try {
        d = await res.json();
      } catch (e) {
      }
      toast.error(d.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638", { duration: 8e3 });
      return false;
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644", { duration: 8e3 });
      return false;
    }
  };
  const [renaming, setRenaming] = useState(false);
  const [nameVal, setNameVal] = useState("");
  const [savingName, setSavingName] = useState(false);
  const saveExamName = async function() {
    var nv = nameVal.trim();
    if (!nv) {
      toast.error("\u0627\u0643\u062A\u0628 \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062C\u062F\u064A\u062F \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    setSavingName(true);
    var ok = await patchExam({ title: nv }, "\u062A\u0645 \u062A\u063A\u064A\u064A\u0631 \u0627\u0633\u0645 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0625\u0644\u0649 \xAB" + nv + "\xBB");
    if (ok) {
      setNameVal("");
      setRenaming(false);
      onChanged();
    }
    setSavingName(false);
  };
  const toggleShowResult = async function(checked) {
    setShowResult(checked);
    setToggling(true);
    var ok = await patchExam({ showResult: checked }, checked ? "\u0627\u0644\u0625\u062C\u0627\u0628\u0627\u062A \u0647\u062A\u0638\u0647\u0631 \u0644\u0644\u0637\u0644\u0627\u0628 \u0628\u0639\u062F \u0627\u0644\u062A\u0633\u0644\u064A\u0645 (\u0646\u062A\u064A\u062C\u0629 + \u0623\u062E\u0637\u0627\u0621)" : "\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0639\u0646\u062F \u0627\u0644\u0645\u0633\u062A\u0631 \u0641\u0642\u0637 \u2014 \u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0634 \u0647\u064A\u0634\u0648\u0641 \u062D\u0627\u062C\u0629");
    if (!ok) setShowResult(!checked);
    setToggling(false);
  };
  const saveTimeLimit = async function() {
    var ok = await patchExam(
      { timeLimitMin: timeLimit.trim() === "" ? 0 : Math.max(0, Number(timeLimit) || 0) },
      timeLimit.trim() === "" ? "\u062A\u0645 \u2014 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0628\u0644\u0627 \u0648\u0642\u062A" : "\u0645\u062F\u0629 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646: " + timeLimit + " \u062F\u0642\u064A\u0642\u0629"
    );
    if (ok) onChanged();
  };
  const saveSchedule = async function() {
    if (!schedVal) {
      toast.error("\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0645\u0648\u0639\u062F \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    setSavingSched(true);
    var ok = await patchExam({ scheduledAt: new Date(schedVal).toISOString() }, "\u062A\u0645 \u062C\u062F\u0648\u0644\u0629 \u0638\u0647\u0648\u0631 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0644\u0644\u0637\u0644\u0627\u0628");
    if (ok) onChanged();
    setSavingSched(false);
  };
  const cancelSchedule = async function() {
    setSavingSched(true);
    var ok = await patchExam({ scheduledAt: null }, "\u062A\u0645 \u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u062C\u062F\u0648\u0644\u0629 \u2014 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0638\u0627\u0647\u0631 \u0644\u0644\u0637\u0644\u0627\u0628 \u0641\u0648\u0631\u064B\u0627");
    if (ok) {
      setSchedVal("");
      onChanged();
    }
    setSavingSched(false);
  };
  const [endsVal, setEndsVal] = useState(toLocalInputValue(exam.endsAt));
  const expiredNow = (function() {
    var em115 = exam.endsAt ? new Date(exam.endsAt).getTime() : 0;
    return !!em115 && Date.now() >= em115;
  })();
  const saveEnds = async function() {
    if (!endsVal) {
      toast.error("\u0627\u062E\u062A\u0627\u0631 \u0648\u0642\u062A \u0627\u0644\u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    setSavingSched(true);
    var ok = await patchExam({ endsAt: new Date(endsVal).toISOString() }, "\u062A\u0645 \u062A\u062D\u062F\u064A\u062F \u0646\u0647\u0627\u064A\u0629 \u0645\u062F\u0629 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u2014 \u0628\u0639\u062F\u0647\u0627 \u0628\u062A\u0638\u0647\u0631 \u0631\u0633\u0627\u0644\u0629 \xAB\u0645\u062F\u0629 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u062E\u0644\u0635\u062A\xBB \u0644\u064A\u0648\u0645\u064A\u0646 \u0648\u0628\u064A\u062E\u062A\u0641\u064A \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627");
    if (ok) onChanged();
    setSavingSched(false);
  };
  const cancelEnds = async function() {
    setSavingSched(true);
    var ok = await patchExam({ endsAt: null }, "\u062A\u0645 \u0625\u0644\u063A\u0627\u0621 \u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u0645\u062F\u0629 \u2014 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0647\u064A\u0641\u0636\u0644 \u0638\u0627\u0647\u0631 \u0644\u0644\u0637\u0644\u0627\u0628");
    if (ok) {
      setEndsVal("");
      onChanged();
    }
    setSavingSched(false);
  };
  return <div
    className="mt-2 p-2 rounded-lg border border-dashed border-emerald-500/40 bg-emerald-500/5 space-y-1.5"
    onClick={function(e) {
      e.stopPropagation();
    }}
  >
      {
    /* (ر2 — طلب المستر) سطر تغيير اسم الامتحان */
  }
      <div className="flex items-center gap-1.5 flex-wrap">
        {!renaming ? <Button
    type="button"
    variant="outline"
    size="sm"
    className="h-7 text-[10px] px-2"
    onClick={function() {
      setRenaming(true);
      setNameVal(exam.title || "");
    }}
  >
            📝 تغيير الاسم
          </Button> : <>
            <Input
    value={nameVal}
    onChange={function(e) {
      setNameVal(e.target.value);
    }}
    placeholder={exam.title || ""}
    className="h-7 text-[11px] max-w-[240px]"
  />
            <Button
    type="button"
    variant="outline"
    size="sm"
    className="h-7 text-[10px] px-2"
    disabled={savingName || !nameVal.trim()}
    onClick={saveExamName}
  >حفظ الاسم</Button>
            <Button
    type="button"
    variant="ghost"
    size="sm"
    className="h-7 text-[10px] px-2"
    disabled={savingName}
    onClick={function() {
      setRenaming(false);
      setNameVal("");
    }}
  >إلغاء</Button>
          </>}
      </div>
      {
    /* سطر 1: سوتش الإجابات + بادج الجدولة */
  }
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Switch checked={showResult} onCheckedChange={toggleShowResult} disabled={toggling} />
          <span className={"text-[10px] font-medium " + (showResult ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>
            {showResult ? "\u0627\u0644\u0625\u062C\u0627\u0628\u0627\u062A \u0638\u0627\u0647\u0631\u0629 \u0644\u0644\u0637\u0644\u0627\u0628" : "\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0639\u0646\u062F \u0627\u0644\u0645\u0633\u062A\u0631 \u0641\u0642\u0637"}
          </span>
        </div>
        {scheduled && <Badge className="text-[9px] bg-blue-500 text-white">مجدول — يظهر {formatEgyptian(exam.scheduledAt)}</Badge>}
        {exam.endsAt && !expiredNow && <Badge className="text-[9px] bg-orange-500 text-white">⏰ تنتهي {formatEgyptian(exam.endsAt)}</Badge>}
        {expiredNow && <Badge className="text-[9px] bg-red-500 text-white">⏰ انتهت المدة</Badge>}
      </div>
      {
    /* سطر 2: المؤقت بالدقائق + موعد الظهور */
  }
      <div className="flex items-center gap-1.5 flex-wrap">
        <Input
    type="number"
    min={0}
    value={timeLimit}
    onChange={function(e) {
      setTimeLimit(e.target.value);
    }}
    placeholder="بلا وقت"
    className="w-20 h-7 text-[11px]"
    title="مدة الامتحان بالدقائق (فارغ = بلا وقت)"
  />
        <Button type="button" variant="ghost" size="sm" className="h-7 text-[10px] px-2" onClick={saveTimeLimit}>حفظ المدة</Button>
        <Input
    type="datetime-local"
    value={schedVal}
    onChange={function(e) {
      setSchedVal(e.target.value);
    }}
    placeholder="يظهر فورًا"
    className="h-7 text-[11px] flex-1 min-w-[150px]"
    title="موعد ظهور الامتحان للطلاب (فارغ = يظهر فورًا)"
  />
        <Button type="button" variant="outline" size="sm" className="h-7 text-[10px] px-2" disabled={!schedVal || savingSched} onClick={saveSchedule}>حفظ الموعد</Button>
        {scheduled && <Button type="button" variant="ghost" size="sm" className="h-7 text-[10px] px-2 text-destructive" disabled={savingSched} onClick={cancelSchedule}>إلغاء الجدولة</Button>}
      </div>
      {
    /* (2026-و115) سطر 2.5: نهاية مدة الامتحان — اختياري */
  }
      <div className="flex items-center gap-1.5 flex-wrap">
        <Input
    type="datetime-local"
    value={endsVal}
    onChange={function(e) {
      setEndsVal(e.target.value);
    }}
    placeholder="بلا نهاية"
    className="h-7 text-[11px] flex-1 min-w-[150px]"
    title="نهاية مدة الامتحان — بعد المدة بيتكتب للطلاب «مدة الامتحان خلصت» ليومين وبعدها بيختفي تلقائيًا (فارغ = بدون نهاية)"
  />
        <Button type="button" variant="outline" size="sm" className="h-7 text-[10px] px-2" disabled={!endsVal || savingSched} onClick={saveEnds}>حفظ النهاية</Button>
        {exam.endsAt && <Button type="button" variant="ghost" size="sm" className="h-7 text-[10px] px-2 text-destructive" disabled={savingSched} onClick={cancelEnds}>إلغاء النهاية</Button>}
      </div>
      {
    /* (2026-و26) سطر 3: استهداف الطلاب — مين يشوف الامتحان (زي الفيديوهات) */
  }
      <div className="flex items-center gap-1.5 flex-wrap">
        <Badge
    variant={targetIds.length === 0 ? "secondary" : "default"}
    className="text-[9px] gap-1 cursor-pointer"
    onClick={function() {
      setTargetOpen(true);
    }}
  >
          👥 {targetIds.length === 0 ? "\u0638\u0627\u0647\u0631 \u0644\u0643\u0644 \u0627\u0644\u0637\u0644\u0627\u0628" : "\u0645\u0648\u062C\u0647 \u0644\u0640 " + targetIds.length + " \u0637\u0627\u0644\u0628"}
        </Badge>
        <Button
    type="button"
    variant="ghost"
    size="sm"
    className="h-7 text-[10px] px-2"
    onClick={function() {
      setTargetOpen(true);
    }}
  >
          تحديد الطلاب
        </Button>
        {
    /* (2026-و29) استهداف المجموعات — مجموعة السبت/التلات... مع ميعاد الظهور */
  }
        <Badge
    variant={targetGids.length === 0 ? "secondary" : "default"}
    className="text-[9px] gap-1 cursor-pointer bg-teal-600 text-white border-teal-600"
    onClick={function() {
      setGroupTargetOpen(true);
    }}
  >
          🧑‍🤝‍🧑 {targetGids.length === 0 ? "\u0643\u0644 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A" : "\u0645\u0648\u062C\u0647 \u0644\u0640 " + targetGids.length + " \u0645\u062C\u0645\u0648\u0639\u0629"}
        </Badge>
        <Button
    type="button"
    variant="ghost"
    size="sm"
    className="h-7 text-[10px] px-2"
    onClick={function() {
      setGroupTargetOpen(true);
    }}
  >
          تحديد المجموعات
        </Button>
      </div>
      <StudentTargetPicker
    open={targetOpen}
    onOpenChange={setTargetOpen}
    apiPath="/api/exams"
    itemId={exam.id}
    initialIds={targetIds}
    itemTitle={exam.title}
    adminId={adminId}
    onSaved={function() {
      onChanged();
    }}
  />
      <GroupTargetPicker
    open={groupTargetOpen}
    onOpenChange={setGroupTargetOpen}
    apiPath="/api/exams"
    itemId={exam.id}
    initialIds={targetGids}
    itemTitle={exam.title}
    adminId={adminId}
    onSaved={function() {
      onChanged();
    }}
  />
    </div>;
}
function ExamTrackingPanel({ onViewImage }) {
  const gradesList = useGradesList();
  const currentAdminId = useAppStore(function(s) {
    return s.currentAdmin?.id || "";
  });
  const [examEditTarget, setExamEditTarget] = useState(null);
  const [exams, setExams] = useState([]);
  const [selectedExam, setSelectedExam] = useState("");
  const [results, setResults] = useState([]);
  const [notTaken, setNotTaken] = useState([]);
  const [expandedResult, setExpandedResult] = useState(null);
  const [examInfo, setExamInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formGrade, setFormGrade] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formContent, setFormContent] = useState("");
  const [formFile, setFormFile] = useState(null);
  const [formFilePath, setFormFilePath] = useState("");
  const [formFileType, setFormFileType] = useState("");
  const [formFileUrl, setFormFileUrl] = useState("");
  const [formPassScore, setFormPassScore] = useState(50);
  const [formQuestions, setFormQuestions] = useState([]);
  const [showQBuilder, setShowQBuilder] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStatusMsg, setUploadStatusMsg] = useState("");
  const [answerKeyFile, setAnswerKeyFile] = useState(null);
  const [answerKeyPath, setAnswerKeyPath] = useState("");
  const [answerKeyType, setAnswerKeyType] = useState("");
  const [answerKeyUrl, setAnswerKeyUrl] = useState("");
  const [uploadingAnswerKey, setUploadingAnswerKey] = useState(false);
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [thumbnailPath, setThumbnailPath] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [examModels, setExamModels] = useState([]);
  const [modelMode, setModelMode] = useState("random");
  const [fixedModelName, setFixedModelName] = useState("");
  const [modelExtracting, setModelExtracting] = useState(false);
  const [formShowResult, setFormShowResult] = useState(false);
  const [formTimeLimit, setFormTimeLimit] = useState("");
  const [formScheduledAt, setFormScheduledAt] = useState("");
  const [formEndsAt, setFormEndsAt] = useState("");
  const fileRef = useRef(null);
  const answerKeyRef = useRef(null);
  const thumbnailRef = useRef(null);
  const loadExams = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const params = new URLSearchParams({ pageSize: "100" });
      if (currentAdminId) params.set("adminId", currentAdminId);
      const res = await fetch("/api/exams?" + params.toString());
      if (!res.ok) {
        try {
          const errData = await res.json();
          toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A: " + (errData.error || ""), { duration: 8e3 });
        } catch {
          toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631", { duration: 8e3 });
        }
      } else {
        const data = await res.json();
        setExams(data.exams || []);
      }
    } catch (err) {
      toast.error("\u062E\u0637\u0623: " + (err.message || ""), { duration: 8e3 });
    }
    setLoading(false);
  };
  useEffect(() => {
    loadExams();
  }, []);
  const loadExamResults = async (examId) => {
    if (!examId) {
      setResults([]);
      setNotTaken([]);
      setExamInfo(null);
      return;
    }
    try {
      const res = await fetch(`/api/exam-results?examId=${examId}`);
      const data = await res.json();
      setResults(data.results || []);
      setNotTaken(data.notTaken || []);
      setExamInfo(data.examInfo || null);
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0646\u062A\u0627\u0626\u062C");
    }
  };
  const handleExamSelect = (examId) => {
    setSelectedExam(examId);
    loadExamResults(examId);
  };
  const handleAddExam = async () => {
    if (!formTitle.trim() || !formGrade) {
      toast.error("\u0623\u062F\u062E\u0644 \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0648\u0627\u062E\u062A\u0631 \u0627\u0644\u0635\u0641");
      return;
    }
    setSubmitting(true);
    try {
      let localFilePath = formFilePath || "";
      let localFileType = formFileType || "";
      let localAnswerKeyPath = answerKeyPath || "";
      let localAnswerKeyType = answerKeyType || "";
      let localThumbnailPath = thumbnailPath || "";
      if (!localFilePath && (formFile || formFileUrl.trim())) {
        if (formFileUrl.trim()) {
          localFilePath = formFileUrl.trim();
          localFileType = "";
          setFormFilePath(localFilePath);
          setFormFileType("");
        } else if (formFile) {
          setUploading(true);
          setUploadStatusMsg("\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0623\u0633\u0626\u0644\u0629...");
          try {
            const upData = await chunkedUpload(formFile, "exams", void 0, (msg) => setUploadStatusMsg(msg));
            localFilePath = upData.filePath;
            localFileType = upData.fileType;
            setFormFilePath(upData.filePath);
            setFormFileType(upData.fileType);
          } catch (err) {
            toast.error(err.message || "\u0641\u0634\u0644 \u0631\u0641\u0639 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0623\u0633\u0626\u0644\u0629");
            setUploading(false);
            setUploadStatusMsg("");
            setSubmitting(false);
            return;
          }
          setUploading(false);
        }
      }
      if (!localAnswerKeyPath && (answerKeyFile || answerKeyUrl.trim())) {
        if (answerKeyUrl.trim()) {
          localAnswerKeyPath = answerKeyUrl.trim();
          localAnswerKeyType = "";
          setAnswerKeyPath(localAnswerKeyPath);
          setAnswerKeyType("");
        } else if (answerKeyFile) {
          setUploadingAnswerKey(true);
          setUploadStatusMsg("\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0625\u062C\u0627\u0628\u0629...");
          try {
            const upData = await chunkedUpload(answerKeyFile, "exams", void 0, (msg) => setUploadStatusMsg(msg));
            localAnswerKeyPath = upData.filePath;
            localAnswerKeyType = upData.fileType;
            setAnswerKeyPath(upData.filePath);
            setAnswerKeyType(upData.fileType);
          } catch (err) {
            toast.error(err.message || "\u0641\u0634\u0644 \u0631\u0641\u0639 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0625\u062C\u0627\u0628\u0629");
            setUploadingAnswerKey(false);
            setUploadStatusMsg("");
            setSubmitting(false);
            return;
          }
          setUploadingAnswerKey(false);
        }
      }
      if (!localThumbnailPath && (thumbnailFile || thumbnailUrl.trim())) {
        if (thumbnailUrl.trim()) {
          localThumbnailPath = thumbnailUrl.trim();
          setThumbnailPath(localThumbnailPath);
        } else if (thumbnailFile) {
          setUploading(true);
          setUploadStatusMsg("\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629...");
          try {
            const upData = await chunkedUpload(thumbnailFile, "exams", void 0, (msg) => setUploadStatusMsg(msg));
            localThumbnailPath = upData.filePath;
            setThumbnailPath(upData.filePath);
          } catch (err) {
            toast.error(err.message || "\u0641\u0634\u0644 \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629");
            setUploading(false);
            setUploadStatusMsg("");
            setSubmitting(false);
            return;
          }
          setUploading(false);
        }
      }
      setUploadStatusMsg("");
      const body = { title: formTitle, grade: formGrade, content: formContent };
      if (localFilePath) {
        body.filePath = localFilePath;
        body.fileType = localFileType;
      }
      if (localAnswerKeyPath) {
        body.answerKeyPath = localAnswerKeyPath;
        body.answerKeyType = localAnswerKeyType;
      }
      if (localThumbnailPath) {
        body.thumbnail = localThumbnailPath;
      }
      if (formQuestions.length > 0) {
        body.questions = JSON.stringify(formQuestions);
        body.passScore = String(formPassScore);
      }
      if (examModels.length > 0) {
        body.models = JSON.stringify(examModels);
        body.modelMode = modelMode;
        if (modelMode === "fixed") {
          body.fixedModel = fixedModelName || examModels[0].name;
        }
      }
      body.showResult = formShowResult ? "true" : "false";
      body.timeLimitMin = formTimeLimit.trim() === "" ? "0" : String(Math.max(0, Number(formTimeLimit) || 0));
      if (formScheduledAt.trim()) {
        try {
          body.scheduledAt = new Date(formScheduledAt).toISOString();
        } catch (e) {
        }
      }
      if (formEndsAt.trim()) {
        try {
          body.endsAt = new Date(formEndsAt).toISOString();
        } catch (e) {
        }
      }
      const res = await fetch("/api/exams", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646");
        setShowForm(false);
        setFormTitle("");
        setFormContent("");
        setFormGrade("");
        setFormFile(null);
        setFormFilePath("");
        setFormFileType("");
        setFormFileUrl("");
        setFormQuestions([]);
        setFormPassScore(50);
        setAnswerKeyFile(null);
        setAnswerKeyPath("");
        setAnswerKeyType("");
        setAnswerKeyUrl("");
        setThumbnailFile(null);
        setThumbnailPath("");
        setThumbnailUrl("");
        setExamModels([]);
        setFormShowResult(false);
        setFormTimeLimit("");
        setFormScheduledAt("");
        setFormEndsAt("");
        loadExams(false);
      } else {
        try {
          const d = await res.json();
          toast.error(d.error || "\u062E\u0637\u0623", { duration: 8e3 });
        } catch {
          toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 - \u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A", { duration: 8e3 });
        }
      }
    } catch (err) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644: " + (err.message || ""), { duration: 8e3 });
    }
    setSubmitting(false);
  };
  const handleDeleteExam = async (id) => {
    try {
      await fetch(`/api/exams/${id}?adminId=${encodeURIComponent(currentAdminId || "")}`, { method: "DELETE" });
      toast.success("\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646");
      loadExams();
      if (selectedExam === id) {
        setSelectedExam("");
        setResults([]);
        setNotTaken([]);
      }
    } catch {
      toast.error("\u062E\u0637\u0623");
    }
  };
  const handleAIExtractModel = async () => {
    if (modelExtracting) return;
    if (!formFile && !formFileUrl.trim()) {
      toast.error("\u0627\u0631\u0641\u0639 \u0645\u0644\u0641 \u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0623\u0648\u0644 \u0623\u0648 \u062D\u0637 \u0631\u0627\u0628\u0637");
      return;
    }
    setModelExtracting(true);
    var savedName = "";
    try {
      var path = "";
      var type = "";
      if (formFile) {
        setUploading(true);
        setUploadStatusMsg("\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0645\u0644\u0641 \u0627\u0644\u0646\u0645\u0648\u0630\u062C...");
        const upData = await chunkedUpload(formFile, "exams", void 0, (msg) => setUploadStatusMsg(msg));
        path = upData.filePath;
        type = upData.fileType;
        setUploading(false);
      } else if (formFileUrl.trim()) {
        path = formFileUrl.trim();
      }
      setUploadStatusMsg("\u062C\u0627\u0631\u064A \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A...");
      var fd = new FormData();
      if (formFile) {
        fd.append("file", formFile);
      } else if (formFileUrl.trim()) {
        fd.append("fileUrl", formFileUrl.trim());
      }
      if (answerKeyFile) {
        fd.append("answerFile", answerKeyFile);
      } else if (answerKeyUrl.trim()) {
        fd.append("answerUrl", answerKeyUrl.trim());
      }
      fd.append("type", "exam");
      fd.append("grade", formGrade);
      var ctrl = new AbortController();
      var tmr = setTimeout(function() {
        ctrl.abort();
      }, 3e5);
      var res = await fetch("/api/ai-extract", { method: "POST", body: fd, signal: ctrl.signal });
      clearTimeout(tmr);
      var data = await res.json();
      if (res.ok && data.extracted && data.extracted.questions && data.extracted.questions.length > 0) {
        var extracted = data.extracted.questions.map(function(q) {
          if (isWritingQuestion(q)) {
            return { q: q.question || "", options: [], correct: -1, points: q.points || 5, type: "writing", modelAnswer: q.modelAnswer || "", acceptedAnswers: q.acceptedAnswers || [] };
          }
          return { q: q.question || "", options: (q.options || ["", "", "", ""]).slice(0, 4), correct: q.correct || 0, points: q.points || 1, type: "mcq", modelAnswer: q.modelAnswer || "" };
        });
        setExamModels(function(prev) {
          var letters = ["\u0623", "\u0628", "\u062C", "\u062F", "\u0647\u0640", "\u0648", "\u0632", "\u062D"];
          var nm = "\u0627\u0644\u0646\u0645\u0648\u0630\u062C " + (letters[prev.length] || String(prev.length + 1));
          savedName = nm;
          return prev.concat([{ name: nm, filePath: path, fileType: type, questions: extracted }]);
        });
        setFormFile(null);
        setFormFileUrl("");
        setFormFilePath("");
        setFormFileType("");
        if (fileRef.current) fileRef.current.value = "";
      } else {
        toast.error(data.error || "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0623\u0633\u0626\u0644\u0629 \u2014 \u062A\u0623\u0643\u062F \u0645\u0646 \u0648\u062C\u0648\u062F GEMINI_API_KEY \u0641\u064A \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A");
      }
    } catch (err) {
      if (err && err.name === "AbortError") {
        toast.error("\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C - \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649");
      } else {
        toast.error("\u062E\u0637\u0623: " + (err.message || ""));
      }
    }
    setUploading(false);
    setModelExtracting(false);
    setUploadStatusMsg("");
    if (savedName) toast.success("\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 " + savedName + " \u2014 \u0643\u0644 \u0637\u0627\u0644\u0628 \u0647\u064A\u0634\u0648\u0641 \u0646\u0645\u0648\u0630\u062C \u0648\u0627\u062D\u062F \u0628\u0633 \u0639\u0634\u0648\u0627\u0626\u064A");
  };
  const avgScore = results.length > 0 ? (results.reduce((sum, r) => sum + (Number(r.score) || 0), 0) / results.length).toFixed(1) : "\u2014";
  return <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <CardTitle className="text-lg flex items-center gap-2"><Trophy className="h-5 w-5 text-primary" />تتبع الامتحانات</CardTitle>
          <Button size="sm" onClick={() => {
    setShowForm(!showForm);
    if (!showForm) {
      setExamModels([]);
      setModelMode("random");
      setFixedModelName("");
    }
  }}><Plus className="h-4 w-4 ml-1" />إضافة امتحان</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {showForm && <div className="p-4 rounded-lg border bg-muted/30 space-y-3">
            <h4 className="font-semibold text-sm">إضافة امتحان جديد</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label className="text-xs">الصف</Label>
                <select value={formGrade} onChange={(e) => setFormGrade(e.target.value)} className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                  <option value="">اختر الصف</option>{gradesList.map((g) => <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>)}
                </select>
              </div>
              <div className="space-y-1.5"><Label className="text-xs">العنوان</Label>
                <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="عنوان الامتحان" /></div>
            </div>
            <div className="space-y-1.5"><Label className="text-xs">المحتوى</Label>
              <Textarea value={formContent} onChange={(e) => setFormContent(e.target.value)} rows={3} /></div>
            <div className="space-y-1.5">
              <Label className="text-xs">نموذج الأسئلة (رفع ملف أو رابط) - يعرض للطلاب</Label>
              <div className="flex items-center gap-2">
                <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,image/*" className="hidden" onChange={(e) => {
    setFormFile(e.target.files?.[0] || null);
    setFormFilePath("");
    setFormFileUrl("");
  }} />
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4 ml-1" />{formFile ? formFile.name : "\u0631\u0641\u0639 \u0645\u0644\u0641"}</Button>
                {formFile && <span className="text-xs text-muted-foreground">{(formFile.size / 1024 / 1024).toFixed(1)} MB</span>}
                {uploading && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground shrink-0">أو رابط:</span>
                <Input placeholder="https://..." value={formFileUrl} onChange={(e) => {
    setFormFileUrl(e.target.value);
    if (e.target.value.trim()) {
      setFormFile(null);
      setFormFilePath("");
    }
  }} dir="ltr" className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">نموذج الإجابة (رفع ملف أو رابط) - للتصحيح</Label>
              <div className="flex items-center gap-2">
                <input ref={answerKeyRef} type="file" accept=".pdf,.doc,.docx,image/*" className="hidden" onChange={(e) => {
    setAnswerKeyFile(e.target.files?.[0] || null);
    setAnswerKeyPath("");
    setAnswerKeyUrl("");
  }} />
                <Button type="button" variant="outline" size="sm" onClick={() => answerKeyRef.current?.click()}><FileDown className="h-4 w-4 ml-1" />{answerKeyFile ? answerKeyFile.name : "\u0631\u0641\u0639 \u0645\u0644\u0641"}</Button>
                {answerKeyFile && <span className="text-xs text-muted-foreground">{(answerKeyFile.size / 1024 / 1024).toFixed(1)} MB</span>}
                {uploadingAnswerKey && <Loader2 className="h-4 w-4 animate-spin text-amber-500" />}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground shrink-0">أو رابط:</span>
                <Input placeholder="https://..." value={answerKeyUrl} onChange={(e) => {
    setAnswerKeyUrl(e.target.value);
    if (e.target.value.trim()) {
      setAnswerKeyFile(null);
      setAnswerKeyPath("");
    }
  }} dir="ltr" className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">صورة مصغرة (اختياري - رفع أو رابط)</Label>
              <div className="flex items-center gap-3">
                <input ref={thumbnailRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
    setThumbnailFile(e.target.files?.[0] || null);
    setThumbnailPath("");
    setThumbnailUrl("");
  }} />
                <Button type="button" variant="outline" size="sm" onClick={() => thumbnailRef.current?.click()}><PictureInPicture2 className="h-4 w-4 ml-1" />{thumbnailFile ? thumbnailFile.name : "\u0631\u0641\u0639 \u0635\u0648\u0631\u0629"}</Button>
                {thumbnailPath && <div className="w-12 h-8 rounded border overflow-hidden relative"><Image src={thumbnailPath} alt="thumb" fill className="object-cover" sizes="48px" unoptimized /></div>}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground shrink-0">أو رابط:</span>
                <Input placeholder="https://..." value={thumbnailUrl} onChange={(e) => {
    setThumbnailUrl(e.target.value);
    if (e.target.value.trim()) {
      setThumbnailFile(null);
      setThumbnailPath("");
    }
  }} dir="ltr" className="h-8 text-xs" />
              </div>
            </div>
            {uploadStatusMsg && <p className="text-xs text-primary animate-pulse">{uploadStatusMsg}</p>}

            {
    /* MCQ Question Builder */
  }
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">أسئلة اختيار من متعدد (اختياري - تصحيح أوتوماتيك)</Label>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowQBuilder(!showQBuilder)}>
                  {showQBuilder ? "\u0625\u062E\u0641\u0627\u0621" : "+ \u0625\u0636\u0627\u0641\u0629 \u0623\u0633\u0626\u0644\u0629 MCQ"}
                </Button>
              </div>
              {showQBuilder && <div className="space-y-3 p-3 rounded-lg border bg-card">
                  <div className="flex items-center gap-3">
                    <Label className="text-xs shrink-0">درجة النجاح</Label>
                    <Input type="number" value={formPassScore} onChange={(e) => setFormPassScore(Number(e.target.value))} className="w-20 h-8 text-sm" min={0} max={100} />
                    <span className="text-xs text-muted-foreground">/ 100</span>
                    <span className="text-xs text-muted-foreground mr-auto">{formQuestions.length} سؤال | {formQuestions.reduce((s, q) => s + q.points, 0)} درجة</span>
                  </div>
                  {formQuestions.map((q, qi) => <div key={qi} className="p-3 rounded-lg border bg-muted/30 space-y-2">
                      <div className="flex items-start gap-2">
                        <span className="text-xs font-bold text-primary mt-1.5">{qi + 1}</span>
                        <Input value={q.q} onChange={(e) => {
    const n = [...formQuestions];
    n[qi] = { ...n[qi], q: e.target.value };
    setFormQuestions(n);
  }} placeholder="نص السؤال" className="text-sm" />
                        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-destructive" onClick={() => setFormQuestions(formQuestions.filter((_, i) => i !== qi))}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                      {
    /* المعاينة الحية — زي ما الطالب هيشوف بالظبط (كسور وأسوس مُنسّقة) */
  }
                      {q.q.trim() && <div className="mr-6 rounded-md border bg-background p-2">
                          <p className="text-[9px] font-bold text-muted-foreground mb-1">👁️ المعاينة (زي ما الطالب هيشوفها):</p>
                          <p className="text-sm" dir="ltr" style={{ textAlign: "left" }}><FractionText text={q.q} /></p>
                          {q.options.some((o) => o.trim()) && <div className="mt-1.5 space-y-0.5">
                              {q.options.map((o, oi2) => o.trim() ? <p key={oi2} className={"text-xs " + (q.correct === oi2 ? "text-emerald-600 font-bold" : "text-foreground/80")} dir="ltr" style={{ textAlign: "left" }}>
                                  {String.fromCharCode(65 + oi2)}. <FractionText text={o} /> {q.correct === oi2 ? "\u2713" : ""}
                                </p> : null)}
                            </div>}
                        </div>}
                      {q.options.map((opt, oi) => <div key={oi} className="flex items-center gap-2 mr-6">
                          <button
    type="button"
    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center text-[10px] transition-colors ${q.correct === oi ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/30"}`}
    onClick={() => {
      const n = [...formQuestions];
      n[qi] = { ...n[qi], correct: oi };
      setFormQuestions(n);
    }}
  >{String.fromCharCode(65 + oi)}</button>
                          <Input value={opt} onChange={(e) => {
    const n = [...formQuestions];
    const newOpts = [...n[qi].options];
    newOpts[oi] = e.target.value;
    n[qi] = { ...n[qi], options: newOpts };
    setFormQuestions(n);
  }} placeholder={`\u0627\u0644\u062E\u064A\u0627\u0631 ${String.fromCharCode(65 + oi)}`} className="h-8 text-sm" />
                        </div>)}
                      <div className="flex gap-2 mr-6">
                        {q.options.length < 6 && <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => {
    const n = [...formQuestions];
    n[qi] = { ...n[qi], options: [...n[qi].options, ""] };
    setFormQuestions(n);
  }}>+ خيار</Button>}
                        <Label className="text-xs mr-auto flex items-center gap-1">الدرجة: <Input type="number" value={q.points} onChange={(e) => {
    const n = [...formQuestions];
    n[qi] = { ...n[qi], points: Number(e.target.value) || 0 };
    setFormQuestions(n);
  }} className="w-14 h-7 text-xs" min={1} /></Label>
                      </div>
                    </div>)}
                  <Button variant="outline" size="sm" className="w-full" onClick={() => setFormQuestions([...formQuestions, { q: "", options: ["", "", "", ""], correct: 0, points: Math.max(1, Math.floor(100 / (formQuestions.length + 1))) }])}><Plus className="h-4 w-4 ml-1" />إضافة سؤال</Button>
                </div>}
            </div>

            {
    /* ===== النماذج العشوائية للامتحان (طلب المستر) ===== */
  }
            <div className="space-y-3 p-3 rounded-lg border border-dashed border-purple-400/50 bg-purple-500/5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Label className="text-sm font-semibold text-purple-600 dark:text-purple-400">نماذج عشوائية للامتحان</Label>
                  <p className="text-[10px] text-muted-foreground mt-0.5">ارفع ملف النموذج فوق واعمل استخراج — كل نموذج بيتضاف مفصول لوحده، والطالب هيشوف نموذج واحد بس عشوائي (مرة أ ومرة ب)</p>
                </div>
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs border-purple-500/50 text-purple-600 hover:bg-purple-500/10 shrink-0" onClick={handleAIExtractModel} disabled={modelExtracting || uploading || !formFile && !formFileUrl.trim()}>
                  {modelExtracting ? <Loader2 className="h-3 w-3 ml-1 animate-spin" /> : <Sparkles className="h-3 w-3 ml-1" />}
                  استخراج نموذج جديد
                </Button>
              </div>
              {examModels.length === 0 ? <p className="text-[11px] text-muted-foreground text-center py-1.5">مفيش نماذج لسه — لو ضفت نموذجين أو أكتر تقدر تختار العشوائية أو نموذج واحد ثابت</p> : <div className="space-y-1.5">
                  {examModels.map((m, mi) => <div key={mi} className="flex items-center justify-between gap-2 p-2 rounded-lg border bg-background">
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge className="bg-purple-500 text-white text-[10px] shrink-0">{m.name}</Badge>
                        <span className="text-[11px] text-muted-foreground truncate">{m.questions.length} سؤال {m.filePath ? "\u2022 \u0627\u0644\u0645\u0644\u0641 \u0645\u0631\u0641\u0648\u0639 \u2713" : ""}</span>
                      </div>
                      <Button type="button" variant="ghost" size="icon" className="h-6 w-6 p-0 text-destructive shrink-0" onClick={() => {
    setExamModels(examModels.filter((_, i) => i !== mi));
    if (fixedModelName === m.name) setFixedModelName("");
  }}><Trash2 className="h-3 w-3" /></Button>
                    </div>)}
                  {
    /* (2026-و) طريقة التوزيع: عشوائي أو نموذج واحد ثابت للكل */
  }
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] font-semibold shrink-0">طريقة التوزيع:</span>
                    <select value={modelMode} onChange={(e) => {
    setModelMode(e.target.value);
    if (e.target.value === "random") setFixedModelName("");
  }} className="h-7 rounded-md border border-input bg-transparent px-2 text-[11px]">
                      <option value="random">🎲 عشوائي — كل طالب نموذج مختلف</option>
                      <option value="fixed">📌 نموذج واحد ثابت للكل</option>
                    </select>
                    {modelMode === "fixed" && <select value={fixedModelName} onChange={(e) => setFixedModelName(e.target.value)} className="h-7 rounded-md border border-purple-500/50 bg-transparent px-2 text-[11px] text-purple-600 dark:text-purple-400">
                        <option value="">اختر النموذج الثابت…</option>
                        {examModels.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
                      </select>}
                  </div>
                  <p className="text-[10px] text-purple-600 dark:text-purple-400 font-medium">
                    {modelMode === "fixed" ? "\u{1F4CC} \u0643\u0644 \u0627\u0644\u0637\u0644\u0627\u0628 \u0647\u064A\u0634\u0648\u0641\u0648\u0627 " + (fixedModelName || examModels[0].name) + " \u0628\u0633 (\u0646\u0645\u0648\u0630\u062C \u0648\u0627\u062D\u062F \u062B\u0627\u0628\u062A \u0644\u0644\u0643\u0644)" : "\u2705 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0647\u064A\u0628\u0642\u0649 \u0639\u0634\u0648\u0627\u0626\u064A: " + examModels.length + " \u0646\u0645\u0627\u0630\u062C \u2014 \u0643\u0644 \u0637\u0627\u0644\u0628 \u0647\u064A\u0627\u062E\u062F \u0648\u0627\u062D\u062F \u0628\u0633 \u0645\u0646\u0647\u0645"}
                  </p>
                </div>}
            </div>

            {
    /* ===== (25-ب1) إعدادات الامتحان في الإنشاء اليدوي:
        سوتش إظهار الإجابات (افتراضي مطفأ) + المؤقت + موعد الظهور ===== */
  }
            <div className="space-y-3 p-3 rounded-lg border border-dashed border-emerald-400/50 bg-emerald-500/5">
              <div>
                <Label className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">إعدادات الامتحان</Label>
                <p className="text-[10px] text-muted-foreground mt-0.5">تقدر تعدلها في أي وقت من القايمة تحت (صف الإعدادات لكل امتحان)</p>
              </div>
              <div className="flex items-center justify-between gap-3 p-2 rounded-lg border bg-background">
                <div className="min-w-0">
                  <p className="text-xs font-medium">إظهار الإجابات للطالب بعد التسليم</p>
                  <p className="text-[10px] text-muted-foreground">
                    {formShowResult ? "\u0627\u0644\u0637\u0627\u0644\u0628 \u0647\u064A\u0634\u0648\u0641 \u0646\u062A\u064A\u062C\u0629 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631\u064A \u0648\u0627\u0644\u0623\u062E\u0637\u0627\u0621 \u0641\u0648\u0631 \u0627\u0644\u062A\u0633\u0644\u064A\u0645" : "\u0627\u0644\u0637\u0627\u0644\u0628 \u0647\u064A\u0634\u0648\u0641 \xAB\u0627\u0646\u062A\u0638\u0631 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0645\u0646 \u0627\u0644\u0645\u0633\u062A\u0631\xBB \u0641\u0642\u0637 (\u0627\u0641\u062A\u0631\u0627\u0636\u064A)"}
                  </p>
                </div>
                <Switch checked={formShowResult} onCheckedChange={function(v) {
    setFormShowResult(v);
  }} />
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <Label className="text-[10px] text-muted-foreground">مدة الامتحان بالدقائق (اختياري)</Label>
                  <Input
    type="number"
    min={1}
    value={formTimeLimit}
    onChange={function(e) {
      setFormTimeLimit(e.target.value);
    }}
    placeholder="بلا وقت"
    className="w-36 h-8 text-xs"
  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] text-muted-foreground">موعد ظهور الامتحان للطلاب (اختياري)</Label>
                  <Input
    type="datetime-local"
    value={formScheduledAt}
    onChange={function(e) {
      setFormScheduledAt(e.target.value);
    }}
    placeholder="يظهر فورًا"
    className="h-8 text-xs"
  />
                </div>
                {formScheduledAt && <Button
    type="button"
    variant="ghost"
    size="sm"
    className="h-8 text-[11px] text-destructive"
    onClick={function() {
      setFormScheduledAt("");
    }}
  >إلغاء الموعد (يظهر فورًا)</Button>}
                <div className="space-y-1">
                  <Label className="text-[10px] text-muted-foreground">نهاية مدة الامتحان (اختياري)</Label>
                  <Input
    type="datetime-local"
    value={formEndsAt}
    onChange={function(e) {
      setFormEndsAt(e.target.value);
    }}
    placeholder="بلا نهاية"
    className="h-8 text-xs"
    title="بعد المدة دي: بتظهر للطلاب رسالة «مدة الامتحان خلصت» ليومين وبعدها الامتحان بيختفي تلقائيًا"
  />
                </div>
                {formEndsAt && <Button
    type="button"
    variant="ghost"
    size="sm"
    className="h-8 text-[11px] text-destructive"
    onClick={function() {
      setFormEndsAt("");
    }}
  >إلغاء النهاية (بدون نهاية)</Button>}
              </div>
            </div>

            <div className="flex gap-2">
              <Button size="sm" onClick={handleAddExam} disabled={submitting || uploading || uploadingAnswerKey}>{submitting || uploading || uploadingAnswerKey ? <Loader2 className="h-4 w-4 animate-spin" /> : "\u062D\u0641\u0638"}</Button>
              <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>إلغاء</Button>
            </div>
          </div>}

        {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-2 max-h-[500px] overflow-y-auto custom-scrollbar lg:col-span-1">
              <p className="text-xs font-medium text-muted-foreground mb-2">اختر امتحان لعرض النتائج</p>
              {exams.length === 0 ? <p className="text-xs text-muted-foreground text-center py-6">لا توجد امتحانات</p> : exams.map((exam) => <div
    key={exam.id}
    className={`p-3 rounded-lg border cursor-pointer transition-colors hover:bg-muted/50 ${selectedExam === exam.id ? "border-primary bg-primary/5" : "bg-card"}`}
    onClick={() => handleExamSelect(exam.id)}
  >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{exam.title}</p>
                      <p className="text-[10px] text-muted-foreground">{exam.grade}</p>
                      <div className="flex gap-1 mt-1">
                        {exam.thumbnail && <Badge variant="outline" className="text-[9px] border-purple-500/40 text-purple-600">صورة</Badge>}
                        {exam.filePath && <Badge variant="outline" className="text-[9px] border-primary/40 text-primary">أسئلة</Badge>}
                        {exam.answerKeyPath && <Badge variant="outline" className="text-[9px] border-amber-500/40 text-amber-600">إجابة</Badge>}
                        {exam.questions && exam.questions !== "" && <Badge variant="outline" className="text-[9px] border-emerald-500/40 text-emerald-600">MCQ</Badge>}
                        {exam.models && (exam.modelMode === "fixed" ? <Badge className="text-[9px] bg-amber-500 text-white">📌 نموذج ثابت</Badge> : <Badge className="text-[9px] bg-purple-500 text-white">نماذج عشوائية</Badge>)}
                        {
    /* (25-ب1) بادجات الميزات الجديدة */
  }
                        {exam.showResult && <Badge variant="outline" className="text-[9px] border-emerald-500/40 text-emerald-600">إجابات ظاهرة</Badge>}
                        {Number(exam.timeLimitMin) > 0 && <Badge variant="outline" className="text-[9px] border-red-500/40 text-red-600">⏱ {Number(exam.timeLimitMin)} د</Badge>}
                        {isScheduledFuture(exam.scheduledAt) && <Badge className="text-[9px] bg-blue-500 text-white">مجدول</Badge>}
                        {
    /* (2026-و115) بادجات نهاية المدة */
  }
                        {exam.endsAt && !exam.expired && <Badge variant="outline" className="text-[9px] border-orange-500/40 text-orange-600">⏰ تنتهي {formatEgyptian(exam.endsAt)}</Badge>}
                        {exam.expired && <Badge className="text-[9px] bg-red-500 text-white">⏰ انتهت المدة</Badge>}
                        {
    /* (2026-و26) بادج الاستهداف */
  }
                        {parseTargetStudentIds(exam.targetStudentIds).length > 0 && <Badge className="text-[9px] bg-teal-600 text-white">👥 موجه لـ {parseTargetStudentIds(exam.targetStudentIds).length} طالب</Badge>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
    size="icon"
    variant="ghost"
    className="h-7 w-7 text-primary hover:text-primary hover:bg-primary/10 shrink-0"
    title="تعديل أسئلة الامتحان"
    onClick={(e) => {
      e.stopPropagation();
      setExamEditTarget(exam);
    }}
  >
                        ✏️
                      </Button>
                      <Button
    size="icon"
    variant="ghost"
    className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
    onClick={(e) => {
      e.stopPropagation();
      handleDeleteExam(exam.id);
    }}
  ><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                  {
    /* (25-ب1) صف الإعدادات المضغوط: إظهار الإجابات + المؤقت + الجدولة */
  }
                  <ExamSettingsRow exam={exam} adminId={currentAdminId} onChanged={function() {
    loadExams(false);
  }} />
                </div>)}
            </div>
            <div className="lg:col-span-2 space-y-4">
              <QuestionsEditorDialog
    open={!!examEditTarget}
    onOpenChange={function(o) {
      if (!o) setExamEditTarget(null);
    }}
    title={examEditTarget ? examEditTarget.title || "" : ""}
    apiPath="/api/exams"
    itemId={examEditTarget ? examEditTarget.id : ""}
    initialQuestionsRaw={examEditTarget ? examEditTarget.questions : null}
    onSaved={function() {
      if (selectedExam) loadExamResults(selectedExam);
    }}
  />
              {!selectedExam ? <div className="flex flex-col items-center justify-center py-16 text-center">
                  <FileText className="h-10 w-10 text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">اختر امتحان من القائمة لعرض النتائج</p>
                </div> : <>
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="text-center px-4 py-2 rounded-lg bg-primary/10"><p className="text-lg font-bold text-primary">{results.length}</p><p className="text-[10px] text-muted-foreground">قدموا</p></div>
                    <div className="text-center px-4 py-2 rounded-lg bg-emerald-500/10"><p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{avgScore}</p><p className="text-[10px] text-muted-foreground">متوسط الدرجات</p></div>
                    <div className="text-center px-4 py-2 rounded-lg bg-red-500/10"><p className="text-lg font-bold text-red-600 dark:text-red-400">{notTaken.length}</p><p className="text-[10px] text-muted-foreground">لم يقدموا بعد</p></div>
                    {
    /* (و24) إعادة تصحيح كل تسليمات الامتحان ده بالذكاء الاصطناعي — لنتايج قديمة طلعت غلط */
  }
                    {selectedExam && <span onClick={function(e) {
    e.stopPropagation();
  }}><RegradeAllButton kind="exam" targetId={selectedExam} onDone={function() {
    if (selectedExam) loadExamResults(selectedExam);
  }} /></span>}
                  </div>
                  {examInfo && <div className="flex items-center gap-2 flex-wrap text-[10px] text-muted-foreground bg-muted/30 p-2 rounded-lg">
                      <Badge variant="outline" className="text-[9px] border-blue-500/40 text-blue-600">اختياري: {examInfo.totalMcq || 0}</Badge>
                      {examInfo.totalWriting > 0 && <Badge variant="outline" className="text-[9px] border-amber-500/40 text-amber-600">مقالي: {examInfo.totalWriting}</Badge>}
                      <span>درجة النجاح: {examInfo.passScore || 50}%</span>
                    </div>}
                  {results.length > 0 && <div className="space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">الطلاب الذين قدموا الامتحان (اضغط على الطالب لرؤية التفاصيل)</p>
                      <div className="max-h-[500px] overflow-y-auto custom-scrollbar space-y-2">
                        {results.map((r) => {
    var isExpanded = expandedResult === r.id;
    var allQs = r.allQuestions || [];
    var writingAns = r.writingAnswers || [];
    var wrongQs = r.wrongQuestions || [];
    return <div key={r.id} className={`rounded-lg border overflow-hidden transition-all ${isExpanded ? "border-primary" : "border-border bg-card"}`}>
                              <button
      type="button"
      onClick={() => setExpandedResult(isExpanded ? null : r.id)}
      className="w-full flex items-center justify-between p-3 text-right hover:bg-muted/30 transition-colors"
    >
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <div className={"h-8 w-8 rounded-lg flex items-center justify-center shrink-0 " + (r.passed ? "bg-emerald-500/10" : "bg-red-500/10")}>
                                    <span className={"text-xs font-bold " + (r.passed ? "text-emerald-600" : "text-red-500")}>{r.score}/{r.maxScore}</span>
                                  </div>
                                  <div className="min-w-0 text-right">
                                    <p className="font-medium text-sm truncate">{r.student?.name || "\u2014"}</p>
                                    <div className="flex items-center gap-2 mt-0.5">
                                      <span className="text-[10px] text-muted-foreground" dir="ltr">{r.student?.phone || ""}</span>
                                      <span className="text-[10px] text-muted-foreground">{new Date(r.submittedAt).toLocaleDateString("ar-EG")}</span>
                                      {wrongQs.length > 0 && <Badge variant="outline" className="text-[9px] border-red-500/40 text-red-600">{wrongQs.length} خطأ</Badge>}
                                      {writingAns.length > 0 && <Badge variant="outline" className="text-[9px] border-amber-500/40 text-amber-600">{writingAns.length} مقالي</Badge>}
                                      <span onClick={function(e) {
      e.stopPropagation();
    }}>
                                        <RegradeButton kind="exam" resultId={r.id} onDone={function() {
      if (selectedExam) loadExamResults(selectedExam);
    }} />
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <Badge variant={r.passed ? "default" : "outline"} className={`text-[9px] h-5 ${r.passed ? "" : "border-amber-500 text-amber-600"}`}>
                                    {r.passed ? "\u0646\u0627\u062C\u062D" : "\u0645\u062D\u062A\u0627\u062C \u0645\u0631\u0627\u062C\u0639\u0629"}
                                  </Badge>
                                  <ChevronLeft className={"h-4 w-4 text-muted-foreground transition-transform " + (isExpanded ? "rotate-90" : "")} />
                                </div>
                              </button>
                              {isExpanded && <div className="border-t bg-muted/20 p-3 space-y-2">
                                  {
      /* All questions review */
    }
                                  {allQs.length > 0 ? <div className="space-y-1.5">
                                      <p className="text-[10px] font-semibold text-muted-foreground">جميع الأسئلة ({allQs.length}):</p>
                                      {allQs.map((aq, qi) => <div key={qi} className="text-[10px] p-2 rounded border bg-card" dir="ltr">
                                          <div className="flex items-start gap-1.5">
                                            <span className={`shrink-0 font-bold px-1.5 py-0.5 rounded-full text-[9px] ${aq.type === "writing" ? writingVerdictBadge(aq).cls : aq.isCorrect ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"}`}>
                                              {aq.type === "writing" ? writingVerdictBadge(aq).text : aq.isCorrect ? "Correct" : "Wrong"}
                                            </span>
                                            <p className="font-medium flex-1" style={{ textAlign: "left" }}>{qi + 1}. <FractionText text={aq.question} /></p>
                                          </div>
                                          {
      /* (2026-و40-w) جدول السؤال معبى بقيم الطالب + رسمته — عرض فقط */
    }
                                          {(aq.table || aq.figure) && <div className="mt-1 pl-6">
                                              {aq.table && <WorksheetTableReadonly table={aq.table} values={Array.isArray(aq.tableAnswers) ? aq.tableAnswers : parseTableValuesFromText(aq.studentAnswer || "", aq.table)} />}
                                              {aq.figure && <WorksheetFigure figure={aq.figure} />}
                                            </div>}
                                          <div className="mt-1 pl-6 space-y-0.5">
                                            {aq.type === "writing" ? <div className="space-y-1 p-2 rounded bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/40">
                                                <p className="text-[9px] font-semibold text-muted-foreground mb-0.5">إجابة الطالب:</p>
                                                <p className="text-foreground whitespace-pre-wrap break-words" dir="auto"><FractionText text={aq.studentAnswer || "(\u0641\u0627\u0631\u063A)"} /></p>
                                                {
      /* Image preview - click to enlarge - show ALL images */
    }
                                                {extractAllImagePaths(aq.studentAnswer).length > 0 && onViewImage && <div className="mt-1 flex flex-wrap gap-2">
                                                    {extractAllImagePaths(aq.studentAnswer).map(function(imgPath, imgIdx) {
      return <button
        key={imgIdx}
        type="button"
        onClick={function() {
          onViewImage(imgPath);
        }}
        className="group relative block rounded-md border border-amber-200 dark:border-amber-900/40 overflow-hidden hover:border-amber-500 transition-colors cursor-pointer"
      >
                                                          {
        /* eslint-disable-next-line @next/next/no-img-element */
      }
                                                          <img
        src={imgPath}
        alt={"Student answer image " + (imgIdx + 1) + " - click to enlarge"}
        className="w-[300px] h-[250px] object-contain bg-white"
        onError={function(e) {
          var t = e.currentTarget;
          if (t.parentElement) t.parentElement.style.display = "none";
        }}
      />
                                                          <span className="absolute bottom-1 left-1 bg-black/70 text-white text-[9px] px-1.5 py-0.5 rounded">🔍 صورة {imgIdx + 1} - اعرض</span>
                                                        </button>;
    })}
                                                  </div>}
                                                {
      /* AI extracted answer from image */
    }
                                                {aq.aiExtractedAnswer && <div className="mt-1 p-1.5 rounded bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-900/40">
                                                    <p className="text-[9px] font-bold text-blue-700 dark:text-blue-400 mb-0.5">🤖 AI قرأ الإجابة من الصورة:</p>
                                                    <p className="text-foreground whitespace-pre-wrap break-words"><BidiText text={aq.aiExtractedAnswer} /></p>
                                                    {aq.aiFeedback && <p className="text-[9px] text-muted-foreground mt-1">التعليق: {aq.aiFeedback}</p>}
                                                  </div>}
                                                {aq.correctAnswer && <>
                                                    <p className="text-[9px] font-semibold text-emerald-700 dark:text-emerald-400 mb-0.5 mt-1">الإجابة النموذجية:</p>
                                                    <p className="text-emerald-900 dark:text-emerald-200 whitespace-pre-wrap break-words" dir="auto"><FractionText text={aq.correctAnswer} /></p>
                                                  </>}
                                              </div> : <>
                                                <p className="text-red-600">إجابة الطالب: <span dir="ltr"><FractionText text={aq.studentAnswer} /></span></p>
                                                <p className="text-emerald-600">الإجابة الصحيحة: <span dir="ltr"><FractionText text={aq.correctAnswer} /></span></p>
                                              </>}
                                          </div>
                                        </div>)}
                                    </div> : wrongQs.length > 0 ? <div className="space-y-1">
                                      <p className="text-[10px] font-semibold text-red-600">الأسئلة الخاطئة ({wrongQs.length}):</p>
                                      {wrongQs.map((wq, wi) => <div key={wi} className="flex items-start gap-2 text-[10px] p-1.5 rounded bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40">
                                          <span className="shrink-0 font-bold text-red-500">{wi + 1}.</span>
                                          <div className="min-w-0">
                                            <p className="font-medium" dir="ltr" style={{ textAlign: "left" }}><FractionText text={wq.question} /></p>
                                            <p className="text-red-600 mt-0.5">إجابة الطالب: <span dir="ltr">{wq.studentAnswer}</span></p>
                                            <p className="text-emerald-600">الإجابة الصحيحة: <span dir="ltr">{wq.correctAnswer}</span></p>
                                          </div>
                                        </div>)}
                                    </div> : <p className="text-center text-muted-foreground text-xs py-2">لا توجد تفاصيل أسئلة محفوظة</p>}
                                </div>}
                            </div>;
  })}
                      </div>
                    </div>}
                  {notTaken.length > 0 && <div className="space-y-2">
                      <p className="text-xs font-medium text-red-500">لم يقدموا الامتحان بعد</p>
                      <div className="max-h-[200px] overflow-y-auto custom-scrollbar space-y-1">
                        {notTaken.map((s) => <div key={s.id} className="flex items-center justify-between p-2 rounded-lg border border-red-200 dark:border-red-900/30 bg-red-50/50 dark:bg-red-900/10 text-sm">
                            <div><span className="font-medium">{s.name}</span> <span className="text-[10px] text-muted-foreground" dir="ltr">{s.phone}</span></div>
                            <UserX className="h-4 w-4 text-red-400" />
                          </div>)}
                      </div>
                    </div>}
                </>}
            </div>
          </div>}
      </CardContent>
    </Card>;
}
function GalleryManager() {
  var [images, setImages] = useState([]);
  var [loading, setLoading] = useState(true);
  var [showForm, setShowForm] = useState(false);
  var [uploading, setUploading] = useState(false);
  var [saving, setSaving] = useState(false);
  var fileRef = useRef(null);
  var [imgUrl, setImgUrl] = useState("");
  var [imgOrder, setImgOrder] = useState("0");
  var [vidUrl, setVidUrl] = useState("");
  var [vidThumb, setVidThumb] = useState("");
  var [vidOrder, setVidOrder] = useState("0");
  var vidFileRef = useRef(null);
  var [vidUploading, setVidUploading] = useState(false);
  var [vidProgress, setVidProgress] = useState("");
  var loadGallery = async function() {
    setLoading(true);
    try {
      var res = await fetch("/api/gallery");
      var data = await res.json();
      setImages(data.images || []);
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u0639\u0631\u0636");
    }
    setLoading(false);
  };
  var getYtThumb = function(url) {
    var yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/|live\/))([\w-]{11})/);
    return yt ? "https://i.ytimg.com/vi/" + yt[1] + "/hqdefault.jpg" : "";
  };
  useEffect(function() {
    loadGallery();
  }, []);
  var resetAll = function() {
    setImgUrl("");
    setImgOrder("0");
    setVidUrl("");
    setVidThumb("");
    setVidOrder("0");
    setUploading(false);
    setSaving(false);
    setVidUploading(false);
    setVidProgress("");
  };
  var captureVideoThumb = function(file) {
    return new Promise(function(resolve) {
      var url = "";
      try {
        url = URL.createObjectURL(file);
        var v = document.createElement("video");
        v.preload = "metadata";
        v.muted = true;
        v.playsInline = true;
        v.src = url;
        var settled = false;
        var finish = function(result) {
          if (settled) return;
          settled = true;
          try {
            URL.revokeObjectURL(url);
          } catch (e) {
          }
          resolve(result);
        };
        var failTimer = setTimeout(function() {
          finish(null);
        }, 8e3);
        v.onloadedmetadata = function() {
          var dur = v.duration && isFinite(v.duration) ? v.duration : 2;
          v.onseeked = function() {
            try {
              var w = v.videoWidth || 720;
              var h = v.videoHeight || 1280;
              var canvas = document.createElement("canvas");
              canvas.width = Math.min(w, 720);
              canvas.height = Math.round(Math.min(w, 720) / w * h);
              var ctx = canvas.getContext("2d");
              if (!ctx) {
                clearTimeout(failTimer);
                finish(null);
                return;
              }
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
              canvas.toBlob(function(blob) {
                clearTimeout(failTimer);
                if (blob) finish(new File([blob], "thumb.jpg", { type: "image/jpeg" }));
                else finish(null);
              }, "image/jpeg", 0.85);
            } catch (e) {
              clearTimeout(failTimer);
              finish(null);
            }
          };
          v.currentTime = Math.min(1, dur * 0.1);
        };
        v.onerror = function() {
          clearTimeout(failTimer);
          finish(null);
        };
        v.load();
      } catch (e) {
        resolve(null);
      }
    });
  };
  var handleVidUpload = async function(file) {
    setVidUploading(true);
    setVidProgress("\u062C\u0627\u0631\u064A \u0627\u0644\u0631\u0641\u0639...");
    try {
      var upData = await chunkedUpload(
        file,
        "gallery",
        function(pct) {
          setVidProgress("\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648... " + pct + "%");
        },
        function(msg) {
          setVidProgress(msg);
        }
      );
      var uploadedUrl = upData.filePath;
      var thumbnail = "";
      setVidProgress("\u062C\u0627\u0631\u064A \u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629...");
      var thumbFile = await captureVideoThumb(file);
      if (thumbFile) {
        try {
          var thumbUp = await chunkedUpload(thumbFile, "gallery");
          thumbnail = thumbUp.filePath;
        } catch (e) {
          thumbnail = "";
        }
      }
      setVidProgress("\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638...");
      var res = await fetch("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: file.name.replace(/\.[^.]+$/, ""),
          videoUrl: uploadedUrl,
          thumbnail,
          type: "video",
          sortOrder: parseInt(vidOrder) || 0
        })
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0631\u0641\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0628\u0646\u062C\u0627\u062D \u2014 \u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0632\u064A \u0645\u0627 \u0647\u064A");
        resetAll();
        loadGallery();
      } else {
        var gErr = "";
        try {
          var gData = await res.json();
          gErr = String(gData.error || "");
        } catch {
          gErr = "\u0643\u0648\u062F " + res.status;
        }
        toast.error("\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0627 \u0627\u062A\u0636\u0627\u0641\u0634: " + gErr);
      }
    } catch (err) {
      toast.error(err.message || "\u062E\u0637\u0623 \u0641\u064A \u0631\u0641\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648");
    }
    setVidUploading(false);
    setVidProgress("");
  };
  var handleImgUpload = async function(file) {
    setUploading(true);
    try {
      var upData = await chunkedUpload(file, "gallery");
      await fetch("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: file.name,
          filePath: upData.filePath,
          type: "image",
          sortOrder: parseInt(imgOrder) || 0
        })
      });
      toast.success("\u062A\u0645 \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u0646\u062C\u0627\u062D");
      resetAll();
      loadGallery();
    } catch (err) {
      toast.error(err.message || "\u062E\u0637\u0623 \u0641\u064A \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629");
    }
    setUploading(false);
  };
  var handleImgLink = async function() {
    if (!imgUrl.trim()) {
      toast.error("\u0627\u0644\u0631\u062C\u0627\u0621 \u0625\u062F\u062E\u0627\u0644 \u0631\u0627\u0628\u0637 \u0627\u0644\u0635\u0648\u0631\u0629");
      return;
    }
    setSaving(true);
    try {
      var res = await fetch("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "\u0635\u0648\u0631\u0629",
          filePath: imgUrl.trim(),
          type: "image",
          sortOrder: parseInt(imgOrder) || 0
        })
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u0646\u062C\u0627\u062D");
        setImgUrl("");
        loadGallery();
      } else {
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0625\u0636\u0627\u0641\u0629");
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setSaving(false);
  };
  var handleVidAdd = async function() {
    if (!vidUrl.trim()) {
      toast.error("\u0627\u0644\u0631\u062C\u0627\u0621 \u0625\u062F\u062E\u0627\u0644 \u0631\u0627\u0628\u0637 \u0627\u0644\u0641\u064A\u062F\u064A\u0648");
      return;
    }
    setSaving(true);
    try {
      var body = {
        title: "\u0641\u064A\u062F\u064A\u0648",
        videoUrl: vidUrl.trim(),
        type: "video",
        sortOrder: parseInt(vidOrder) || 0
      };
      if (vidThumb.trim()) {
        body.thumbnail = vidThumb.trim();
      }
      var res = await fetch("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0628\u0646\u062C\u0627\u062D");
        setVidUrl("");
        setVidThumb("");
        loadGallery();
      } else {
        var gErr = "";
        try {
          var gData = await res.json();
          gErr = String(gData.error || "");
        } catch {
          gErr = "\u0643\u0648\u062F " + res.status;
        }
        toast.error("\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0627 \u0627\u062A\u0636\u0627\u0641\u0634: " + gErr);
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setSaving(false);
  };
  var handleDelete = async function(id) {
    try {
      await fetch("/api/gallery/" + id, { method: "DELETE" });
      toast.success("\u062A\u0645 \u0627\u0644\u062D\u0630\u0641");
      loadGallery();
    } catch {
      toast.error("\u062E\u0637\u0623");
    }
  };
  var getVideoThumb = function(url) {
    var yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/|live\/))([\w-]{11})/);
    if (yt) return "https://img.youtube.com/vi/" + yt[1] + "/mqdefault.jpg";
    return "";
  };
  return <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Camera className="h-5 w-5 text-primary" />
            المعرض | Gallery
          </CardTitle>
          <Button size="sm" onClick={function() {
    setShowForm(!showForm);
  }}>
            {showForm ? <X className="h-4 w-4 ml-1" /> : <Plus className="h-4 w-4 ml-1" />}
            {showForm ? "\u0625\u063A\u0644\u0627\u0642" : "\u0625\u0636\u0627\u0641\u0629"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {
    /* ===== ADD FORMS ===== */
  }
        {showForm && <div className="space-y-4 p-4 rounded-xl border bg-muted/30">
            {
    /* === صورة === */
  }
            <div className="space-y-3 p-4 rounded-lg border bg-card">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <ImagePlus className="h-4 w-4 text-emerald-600" />
                إضافة صورة
              </h3>

              {
    /* رفع ملف */
  }
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">رفع صورة من الجهاز</Label>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={function(e) {
    var f = e.target.files?.[0];
    if (f) handleImgUpload(f);
    e.target.value = "";
  }} />
                <Button variant="outline" size="sm" className="border-dashed w-full" onClick={function() {
    fileRef.current?.click();
  }} disabled={uploading}>
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <Upload className="h-4 w-4 ml-2" />}
                  {uploading ? "\u062C\u0627\u0631\u064A \u0627\u0644\u0631\u0641\u0639..." : "\u0627\u062E\u062A\u0631 \u0635\u0648\u0631\u0629 \u0644\u0644\u0631\u0641\u0639"}
                </Button>
              </div>

              {
    /* فاصل */
  }
              <div className="flex items-center gap-3">
                <div className="flex-grow h-px bg-border" />
                <span className="text-[11px] text-muted-foreground">أو</span>
                <div className="flex-grow h-px bg-border" />
              </div>

              {
    /* لينك صورة + ترتيب */
  }
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs text-muted-foreground">رابط الصورة</Label>
                  <Input placeholder="https://example.com/image.jpg" value={imgUrl} onChange={function(e) {
    setImgUrl(e.target.value);
  }} dir="ltr" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">الترتيب</Label>
                  <Input type="number" placeholder="0" value={imgOrder} onChange={function(e) {
    setImgOrder(e.target.value);
  }} />
                </div>
              </div>

              <Button size="sm" onClick={handleImgLink} disabled={saving || !imgUrl.trim()}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin ml-1" /> : <Plus className="h-4 w-4 ml-1" />}
                إضافة الصورة بالرابط
              </Button>
            </div>

            {
    /* === فيديو === */
  }
            <div className="space-y-3 p-4 rounded-lg border bg-card">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <PlayCircle className="h-4 w-4 text-blue-600" />
                إضافة فيديو
              </h3>

              {
    /* (و93) رفع فيديو من الجهاز — زي الصور بالظبط، بيجتمع كامل بايت-ببايت والجودة الأصلية زي ما هي */
  }
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">رفع فيديو من الجهاز (بالجودة الأصلية)</Label>
                <input ref={vidFileRef} type="file" accept="video/*" className="hidden" onChange={function(e) {
    var f = e.target.files?.[0];
    if (f) handleVidUpload(f);
    e.target.value = "";
  }} />
                <Button variant="outline" size="sm" className="border-dashed w-full" onClick={function() {
    vidFileRef.current?.click();
  }} disabled={vidUploading}>
                  {vidUploading ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <Upload className="h-4 w-4 ml-2" />}
                  {vidUploading ? vidProgress || "\u062C\u0627\u0631\u064A \u0627\u0644\u0631\u0641\u0639..." : "\u0627\u062E\u062A\u0631 \u0641\u064A\u062F\u064A\u0648 \u0644\u0644\u0631\u0641\u0639"}
                </Button>
                {vidUploading && vidProgress && <p className="text-[11px] text-muted-foreground text-center" aria-live="polite">{vidProgress}</p>}
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-grow h-px bg-border" />
                <span className="text-[11px] text-muted-foreground">أو</span>
                <div className="flex-grow h-px bg-border" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">رابط الفيديو</Label>
                  <Input placeholder="https://youtube.com/watch?v=..." value={vidUrl} onChange={function(e) {
    setVidUrl(e.target.value);
  }} dir="ltr" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">رابط صورة مصغرة (اختياري — أوتوماتيك من اليوتيوب لو سبتها فاضية)</Label>
                  <Input placeholder="https://example.com/thumb.jpg" value={vidThumb} onChange={function(e) {
    setVidThumb(e.target.value);
  }} dir="ltr" />
                  {vidUrl.trim() && !vidThumb.trim() && getYtThumb(vidUrl) && <div className="flex items-center gap-2 mt-1">
                      {
    /* eslint-disable-next-line @next/next/no-img-element */
  }
                      <img src={getYtThumb(vidUrl)} alt="الصورة المصغرة الأوتوماتيكية" className="h-12 w-20 object-cover rounded border border-border bg-white" />
                      <p className="text-[10px] text-muted-foreground">هتتحط أوتوماتيك من اليوتيوب لو مكتتبتش حاجة</p>
                    </div>}
                </div>
              </div>

              <div className="space-y-1 w-full sm:w-1/3">
                <Label className="text-xs text-muted-foreground">الترتيب</Label>
                <Input type="number" placeholder="0" value={vidOrder} onChange={function(e) {
    setVidOrder(e.target.value);
  }} />
                <p className="text-[10px] text-muted-foreground">كلما كان الرقم أصغر، كلما ظهر أولاً</p>
              </div>

              <Button size="sm" variant="outline" onClick={handleVidAdd} disabled={saving || !vidUrl.trim()}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin ml-1" /> : <Plus className="h-4 w-4 ml-1" />}
                إضافة الفيديو
              </Button>
            </div>
          </div>}

        {
    /* ===== GALLERY GRID ===== */
  }
        {loading ? <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div> : images.length === 0 ? <div className="flex flex-col items-center justify-center py-16 text-center">
            <Camera className="h-10 w-10 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">لا توجد صور أو فيديوهات بعد. اضغط &quot;إضافة&quot; للبدء!</p>
          </div> : <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[500px] overflow-y-auto custom-scrollbar">
            {images.map(function(img) {
    var isVideo = img.type === "video";
    var thumb = isVideo ? img.thumbnail || getVideoThumb(img.videoUrl) || img.filePath || "" : img.filePath;
    var src = isVideo ? thumb : img.filePath;
    return <div key={img.id} className="relative group rounded-lg overflow-hidden border bg-card aspect-square">
                  {src ? <Image src={src} alt={img.title} fill className="object-cover" sizes="200px" unoptimized /> : <div className="w-full h-full flex items-center justify-center bg-muted">
                      <PlayCircle className="h-8 w-8 text-muted-foreground/30" />
                    </div>}
                  {isVideo && <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-10 h-10 rounded-full bg-black/60 flex items-center justify-center">
                        <PlayCircle className="h-5 w-5 text-white" />
                      </div>
                    </div>}
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Badge variant="secondary" className="bg-black/50 text-white border-0 text-[10px] backdrop-blur-sm">
                      {isVideo ? "\u0641\u064A\u062F\u064A\u0648" : "\u0635\u0648\u0631\u0629"}
                    </Badge>
                  </div>
                  <div className="absolute bottom-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Badge variant="secondary" className="bg-black/50 text-white border-0 text-[10px] backdrop-blur-sm">
                      ترتيب: {img.sortOrder}
                    </Badge>
                  </div>
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Button size="icon" variant="destructive" className="h-8 w-8" onClick={function() {
      handleDelete(img.id);
    }}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>;
  })}
          </div>}
      </CardContent>
    </Card>;
}
function MyStudentsPanel({ onViewImage }) {
  const gradesList = useGradesList();
  const [grade, setGrade] = useState("");
  const [students, setStudents] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [waFor, setWaFor] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [search, setSearch] = useState("");
  const filteredStudents = search.trim() ? students.filter(function(s) {
    var q = search.trim().toLowerCase();
    return (s.name || "").toLowerCase().indexOf(q) !== -1 || (s.phone || "").indexOf(q) !== -1;
  }) : students;
  const loadData = async () => {
    if (!grade) {
      setStudents([]);
      setSummary(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/students/analytics?grade=${encodeURIComponent(grade)}`);
      const data = await res.json();
      setStudents(data.students || []);
      setSummary(data.gradeSummary);
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A");
    }
    setLoading(false);
  };
  useEffect(() => {
    loadData();
  }, [grade]);
  const loadDetail = async (studentId) => {
    var student = students.find(function(s) {
      return s.id === studentId;
    });
    setSelectedStudent(student || null);
    setDetail(null);
    setLoadingDetail(true);
    try {
      const res = await Promise.race([
        fetch(`/api/students/${studentId}/progress`),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3e4))
      ]);
      if (!res.ok) {
        console.error("Progress API error:", res.status, res.statusText);
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644 (HTTP " + res.status + ")");
      } else {
        var data = await res.json();
        if (data.error) {
          toast.error("\u062E\u0637\u0623: " + data.error);
        }
        setDetail(data);
      }
    } catch (err) {
      console.error("loadDetail error:", err);
      toast.error("\u0628\u0637\u0621 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644 - \u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A");
    }
    setLoadingDetail(false);
  };
  const getActivityColor = (score) => {
    if (score >= 70) return "text-emerald-600 dark:text-emerald-400";
    if (score >= 40) return "text-amber-600 dark:text-amber-400";
    return "text-red-500";
  };
  const getActivityBg = (score) => {
    if (score >= 70) return "bg-emerald-500/10";
    if (score >= 40) return "bg-amber-500/10";
    return "bg-red-500/10";
  };
  return <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary" />طلابي | My Students</CardTitle>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <input
    type="text"
    value={search}
    onChange={(e) => setSearch(e.target.value)}
    placeholder="🔍 ابحث باسم الطالب أو رقمه..."
    className="h-9 rounded-md border border-input bg-transparent pl-3 pr-9 text-sm min-w-[220px]"
    aria-label="ابحث عن طالب بالاسم أو رقم الهاتف"
  />
              </div>
              <select value={grade} onChange={(e) => setGrade(e.target.value)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm min-w-[200px]">
                <option value="">اختر الصف لعرض التحليلات</option>
                {gradesList.map((g) => <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>)}
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!grade ? <div className="flex flex-col items-center justify-center py-16 text-center">
              <BarChart3 className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">اختر صفًا دراسيًا لعرض تحليلات الطلاب</p>
            </div> : loading ? (
    /* (و24) هيكل تحميل (skeleton) بدل السبينر — شكل الجدول بيبان من أول ثانية والتحميل يحس أسرع */
    <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="جاري تحميل الطلاب">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map(function(i) {
      return <Skeleton key={i} className="h-16 rounded-lg" />;
    })}
              </div>
              {[0, 1, 2, 3, 4, 5].map(function(i) {
      return <div key={i} className="flex items-center gap-3 p-3 rounded-lg border">
                    <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-1/3" />
                      <Skeleton className="h-2.5 w-1/4" />
                    </div>
                    <Skeleton className="h-8 w-24 rounded-md hidden sm:block" />
                  </div>;
    })}
            </div>
  ) : students.length === 0 ? <div className="flex flex-col items-center justify-center py-16 text-center">
              <Users className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">لا يوجد طلاب مفعلون في هذا الصف</p>
            </div> : filteredStudents.length === 0 ? <div className="flex flex-col items-center justify-center py-16 text-center">
              <Search className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium">مفيش طالب بالاسم أو الرقم «{search}»</p>
              <p className="text-xs text-muted-foreground mt-1">جرب جزء من الاسم أو الرقم</p>
            </div> : <>
              {
    /* Grade Summary Cards */
  }
              {summary && <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                  <div className="text-center p-3 rounded-lg bg-primary/10"><p className="text-xl font-bold text-primary">{summary.totalStudents}</p><p className="text-[10px] text-muted-foreground">طلاب مفعلون</p></div>
                  <div className="text-center p-3 rounded-lg bg-emerald-500/10"><p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{summary.avgWatchPercent}%</p><p className="text-[10px] text-muted-foreground">متوسط المشاهدة</p></div>
                  <div className="text-center p-3 rounded-lg bg-amber-500/10"><p className="text-xl font-bold text-amber-600 dark:text-amber-400">{summary.avgExamScore}</p><p className="text-[10px] text-muted-foreground">متوسط الدرجات</p></div>
                  <div className="text-center p-3 rounded-lg bg-purple-500/10"><p className="text-xl font-bold text-purple-600 dark:text-purple-400">{summary.avgActivity}%</p><p className="text-[10px] text-muted-foreground">متوسط النشاط</p></div>
                </div>}

              {
    /* (جدول الترتيب 2026-و10 — طلب المستر: «مين الطلاب اللي خلصوا الامتحانات الأول ودرجاتهم بالترتيب») */
  }
              {(() => {
    const ranked = filteredStudents.filter(function(s) {
      return s.examsTaken > 0 && s.firstExamAt;
    }).sort(function(a, b) {
      return Number(a.firstExamAt) - Number(b.firstExamAt);
    });
    if (ranked.length === 0) return null;
    const medal = function(i) {
      return i === 0 ? "\u{1F947}" : i === 1 ? "\u{1F948}" : i === 2 ? "\u{1F949}" : String(i + 1);
    };
    return <div className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/5 overflow-hidden">
                    <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/10 border-b border-amber-500/30">
                      <Trophy className="h-4 w-4 text-amber-500" />
                      <p className="text-sm font-bold">ترتيب تسليم الامتحانات — اللي خلصوا الأول الأول</p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead><tr className="border-b text-xs text-muted-foreground">
                          <th className="text-center py-2 px-2 font-medium w-10">#</th>
                          <th className="text-right py-2 px-2 font-medium">الطالب</th>
                          <th className="text-center py-2 px-1 font-medium">أول تسليم</th>
                          <th className="text-center py-2 px-1 font-medium">الامتحانات</th>
                          <th className="text-center py-2 px-1 font-medium">متوسط الدرجات</th>
                          <th className="text-center py-2 px-1 font-medium">أفضل درجة</th>
                        </tr></thead>
                        <tbody>
                          {ranked.map((s, i) => <tr key={s.id} className="border-b hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => loadDetail(s.id)}>
                              <td className="text-center py-2 px-2 font-bold text-xs">{medal(i)}</td>
                              <td className="py-2 px-2">
                                <p className="font-medium text-xs truncate max-w-[150px]">{s.name}</p>
                                <p className="text-[10px] text-muted-foreground" dir="ltr">{s.phone}</p>
                              </td>
                              <td className="text-center py-2 px-1">
                                <span className="text-[10px] font-medium">{new Date(s.firstExamAt).toLocaleDateString("ar-EG")}</span>
                                <p className="text-[9px] text-muted-foreground" dir="ltr">{new Date(s.firstExamAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}</p>
                              </td>
                              <td className="text-center py-2 px-1 text-xs font-medium">{s.examsTaken}/{s.totalExams}</td>
                              <td className="text-center py-2 px-1">
                                <span className={`text-xs font-bold ${s.avgExamScore >= 50 ? "text-emerald-600" : "text-red-500"}`}>{s.avgExamScore}</span>
                              </td>
                              <td className="text-center py-2 px-1 text-xs font-medium">{s.bestExamScore}</td>
                            </tr>)}
                        </tbody>
                      </table>
                    </div>
                  </div>;
  })()}

              {
    /* Student Analytics Table */
  }
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-xs text-muted-foreground">
                    <th className="text-right py-2 px-2 font-medium">الطالب</th>
                    <th className="text-center py-2 px-1 font-medium">المشاهدة</th>
                    <th className="text-center py-2 px-1 font-medium">الامتحانات</th>
                    <th className="text-center py-2 px-1 font-medium">الدرجة</th>
                    <th className="text-center py-2 px-1 font-medium">الواجبات</th>
                    <th className="text-center py-2 px-1 font-medium">النشاط</th>
                    <th className="text-center py-2 px-1 font-medium">آخر دخول</th>
                    <th className="text-center py-2 px-1 font-medium">تفاصيل</th>
                    <th className="text-center py-2 px-1 font-medium">ولي الأمر</th>
                  </tr></thead>
                  <tbody>
                    {filteredStudents.map((s) => <tr key={s.id} className="border-b hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => loadDetail(s.id)}>
                        <td className="py-2.5 px-2">
                          <p className="font-medium text-xs truncate max-w-[150px]">{s.name}</p>
                          <p className="text-[10px] text-muted-foreground" dir="ltr">{s.phone}</p>
                        </td>
                        <td className="text-center py-2 px-1">
                          <div className={`text-xs font-bold ${s.avgWatchPercent >= 70 ? "text-emerald-600" : s.avgWatchPercent >= 40 ? "text-amber-600" : "text-red-500"}`}>{s.avgWatchPercent}%</div>
                          <p className="text-[9px] text-muted-foreground">{s.watchedVideos}/{s.totalVideos}</p>
                        </td>
                        <td className="text-center py-2 px-1">
                          <div className="text-xs font-medium">{s.examsTaken}/{s.totalExams}</div>
                          <p className={`text-[9px] ${s.examsPassed === s.examsTaken && s.examsTaken > 0 ? "text-emerald-600" : "text-muted-foreground"}`}>{s.examsPassed} نجح</p>
                        </td>
                        <td className="text-center py-2 px-1">
                          <span className={`text-xs font-bold ${s.avgExamScore >= 50 ? "text-emerald-600" : s.avgExamScore > 0 ? "text-red-500" : "text-muted-foreground"}`}>{s.avgExamScore || "\u2014"}</span>
                        </td>
                        <td className="text-center py-2 px-1">
                          <div className="text-xs font-medium">{s.homeworkDone || 0}/{s.totalHomework || 0}</div>
                          <p className={`text-[9px] ${s.avgHwScore >= 50 ? "text-emerald-600" : s.homeworkDone > 0 ? "text-red-500" : "text-muted-foreground"}`}>{s.avgHwScore || 0}°</p>
                        </td>
                        <td className="text-center py-2 px-1">
                          <div className={`inline-flex items-center justify-center w-10 h-10 rounded-full text-xs font-bold ${getActivityColor(s.activityScore)} ${getActivityBg(s.activityScore)}`}>{s.activityScore}</div>
                        </td>
                        <td className="text-center py-2 px-1">
                          <span className="text-[10px] text-muted-foreground">{s.lastLogin ? new Date(s.lastLogin).toLocaleDateString("ar-EG") : "\u0644\u0645 \u064A\u0633\u062C\u0644"}</span>
                        </td>
                        <td className="text-center py-2 px-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={(e) => {
    e.stopPropagation();
    loadDetail(s.id);
  }}><Eye className="h-3.5 w-3.5" /></Button>
                        </td>
                        {
    /* (و81) رسالة واتساب لولي الأمر — من صف تحليلات «طلابي» كمان */
  }
                        <td className="text-center py-2 px-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20" onClick={(e) => {
    e.stopPropagation();
    setWaFor(s);
  }} title="رسالة واتساب لولي الأمر بنتايج الامتحانات والواجبات ونسبة المشاهدة"><MessageCircle className="h-3.5 w-3.5" /></Button>
                        </td>
                      </tr>)}
                  </tbody>
                </table>
              </div>
            </>}
        </CardContent>
      </Card>

      {
    /* (و81) مودال رسالة واتساب لولي الأمر — مشترك مع إدارة الطلاب */
  }
      <WhatsAppParentDialog student={waFor} onOpenChange={(v) => {
    if (!v) setWaFor(null);
  }} />

      {
    /* Student Detail Panel */
  }
      {selectedStudent && <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">تحليلات: {selectedStudent.name}</CardTitle>
              <Button size="sm" variant="ghost" onClick={() => {
    setSelectedStudent(null);
    setDetail(null);
  }}><X className="h-4 w-4" /></Button>
            </div>
          </CardHeader>
          <CardContent>
            {loadingDetail ? <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : detail ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="text-center p-3 rounded-lg border"><p className="text-lg font-bold text-primary">{detail.summary?.totalVideosWatched || 0}</p><p className="text-[10px] text-muted-foreground">فيديوهات شاهدها</p></div>
                <div className="text-center p-3 rounded-lg border"><p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{detail.summary?.avgWatchPercent || 0}%</p><p className="text-[10px] text-muted-foreground">متوسط المشاهدة</p></div>
                <div className="text-center p-3 rounded-lg border"><p className="text-lg font-bold text-amber-600 dark:text-amber-400">{detail.summary?.avgExamScore || 0}</p><p className="text-[10px] text-muted-foreground">متوسط الدرجات</p></div>
                <div className="text-center p-3 rounded-lg border"><p className="text-lg font-bold text-purple-600 dark:text-purple-400">{detail.summary?.examsPassed || 0}/{detail.summary?.totalExamsTaken || 0}</p><p className="text-[10px] text-muted-foreground">نجح/قدم</p></div>

                {
    /* Video Progress Detail */
  }
                {detail.videoProgress && detail.videoProgress.length > 0 && <div className="sm:col-span-2">
                    <h4 className="text-xs font-semibold mb-2 flex items-center gap-1"><VideoIcon className="h-3.5 w-3.5" />تقدم الفيديوهات</h4>
                    <div className="space-y-1.5 max-h-[200px] overflow-y-auto custom-scrollbar">
                      {detail.videoProgress.slice(0, 10).map((vp) => <div key={vp.id} className="flex items-center gap-2 p-1.5 rounded border bg-card">
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-medium truncate">{vp.videoTitle}</p>
                          </div>
                          <div className="shrink-0" style={{ minWidth: "50px" }}>
                            <span className={`text-[11px] font-bold ${vp.percent >= 90 ? "text-emerald-600" : vp.percent >= 50 ? "text-amber-600" : "text-red-500"}`}>{vp.percent}%</span>
                          </div>
                          <div className="h-1.5 w-16 bg-muted rounded-full shrink-0"><div className={`h-full rounded-full ${vp.percent >= 90 ? "bg-emerald-500" : vp.percent >= 50 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${vp.percent}%` }} /></div>
                        </div>)}
                    </div>
                  </div>}

                {
    /* Exam Results Detail */
  }
                {detail.examResults && detail.examResults.length > 0 && <div className="sm:col-span-2 lg:col-span-4">
                    <h4 className="text-xs font-semibold mb-2 flex items-center gap-1"><Trophy className="h-3.5 w-3.5 text-amber-500" />نتائج الامتحانات</h4>
                    <div className="space-y-2 max-h-[400px] overflow-y-auto custom-scrollbar">
                      {detail.examResults.map((er) => <div key={er.id} className="border rounded-lg p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold truncate max-w-[250px]">{er.examTitle}</p>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`text-xs font-bold ${er.passed ? "text-emerald-600" : "text-red-500"}`}>{er.score}/{er.maxScore}</span>
                              <Badge variant={er.passed ? "default" : "outline"} className={`text-[9px] h-5 ${er.passed ? "" : "border-amber-500 text-amber-600"}`}>{er.passed ? "\u0646\u0627\u062C\u062D" : "\u0639\u0627\u064A\u0632 \u0645\u0631\u0627\u062C\u0639\u0629"}</Badge>
                              <span onClick={function(e) {
    e.stopPropagation();
  }}>
                                <RegradeButton kind="exam" resultId={er.id} onDone={function() {
    if (selectedStudent && selectedStudent.id) loadDetail(selectedStudent.id);
  }} />
                              </span>
                              {er.examId && <span onClick={function(e) {
    e.stopPropagation();
  }}>
                                  <RegradeAllButton kind="exam" targetId={er.examId} onDone={function() {
    if (selectedStudent && selectedStudent.id) loadDetail(selectedStudent.id);
  }} />
                                </span>}
                            </div>
                          </div>
                          {
    /* All Questions Review (correct + wrong) */
  }
                          {er.allQuestions && er.allQuestions.length > 0 ? <div className="mt-1 space-y-1">
                              <p className="text-[10px] font-semibold text-muted-foreground">جميع الأسئلة ({er.allQuestions.length}):</p>
                              {er.allQuestions.map((aq, qi) => <div key={qi} className="text-[10px] p-1.5 rounded border" dir="ltr">
                                  <div className="flex items-start gap-1.5">
                                    <span className={`shrink-0 font-bold px-1.5 py-0.5 rounded-full text-[9px] ${aq.overridden ? "bg-purple-500/10 text-purple-600" : aq.type === "writing" ? writingVerdictBadge(aq).cls : aq.isCorrect ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"}`}>
                                      {aq.overridden ? aq.isCorrect ? "\u0635\u062D (\u064A\u062F\u0648\u064A \u2713)" : "\u063A\u0644\u0637 (\u064A\u062F\u0648\u064A \u2717)" : aq.type === "writing" ? writingVerdictBadge(aq).text : aq.isCorrect ? "Correct" : "Wrong"}
                                    </span>
                                    <span onClick={function(e) {
    e.stopPropagation();
  }} className="shrink-0">
                                      <OverrideButton
    kind="exam"
    resultId={er.id}
    qIndex={typeof aq.origIdx === "number" ? aq.origIdx : qi}
    isCorrect={!!aq.isCorrect}
    onDone={function() {
      if (selectedStudent && selectedStudent.id) loadDetail(selectedStudent.id);
    }}
  />
                                    </span>
                                    <p className="font-medium flex-1" style={{ textAlign: "left" }}>{qi + 1}. <FractionText text={aq.question} /></p>
                                  </div>
                                  {
    /* (2026-و40-w) جدول السؤال معبى بقيم الطالب + رسمته — عرض فقط */
  }
                                  {(aq.table || aq.figure) && <div className="mt-1 pl-6">
                                      {aq.table && <WorksheetTableReadonly table={aq.table} values={Array.isArray(aq.tableAnswers) ? aq.tableAnswers : parseTableValuesFromText(aq.studentAnswer || "", aq.table)} />}
                                      {aq.figure && <WorksheetFigure figure={aq.figure} />}
                                    </div>}
                                  <div className="mt-1 pl-6 space-y-0.5">
                                    {aq.type === "writing" ? <>
                                        <p className="text-[9px] font-semibold text-muted-foreground">إجابة الطالب:</p>
                                        <p className="text-foreground whitespace-pre-wrap break-words" dir="auto"><FractionText text={aq.studentAnswer || "(\u0641\u0627\u0631\u063A)"} /></p>
                                        {
    /* Image preview - click to enlarge - show ALL images */
  }
                                        {extractAllImagePaths(aq.studentAnswer).length > 0 && onViewImage && <div className="mt-1 flex flex-wrap gap-2">
                                            {extractAllImagePaths(aq.studentAnswer).map(function(imgPath, imgIdx) {
    return <button
      key={imgIdx}
      type="button"
      onClick={function() {
        onViewImage(imgPath);
      }}
      className="group relative block rounded-md border border-amber-200 dark:border-amber-900/40 overflow-hidden hover:border-amber-500 transition-colors cursor-pointer"
    >
                                                  {
      /* eslint-disable-next-line @next/next/no-img-element */
    }
                                                  <img
      src={imgPath}
      alt={"Student answer image " + (imgIdx + 1) + " - click to enlarge"}
      className="w-[300px] h-[250px] object-contain bg-white"
      onError={function(e) {
        var t = e.currentTarget;
        if (t.parentElement) t.parentElement.style.display = "none";
      }}
    />
                                                  <span className="absolute bottom-1 left-1 bg-black/70 text-white text-[9px] px-1.5 py-0.5 rounded">🔍 صورة {imgIdx + 1} - اعرض</span>
                                                </button>;
  })}
                                          </div>}
                                        {aq.aiExtractedAnswer && <div className="mt-1 p-1.5 rounded bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-900/40">
                                            <p className="text-[9px] font-bold text-blue-700 dark:text-blue-400 mb-0.5">🤖 AI قرأ الإجابة من الصورة:</p>
                                            <p className="text-foreground whitespace-pre-wrap break-words" dir="auto"><FractionText text={aq.aiExtractedAnswer} /></p>
                                            {aq.aiFeedback && <p className="text-[9px] text-muted-foreground mt-1">التعليق: {aq.aiFeedback}</p>}
                                          </div>}
                                        {aq.correctAnswer && <p className="text-emerald-600 whitespace-pre-wrap break-words" dir="auto">الإجابة الصحيحة: <FractionText text={aq.correctAnswer} /></p>}
                                      </> : <>
                                        <p className="text-red-600">Student answer: <span dir="ltr"><FractionText text={aq.studentAnswer} /></span></p>
                                        <p className="text-emerald-600">Correct answer: <span dir="ltr"><FractionText text={aq.correctAnswer} /></span></p>
                                      </>}
                                  </div>
                                </div>)}
                            </div> : <>
                              {er.wrongQuestions && er.wrongQuestions.length > 0 && <div className="mt-1 space-y-1">
                                  <p className="text-[10px] font-semibold text-red-600">الأسئلة الخاطئة ({er.wrongQuestions.length}):</p>
                                  {er.wrongQuestions.map((wq, wi) => <div key={wi} className="flex items-start gap-2 text-[10px] p-1.5 rounded bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40">
                                      <span className="shrink-0 font-bold text-red-500">{wi + 1}.</span>
                                      <div className="min-w-0">
                                        <p className="font-medium" dir="ltr" style={{ textAlign: "left" }}><FractionText text={wq.question} /></p>
                                        <p className="text-red-600 mt-0.5">إجابة الطالب: <span dir="ltr">{wq.studentAnswer}</span></p>
                                        <p className="text-emerald-600">الإجابة الصحيحة: <span dir="ltr">{wq.correctAnswer}</span></p>
                                      </div>
                                    </div>)}
                                </div>}
                              {(!er.wrongQuestions || er.wrongQuestions.length === 0) && null}
                            </>}
                        </div>)}
                    </div>
                  </div>}

                {
    /* Homework Results Detail */
  }
                <div className="sm:col-span-2 lg:col-span-4">
                    <h4 className="text-xs font-semibold mb-2 flex items-center gap-1"><ClipboardList className="h-3.5 w-3.5 text-emerald-500" />نتائج الواجبات</h4>
                    <div className="space-y-2 max-h-[400px] overflow-y-auto custom-scrollbar">
                      {detail.homeworkResults && detail.homeworkResults.length > 0 ? detail.homeworkResults.map((hr) => <div key={hr.id} className="border rounded-lg p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold truncate max-w-[250px]">{hr.homeworkTitle}</p>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`text-xs font-bold ${hr.score >= hr.maxScore / 2 ? "text-emerald-600" : "text-red-500"}`}>{hr.score}/{hr.maxScore}</span>
                              <span className="text-[9px] text-muted-foreground">{hr.submittedAt ? new Date(hr.submittedAt).toLocaleDateString("ar-EG") : ""}</span>
                              <span onClick={function(e) {
    e.stopPropagation();
  }}>
                                <RegradeButton kind="homework" resultId={hr.id} onDone={function() {
    if (selectedStudent && selectedStudent.id) loadDetail(selectedStudent.id);
  }} />
                              </span>
                              {hr.homeworkId && <span onClick={function(e) {
    e.stopPropagation();
  }}>
                                  <RegradeAllButton kind="homework" targetId={hr.homeworkId} onDone={function() {
    if (selectedStudent && selectedStudent.id) loadDetail(selectedStudent.id);
  }} />
                                </span>}
                            </div>
                          </div>
                          {
    /* All Questions Review (correct + wrong) */
  }
                          {hr.allQuestions && hr.allQuestions.length > 0 ? <div className="mt-1 space-y-1">
                              <p className="text-[10px] font-semibold text-muted-foreground">جميع الأسئلة ({hr.allQuestions.length}):</p>
                              {hr.allQuestions.map((aq, qi) => <div key={qi} className="text-[10px] p-1.5 rounded border" dir="ltr">
                                  <div className="flex items-start gap-1.5">
                                    <span className={`shrink-0 font-bold px-1.5 py-0.5 rounded-full text-[9px] ${aq.overridden ? "bg-purple-500/10 text-purple-600" : aq.type === "writing" ? writingVerdictBadge(aq).cls : aq.isCorrect ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"}`}>
                                      {aq.overridden ? aq.isCorrect ? "\u0635\u062D (\u064A\u062F\u0648\u064A \u2713)" : "\u063A\u0644\u0637 (\u064A\u062F\u0648\u064A \u2717)" : aq.type === "writing" ? writingVerdictBadge(aq).text : aq.isCorrect ? "Correct" : "Wrong"}
                                    </span>
                                    <span onClick={function(e) {
    e.stopPropagation();
  }} className="shrink-0">
                                      <OverrideButton
    kind="homework"
    resultId={hr.id}
    qIndex={typeof aq.origIdx === "number" ? aq.origIdx : qi}
    isCorrect={!!aq.isCorrect}
    onDone={function() {
      if (selectedStudent && selectedStudent.id) loadDetail(selectedStudent.id);
    }}
  />
                                    </span>
                                    <p className="font-medium flex-1" style={{ textAlign: "left" }}>{qi + 1}. <FractionText text={aq.question} /></p>
                                  </div>
                                  {
    /* (2026-و40-w) جدول السؤال معبى بقيم الطالب + رسمته — عرض فقط */
  }
                                  {(aq.table || aq.figure) && <div className="mt-1 pl-6">
                                      {aq.table && <WorksheetTableReadonly table={aq.table} values={Array.isArray(aq.tableAnswers) ? aq.tableAnswers : parseTableValuesFromText(aq.studentAnswer || "", aq.table)} />}
                                      {aq.figure && <WorksheetFigure figure={aq.figure} />}
                                    </div>}
                                  <div className="mt-1 pl-6 space-y-0.5">
                                    {aq.type === "writing" ? <>
                                        <p className="text-[9px] font-semibold text-muted-foreground">إجابة الطالب:</p>
                                        <p className="text-foreground whitespace-pre-wrap break-words" dir="auto"><FractionText text={aq.studentAnswer || "(\u0641\u0627\u0631\u063A)"} /></p>
                                        {
    /* Image preview - click to enlarge - show ALL images */
  }
                                        {extractAllImagePaths(aq.studentAnswer).length > 0 && onViewImage && <div className="mt-1 flex flex-wrap gap-2">
                                            {extractAllImagePaths(aq.studentAnswer).map(function(imgPath, imgIdx) {
    return <button
      key={imgIdx}
      type="button"
      onClick={function() {
        onViewImage(imgPath);
      }}
      className="group relative block rounded-md border border-amber-200 dark:border-amber-900/40 overflow-hidden hover:border-amber-500 transition-colors cursor-pointer"
    >
                                                  {
      /* eslint-disable-next-line @next/next/no-img-element */
    }
                                                  <img
      src={imgPath}
      alt={"Student answer image " + (imgIdx + 1) + " - click to enlarge"}
      className="w-[300px] h-[250px] object-contain bg-white"
      onError={function(e) {
        var t = e.currentTarget;
        if (t.parentElement) t.parentElement.style.display = "none";
      }}
    />
                                                  <span className="absolute bottom-1 left-1 bg-black/70 text-white text-[9px] px-1.5 py-0.5 rounded">🔍 صورة {imgIdx + 1} - اعرض</span>
                                                </button>;
  })}
                                          </div>}
                                        {aq.aiExtractedAnswer && <div className="mt-1 p-1.5 rounded bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-900/40">
                                            <p className="text-[9px] font-bold text-blue-700 dark:text-blue-400 mb-0.5">🤖 AI قرأ الإجابة من الصورة:</p>
                                            <p className="text-foreground whitespace-pre-wrap break-words" dir="auto"><FractionText text={aq.aiExtractedAnswer} /></p>
                                            {aq.aiFeedback && <p className="text-[9px] text-muted-foreground mt-1">التعليق: {aq.aiFeedback}</p>}
                                          </div>}
                                        {aq.correctAnswer && <p className="text-emerald-600 whitespace-pre-wrap break-words" dir="auto">الإجابة الصحيحة: <FractionText text={aq.correctAnswer} /></p>}
                                      </> : <>
                                        <p className="text-red-600">Student answer: <span dir="ltr"><FractionText text={aq.studentAnswer} /></span></p>
                                        <p className="text-emerald-600">Correct answer: <span dir="ltr"><FractionText text={aq.correctAnswer} /></span></p>
                                      </>}
                                  </div>
                                </div>)}
                            </div> : <>
                              {hr.wrongQuestions && hr.wrongQuestions.length > 0 && <div className="mt-1 space-y-1">
                                  <p className="text-[10px] font-semibold text-red-600">الأسئلة الخاطئة ({hr.wrongQuestions.length}):</p>
                                  {hr.wrongQuestions.map((wq, wi) => <div key={wi} className="flex items-start gap-2 text-[10px] p-1.5 rounded bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40">
                                      <span className="shrink-0 font-bold text-red-500">{wi + 1}.</span>
                                      <div className="min-w-0">
                                        <p className="font-medium" dir="ltr" style={{ textAlign: "left" }}><FractionText text={wq.question} /></p>
                                        <p className="text-red-600 mt-0.5">إجابة الطالب: <span dir="ltr">{wq.studentAnswer}</span></p>
                                        <p className="text-emerald-600">الإجابة الصحيحة: <span dir="ltr">{wq.correctAnswer}</span></p>
                                      </div>
                                    </div>)}
                                </div>}
                              {hr.writingAnswers && hr.writingAnswers.length > 0 && <div className="mt-2 space-y-1">
                                  <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                    <FileText className="h-3 w-3" />
                                    إجابات مقالية ({hr.writingAnswers.length}) - التصحيح بالذكاء الاصطناعي:
                                  </p>
                                  {hr.writingAnswers.map((wa, wi) => <div key={wi} className="text-[10px] p-2 rounded bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 space-y-1">
                                      <p className="font-semibold text-amber-700 dark:text-amber-300">سؤال {wi + 1}: <span className="font-normal" dir="ltr" style={{ textAlign: "left" }}><FractionText text={wa.question} /></span></p>
                                      <div className="mt-1 p-1.5 rounded bg-background/50 border border-border/30">
                                        <p className="text-[9px] font-semibold text-muted-foreground mb-0.5">إجابة الطالب:</p>
                                        <p className="text-foreground whitespace-pre-wrap break-words" dir="auto"><FractionText text={wa.answer || "(\u0641\u0627\u0631\u063A)"} /></p>
                                      </div>
                                      {wa.modelAnswer && <div className="mt-1 p-1.5 rounded bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-900/30">
                                          <p className="text-[9px] font-semibold text-emerald-700 dark:text-emerald-400 mb-0.5">الإجابة النموذجية (للمقارنة):</p>
                                          <p className="text-emerald-900 dark:text-emerald-200 whitespace-pre-wrap break-words" dir="auto"><FractionText text={wa.modelAnswer} /></p>
                                        </div>}
                                      {wa.acceptedAnswers && wa.acceptedAnswers.length > 0 && <p className="text-[9px] text-muted-foreground">إجابات مقبولة: <FractionText text={wa.acceptedAnswers.join("\u060C ")} /></p>}
                                      {
    /* (2026-و16) الحكم الحقيقي بدل «بانتظار التصحيح» الثابت اللي
       كان بيبان دايمًا — البادج بيظهر بس لو التصحيح فعلاً لسه
       شغال في الخلفية، وغير كده الدرجة النهائية صح/غلط.
       التعديل اليدوي (تعليم صح/غلط) شغال زي ما هو من OverrideButton */
  }
                                      {wa.needsGrading ? <p className="text-[9px] text-amber-600 dark:text-amber-400 mt-1">الدرجة: {wa.points} نقطة - بتصحح بالذكاء الاصطناعي…</p> : (
    /* (2026-و29) درجة جزئية (صورة غير مقروءة/محاولة) → كهرماني «جزئي»
       بدل أحمر «غلط» — رسالة أصدق للمستر */
    <p className={"text-[9px] mt-1 " + (wa.isCorrect ? "text-emerald-600 dark:text-emerald-400" : String(wa.aiFeedback || "") === "\u0644\u0645 \u064A\u062C\u0628 \u0627\u0644\u0637\u0627\u0644\u0628" ? "text-muted-foreground" : Number(wa.awardedPoints || wa.aiAwardedPoints || 0) > 0 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400")}>
                                          الدرجة: {Number(wa.awardedPoints || wa.aiAwardedPoints || 0)}/{wa.points} - {wa.isCorrect ? "\u0635\u062D" : Number(wa.awardedPoints || wa.aiAwardedPoints || 0) > 0 ? "\u062C\u0632\u0626\u064A \u2014 \u0631\u0627\u062C\u0639\u0647\u0627" : "\u063A\u0644\u0637"}
                                          {wa.aiFeedback ? " \u2014 " + wa.aiFeedback : ""}
                                        </p>
  )}
                                    </div>)}
                                </div>}
                            </>}
                        </div>) : <p className="text-center text-muted-foreground py-4 text-xs">لا توجد نتائج واجبات لهذا الطالب</p>}
                    </div>
                  </div>
              </div> : <p className="text-center text-muted-foreground py-6 text-sm">لم يتم تحميل البيانات</p>}
          </CardContent>
        </Card>}
    </div>;
}
function ContentManager({ title, apiPath, itemName, fields, renderTitle, renderSubtitle, supportFileUpload, fileCategory, acceptedTypes, supportAnswerKey, supportThumbnail, supportMCQ, onRefresh }) {
  const gradesList = useGradesList();
  const [items, setItems] = useState([]);
  const currentAdminId = useAppStore(function(s) {
    return s.currentAdmin?.id || "";
  });
  const isHomeworkManager = apiPath === "/api/homework";
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formGrade, setFormGrade] = useState("");
  const [formValues, setFormValues] = useState({});
  const [mcqQuestions, setMcqQuestions] = useState([]);
  const [formFile, setFormFile] = useState(null);
  const [formFilePath, setFormFilePath] = useState("");
  const [formFileUrl, setFormFileUrl] = useState("");
  const [answerKeyFile, setAnswerKeyFile] = useState(null);
  const [answerKeyPath, setAnswerKeyPath] = useState("");
  const [answerKeyUrl, setAnswerKeyUrl] = useState("");
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [thumbnailPath, setThumbnailPath] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");
  const [aiExtracting, setAiExtracting] = useState(false);
  const [filterGrade, setFilterGrade] = useState("");
  const [formScheduledAt, setFormScheduledAt] = useState("");
  const [schedEditId, setSchedEditId] = useState(null);
  const [schedEditVal, setSchedEditVal] = useState("");
  const [schedSaving, setSchedSaving] = useState(false);
  const [gradeEditId, setGradeEditId] = useState(null);
  const [gradeEditVal, setGradeEditVal] = useState("");
  const [gradeSaving, setGradeSaving] = useState(false);
  const [nameEditId, setNameEditId] = useState(null);
  const [nameEditVal, setNameEditVal] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const [targetEditId, setTargetEditId] = useState(null);
  const [hwGroupSchedId, setHwGroupSchedId] = useState(null);
  const [hwGroupSchedTitle, setHwGroupSchedTitle] = useState("");
  const fileRef = useRef(null);
  const answerKeyRef = useRef(null);
  const thumbnailRef = useRef(null);
  const loadItems = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const params = new URLSearchParams({ pageSize: "100" });
      if (filterGrade) params.set("grade", filterGrade);
      if (isHomeworkManager && currentAdminId) params.set("adminId", currentAdminId);
      const res = await fetch(`${apiPath}?${params}`);
      if (!res.ok) {
        try {
          const errData = await res.json();
          toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644: " + (errData.error || ""), { description: apiPath, duration: 8e3 });
        } catch {
          toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631", { description: apiPath, duration: 8e3 });
        }
      } else {
        const data = await res.json();
        setItems(data[itemName] || []);
      }
    } catch (err) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A: " + (err.message || ""), { description: apiPath, duration: 6e3 });
    }
    setLoading(false);
  };
  useEffect(() => {
    loadItems();
  }, [apiPath, itemName, filterGrade]);
  const handleFileUpload = async (localPath, localType) => {
    if (formFileUrl.trim()) {
      if (isDriveUrl(formFileUrl) && (isDriveFolderUrl(formFileUrl) || !extractDriveFileId(formFileUrl))) {
        toast.error("\u062F\u0647 \u0644\u064A\u0646\u0643 \u0645\u062C\u0644\u062F \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u2014 \u0644\u0627\u0632\u0645 \u0644\u064A\u0646\u0643 \u0645\u0644\u0641 \u0648\u0627\u062D\u062F: \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0644\u0641 \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u2192 \u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637", { duration: 9e3 });
        return false;
      }
      localPath.val = formFileUrl.trim();
      localType.val = "";
      setFormFilePath(localPath.val);
      return true;
    }
    if (!formFile || !fileCategory) return true;
    setUploading(true);
    setUploadMsg("\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0623\u0633\u0626\u0644\u0629...");
    try {
      const data = await chunkedUpload(formFile, fileCategory, void 0, (msg) => setUploadMsg(msg));
      localPath.val = data.filePath;
      localType.val = data.fileType;
      setFormFilePath(data.filePath);
      return true;
    } catch (err) {
      toast.error(err.message || "\u062E\u0637\u0623 \u0641\u064A \u0631\u0641\u0639 \u0627\u0644\u0645\u0644\u0641");
      return false;
    } finally {
      setUploading(false);
      setUploadMsg("");
    }
  };
  const handleAnswerKeyUpload = async (localPath, localType) => {
    if (answerKeyUrl.trim()) {
      if (isDriveUrl(answerKeyUrl) && (isDriveFolderUrl(answerKeyUrl) || !extractDriveFileId(answerKeyUrl))) {
        toast.error("\u0644\u064A\u0646\u0643 \u0627\u0644\u0625\u062C\u0627\u0628\u0627\u062A \u0645\u062C\u0644\u062F \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u2014 \u0644\u0627\u0632\u0645 \u0644\u064A\u0646\u0643 \u0645\u0644\u0641 \u0648\u0627\u062D\u062F: \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0644\u0641 \u2192 \u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637", { duration: 9e3 });
        return false;
      }
      localPath.val = answerKeyUrl.trim();
      localType.val = "";
      setAnswerKeyPath(localPath.val);
      return true;
    }
    if (!answerKeyFile || !fileCategory) return true;
    setUploading(true);
    setUploadMsg("\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0625\u062C\u0627\u0628\u0629...");
    try {
      const data = await chunkedUpload(answerKeyFile, fileCategory, void 0, (msg) => setUploadMsg(msg));
      localPath.val = data.filePath;
      localType.val = data.fileType;
      setAnswerKeyPath(data.filePath);
      return true;
    } catch (err) {
      toast.error(err.message || "\u062E\u0637\u0623 \u0641\u064A \u0631\u0641\u0639 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0625\u062C\u0627\u0628\u0629");
      return false;
    } finally {
      setUploading(false);
      setUploadMsg("");
    }
  };
  const handleThumbnailUpload = async (localPath) => {
    if (thumbnailUrl.trim()) {
      localPath.val = thumbnailUrl.trim();
      setThumbnailPath(localPath.val);
      return true;
    }
    if (!thumbnailFile || !fileCategory) return true;
    setUploading(true);
    setUploadMsg("\u062C\u0627\u0631\u064A \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629...");
    try {
      const data = await chunkedUpload(thumbnailFile, fileCategory, void 0, (msg) => setUploadMsg(msg));
      localPath.val = data.filePath;
      setThumbnailPath(data.filePath);
      return true;
    } catch (err) {
      toast.error(err.message || "\u062E\u0637\u0623 \u0641\u064A \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629");
      return false;
    } finally {
      setUploading(false);
      setUploadMsg("");
    }
  };
  const handleAIExtract = async () => {
    if (aiExtracting) return;
    setAiExtracting(true);
    setUploadMsg("\u062C\u0627\u0631\u064A \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A...");
    try {
      var fd = new FormData();
      if (formFile) {
        fd.append("file", formFile);
      } else if (formFileUrl.trim()) {
        fd.append("fileUrl", formFileUrl.trim());
      } else {
        toast.error("\u0627\u0631\u0641\u0639 \u0645\u0644\u0641 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0623\u0648\u0644\u0627\u064B \u0623\u0648 \u062D\u0637 \u0631\u0627\u0628\u0637");
        setAiExtracting(false);
        setUploadMsg("");
        return;
      }
      if (answerKeyFile) {
        fd.append("answerFile", answerKeyFile);
      } else if (answerKeyUrl.trim()) {
        fd.append("answerUrl", answerKeyUrl.trim());
      }
      fd.append("type", "exam");
      fd.append("grade", formGrade);
      var ctrl = new AbortController();
      var tmr = setTimeout(function() {
        ctrl.abort();
      }, 3e5);
      var res = await fetch("/api/ai-extract", { method: "POST", body: fd, signal: ctrl.signal });
      clearTimeout(tmr);
      var data = await res.json();
      if (res.ok && data.extracted && data.extracted.questions && data.extracted.questions.length > 0) {
        var extracted = data.extracted.questions.map(function(q) {
          if (isWritingQuestion(q)) {
            return { type: "writing", question: q.question || "", options: [], correct: -1, points: q.points || 5, modelAnswer: q.modelAnswer || "", acceptedAnswers: q.acceptedAnswers || [] };
          }
          return { type: "mcq", question: q.question || "", options: (q.options || ["", "", "", ""]).slice(0, 4), correct: q.correct || 0, points: q.points || 1, modelAnswer: q.modelAnswer || "" };
        });
        setMcqQuestions(extracted);
        var stats = data.extracted.stats || {};
        var msg = "\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C " + extracted.length + " \u0633\u0624\u0627\u0644 \u0628\u0646\u062C\u0627\u062D!";
        if (stats.mcq || stats.writing) {
          msg += " (" + (stats.mcq || 0) + " \u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A\u060C " + (stats.writing || 0) + " \u0645\u0642\u0627\u0644\u064A)";
        }
        toast.success(msg);
      } else {
        toast.error(data.error || "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0623\u0633\u0626\u0644\u0629 \u2014 \u062A\u0623\u0643\u062F \u0645\u0646 \u0648\u062C\u0648\u062F GEMINI_API_KEY \u0641\u064A \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A");
      }
    } catch (err) {
      if (err && err.name === "AbortError") {
        toast.error("\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C - \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649");
      } else {
        toast.error("\u062E\u0637\u0623: " + (err.message || ""));
      }
    }
    setAiExtracting(false);
    setUploadMsg("");
  };
  const handleSubmit = async () => {
    const titleVal = formValues["title"];
    if (!titleVal?.trim()) {
      toast.error("\u0623\u062F\u062E\u0644 \u0627\u0644\u0639\u0646\u0648\u0627\u0646");
      return;
    }
    if (!formGrade) {
      toast.error("\u0627\u062E\u062A\u0631 \u0627\u0644\u0635\u0641");
      return;
    }
    setSubmitting(true);
    try {
      const filePathRef = { val: formFilePath || "" };
      const fileTypeRef = { val: formFile?.type || "" };
      const answerKeyPathRef = { val: answerKeyPath || "" };
      const answerKeyTypeRef = { val: "" };
      const thumbnailPathRef = { val: thumbnailPath || "" };
      if (supportFileUpload && !filePathRef.val && (formFile || formFileUrl.trim())) {
        const ok = await handleFileUpload(filePathRef, fileTypeRef);
        if (!ok) {
          setSubmitting(false);
          return;
        }
      }
      if (supportAnswerKey && !answerKeyPathRef.val && (answerKeyFile || answerKeyUrl.trim())) {
        const ok = await handleAnswerKeyUpload(answerKeyPathRef, answerKeyTypeRef);
        if (!ok) {
          setSubmitting(false);
          return;
        }
      }
      if (supportThumbnail && !thumbnailPathRef.val && (thumbnailFile || thumbnailUrl.trim())) {
        const ok = await handleThumbnailUpload(thumbnailPathRef);
        if (!ok) {
          setSubmitting(false);
          return;
        }
      }
      const body = { ...formValues, grade: formGrade };
      if (filePathRef.val) {
        body.filePath = filePathRef.val;
        body.fileType = fileTypeRef.val;
      }
      if (answerKeyPathRef.val) {
        body.answerKeyPath = answerKeyPathRef.val;
        body.answerKeyType = answerKeyTypeRef.val;
      }
      if (thumbnailPathRef.val) {
        body.thumbnail = thumbnailPathRef.val;
      }
      if (supportMCQ && mcqQuestions.length > 0) {
        body.questions = JSON.stringify(mcqQuestions);
      }
      if (isHomeworkManager && formScheduledAt.trim()) {
        try {
          body.scheduledAt = new Date(formScheduledAt).toISOString();
        } catch (e) {
        }
      }
      const res = await fetch(apiPath, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0627\u0644\u0625\u0636\u0627\u0641\u0629 \u0628\u0646\u062C\u0627\u062D");
        setShowForm(false);
        setFormValues({});
        setFormGrade("");
        setFormFile(null);
        setFormFilePath("");
        setFormFileUrl("");
        setAnswerKeyFile(null);
        setAnswerKeyPath("");
        setAnswerKeyUrl("");
        setThumbnailFile(null);
        setThumbnailPath("");
        setThumbnailUrl("");
        setMcqQuestions([]);
        setFormScheduledAt("");
        loadItems(false);
        onRefresh();
      } else {
        try {
          const d = await res.json();
          toast.error(d.error || "\u062E\u0637\u0623", { duration: 8e3 });
        } catch {
          toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 - \u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A", { duration: 8e3 });
        }
      }
    } catch (err) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644: " + (err.message || ""), { duration: 8e3 });
    }
    setSubmitting(false);
  };
  const handleDelete = async (id) => {
    try {
      await fetch(`${apiPath}/${id}?adminId=${encodeURIComponent(currentAdminId || "")}`, { method: "DELETE" });
      toast.success("\u062A\u0645 \u0627\u0644\u062D\u0630\u0641");
      loadItems(false);
      onRefresh();
    } catch {
      toast.error("\u062E\u0637\u0623");
    }
  };
  const patchHwSchedule = async function(id, scheduledAt, okMsg) {
    if (!currentAdminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A", { duration: 8e3 });
      return;
    }
    setSchedSaving(true);
    try {
      var res = await fetch(`${apiPath}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId: currentAdminId, scheduledAt })
      });
      if (res.ok) {
        toast.success(okMsg);
        setSchedEditId(null);
        setSchedEditVal("");
        loadItems(false);
        if (onRefresh) onRefresh();
      } else {
        var d = {};
        try {
          d = await res.json();
        } catch (e) {
        }
        toast.error(d.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638", { duration: 8e3 });
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644", { duration: 8e3 });
    }
    setSchedSaving(false);
  };
  const patchHwGrade = async function(id, grade) {
    if (!currentAdminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A", { duration: 8e3 });
      return;
    }
    setGradeSaving(true);
    try {
      var res = await fetch(`${apiPath}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId: currentAdminId, grade })
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u062A\u063A\u064A\u064A\u0631 \u0635\u0641 \u0627\u0644\u0648\u0627\u062C\u0628 \u0625\u0644\u0649 \xAB" + grade + "\xBB \u2014 \u0638\u0627\u0647\u0631 \u062F\u0644\u0648\u0642\u062A\u064A \u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0635\u0641 \u0627\u0644\u062C\u062F\u064A\u062F");
        setGradeEditId(null);
        setGradeEditVal("");
        loadItems(false);
        if (onRefresh) onRefresh();
      } else {
        var dG = {};
        try {
          dG = await res.json();
        } catch (e) {
        }
        toast.error(dG.error || "\u062E\u0637\u0623 \u0641\u064A \u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0635\u0641", { duration: 8e3 });
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644", { duration: 8e3 });
    }
    setGradeSaving(false);
  };
  const patchHwTitle = async function(id, title2) {
    if (!currentAdminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A", { duration: 8e3 });
      return;
    }
    setNameSaving(true);
    try {
      var res = await fetch(`${apiPath}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId: currentAdminId, title: title2 })
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u062A\u063A\u064A\u064A\u0631 \u0627\u0633\u0645 \u0627\u0644\u0648\u0627\u062C\u0628 \u0625\u0644\u0649 \xAB" + title2 + "\xBB");
        setNameEditId(null);
        setNameEditVal("");
        loadItems(false);
        if (onRefresh) onRefresh();
      } else {
        var dT = {};
        try {
          dT = await res.json();
        } catch (e) {
        }
        toast.error(dT.error || "\u062E\u0637\u0623 \u0641\u064A \u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0627\u0633\u0645", { duration: 8e3 });
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644", { duration: 8e3 });
    }
    setNameSaving(false);
  };
  return <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <CardTitle className="text-lg">{title}</CardTitle>
          <div className="flex gap-2 items-center flex-wrap">
            <select value={filterGrade} onChange={(e) => setFilterGrade(e.target.value)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm">
              <option value="">كل الصفوف</option>
              {gradesList.map((g) => <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>)}
            </select>
            <Button size="sm" onClick={() => setShowForm(!showForm)}><Plus className="h-4 w-4 ml-1" />إضافة</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {showForm && <div className="p-4 rounded-lg border bg-muted/30 space-y-3">
            <h4 className="font-semibold text-sm">إضافة جديد</h4>
            <div className="space-y-1.5">
              <Label className="text-xs">الصف الدراسي</Label>
              <select value={formGrade} onChange={(e) => setFormGrade(e.target.value)} className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                <option value="">اختر الصف</option>{gradesList.map((g) => <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>)}
              </select>
            </div>
            {Object.entries(fields).map(([key, field]) => <div key={key} className="space-y-1.5">
                <Label className="text-xs">{field.label}</Label>
                {field.type === "textarea" ? <Textarea placeholder={field.placeholder} value={formValues[key] || ""} onChange={(e) => setFormValues({ ...formValues, [key]: e.target.value })} rows={4} /> : <Input placeholder={field.placeholder} value={formValues[key] || ""} onChange={(e) => setFormValues({ ...formValues, [key]: e.target.value })} dir={key === "url" ? "ltr" : "rtl"} />}
              </div>)}
            {
    /* (25-ب1) جدولة ظهور الواجب — قبل الموعد الطالب مش شايف الواجب خالص */
  }
            {isHomeworkManager && <div className="space-y-1.5">
                <Label className="text-xs">موعد ظهور الواجب للطلاب (اختياري — فاضي = يظهر فورًا)</Label>
                <div className="flex items-center gap-2 flex-wrap">
                  <Input type="datetime-local" value={formScheduledAt} onChange={(e) => setFormScheduledAt(e.target.value)} placeholder="يظهر فورًا" className="h-9 text-sm max-w-[240px]" />
                  {formScheduledAt && <Button type="button" variant="ghost" size="sm" className="h-8 text-[11px] text-destructive" onClick={() => setFormScheduledAt("")}>إلغاء الموعد</Button>}
                </div>
              </div>}
            {supportFileUpload && <div className="space-y-1.5">
                <Label className="text-xs">نموذج الأسئلة (رفع ملف أو رابط)</Label>
                <div className="flex items-center gap-2">
                  <input ref={fileRef} type="file" accept={acceptedTypes} className="hidden" onChange={(e) => {
    setFormFile(e.target.files?.[0] || null);
    setFormFilePath("");
    setFormFileUrl("");
  }} />
                  <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4 ml-1" />{formFile ? formFile.name : "\u0631\u0641\u0639 \u0645\u0644\u0641"}</Button>
                  {formFile && <span className="text-xs text-muted-foreground">{(formFile.size / 1024 / 1024).toFixed(1)} MB</span>}
                  {uploading && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground shrink-0">أو رابط:</span>
                  <Input placeholder="https://drive.google.com/file/d/... أو أي رابط" value={formFileUrl} onChange={(e) => {
    setFormFileUrl(e.target.value);
    if (e.target.value.trim()) {
      setFormFile(null);
      setFormFilePath("");
    }
  }} dir="ltr" className="h-8 text-xs" />
                </div>
                {
    /* (2026-س1) مؤشر درايف الحي — المجلد تحذير، الملف تأكيد */
  }
                {formFileUrl.trim() && isDriveUrl(formFileUrl) && (isDriveFolderUrl(formFileUrl) || !extractDriveFileId(formFileUrl) ? <p className="text-[10px] text-red-600 dark:text-red-400">⚠ لينك مجلد درايف — لازم لينك ملف واحد (مشاركة → نسخ الرابط)</p> : <p className="text-[10px] text-emerald-600 dark:text-emerald-400">✓ لينك جوجل درايف — الطلاب هيشوفوا الورقة مدموجة في المنصة</p>)}
              </div>}
            {supportAnswerKey && <div className="space-y-1.5">
                <Label className="text-xs">نموذج الإجابة (رفع ملف أو رابط)</Label>
                <div className="flex items-center gap-2">
                  <input ref={answerKeyRef} type="file" accept={acceptedTypes} className="hidden" onChange={(e) => {
    setAnswerKeyFile(e.target.files?.[0] || null);
    setAnswerKeyPath("");
    setAnswerKeyUrl("");
  }} />
                  <Button type="button" variant="outline" size="sm" onClick={() => answerKeyRef.current?.click()}><FileDown className="h-4 w-4 ml-1" />{answerKeyFile ? answerKeyFile.name : "\u0631\u0641\u0639 \u0645\u0644\u0641"}</Button>
                  {answerKeyFile && <span className="text-xs text-muted-foreground">{(answerKeyFile.size / 1024 / 1024).toFixed(1)} MB</span>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground shrink-0">أو رابط:</span>
                  <Input placeholder="https://drive.google.com/file/d/... أو أي رابط" value={answerKeyUrl} onChange={(e) => {
    setAnswerKeyUrl(e.target.value);
    if (e.target.value.trim()) {
      setAnswerKeyFile(null);
      setAnswerKeyPath("");
    }
  }} dir="ltr" className="h-8 text-xs" />
                </div>
                {
    /* (2026-س1) مؤشر درايف الحي لملف الإجابات */
  }
                {answerKeyUrl.trim() && isDriveUrl(answerKeyUrl) && (isDriveFolderUrl(answerKeyUrl) || !extractDriveFileId(answerKeyUrl) ? <p className="text-[10px] text-red-600 dark:text-red-400">⚠ لينك مجلد درايف — لازم لينك ملف واحد (مشاركة → نسخ الرابط)</p> : <p className="text-[10px] text-emerald-600 dark:text-emerald-400">✓ لينك جوجل درايف — هيُستخدم في التصحيح والاستخراج مباشرة</p>)}
              </div>}
            {supportThumbnail && <div className="space-y-1.5">
                <Label className="text-xs">صورة مصغرة (اختياري - رفع أو رابط)</Label>
                <div className="flex items-center gap-3">
                  <input ref={thumbnailRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
    setThumbnailFile(e.target.files?.[0] || null);
    setThumbnailPath("");
    setThumbnailUrl("");
  }} />
                  <Button type="button" variant="outline" size="sm" onClick={() => thumbnailRef.current?.click()}><PictureInPicture2 className="h-4 w-4 ml-1" />{thumbnailFile ? thumbnailFile.name : "\u0631\u0641\u0639 \u0635\u0648\u0631\u0629"}</Button>
                  {thumbnailFile && <span className="text-xs text-muted-foreground">{(thumbnailFile.size / 1024).toFixed(0)} KB</span>}
                  {thumbnailPath && <div className="w-12 h-8 rounded border overflow-hidden relative"><Image src={thumbnailPath} alt="thumb" fill className="object-cover" sizes="48px" unoptimized /></div>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground shrink-0">أو رابط:</span>
                  <Input placeholder="https://..." value={thumbnailUrl} onChange={(e) => {
    setThumbnailUrl(e.target.value);
    if (e.target.value.trim()) {
      setThumbnailFile(null);
      setThumbnailPath("");
    }
  }} dir="ltr" className="h-8 text-xs" />
                </div>
              </div>}
            {supportMCQ && <div className="space-y-3 p-3 rounded-lg border border-primary/30 bg-primary/5">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold text-primary">أسئلة اختيار من متعدد (اختياري)</Label>
                  <div className="flex gap-1">
                    <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={function() {
    setMcqQuestions([...mcqQuestions, { question: "", options: ["", "", "", ""], correct: 0 }]);
  }}><Plus className="h-3 w-3 ml-1" />إضافة سؤال</Button>
                    <Button type="button" size="sm" variant="outline" className="h-7 text-xs border-purple-500/50 text-purple-600 hover:bg-purple-500/10" onClick={handleAIExtract} disabled={aiExtracting || !formFile && !formFileUrl.trim()}>
                      {aiExtracting ? <Loader2 className="h-3 w-3 ml-1 animate-spin" /> : <Sparkles className="h-3 w-3 ml-1" />}
                      استخراج بالذكاء الاصطناعي
                    </Button>
                  </div>
                </div>
                {mcqQuestions.length === 0 && <p className="text-[11px] text-muted-foreground text-center py-2">اضغط "إضافة سؤال" لإضافة أسئلة متعددة</p>}
                {mcqQuestions.map(function(q, qi) {
    return <div key={qi} className="space-y-2 p-3 rounded-lg border bg-background">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium">سؤال {qi + 1}</span>
                        <Button type="button" size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive" onClick={function() {
      setMcqQuestions(mcqQuestions.filter(function(_, i) {
        return i !== qi;
      }));
    }}><X className="h-3 w-3" /></Button>
                      </div>
                      <Input placeholder="اكتب السؤال هنا..." value={q.question} onChange={function(e) {
      var updated = [...mcqQuestions];
      updated[qi] = { ...updated[qi], question: e.target.value };
      setMcqQuestions(updated);
    }} className="text-sm" />
                      {
      /* المعاينة الحية — زي ما الطالب هيشوف بالظبط (كسور وأسوس مُنسّقة) */
    }
                      {q.question.trim() && <div className="rounded-md border bg-muted/30 p-2">
                          <p className="text-[9px] font-bold text-muted-foreground mb-1">👁️ المعاينة (زي ما الطالب هيشوفها):</p>
                          <p className="text-sm" dir="ltr" style={{ textAlign: "left" }}><FractionText text={q.question} /></p>
                          {q.options.some(function(o) {
      return o.trim();
    }) && <div className="mt-1.5 space-y-0.5">
                              {q.options.map(function(o, oi2) {
      return o.trim() ? <p key={oi2} className={"text-xs " + (q.correct === oi2 ? "text-emerald-600 font-bold" : "text-foreground/80")} dir="ltr" style={{ textAlign: "left" }}>
                                  {String.fromCharCode(65 + oi2)}. <FractionText text={o} /> {q.correct === oi2 ? "\u2713" : ""}
                                </p> : null;
    })}
                            </div>}
                        </div>}
                      <div className="grid grid-cols-2 gap-2">
                        {q.options.map(function(opt, oi) {
      return <div key={oi} className="flex items-center gap-1.5">
                              <input type="radio" name={"q" + qi} checked={q.correct === oi} onChange={function() {
        var updated = [...mcqQuestions];
        updated[qi] = { ...updated[qi], correct: oi };
        setMcqQuestions(updated);
      }} className="accent-primary" />
                              <Input placeholder={"\u0627\u062E\u062A\u064A\u0627\u0631 " + (oi + 1)} value={opt} onChange={function(e) {
        var updated = [...mcqQuestions];
        var newOpts = [...updated[qi].options];
        newOpts[oi] = e.target.value;
        updated[qi] = { ...updated[qi], options: newOpts };
        setMcqQuestions(updated);
      }} className="h-8 text-xs" />
                            </div>;
    })}
                      </div>
                      <p className="text-[10px] text-muted-foreground">اختر الإجابة الصحيحة بجانب الاختيار</p>
                    </div>;
  })}
              </div>}
            {uploadMsg && <p className="text-xs text-primary animate-pulse">{uploadMsg}</p>}
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSubmit} disabled={submitting || uploading}>{submitting || uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : "\u062D\u0641\u0638"}</Button>
              <Button size="sm" variant="outline" onClick={() => {
    setShowForm(false);
    setFormValues({});
    setFormFile(null);
    setFormFilePath("");
    setFormFileUrl("");
    setAnswerKeyFile(null);
    setAnswerKeyPath("");
    setAnswerKeyUrl("");
    setThumbnailFile(null);
    setThumbnailPath("");
    setThumbnailUrl("");
    setMcqQuestions([]);
    setFormScheduledAt("");
    setUploadMsg("");
  }}>إلغاء</Button>
            </div>
          </div>}
        {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : items.length === 0 ? <p className="text-center text-muted-foreground py-10 text-sm">لا توجد عناصر</p> : <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar">
            {items.map((item) => <div key={item.id} className="p-3 rounded-lg border bg-card space-y-2">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="font-semibold text-sm">{renderTitle(item)}</p>
                  <p className="text-xs text-muted-foreground truncate max-w-md">{renderSubtitle(item)}</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary" className="text-[10px]">{item.grade}</Badge>
                    {
    /* (25-ب1) بادج «مجدول» — الواجب مخفي عن الطلاب لحد الموعد */
  }
                    {isHomeworkManager && isScheduledFuture(item.scheduledAt) && <Badge className="text-[10px] bg-blue-500 text-white" title={"\u064A\u0638\u0647\u0631 " + formatEgyptian(item.scheduledAt)}>مجدول — يظهر {formatEgyptian(item.scheduledAt)}</Badge>}
                    {
    /* (2026-و26) بادج الاستهداف — الواجب موجه لطلاب محددين */
  }
                    {isHomeworkManager && parseTargetStudentIds(item.targetStudentIds).length > 0 && <Badge className="text-[10px] bg-teal-600 text-white" title={"\u0645\u0648\u062C\u0647 \u0644\u0640 " + parseTargetStudentIds(item.targetStudentIds).length + " \u0637\u0627\u0644\u0628 \u0628\u0633"}>👥 موجه لـ {parseTargetStudentIds(item.targetStudentIds).length} طالب</Badge>}
                    {
    /* (ز37) بادج جدولة المجموعات — لكل مجموعة ميعادها (زي الفيديوهات) */
  }
                    {isHomeworkManager && item.groupPlansCount > 0 && <Badge className="text-[10px] bg-indigo-600 text-white" title={"\u0645\u062C\u062F\u0648\u0644 \u0644\u0640 " + item.groupPlansCount + " \u0645\u062C\u0645\u0648\u0639\u0629 \u2014 \u0643\u0644 \u0645\u062C\u0645\u0648\u0639\u0629 \u0628\u0645\u064A\u0639\u0627\u062F\u0647\u0627"}>🕒 جدولة مجموعات ({item.groupPlansCount})</Badge>}
                    {item.thumbnail && <Badge variant="outline" className="text-[10px] border-purple-500/40 text-purple-600">صورة</Badge>}
                    {item.filePath && <Badge variant="outline" className="text-[10px] border-primary/40 text-primary">أسئلة</Badge>}
                    {item.answerKeyPath && <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-600">إجابة</Badge>}
                    {item.questions && <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-600">أسئلة</Badge>}
                    <span className="text-[10px] text-muted-foreground">{new Date(item.createdAt).toLocaleDateString("ar-EG")}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {supportMCQ && <EditQuestionsButton onClick={function() {
    setEditTarget(item);
  }} label="" />}
                  {
    /* (25-ب1) تعديل/إلغاء موعد ظهور الواجب */
  }
                  {isHomeworkManager && <Button
    size="icon"
    variant="ghost"
    className={"h-8 w-8 shrink-0 " + (isScheduledFuture(item.scheduledAt) ? "text-blue-600" : "text-muted-foreground")}
    title="موعد ظهور الواجب للطلاب"
    onClick={function() {
      if (schedEditId === item.id) {
        setSchedEditId(null);
        setSchedEditVal("");
      } else {
        setSchedEditId(item.id);
        setSchedEditVal(toLocalInputValue(item.scheduledAt));
      }
    }}
  >
                      📅
                    </Button>}
                  {
    /* (ر1 — طلب المستر) زرار تغيير صف الواجب — ينقل الواجب من صف لصف تاني */
  }
                  {isHomeworkManager && <Button
    size="icon"
    variant="ghost"
    className={"h-8 w-8 shrink-0 " + (gradeEditId === item.id ? "text-emerald-600" : "text-muted-foreground")}
    title="تغيير صف الواجب — مثال: من سادسة لرابعة"
    onClick={function() {
      if (gradeEditId === item.id) {
        setGradeEditId(null);
        setGradeEditVal("");
      } else {
        setGradeEditId(item.id);
        setGradeEditVal(item.grade);
      }
    }}
  >
                      🎓
                    </Button>}
                  {
    /* (ر2 — طلب المستر) زرار تغيير اسم الواجب */
  }
                  {isHomeworkManager && <Button
    size="icon"
    variant="ghost"
    className={"h-8 w-8 shrink-0 " + (nameEditId === item.id ? "text-amber-600" : "text-muted-foreground")}
    title="تغيير اسم الواجب"
    onClick={function() {
      if (nameEditId === item.id) {
        setNameEditId(null);
        setNameEditVal("");
      } else {
        setNameEditId(item.id);
        setNameEditVal(item.title || "");
      }
    }}
  >
                      📝
                    </Button>}
                  {
    /* (2026-و26) زرار استهداف الطلاب — مين يشوف الواجب (زي الفيديوهات) */
  }
                  {isHomeworkManager && <Button
    size="icon"
    variant="ghost"
    className={"h-8 w-8 shrink-0 " + (parseTargetStudentIds(item.targetStudentIds).length > 0 ? "text-teal-600" : "text-muted-foreground")}
    title="تحديد الطلاب اللي يشوفوا الواجب ده"
    onClick={function() {
      setTargetEditId(targetEditId === item.id ? null : item.id);
    }}
  >
                      👥
                    </Button>}
                  {
    /* (ز37) زرار جدولة المجموعات للواجب — نفس دايلوج الفيديوهات بالظبط:
      اختار المجموعات + ميعاد كل مجموعة — قبل الميعاد الواجب مخفي تمامًا */
  }
                  {isHomeworkManager && <Button
    size="icon"
    variant="ghost"
    className={"h-8 w-8 shrink-0 " + (item.groupPlansCount > 0 ? "text-indigo-600 dark:text-indigo-400" : "text-muted-foreground")}
    title="جدولة المجموعات — ميعاد ظهور لكل مجموعة (زي الفيديوهات)"
    onClick={function() {
      setHwGroupSchedTitle(renderTitle(item));
      setHwGroupSchedId(hwGroupSchedId === item.id ? null : item.id);
    }}
  >
                      🧑‍🤝‍🧑
                    </Button>}
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0" onClick={() => handleDelete(item.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
                </div>
                {
    /* (2026-و26) منتقي الطلاب المستهدفين للواجب */
  }
                {isHomeworkManager && targetEditId === item.id && <StudentTargetPicker
    open={true}
    onOpenChange={function(o) {
      if (!o) setTargetEditId(null);
    }}
    apiPath="/api/homework"
    itemId={item.id}
    initialIds={parseTargetStudentIds(item.targetStudentIds)}
    itemTitle={renderTitle(item)}
    adminId={currentAdminId}
    onSaved={function() {
      loadItems(false);
      if (onRefresh) onRefresh();
    }}
  />}
                {
    /* (ز37) دايلوج جدولة المجموعات للواجب — ميعاد لكل مجموعة (زي الفيديوهات) */
  }
                {isHomeworkManager && hwGroupSchedId === item.id && <HomeworkGroupScheduleDialog
    open={true}
    onOpenChange={function(o) {
      if (!o) setHwGroupSchedId(null);
    }}
    homeworkId={item.id}
    homeworkTitle={hwGroupSchedTitle}
    onSaved={function() {
      loadItems(false);
      if (onRefresh) onRefresh();
    }}
  />}
                {
    /* (25-ب1) محرر الموعد المضغوط */
  }
                {isHomeworkManager && schedEditId === item.id && <div className="flex items-center gap-1.5 flex-wrap p-2 rounded-lg border border-dashed border-blue-500/40 bg-blue-500/5">
                    <span className="text-[10px] font-medium shrink-0">موعد الظهور:</span>
                    <Input
    type="datetime-local"
    value={schedEditVal}
    onChange={function(e) {
      setSchedEditVal(e.target.value);
    }}
    placeholder="يظهر فورًا"
    className="h-7 text-[11px] max-w-[220px]"
  />
                    <Button
    type="button"
    variant="outline"
    size="sm"
    className="h-7 text-[10px] px-2"
    disabled={schedSaving || !schedEditVal}
    onClick={function() {
      patchHwSchedule(item.id, schedEditVal ? new Date(schedEditVal).toISOString() : null, "\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0645\u0648\u0639\u062F \u0638\u0647\u0648\u0631 \u0627\u0644\u0648\u0627\u062C\u0628");
    }}
  >
                      حفظ الموعد
                    </Button>
                    {isScheduledFuture(item.scheduledAt) && <Button
    type="button"
    variant="ghost"
    size="sm"
    className="h-7 text-[10px] px-2 text-destructive"
    disabled={schedSaving}
    onClick={function() {
      patchHwSchedule(item.id, null, "\u062A\u0645 \u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u062C\u062F\u0648\u0644\u0629 \u2014 \u0627\u0644\u0648\u0627\u062C\u0628 \u0638\u0627\u0647\u0631 \u0644\u0644\u0637\u0644\u0627\u0628 \u0641\u0648\u0631\u064B\u0627");
    }}
  >
                      إلغاء الجدولة
                    </Button>}
                  </div>}
                {
    /* (ر1 — طلب المستر) محرر تغيير الصف المضغوط — الواجب بيتنقل من صف لصف */
  }
                {isHomeworkManager && gradeEditId === item.id && <div className="flex items-center gap-1.5 flex-wrap p-2 rounded-lg border border-dashed border-emerald-500/40 bg-emerald-500/5">
                    <span className="text-[10px] font-medium shrink-0">الصف الحالي: {item.grade} — الصف الجديد:</span>
                    <select
    value={gradeEditVal}
    onChange={function(e) {
      setGradeEditVal(e.target.value);
    }}
    className="h-7 rounded-md border border-input bg-transparent px-2 text-[11px]"
  >
                      <option value="">اختار الصف…</option>
                      {gradesList.map(function(g) {
    return <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>;
  })}
                    </select>
                    <Button
    type="button"
    variant="outline"
    size="sm"
    className="h-7 text-[10px] px-2"
    disabled={gradeSaving || !gradeEditVal || gradeEditVal === item.grade}
    onClick={function() {
      patchHwGrade(item.id, gradeEditVal);
    }}
  >
                      حفظ الصف
                    </Button>
                    <Button
    type="button"
    variant="ghost"
    size="sm"
    className="h-7 text-[10px] px-2"
    disabled={gradeSaving}
    onClick={function() {
      setGradeEditId(null);
      setGradeEditVal("");
    }}
  >
                      إلغاء
                    </Button>
                  </div>}
                {
    /* (ر2 — طلب المستر) محرر تغيير اسم الواجب المضغوط */
  }
                {isHomeworkManager && nameEditId === item.id && <div className="flex items-center gap-1.5 flex-wrap p-2 rounded-lg border border-dashed border-amber-500/40 bg-amber-500/5">
                    <span className="text-[10px] font-medium shrink-0">الاسم الجديد:</span>
                    <Input
    value={nameEditVal}
    onChange={function(e) {
      setNameEditVal(e.target.value);
    }}
    placeholder={renderTitle(item)}
    className="h-7 text-[11px] max-w-[260px]"
  />
                    <Button
    type="button"
    variant="outline"
    size="sm"
    className="h-7 text-[10px] px-2"
    disabled={nameSaving || !nameEditVal.trim()}
    onClick={function() {
      patchHwTitle(item.id, nameEditVal.trim());
    }}
  >
                      حفظ الاسم
                    </Button>
                    <Button
    type="button"
    variant="ghost"
    size="sm"
    className="h-7 text-[10px] px-2"
    disabled={nameSaving}
    onClick={function() {
      setNameEditId(null);
      setNameEditVal("");
    }}
  >
                      إلغاء
                    </Button>
                  </div>}
              </div>)}
          </div>}
        {supportMCQ && <QuestionsEditorDialog
    open={!!editTarget}
    onOpenChange={function(o) {
      if (!o) setEditTarget(null);
    }}
    title={editTarget ? renderTitle(editTarget) || "" : ""}
    apiPath={apiPath}
    itemId={editTarget ? editTarget.id : ""}
    initialQuestionsRaw={editTarget ? editTarget.questions : null}
    onSaved={function() {
      loadItems(false);
      if (onRefresh) onRefresh();
    }}
  />}
      </CardContent>
    </Card>;
}
export function parsePageSpecRaw(text) {
  var t = String(text || "");
  t = t.replace(/[\u0660-\u0669]/g, function(d) {
    return String(d.charCodeAt(0) - 1632);
  });
  t = t.replace(/[\u06F0-\u06F9]/g, function(d) {
    return String(d.charCodeAt(0) - 1776);
  });
  t = t.replace(/صفحة|صفحات/g, " ");
  t = t.replace(/و/g, ",");
  t = t.replace(/\s*(?:إلى|الي|\bto\b|–|—|-)\s*/gi, "-");
  t = t.replace(/،/g, ",");
  var out = {};
  var parts = t.split(/[,;\s]+/);
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i].trim();
    if (!p) continue;
    var m = p.match(/^(\d+)\s*(?:[-–—]|to)\s*(\d+)$/i);
    if (m) {
      var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
      if (isNaN(a) || isNaN(b) || a < 1) continue;
      if (a > b) {
        var tmp = a;
        a = b;
        b = tmp;
      }
      if (b - a > 300) b = a + 300;
      for (var n = a; n <= b; n++) out[n] = true;
      continue;
    }
    var n2 = parseInt(p, 10);
    if (!isNaN(n2) && n2 > 0) out[n2] = true;
  }
  var arr = [];
  for (var k in out) {
    var v = parseInt(k, 10);
    if (v >= 1) arr.push(v);
  }
  arr.sort(function(x, y) {
    return x - y;
  });
  return arr;
}
export function parsePageSpec(text, maxPage) {
  var listed = parsePageSpecRaw(text);
  if (maxPage <= 0) return listed;
  return listed.filter(function(n) {
    return n <= maxPage;
  });
}
function AIExtractionPanel({ onRefresh, adminId }) {
  const gradesList = useGradesList();
  const [step, setStep] = useState(1);
  const [extractType, setExtractType] = useState("exam");
  const [grade, setGrade] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState("");
  const [answerFile, setAnswerFile] = useState(null);
  const [answerUrl, setAnswerUrl] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extractedQuestions, setExtractedQuestions] = useState([]);
  const [statusMsg, setStatusMsg] = useState("");
  const [aiSolving, setAiSolving] = useState(false);
  const fileRef = useRef(null);
  const answerFileRef = useRef(null);
  const lastCropSourceRef = useRef({});
  const sourceMediaRef = useRef("");
  const qCropSourcesRef = useRef({});
  const [backfillBusy, setBackfillBusy] = useState(false);
  const [cleanupBusy, setCleanupBusy] = useState(false);
  var runCleanupGarbage = async function() {
    if (cleanupBusy) return;
    if (!adminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A", { duration: 8e3 });
      return;
    }
    setCleanupBusy(true);
    try {
      var resC = await fetch("/api/cleanup-extraction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId })
      });
      var dC = await resC.json();
      if (!resC.ok) {
        toast.error(dC.error || "\u0641\u0634\u0644 \u0627\u0644\u062A\u0646\u0638\u064A\u0641 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A", { duration: 8e3 });
        return;
      }
      if (dC.fixed > 0) {
        toast.success("\u0627\u062A\u0646\u0636\u0641\u062A " + dC.fixed + " \u0633\u062C\u0644 (\u0627\u062A\u0641\u062D\u0635 " + dC.scanned + ") \u2713 \u2014 \u0648\u0627\u062C\u0628\u0627\u062A: " + dC.homeworks + " \u2022 \u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A: " + dC.exams + " \u2022 \u0646\u0645\u0627\u0630\u062C: " + dC.models + " \u2014 \u062D\u0631\u0641 \u0627\u0644\u0640 N \u0648\u0643\u0644 \u0627\u0644\u0631\u0645\u0648\u0632 \u0627\u0644\u063A\u0631\u064A\u0628\u0629 \u0627\u062A\u0634\u0627\u0644\u0648\u0627 \u0648\u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A \u0627\u0644\u0645\u062F\u0645\u0648\u062C\u0629 \u0627\u062A\u0641\u0643\u0643\u062A", { duration: 12e3 });
      } else {
        toast.success("\u0643\u0644 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0646\u0636\u064A\u0641\u0629 \u0623\u0635\u0644\u064B\u0627 \u2014 \u0645\u0641\u064A\u0634 \u0631\u0645\u0648\u0632 \u063A\u0631\u064A\u0628\u0629 \u0641\u064A " + dC.scanned + " \u0633\u062C\u0644 \u2713", { duration: 8e3 });
      }
      onRefresh();
    } catch (e) {
      toast.error("\u0641\u0634\u0644 \u0627\u0644\u062A\u0646\u0638\u064A\u0641 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A", { duration: 8e3 });
    }
    setCleanupBusy(false);
  };
  var runBackfill = async function() {
    if (backfillBusy) return;
    if (!adminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A", { duration: 8e3 });
      return;
    }
    setBackfillBusy(true);
    try {
      var res = await fetch("/api/backfill-figures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId })
      });
      var d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "\u0641\u0634\u0644 \u0627\u0644\u0625\u0635\u0644\u0627\u062D \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A", { duration: 8e3 });
        return;
      }
      if (d.cropped > 0) {
        toast.success("\u0627\u062A\u0635\u0644\u062D\u062A " + d.cropped + " \u0631\u0633\u0645\u0629 \u0641\u064A " + d.fixed + " \u0633\u062C\u0644 (\u0627\u062A\u0641\u062D\u0635 " + d.scanned + ") \u2713 \u2014 \u0627\u0644\u0635\u0648\u0631 \u0647\u062A\u0638\u0647\u0631 \u0644\u0644\u0637\u0644\u0627\u0628 \u062F\u0644\u0648\u0642\u062A\u064A", { duration: 1e4 });
      } else if (d.withMissing === 0) {
        toast.success("\u0643\u0644 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0633\u0644\u064A\u0645\u0629 \u2014 \u0645\u0641\u064A\u0634 \u0631\u0633\u0645\u0629 \u0646\u0627\u0642\u0635\u0629 \u0641\u064A \u0623\u064A \u0648\u0627\u062C\u0628 \u0623\u0648 \u0627\u0645\u062A\u062D\u0627\u0646 \u2713", { duration: 8e3 });
      } else {
        toast.warning("\u0641\u064A\u0647 " + d.failed + " \u0631\u0633\u0645\u0629 \u0645\u062D\u062A\u0627\u062C\u0629 \u0645\u0644\u0641\u0627\u062A\u0647\u0627 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0645\u0634 \u0645\u062A\u062E\u0632\u0646\u0629 \u2014 \u0627\u0631\u0641\u0639\u0647\u0627 \u064A\u062F\u0648\u064A \u0645\u0646 \u0645\u062D\u0631\u0631 \u0627\u0644\u0623\u0633\u0626\u0644\u0629", { duration: 1e4 });
      }
      if (d.remaining > 0) toast.info("\u0641\u064A\u0647 " + d.remaining + " \u0631\u0633\u0645\u0629 \u0644\u0633\u0647 \u2014 \u062F\u0648\u0633 \u0627\u0644\u0625\u0635\u0644\u0627\u062D \u062A\u0627\u0646\u064A \u0639\u0634\u0627\u0646 \u064A\u0643\u0645\u0644", { duration: 1e4 });
      onRefresh();
    } catch (e) {
      toast.error("\u0641\u0634\u0644 \u0627\u0644\u0625\u0635\u0644\u0627\u062D \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A", { duration: 8e3 });
    }
    setBackfillBusy(false);
  };
  const [retryingCrop, setRetryingCrop] = useState(false);
  const [cropEdit, setCropEdit] = useState(null);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [numQuestions, setNumQuestions] = useState(10);
  const [inputMode, setInputMode] = useState("file");
  const [lessonGroups, setLessonGroups] = useState([]);
  const [lessonId, setLessonId] = useState("");
  const [lessonLoading, setLessonLoading] = useState(false);
  const [bookFile, setBookFile] = useState(null);
  const [bookNumPages, setBookNumPages] = useState(0);
  const [bookPagesText, setBookPagesText] = useState("");
  const [bookSaving, setBookSaving] = useState(false);
  const [previewBook, setPreviewBook] = useState(null);
  const [bookDeleting, setBookDeleting] = useState("");
  const [bookMode, setBookMode] = useState("all");
  const [bookCount, setBookCount] = useState(10);
  const [bookName, setBookName] = useState("");
  const [bookPdfLoading, setBookPdfLoading] = useState(false);
  const [bookNumbering, setBookNumbering] = useState("file");
  const [bookCoverPages, setBookCoverPages] = useState(0);
  const [bookUrl, setBookUrl] = useState("");
  const [bookLinkLoading, setBookLinkLoading] = useState(false);
  const bookDocRef = useRef(null);
  const bookFileRef = useRef(null);
  const [examShowResult, setExamShowResult] = useState(false);
  const [examTimeLimit, setExamTimeLimit] = useState("");
  const [examScheduledAt, setExamScheduledAt] = useState("");
  const [appendingFile, setAppendingFile] = useState(false);
  const [fileBatchCount, setFileBatchCount] = useState(0);
  const [savedBooks, setSavedBooks] = useState([]);
  const [savedBooksLoading, setSavedBooksLoading] = useState(false);
  const [showSavedBooks, setShowSavedBooks] = useState(false);
  const [bookGradeFilter, setBookGradeFilter] = useState("");
  var filteredSavedBooks = useMemo(function() {
    if (!bookGradeFilter) return savedBooks;
    var needle = bookGradeFilter.replace(/\s+/g, "");
    return savedBooks.filter(function(b) {
      var g = String(b.grade || "").replace(/\s+/g, "");
      return g && (g === needle || g.indexOf(needle) !== -1 || needle.indexOf(g) !== -1);
    });
  }, [savedBooks, bookGradeFilter]);
  var extractWithFrames = async function(images, context, youtubeIds, sourceLabel, videoUrls) {
    var ctrlF = new AbortController();
    var tmrF = setTimeout(function() {
      ctrlF.abort();
    }, 3e5);
    var resF = await fetch("/api/ai-extract-frames", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images, context, youtubeIds, videoUrls: videoUrls || [], numQuestions, type: extractType, grade, sourceLabel }),
      signal: ctrlF.signal
    });
    clearTimeout(tmrF);
    var dataF = await resF.json();
    if (resF.ok && dataF.extracted && dataF.extracted.questions && dataF.extracted.questions.length > 0) {
      if (dataF.extracted.title && !title) {
        setTitle(dataF.extracted.title);
      }
      await finishExtraction(dataF.extracted.questions, {});
      toast.success("\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C " + dataF.extracted.questions.length + " \u0633\u0624\u0627\u0644 \u0645\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0628\u0646\u062C\u0627\u062D!");
    } else {
      toast.error(dataF.error || "\u0645\u0627\u0642\u062F\u0631\u0646\u0627\u0634 \u0646\u0633\u062A\u062E\u0631\u062C \u0623\u0633\u0626\u0644\u0629 \u0645\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A", { duration: 9e3 });
    }
  };
  var loadLessonGroups = async function() {
    if (!adminId) return;
    setLessonLoading(true);
    try {
      var res = await fetch("/api/videos?pageSize=200&adminId=" + encodeURIComponent(adminId));
      var d = await res.json();
      var vids = d.videos || [];
      var byKey = {};
      var singles = [];
      vids.forEach(function(v) {
        var k = String(v.groupKey || "");
        if (k) {
          (byKey[k] = byKey[k] || []).push(v);
        } else singles.push(v);
      });
      var items = [];
      Object.keys(byKey).forEach(function(k) {
        var parts = (byKey[k] || []).slice().sort(function(a, b) {
          return (Number(a.orderIndex) || 0) - (Number(b.orderIndex) || 0);
        });
        items.push({ key: k, title: parts[0] ? parts[0].title : k, grade: parts[0] ? parts[0].grade : "", parts, count: parts.length });
      });
      singles.forEach(function(v) {
        items.push({ key: "single:" + v.id, title: v.title, grade: v.grade, parts: [v], count: 1 });
      });
      items.sort(function(a, b) {
        var ta = new Date(a.parts[0] && a.parts[0].createdAt || 0).getTime();
        var tb = new Date(b.parts[0] && b.parts[0].createdAt || 0).getTime();
        return tb - ta;
      });
      setLessonGroups(items);
    } catch (e) {
      toast.error("\u0641\u0634\u0644 \u062A\u062D\u0645\u064A\u0644 \u0642\u0627\u064A\u0645\u0629 \u0627\u0644\u062F\u0631\u0648\u0633");
    }
    setLessonLoading(false);
  };
  var handleExtractLesson = async function() {
    var sel = lessonGroups.filter(function(g) {
      return g.key === lessonId;
    })[0];
    if (!sel || extracting) return;
    setExtracting(true);
    try {
      var contextLines = [];
      var youtubeIds = [];
      var videoUrls = [];
      for (var pi = 0; pi < sel.parts.length; pi++) {
        var p = sel.parts[pi];
        contextLines.push("Part " + (pi + 1) + ": " + (p.title || ""));
        var yt = getYtId(p.url || "");
        if (yt) {
          youtubeIds.push(yt);
          continue;
        }
        var link = String(p.url || "").trim();
        var src = link || String(p.filePath || "").trim();
        if (src) videoUrls.push(src);
      }
      if (videoUrls.length === 0 && youtubeIds.length === 0) {
        toast.error("\u0627\u0644\u062F\u0631\u0633 \u062F\u0647 \u0645\u0641\u064A\u0647\u0648\u0634 \u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A \u0645\u0642\u0631\u0648\u0621\u0629 \u2014 \u0636\u064A\u0641 \u0644\u064A\u0646\u0643\u0627\u062A \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A \u0627\u0644\u0623\u0648\u0644", { duration: 9e3 });
        setStatusMsg("");
        setExtracting(false);
        return;
      }
      setStatusMsg("\u062C\u0627\u0631\u064A \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0645\u0646 \u0627\u0644\u062F\u0631\u0633 \u0643\u0627\u0645\u0644 (" + sel.parts.length + " \u0641\u064A\u062F\u064A\u0648)... \u0628\u064A\u0642\u0631\u0627 \u0644\u064A\u0646\u0643\u0627\u062A \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0628\u0627\u0634\u0631\u0629 \u2014 \u0645\u0645\u0643\u0646 \u064A\u0627\u062E\u062F \u062F\u0642\u064A\u0642\u0629");
      await extractWithFrames([], "Lesson: " + sel.title + " (" + sel.grade + ")\n" + contextLines.join("\n"), youtubeIds, "lesson: " + sel.title, videoUrls);
      setStatusMsg("");
    } catch (e) {
      if (e && e.name === "AbortError") toast.error("\u0627\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C \u062E\u062F \u0648\u0642\u062A \u0623\u0637\u0648\u0644 \u0645\u0646 \u0627\u0644\u0645\u0639\u062A\u0627\u062F \u0648\u0627\u062A\u0644\u063A\u0649 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A", { duration: 9e3 });
      else toast.error("\u0641\u0634\u0644 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0627\u0644\u062F\u0631\u0633: " + String(e && e.message || ""), { duration: 9e3 });
      setStatusMsg("");
    }
    setExtracting(false);
  };
  var resetAll = function() {
    setStep(1);
    setExtractType("exam");
    setGrade("");
    setTitle("");
    setFile(null);
    setFileUrl("");
    setAnswerFile(null);
    setAnswerUrl("");
    sourceMediaRef.current = "";
    lastCropSourceRef.current = {};
    qCropSourcesRef.current = {};
    setExtractedQuestions([]);
    setStatusMsg("");
    setYoutubeUrl("");
    setNumQuestions(10);
    setInputMode("file");
    setLessonId("");
    setExamShowResult(false);
    setExamTimeLimit("");
    setExamScheduledAt("");
    setBookFile(null);
    setBookNumPages(0);
    setBookPagesText("");
    setBookMode("all");
    setBookCount(10);
    setBookName("");
    bookDocRef.current = null;
    setBookNumbering("file");
    setBookCoverPages(0);
    setAppendingFile(false);
    setFileBatchCount(0);
  };
  var fileOrdinalLabel = function(n) {
    var ordinals = ["", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0648\u0644", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062B\u0627\u0646\u064A", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062B\u0627\u0644\u062B", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0631\u0627\u0628\u0639", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062E\u0627\u0645\u0633", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0633\u0627\u062F\u0633", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0633\u0627\u0628\u0639", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062B\u0627\u0645\u0646", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062A\u0627\u0633\u0639", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0639\u0627\u0634\u0631", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062D\u0627\u062F\u064A \u0639\u0634\u0631", "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062B\u0627\u0646\u064A \u0639\u0634\u0631"];
    return n >= 1 && n < ordinals.length ? ordinals[n] : "\u0627\u0644\u0645\u0644\u0641 " + n;
  };
  var finishExtraction = async function(newQs, cropSource) {
    cropSource = cropSource || {};
    try {
      var uidBase = Date.now().toString(36);
      newQs = (newQs || []).map(function(q, qi) {
        var withUid = Object.assign({}, q, { _uid: "q" + uidBase + "x" + qi + Math.random().toString(36).slice(2, 6) });
        qCropSourcesRef.current[withUid._uid] = { file: cropSource.file || null, doc: cropSource.doc || null, mediaId: cropSource.mediaId || "" };
        return withUid;
      });
      var hasSourcePage = newQs.some(function(q) {
        return Number(q && q.sourcePage) > 0;
      });
      if (hasSourcePage) {
        newQs = newQs.map(function(q, i) {
          return { q, i };
        }).sort(function(a, b) {
          var pa = Number(a.q.sourcePage) || 0;
          var pb = Number(b.q.sourcePage) || 0;
          return pa - pb || a.i - b.i;
        }).map(function(x) {
          return x.q;
        });
      }
      var needCrop = 0;
      newQs.forEach(function(q) {
        if (!q) return;
        if (q.figure && q.figure.bbox && !q.figure.url) needCrop++;
        if (Array.isArray(q.optionFigures)) {
          q.optionFigures.forEach(function(of) {
            if (of && of.bbox && !of.url) needCrop++;
          });
        }
      });
      lastCropSourceRef.current = {
        file: cropSource && cropSource.file || null,
        doc: cropSource && cropSource.doc || null
      };
      if (needCrop > 0) {
        setStatusMsg("\u062C\u0647\u0632 \u0627\u0644\u0631\u0633\u0648\u0645\u0627\u062A 0 \u0645\u0646 " + needCrop + "\u2026");
        await ensureFigureUrls(newQs, cropSource || {}, function(done, total) {
          setStatusMsg("\u062C\u0647\u0632 \u0627\u0644\u0631\u0633\u0648\u0645\u0627\u062A " + done + " \u0645\u0646 " + total + "\u2026");
        });
        var stillMissing = 0;
        try {
          newQs.forEach(function(q) {
            if (!q) return;
            if (q.figure && q.figure.bbox && !q.figure.url) stillMissing++;
            if (Array.isArray(q.optionFigures)) q.optionFigures.forEach(function(of) {
              if (of && of.bbox && !of.url) stillMissing++;
            });
          });
        } catch (eC) {
          stillMissing = 0;
        }
        var batchMediaId = String(cropSource.mediaId || "");
        var rescuePages = null;
        var batchPages = Array.isArray(cropSource.pages) ? cropSource.pages : null;
        if (batchPages && batchPages.length > 0) {
          try {
            var missingPages = {};
            newQs.forEach(function(q) {
              if (!q) return;
              if (q.figure && q.figure.bbox && !q.figure.url) {
                var pgQ = parseInt(String(q.figure && q.figure.page || q.sourcePage || 0), 10);
                if (pgQ > 0) missingPages[pgQ] = true;
              }
              if (Array.isArray(q.optionFigures)) q.optionFigures.forEach(function(of) {
                if (of && of.bbox && !of.url) {
                  var pgO = parseInt(String(of && of.page || q.sourcePage || 0), 10);
                  if (pgO > 0) missingPages[pgO] = true;
                }
              });
            });
            rescuePages = batchPages.filter(function(p) {
              return p && missingPages[Number(p.n)];
            });
            if (rescuePages.length === 0) rescuePages = null;
          } catch (ePG) {
            rescuePages = null;
          }
        }
        if (stillMissing > 0 && (batchMediaId || rescuePages)) {
          try {
            var rescuePayload = { questions: newQs };
            if (batchMediaId) rescuePayload.sourceMediaId = batchMediaId;
            if (rescuePages) rescuePayload.pages = rescuePages;
            var rResc = await fetch("/api/crop-figures", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(rescuePayload)
            });
            var dResc = await rResc.json();
            if (rResc.ok && dResc.success && Array.isArray(dResc.questions)) {
              newQs = dResc.questions;
              if (dResc.figuresCrop && dResc.figuresCrop.cropped > 0) {
                toast.success("\u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u062C\u0647\u0632 " + dResc.figuresCrop.cropped + " \u0631\u0633\u0645\u0629 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0635\u0644\u064A \u2713");
              }
              var fxR = dResc.figuresFixed;
              if (fxR > 0) toast.success("\u0627\u062A\u0638\u0628\u0637\u062A \u0623\u0631\u0642\u0627\u0645 " + fxR + " \u0631\u0633\u0645\u0629 \u0645\u0646 \u0627\u0644\u0631\u0633\u0645\u0629 \u0646\u0641\u0633\u0647\u0627 \u2713");
            }
          } catch (eResc) {
          }
        }
        setStatusMsg("");
      }
    } catch (eCrop) {
      setStatusMsg("");
    }
    if (appendingFile) {
      var batchName = fileOrdinalLabel(Math.max(1, fileBatchCount + 1));
      var tagged = newQs.map(function(q) {
        return Object.assign({}, q, { srcName: batchName });
      });
      var existing = extractedQuestions.map(function(q) {
        if (q && q.srcName && String(q.srcName).trim()) return q;
        return Object.assign({}, q, { srcName: fileOrdinalLabel(1) });
      });
      setExtractedQuestions(existing.concat(tagged));
      setFileBatchCount(fileBatchCount + 1);
      setAppendingFile(false);
      toast.success("\u062A\u0645\u062A \u0625\u0636\u0627\u0641\u0629 " + tagged.length + " \u0633\u0624\u0627\u0644 \u0645\u0646 " + batchName + " \u2014 \u0646\u0632\u0644\u0648\u0627 \u062A\u062D\u062A \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629");
    } else {
      setExtractedQuestions(newQs);
      setFileBatchCount(1);
    }
    setStep(3);
  };
  var startAppendFile = function() {
    setAppendingFile(true);
    setFile(null);
    setFileUrl("");
    setAnswerFile(null);
    setAnswerUrl("");
    setBookFile(null);
    setBookNumPages(0);
    setBookPagesText("");
    setStatusMsg("\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062A\u0627\u0646\u064A \u0648\u0627\u0628\u0639\u062A \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u2014 \u0623\u0633\u0626\u0644\u062A\u0647 \u0647\u062A\u062A\u0646\u0632\u0651\u0644 \u062A\u062D\u062A \u0627\u0644\u062D\u0627\u0644\u064A\u0629 (" + extractedQuestions.length + " \u0633\u0624\u0627\u0644)");
    setStep(2);
  };
  var canProceedStep1 = extractType && grade.trim() && title.trim();
  var canExtractFile = file || fileUrl.trim();
  var canExtractYoutube = youtubeUrl.trim().length > 5;
  var canExtractLesson = !!lessonId;
  var bookCover = Math.max(0, parseInt(String(bookCoverPages)) || 0);
  var bookMaxPage = bookNumbering === "book" ? Math.max(0, bookNumPages - bookCover) : bookNumPages;
  var bookPagesBook = bookNumPages > 0 ? parsePageSpec(bookPagesText, bookMaxPage) : [];
  var bookPagesFile = bookPagesBook.map(function(n) {
    return bookNumbering === "book" ? n + bookCover : n;
  });
  var bookPagesSelected = bookPagesFile.length;
  var bookPagesOutOfRange = bookNumPages > 0 && bookPagesText.trim() !== "" && (function() {
    var listed = parsePageSpecRaw(bookPagesText);
    for (var i = 0; i < listed.length; i++) {
      if (listed[i] < 1 || listed[i] > bookMaxPage) return true;
    }
    return false;
  })();
  var canExtractBook = !!bookFile && bookPagesSelected >= 1 && !bookPagesOutOfRange;
  var canExtract = inputMode === "youtube" ? canExtractYoutube : inputMode === "book" ? canExtractBook : inputMode === "lesson" ? canExtractLesson : canExtractFile;
  var handleExtract = async function() {
    if (!canExtract || extracting) return;
    setExtracting(true);
    setStatusMsg("\u062C\u0627\u0631\u064A \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A... \u0642\u062F \u064A\u0633\u062A\u063A\u0631\u0642 \u0630\u0644\u0643 \u062F\u0642\u064A\u0642\u0629");
    try {
      if (inputMode === "youtube") {
        var ytIdX = getYtId(youtubeUrl.trim());
        if (!ytIdX) {
          setStatusMsg("\u0628\u064A\u0642\u0631\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0646 \u0627\u0644\u0631\u0627\u0628\u0637 \u0648\u0628\u064A\u062C\u0647\u0632 \u0644\u0642\u0637\u0627\u062A \u0645\u0646\u0647... \u0645\u0645\u0643\u0646 \u064A\u0627\u062E\u062F \u062F\u0642\u064A\u0642\u0629 \u062D\u0633\u0628 \u062D\u062C\u0645 \u0627\u0644\u0641\u064A\u062F\u064A\u0648");
          await extractWithFrames([], "", [], "video link: " + youtubeUrl.trim().slice(0, 200), [youtubeUrl.trim()]);
          setStatusMsg("");
          setExtracting(false);
          return;
        }
        var ctrl = new AbortController();
        var tmr = setTimeout(function() {
          ctrl.abort();
        }, 3e5);
        var res = await fetch("/api/ai-extract-youtube", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ youtubeUrl: youtubeUrl.trim(), numQuestions, type: extractType, grade }),
          signal: ctrl.signal
        });
        clearTimeout(tmr);
        var data = await res.json();
        if (res.ok && data.extracted && data.extracted.questions && data.extracted.questions.length > 0) {
          if (data.extracted.title && !title) {
            setTitle(data.extracted.title);
          }
          await finishExtraction(data.extracted.questions, {});
          setStatusMsg("");
          toast.success("\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C " + data.extracted.questions.length + " \u0633\u0624\u0627\u0644 \u0645\u0646 \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u0646\u062C\u0627\u062D!");
        } else {
          toast.error(data.error || "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0623\u0633\u0626\u0644\u0629 \u0645\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648");
          setStatusMsg("");
        }
      } else {
        var fBig = file;
        if (fBig && (fBig.type === "application/pdf" || /\.pdf$/i.test(fBig.name || "")) && fBig.size > 3.5 * 1024 * 1024) {
          var opened = await openPdf(fBig);
          var doc = opened.doc;
          var totalPages = Math.min(opened.numPages || 0, 60);
          var collected = [];
          var seenKeys = {};
          var pdfRescuePages = [];
          var PDF_CHUNK = 5;
          var pdfBatches = Math.max(1, Math.ceil(totalPages / PDF_CHUNK));
          var skippedPdfBatches = 0;
          for (var pb = 0; pb < pdfBatches; pb++) {
            var pFrom = 1 + pb * PDF_CHUNK;
            var pTo = Math.min(totalPages, pFrom + PDF_CHUNK - 1);
            setStatusMsg("\u0628\u064A\u0642\u0631\u0623 \u0635\u0641\u062D\u0627\u062A \u0627\u0644\u0645\u0644\u0641 " + pFrom + "\u2013" + pTo + "\u2026 (" + (pb + 1) + "/" + pdfBatches + ")");
            var pages = [];
            for (var pn = pFrom; pn <= pTo; pn++) {
              var img = await renderPageToJpeg(doc, pn, 1400, 0.72);
              pages.push({ n: pn, image: img });
              if (pdfRescuePages.length < 60) pdfRescuePages.push({ n: pn, base64: img });
            }
            var chunkQs = null;
            for (var attempt = 0; attempt < 2 && !chunkQs; attempt++) {
              try {
                var ctrlP = new AbortController();
                var tmrP = setTimeout(function() {
                  ctrlP.abort();
                }, 3e5);
                var resP = await fetch("/api/ai-extract-pages", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ pages, mode: "all", bookTitle: title }),
                  signal: ctrlP.signal
                });
                clearTimeout(tmrP);
                var dataP = await resP.json();
                if (resP.ok && dataP.extracted && Array.isArray(dataP.extracted.questions)) chunkQs = dataP.extracted.questions;
                var fxP = dataP && dataP.extracted && dataP.extracted.stats && dataP.extracted.stats.figuresFixed;
                if (fxP > 0) toast.success("\u0627\u062A\u0623\u0643\u062F\u062A \u0623\u0631\u0642\u0627\u0645 " + fxP + " \u0631\u0633\u0645\u0629 \u0645\u0646 \u0627\u0644\u0631\u0633\u0645\u0629 \u0646\u0641\u0633\u0647\u0627 \u2713");
              } catch (eP) {
                if (eP && eP.name === "AbortError") throw eP;
              }
              if (!chunkQs && attempt === 0) await new Promise(function(r) {
                setTimeout(r, 1200);
              });
            }
            if (!chunkQs) {
              skippedPdfBatches++;
              continue;
            }
            for (var pqi = 0; pqi < chunkQs.length; pqi++) {
              var pk = bookQuestionKey(chunkQs[pqi]);
              if (pk && seenKeys[pk]) continue;
              if (pk) seenKeys[pk] = true;
              collected.push(chunkQs[pqi]);
            }
          }
          var answerPayload = null;
          if (answerFile && answerFile.size > 0 && answerFile.size <= 8 * 1024 * 1024) {
            try {
              var ab64 = await new Promise(function(resA, rejA) {
                var rd = new FileReader();
                rd.onload = function() {
                  resA(String(rd.result));
                };
                rd.onerror = rejA;
                rd.readAsDataURL(answerFile);
              });
              answerPayload = { mime: answerFile.type || "application/pdf", data: String(ab64).split(",")[1] || "" };
            } catch (eAF) {
              answerPayload = null;
            }
          } else if (answerUrl.trim()) {
            answerPayload = { url: answerUrl.trim() };
          }
          if (answerPayload && collected.length > 0) {
            try {
              setStatusMsg("\u0628\u0637\u0627\u0628\u0642 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0628\u0645\u0644\u0641 \u0627\u0644\u0625\u062C\u0627\u0628\u0627\u062A\u2026");
              var ctrlA = new AbortController();
              var tmrA = setTimeout(function() {
                ctrlA.abort();
              }, 24e4);
              var resA2 = await fetch("/api/ai-extract-pages", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ answersOnly: true, questions: collected, answer: answerPayload, grade, type: extractType }),
                signal: ctrlA.signal
              });
              clearTimeout(tmrA);
              var dataA2 = await resA2.json();
              if (resA2.ok && dataA2.extracted && Array.isArray(dataA2.extracted.questions) && dataA2.extracted.questions.length > 0) collected = dataA2.extracted.questions;
            } catch (eA2) {
            }
          }
          if (collected.length === 0) {
            toast.error("\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u0633\u062A\u062E\u0631\u062C \u0623\u0633\u0626\u0644\u0629 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641 \u2014 \u062C\u0631\u0628 \u0645\u0644\u0641 \u062A\u0627\u0646\u064A \u0623\u0648 \u0627\u0633\u062A\u062E\u062F\u0645 \u0648\u0636\u0639 \xAB\u0643\u062A\u0627\u0628 \u2014 \u0635\u0641\u062D\u0627\u062A \u0645\u062D\u062F\u062F\u0629\xBB");
            setStatusMsg("");
            setExtracting(false);
            return;
          }
          await finishExtraction(collected, { doc, pages: pdfRescuePages });
          var okMsgPdf = (appendingFile ? "\u062A\u0645\u062A \u0625\u0636\u0627\u0641\u0629 " : "\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C ") + collected.length + (appendingFile ? " \u0633\u0624\u0627\u0644 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062C\u062F\u064A\u062F!" : " \u0633\u0624\u0627\u0644 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641!");
          if (skippedPdfBatches > 0) okMsgPdf += " (\u0641\u0634\u0644\u062A " + skippedPdfBatches + " \u062F\u0641\u0639\u0629 \u0635\u0641\u062D\u0627\u062A)";
          toast.success(okMsgPdf);
          setExtracting(false);
          return;
        }
        var fd = new FormData();
        if (file) {
          fd.append("file", file);
        } else if (fileUrl.trim()) {
          fd.append("fileUrl", fileUrl.trim());
        }
        if (answerFile) {
          fd.append("answerFile", answerFile);
        } else if (answerUrl.trim()) {
          fd.append("answerUrl", answerUrl.trim());
        }
        fd.append("type", extractType);
        fd.append("grade", grade);
        var ctrl2 = new AbortController();
        var tmr2 = setTimeout(function() {
          ctrl2.abort();
        }, 3e5);
        var res2 = await fetch("/api/ai-extract", { method: "POST", body: fd, signal: ctrl2.signal });
        clearTimeout(tmr2);
        var data2 = await res2.json();
        if (res2.ok && data2.extracted && data2.extracted.questions && data2.extracted.questions.length > 0) {
          var batchSrcMediaId = String(data2.extracted && data2.extracted.sourceMediaId || "");
          sourceMediaRef.current = batchSrcMediaId;
          await finishExtraction(data2.extracted.questions, { file: file || null, mediaId: batchSrcMediaId });
          setStatusMsg("");
          var stats = data2.extracted.stats || {};
          var msg = "\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C " + data2.extracted.questions.length + " \u0633\u0624\u0627\u0644 \u0628\u0646\u062C\u0627\u062D!";
          if (stats.mcq || stats.writing) {
            msg += " (" + (stats.mcq || 0) + " \u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A\u060C " + (stats.writing || 0) + " \u0645\u0642\u0627\u0644\u064A\u0629)";
          }
          if (stats.twoFilesMode) {
            msg += " \u2014 \u062A\u0645 \u062F\u0645\u062C \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0645\u0639 \u0645\u0644\u0641 \u0627\u0644\u0625\u062C\u0627\u0628\u0627\u062A";
          }
          toast.success(msg);
        } else {
          toast.error(data2.error || "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0623\u0633\u0626\u0644\u0629");
          setStatusMsg("");
        }
      }
    } catch (err) {
      if (err && err.name === "AbortError") {
        toast.error("\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C - \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649");
      } else {
        toast.error("\u062E\u0637\u0623: " + (err.message || ""));
      }
      setStatusMsg("");
    }
    setExtracting(false);
  };
  var updateQuestion = function(qi, field, value) {
    var updated = extractedQuestions.map(function(q, i) {
      if (i !== qi) return q;
      if (field === "question") return Object.assign({}, q, { question: value });
      if (field === "correct") return Object.assign({}, q, { correct: value });
      if (field === "points") return Object.assign({}, q, { points: value });
      if (field === "modelAnswer") return Object.assign({}, q, { modelAnswer: value });
      if (field === "acceptedAnswers") return Object.assign({}, q, { acceptedAnswers: value });
      if (field.startsWith("option_")) {
        var oi = parseInt(field.split("_")[1]);
        var newOpts = [...q.options || []];
        newOpts[oi] = value;
        return Object.assign({}, q, { options: newOpts });
      }
      return q;
    });
    setExtractedQuestions(updated);
  };
  var deleteQuestion = function(qi) {
    setExtractedQuestions(extractedQuestions.filter(function(_, i) {
      return i !== qi;
    }));
  };
  var addQuestion = function() {
    setExtractedQuestions([...extractedQuestions, { type: "mcq", question: "", options: ["", "", "", ""], correct: 0, points: 1 }]);
  };
  var addWritingQuestion = function() {
    setExtractedQuestions([...extractedQuestions, { type: "writing", question: "", options: [], correct: -1, points: 5, modelAnswer: "", acceptedAnswers: [] }]);
  };
  var aiSolveAll = async function() {
    if (aiSolving || extractedQuestions.length === 0) return;
    setAiSolving(true);
    var total = extractedQuestions.length;
    var solvedCount = 0, failCount = 0;
    try {
      var BATCH = 3;
      for (var start = 0; start < total; start += BATCH) {
        var endSlice = Math.min(total, start + BATCH);
        setStatusMsg("\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0628\u064A\u062D\u0644\u2026 " + (start + 1) + "\u2013" + endSlice + " \u0645\u0646 " + total + " \u0633\u0624\u0627\u0644");
        var payload = extractedQuestions.slice(start, endSlice).map(function(q, bi) {
          var isWriting = q.type === "writing" || q.type === "essay";
          return {
            i: start + bi,
            type: isWriting ? "writing" : "mcq",
            question: String(q.question || q.q || ""),
            options: Array.isArray(q.options) ? q.options : [],
            figureUrl: q.figure && q.figure.url ? String(q.figure.url) : "",
            optionFigureUrls: Array.isArray(q.optionFigures) ? q.optionFigures.map(function(ofg) {
              return ofg && ofg.url ? String(ofg.url) : "";
            }) : []
          };
        });
        var okBatch = false;
        for (var attempt = 0; attempt < 2 && !okBatch; attempt++) {
          try {
            var ctrl = new AbortController();
            var tmr = setTimeout(function() {
              ctrl.abort();
            }, 2e5);
            var res = await fetch("/api/ai/solve-questions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ questions: payload }),
              signal: ctrl.signal
            });
            clearTimeout(tmr);
            var data = await res.json();
            if (res.ok && data && Array.isArray(data.solved) && data.solved.length > 0) {
              var solvedMap = {};
              data.solved.forEach(function(s) {
                if (s && s.i >= 0) solvedMap[s.i] = s;
              });
              setExtractedQuestions(function(prev) {
                return prev.map(function(q, idx) {
                  var s = solvedMap[idx];
                  if (!s) return q;
                  var upd = Object.assign({}, q);
                  var isW = q.type === "writing" || q.type === "essay";
                  if (!isW) {
                    var c = parseInt(String(s.correct), 10);
                    var optCount = Array.isArray(q.options) && q.options.length > 0 ? q.options.length : Array.isArray(q.optionFigures) ? q.optionFigures.filter(Boolean).length : 0;
                    if (isFinite(c) && c >= 0 && (optCount <= 0 || c < optCount)) upd.correct = c;
                  }
                  var ma = String(s.modelAnswer || "").trim();
                  if (ma) upd.modelAnswer = ma;
                  return upd;
                });
              });
              solvedCount += Object.keys(solvedMap).length;
              okBatch = true;
            } else if (res.ok) {
              okBatch = true;
            }
          } catch (eB) {
            if (eB && eB.name === "AbortError") throw eB;
          }
          if (!okBatch && attempt === 0) await new Promise(function(r) {
            setTimeout(r, 1500);
          });
        }
        if (!okBatch) failCount += endSlice - start;
      }
      setStatusMsg("");
      if (solvedCount > 0) {
        var msg = "\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u062D\u0644 " + solvedCount + " \u0633\u0624\u0627\u0644 \u2705 \u2014 \u0631\u0627\u062C\u0639 \u0627\u0644\u062D\u0644\u0648\u0644 \u0648\u0639\u062F\u0651\u0644 \u0623\u064A \u062D\u0627\u062C\u0629 \u0642\u0628\u0644 \u0627\u0644\u062D\u0641\u0638";
        if (failCount > 0) msg += " \u2014 (" + failCount + " \u0633\u0624\u0627\u0644 \u0645\u0639\u0645\u0644\u0634 \u062D\u0644\u060C \u062C\u0631\u0628 \u062F\u0648\u0633 \u0627\u0644\u062D\u0644 \u062A\u0627\u0646\u064A)";
        toast.success(msg);
      } else {
        toast.error("\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u062D\u0644 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
      }
    } catch (err) {
      setStatusMsg("");
      if (err && err.name === "AbortError") toast.error("\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u062D\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
      else toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0644: " + (err.message || ""));
    }
    setAiSolving(false);
  };
  var applyFigureCrop = function(t, url, bbox, page) {
    setExtractedQuestions(function(prev) {
      return prev.map(function(q, i) {
        if (i !== t.qi || !q) return q;
        if (t.kind === "q") {
          return Object.assign({}, q, { figure: Object.assign({}, q.figure || {}, { url, bbox, page }) });
        }
        var ofs = Array.isArray(q.optionFigures) ? q.optionFigures.slice() : [];
        while (ofs.length <= t.oi) ofs.push(null);
        ofs[t.oi] = Object.assign({}, ofs[t.oi] || {}, { url, bbox, page });
        return Object.assign({}, q, { optionFigures: ofs });
      });
    });
    setCropEdit(null);
    toast.success("\u0627\u0644\u0631\u0633\u0645\u0629 \u0627\u062A\u0642\u0635\u0651\u062A \u0645\u0646 \u0627\u0644\u0635\u0641\u062D\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0648\u0627\u062A\u062D\u0641\u0638\u062A \u2713 \u2014 \u0647\u062A\u0648\u0635\u0644 \u0644\u0644\u0637\u0627\u0644\u0628 \u0628\u0627\u0644\u0634\u0643\u0644 \u062F\u0647 \u0628\u0627\u0644\u0638\u0628\u0637");
  };
  var retryCropQuestion = async function(qi) {
    var target = extractedQuestions[qi];
    if (!target) return;
    if (retryingCrop) return;
    var ownSrc = target && target._uid && qCropSourcesRef.current[target._uid] || null;
    var src = ownSrc || lastCropSourceRef.current || {};
    var needs = !!(target.figure && target.figure.bbox && !target.figure.url) || Array.isArray(target.optionFigures) && target.optionFigures.some(function(of) {
      return of && of.bbox && !of.url;
    });
    if (!needs) {
      toast.info("\u0627\u0644\u0633\u0624\u0627\u0644 \u062F\u0647 \u0631\u0633\u0645\u0627\u062A\u0647 \u0638\u0627\u0647\u0631\u0629 \u0628\u0627\u0644\u0641\u0639\u0644");
      return;
    }
    setRetryingCrop(true);
    setStatusMsg("\u0628\u064A\u062C\u0647\u0632 \u0631\u0633\u0645\u0627\u062A \u0627\u0644\u0633\u0624\u0627\u0644 " + (qi + 1) + "\u2026");
    var targetMediaId = String(ownSrc && ownSrc.mediaId || sourceMediaRef.current || "");
    var serverFixedQuestion = null;
    if (targetMediaId) {
      try {
        var targetClone;
        try {
          targetClone = JSON.parse(JSON.stringify(target));
        } catch (eC2) {
          targetClone = Object.assign({}, target);
        }
        var rRes2 = await fetch("/api/crop-figures", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sourceMediaId: targetMediaId, questions: [targetClone] })
        });
        var dRes2 = await rRes2.json();
        if (rRes2.ok && dRes2.success && Array.isArray(dRes2.questions) && dRes2.questions.length > 0) {
          serverFixedQuestion = dRes2.questions[0];
          var croppedN2 = dRes2.figuresCrop && dRes2.figuresCrop.cropped ? dRes2.figuresCrop.cropped : 0;
          if (croppedN2 > 0) {
            toast.success("\u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0642\u0635\u0651 \u0631\u0633\u0645\u0629 \u0627\u0644\u0633\u0624\u0627\u0644 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0635\u0644\u064A \u2713 \u2014 \u0647\u062A\u0638\u0647\u0631 \u0641\u064A \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0648\u0644\u0644\u0637\u0627\u0644\u0628");
          }
        }
      } catch (eSrv) {
      }
    }
    if (serverFixedQuestion) {
      setExtractedQuestions(function(prev) {
        return prev.map(function(q, i) {
          return i === qi ? Object.assign({}, serverFixedQuestion, { _uid: target._uid }) : q;
        });
      });
      setStatusMsg("");
      setRetryingCrop(false);
      return;
    }
    if (!src.file && !src.doc) {
      toast.error("\u0645\u0641\u064A\u0634 \u0645\u0635\u062F\u0631 \u0644\u0644\u0642\u0635 \u2014 \u0627\u0644\u0631\u0633\u0645\u0629 \u062F\u064A \u0645\u0646 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0642\u062F\u064A\u0645. \u0627\u0631\u0641\u0639\u0647\u0627 \u064A\u062F\u0648\u064A \u0628\u0632\u0631\u0627\u0631 \u{1F4F7} \u0623\u0648 \u0627\u0633\u062A\u062E\u0631\u062C \u062A\u0627\u0646\u064A");
      setStatusMsg("");
      setRetryingCrop(false);
      return;
    }
    var clone;
    try {
      clone = JSON.parse(JSON.stringify(target));
    } catch (e) {
      clone = Object.assign({}, target);
    }
    try {
      await ensureFigureUrls([clone], src);
    } catch (e) {
    }
    setExtractedQuestions(function(prev) {
      return prev.map(function(q, i) {
        return i === qi ? clone : q;
      });
    });
    setStatusMsg("");
    setRetryingCrop(false);
    var gotNew = !!(clone.figure && clone.figure.url) || Array.isArray(clone.optionFigures) && clone.optionFigures.some(function(of) {
      return of && of.url;
    });
    if (gotNew) toast.success("\u0627\u0644\u0631\u0633\u0645\u0629 \u0627\u062A\u0642\u0635\u062A \u0648\u0627\u062A\u0631\u0641\u0639\u062A \u2713 \u2014 \u0647\u062A\u0638\u0647\u0631 \u0641\u064A \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0648\u0644\u0644\u0637\u0627\u0644\u0628");
    else toast.error("\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u0642\u0635 \u0627\u0644\u0631\u0633\u0645\u0629 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0635\u0644\u064A \u2014 \u0627\u0631\u0641\u0639\u0647\u0627 \u064A\u062F\u0648\u064A \u0628\u0632\u0631\u0627\u0631 \u{1F4F7}");
  };
  var handleSave = async function() {
    if (extractedQuestions.length === 0) {
      toast.error("\u0644\u0627 \u064A\u0648\u062C\u062F \u0623\u0633\u0626\u0644\u0629 \u0644\u0644\u062D\u0641\u0638");
      return;
    }
    var unfixed = extractedQuestions.filter(function(q) {
      var isMcq = q.type !== "writing" && q.type !== "essay" && Array.isArray(q.options) && q.options.length > 0;
      return isMcq && (q.correct === -1 || q.correct === void 0 || q.correct === null);
    });
    if (unfixed.length > 0) {
      toast.error("\u0641\u064A\u0647 " + unfixed.length + " \u0633\u0624\u0627\u0644 \u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A \u0645\u0646 \u063A\u064A\u0631 \u0625\u062C\u0627\u0628\u0629 \u0645\u062D\u062F\u062F\u0629 \u2014 \u062D\u062F\u062F \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 (\u062F\u0648\u0633 \u0639\u0644\u0649 \u0627\u0644\u062D\u0631\u0641 A/B/C/D) \u0644\u0643\u0644 \u0648\u0627\u062D\u062F \u0641\u064A\u0647\u0645 \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    setSaving(true);
    setStatusMsg("\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638 \u0641\u064A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A...");
    try {
      var fd = new FormData();
      fd.append("type", extractType);
      fd.append("grade", grade);
      fd.append("title", title);
      fd.append("questions", JSON.stringify(extractedQuestions));
      if (extractType === "exam") {
        fd.append("showResult", examShowResult ? "true" : "false");
        fd.append("timeLimitMin", examTimeLimit.trim() === "" ? "0" : String(Math.max(0, Number(examTimeLimit) || 0)));
      }
      if (examScheduledAt.trim()) {
        try {
          fd.append("scheduledAt", new Date(examScheduledAt).toISOString());
        } catch (e) {
        }
      }
      var res = await fetch("/api/ai/extract-and-save", { method: "POST", body: fd });
      var data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || "\u062A\u0645 \u0627\u0644\u062D\u0641\u0638 \u0628\u0646\u062C\u0627\u062D!");
        onRefresh();
        resetAll();
      } else {
        toast.error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
      }
    } catch (err) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644: " + (err.message || ""));
    }
    setSaving(false);
    setStatusMsg("");
  };
  var getYtId = function(url) {
    var m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/);
    return m ? m[1] : null;
  };
  var saveBookToLibrary = async function() {
    if (!adminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A");
      return;
    }
    if (bookSaving) return;
    var hasFile = !!bookFile;
    var hasUrl = !!bookUrl.trim();
    if (!hasFile && !hasUrl) {
      toast.error("\u0627\u0641\u062A\u062D \u0627\u0644\u0643\u062A\u0627\u0628 \u0627\u0644\u0623\u0648\u0644 (\u0645\u0644\u0641 \u0623\u0648 \u0644\u064A\u0646\u0643) \u0648\u0628\u0639\u062F\u064A\u0646 \u0627\u062D\u0641\u0638\u0647");
      return;
    }
    var t = (bookName.trim() || title.trim() || "").trim();
    if (!t) {
      var typed = window.prompt("\u0627\u0643\u062A\u0628 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0643\u062A\u0627\u0628 \u0639\u0634\u0627\u0646 \u064A\u062A\u062E\u0632\u0646 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629:", hasFile ? bookFile.name.replace(/\.pdf$/i, "") : "\u0643\u062A\u0627\u0628 \u0645\u0646 \u0631\u0627\u0628\u0637") || "";
      t = typed.trim();
    }
    if (!t) return;
    var g = bookGradeFilter || grade || "";
    setBookSaving(true);
    try {
      if (hasFile) {
        setStatusMsg("\u062C\u0627\u0631\u064A \u062D\u0641\u0638 \xAB" + t + "\xBB \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629\u2026 \u0628\u064A\u0631\u0641\u0639 \u0627\u0644\u0645\u0644\u0641");
        var up = await chunkedUpload(bookFile, "books", function(p) {
          setStatusMsg("\u062C\u0627\u0631\u064A \u062D\u0641\u0638 \u0627\u0644\u0643\u062A\u0627\u0628 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629\u2026 " + p + "%");
        });
        if (!up || !up.filePath) throw new Error("\u0641\u0634\u0644 \u0631\u0641\u0639 \u0645\u0644\u0641 \u0627\u0644\u0643\u062A\u0627\u0628");
        var res = await fetch("/api/admin/books?adminId=" + encodeURIComponent(adminId), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: t, description: "", filePath: up.filePath, fileName: bookFile.name, fileType: "application/pdf", sizeBytes: bookFile.size, grade: g, usage: "both" })
        });
        var d = await res.json();
        if (!res.ok) throw new Error(d.error || "\u0641\u0634\u0644 \u062D\u0641\u0638 \u0627\u0644\u0643\u062A\u0627\u0628 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629");
      } else {
        setStatusMsg("\u062C\u0627\u0631\u064A \u062D\u0641\u0638 \xAB" + t + "\xBB \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0628\u0627\u0644\u0644\u064A\u0646\u0643\u2026");
        var res2 = await fetch("/api/admin/books?adminId=" + encodeURIComponent(adminId), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: t, description: "", sourceUrl: bookUrl.trim(), grade: g, usage: "both" })
        });
        var d2 = await res2.json();
        if (!res2.ok) throw new Error(d2.error || "\u0641\u0634\u0644 \u062D\u0641\u0638 \u0627\u0644\u0643\u062A\u0627\u0628 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629");
      }
      toast.success("\u0627\u062A\u062D\u0641\u0638 \xAB" + t + "\xBB \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u2713 \u2014 \u0647\u064A\u0641\u0636\u0644 \u062B\u0627\u0628\u062A \u0641\u064A \u0642\u0627\u064A\u0645\u0629 \xAB\u0627\u0644\u0643\u062A\u0628 \u0627\u0644\u0645\u062D\u0641\u0648\u0638\u0629\xBB \u0647\u0646\u0627 \u0648\u0641\u064A \u062A\u0627\u0628 \xAB\u0627\u0644\u0643\u062A\u0628 \u0648\u0627\u0644\u0645\u0644\u0627\u0632\u0645\xBB \u2014 \u0648\u0643\u0644 \u0645\u0631\u0629 \u062A\u0641\u062A\u062D\u0647 \u0628\u0627\u0644\u0636\u063A\u0637 \u0639\u0644\u064A\u0647 \u0628\u0633 \u0648\u062A\u0637\u0644\u0639 \u0645\u0646\u0647 \u0648\u0627\u062C\u0628\u0627\u062A \u0648\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0632\u064A \u0645\u0627 \u0623\u0646\u062A \u0639\u0627\u064A\u0632", { duration: 1e4 });
      await loadSavedBooks();
      setShowSavedBooks(true);
    } catch (e) {
      toast.error("\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u062D\u0641\u0638 \u0627\u0644\u0643\u062A\u0627\u0628: " + String(e && e.message || e), { duration: 8e3 });
    }
    setStatusMsg("");
    setBookSaving(false);
  };
  var handleBookFile = async function(f) {
    setBookFile(f);
    bookDocRef.current = null;
    setBookNumPages(0);
    setBookPagesText("");
    if (!f) return;
    setBookPdfLoading(true);
    try {
      var opened = await openPdf(f);
      bookDocRef.current = opened.doc;
      setBookNumPages(opened.numPages);
      toast.success("\u0627\u062A\u0641\u062A\u062D \u0627\u0644\u0643\u062A\u0627\u0628 \u2014 \u0639\u062F\u062F \u0627\u0644\u0635\u0641\u062D\u0627\u062A: " + opened.numPages);
    } catch (e) {
      toast.error("\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u0641\u062A\u062D \u0645\u0644\u0641 \u0627\u0644\u0640 PDF: " + (e.message || ""));
    }
    setBookPdfLoading(false);
  };
  var openBookFromLink = async function() {
    var link = bookUrl.trim();
    if (!link || bookLinkLoading) return;
    if (!/^https?:\/\//i.test(link)) {
      toast.error("\u0627\u0644\u0631\u0627\u0628\u0637 \u0644\u0627\u0632\u0645 \u064A\u0628\u062F\u0623 \u0628\u0640 http \u0623\u0648 https");
      return;
    }
    if (bookFile) {
      toast.error("\u0641\u064A\u0647 \u0645\u0644\u0641 \u0645\u062D\u0644\u064A \u0645\u062E\u062A\u0627\u0631 \u2014 \u0627\u0644\u0645\u0644\u0641 \u0628\u064A\u0627\u062E\u062F \u0627\u0644\u0623\u0633\u0628\u0642\u064A\u0629. \u0627\u0645\u0633\u062D\u0647 \u0627\u0644\u0623\u0648\u0644 \u0644\u0648 \u0639\u0627\u064A\u0632 \u062A\u0641\u062A\u062D \u0627\u0644\u0631\u0627\u0628\u0637");
      return;
    }
    setBookLinkLoading(true);
    try {
      var res = await fetch("/api/books/proxy?url=" + encodeURIComponent(link), { cache: "no-store" });
      if (!res.ok) {
        var je = null;
        try {
          je = await res.json();
        } catch (e) {
        }
        throw new Error(je && je.error || "\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u062C\u064A\u0628 \u0627\u0644\u0645\u0644\u0641 \u0645\u0646 \u0627\u0644\u0631\u0627\u0628\u0637 (\u0643\u0648\u062F " + res.status + ") \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646 \u0627\u0644\u0631\u0627\u0628\u0637 \u0634\u063A\u0627\u0644 \u0648\u0645\u0628\u0627\u0634\u0631");
      }
      var blob = await res.blob();
      if (blob.size === 0) throw new Error("\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0644\u064A \u062C\u0627\u064A \u0645\u0646 \u0627\u0644\u0631\u0627\u0628\u0637 \u0641\u0627\u0636\u064A \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646 \u0627\u0644\u0631\u0627\u0628\u0637 \u0628\u064A\u0648\u0635\u0644 \u0644\u0644\u0645\u0644\u0641 \u0645\u0628\u0627\u0634\u0631\u0629");
      var file2 = new File([blob], "book-" + Date.now() + ".pdf", { type: "application/pdf" });
      setBookFile(file2);
      bookDocRef.current = null;
      setBookNumPages(0);
      setBookPagesText("");
      var opened = await openPdf(file2);
      bookDocRef.current = opened.doc;
      setBookNumPages(opened.numPages);
      setBookName("");
      setTitle(function(t) {
        return t || "\u0643\u062A\u0627\u0628 \u0645\u0646 \u0631\u0627\u0628\u0637";
      });
      toast.success("\u0627\u062A\u0641\u062A\u062D \u0627\u0644\u0643\u062A\u0627\u0628 \u0645\u0646 \u0627\u0644\u0631\u0627\u0628\u0637 \u2014 \u0639\u062F\u062F \u0627\u0644\u0635\u0641\u062D\u0627\u062A: " + opened.numPages + " \u2014 \u0627\u0643\u062A\u0628 \u0627\u0644\u0635\u0641\u062D\u0627\u062A \u0628\u0625\u064A\u062F\u0643 (\u0645\u0646 \u2014 \u0625\u0644\u0649) \u0648\u0627\u0636\u063A\u0637 \u0627\u0633\u062A\u062E\u0631\u0627\u062C");
    } catch (e) {
      toast.error("\u0627\u0644\u0631\u0627\u0628\u0637 \u0645\u0627 \u0627\u062A\u0646\u0641\u0630\u0634: " + (e && e.message ? e.message : "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629"));
    }
    setBookLinkLoading(false);
  };
  var loadSavedBooks = async function() {
    setSavedBooksLoading(true);
    try {
      var r = await fetch("/api/books", { cache: "no-store" });
      var j = await r.json();
      setSavedBooks(j.books || []);
    } catch (e) {
    }
    setSavedBooksLoading(false);
  };
  var deleteSavedBook = async function(b) {
    if (!adminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A");
      return;
    }
    if (!window.confirm("\u062D\u0630\u0641 \xAB" + (b.title || "") + "\xBB \u0646\u0647\u0627\u0626\u064A\u064B\u0627\u061F \u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0634 \u0647\u064A\u0634\u0648\u0641\u0647 \u062A\u0627\u0646\u064A.")) return;
    setBookDeleting(String(b.id || ""));
    try {
      var resD = await fetch("/api/admin/books?adminId=" + encodeURIComponent(adminId) + "&id=" + encodeURIComponent(b.id), { method: "DELETE" });
      var dD = await resD.json().catch(function() {
        return null;
      });
      if (!resD.ok) throw new Error(dD && dD.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0630\u0641");
      toast.success("\u0627\u062A\u062D\u0630\u0641 \xAB" + (b.title || "\u0627\u0644\u0643\u062A\u0627\u0628") + "\xBB \u0645\u0646 \u0627\u0644\u0645\u0643\u062A\u0628\u0629");
      if (previewBook && previewBook.id === b.id) setPreviewBook(null);
      await loadSavedBooks();
    } catch (e) {
      toast.error(e && e.message ? e.message : "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0630\u0641");
    }
    setBookDeleting("");
  };
  var bookPreviewSrc = function(b) {
    if (b && b.sourceUrl) return "/api/books/proxy?url=" + encodeURIComponent(b.sourceUrl);
    if (b && b.filePath) return b.filePath;
    return "";
  };
  var openSavedBook = async function(b) {
    if (bookPdfLoading) return;
    setBookPdfLoading(true);
    try {
      var blob = null;
      if (b.sourceUrl) {
        var res = await fetch("/api/books/proxy?url=" + encodeURIComponent(b.sourceUrl), { cache: "no-store" });
        if (!res.ok) {
          var je = null;
          try {
            je = await res.json();
          } catch (e) {
          }
          throw new Error(je && je.error || "\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u062C\u064A\u0628 \u0627\u0644\u0643\u062A\u0627\u0628 \u0645\u0646 \u0627\u0644\u0644\u064A\u0646\u0643 \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646 \u0627\u0644\u0644\u064A\u0646\u0643 \u0634\u063A\u0627\u0644");
        }
        blob = await res.blob();
      } else if (b.filePath) {
        var res2 = await fetch(b.filePath, { cache: "no-store" });
        if (!res2.ok) throw new Error("\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u062C\u064A\u0628 \u0645\u0644\u0641 \u0627\u0644\u0643\u062A\u0627\u0628");
        blob = await res2.blob();
      } else {
        throw new Error("\u0627\u0644\u0643\u062A\u0627\u0628 \u062F\u0647 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0644\u0641 \u0648\u0644\u0627 \u0644\u064A\u0646\u0643");
      }
      var file2 = new File([blob], (b.title || "book") + ".pdf", { type: "application/pdf" });
      setBookFile(file2);
      setBookName(b.title || "");
      var opened = await openPdf(file2);
      bookDocRef.current = opened.doc;
      setBookNumPages(opened.numPages);
      toast.success("\u0627\u062A\u0641\u062A\u062D \xAB" + (b.title || "\u0627\u0644\u0643\u062A\u0627\u0628") + "\xBB \u2014 " + opened.numPages + " \u0635\u0641\u062D\u0629 \u2014 \u0627\u0643\u062A\u0628 \u0627\u0644\u0635\u0641\u062D\u0627\u062A \u0628\u0625\u064A\u062F\u0643 (\u0645\u0646 \u2014 \u0625\u0644\u0649) \u0648\u0627\u0636\u063A\u0637 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0645\u0646 \u0627\u0644\u0635\u0641\u062D\u0627\u062A");
      setShowSavedBooks(false);
    } catch (e) {
      toast.error(e && e.message ? e.message : "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0641\u062A\u062D \u0627\u0644\u0643\u062A\u0627\u0628");
    }
    setBookPdfLoading(false);
  };
  var bookQuestionKey = function(q) {
    var txt = String(q && (q.question || q.q) || "").toLowerCase().replace(/\s+/g, " ").trim();
    var optsN = q && Array.isArray(q.options) ? q.options.filter(function(o) {
      return String(o == null ? "" : o).trim() !== "";
    }).length : 0;
    var figN = q && Array.isArray(q.optionFigures) ? q.optionFigures.filter(function(o) {
      return !!o;
    }).length : 0;
    var pg = Number(q && q.sourcePage) || 0;
    return "p" + pg + "|o" + optsN + "|" + figN + "|" + txt.replace(/[^\u0600-\u06FFa-z0-9]/g, "");
  };
  const optionFigureInputRefs = useRef({});
  var handleFigureAttach = async function(qi, f) {
    if (!f) return;
    try {
      var up = await chunkedUpload(f, "exam-figures");
      if (!up || !up.filePath || !/^\/api\/files\//.test(up.filePath)) throw new Error("\u0641\u0634\u0644 \u0631\u0641\u0639 \u0627\u0644\u0631\u0633\u0645\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
      setExtractedQuestions(function(prev) {
        return prev.map(function(q, i) {
          if (i !== qi) return q;
          return Object.assign({}, q, { figure: Object.assign({}, q.figure, { url: up.filePath }) });
        });
      });
      toast.success("\u062A\u0645 \u0631\u0641\u0639 \u0627\u0644\u0631\u0633\u0645\u0629 \u2014 \u0647\u062A\u0638\u0647\u0631 \u0644\u0644\u0637\u0627\u0644\u0628 \u0632\u064A \u0627\u0644\u0645\u0644\u0641");
    } catch (e) {
      toast.error(e.message || "\u062E\u0637\u0623 \u0641\u064A \u0631\u0641\u0639 \u0627\u0644\u0631\u0633\u0645\u0629");
    }
  };
  var removeFigure = function(qi) {
    setExtractedQuestions(function(prev) {
      return prev.map(function(q, i) {
        return i === qi ? Object.assign({}, q, { figure: null }) : q;
      });
    });
  };
  var handleOptionFigureAttach = async function(qi, oi, f) {
    if (!f) return;
    try {
      var up = await chunkedUpload(f, "exam-figures");
      if (!up || !up.filePath || !/^\/api\/files\//.test(up.filePath)) throw new Error("\u0641\u0634\u0644 \u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
      var savedPath = up.filePath;
      setExtractedQuestions(function(prev) {
        return prev.map(function(q, i) {
          if (i !== qi) return q;
          var arr = Array.isArray(q.optionFigures) ? q.optionFigures.slice() : [];
          while (arr.length <= oi) arr.push(null);
          arr[oi] = { url: savedPath };
          return Object.assign({}, q, { optionFigures: arr });
        });
      });
      toast.success("\u062A\u0645 \u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631");
    } catch (e) {
      toast.error(e.message || "\u062E\u0637\u0623 \u0641\u064A \u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631");
    }
  };
  var removeOptionFigure = function(qi, oi) {
    setExtractedQuestions(function(prev) {
      return prev.map(function(q, i) {
        if (i !== qi) return q;
        var arr = Array.isArray(q.optionFigures) ? q.optionFigures.slice() : [];
        while (arr.length <= oi) arr.push(null);
        arr[oi] = null;
        return Object.assign({}, q, { optionFigures: arr });
      });
    });
  };
  var handleExtractBook = async function() {
    if (!canExtractBook || extracting) return;
    var doc = bookDocRef.current;
    if (!doc) {
      toast.error("\u0627\u0641\u062A\u062D \u0645\u0644\u0641 \u0627\u0644\u0643\u062A\u0627\u0628 \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    if (bookPagesFile.length === 0) {
      toast.error("\u0627\u0643\u062A\u0628 \u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u0635\u0641\u062D\u0627\u062A \u0627\u0644\u0623\u0648\u0644 \u2014 \u0645\u062B\u0627\u0644: 7\u060C 9\u060C 12-15");
      return;
    }
    var useBook = bookNumbering === "book";
    var pagesList = bookPagesFile.slice();
    var labelsList = bookPagesBook.slice();
    var total = pagesList.length;
    var CHUNK = 5;
    var chunks = Math.ceil(total / CHUNK);
    setExtracting(true);
    try {
      var collected = [];
      var seenKeys = {};
      var skippedChunks = 0;
      var bookRescuePages = [];
      for (var c = 0; c < chunks; c++) {
        var batch = pagesList.slice(c * CHUNK, c * CHUNK + CHUNK);
        var batchLabels = labelsList.slice(c * CHUNK, c * CHUNK + CHUNK);
        var lbl = useBook ? "\u0635\u0641\u062D\u0627\u062A \u0627\u0644\u0643\u062A\u0627\u0628 " + batchLabels.join("\u060C ") + " (\u0645\u0644\u0641 " + batch.join("\u060C ") + ")" : "\u062C\u0627\u0631\u064A \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0635\u0641\u062D\u0627\u062A " + batch.join("\u060C ");
        setStatusMsg(lbl + "\u2026 (" + (c + 1) + "/" + chunks + ")");
        var pages = [];
        for (var pi = 0; pi < batch.length; pi++) {
          var img = await renderPageToJpeg(doc, batch[pi], 1400, 0.72);
          pages.push({ n: batchLabels[pi], image: img });
          if (bookRescuePages.length < 60) bookRescuePages.push({ n: batchLabels[pi], base64: img });
        }
        var extractedChunk = null;
        for (var attempt = 0; attempt < 2 && !extractedChunk; attempt++) {
          try {
            var ctrlB = new AbortController();
            var tmrB = setTimeout(function() {
              ctrlB.abort();
            }, 3e5);
            var resB = await fetch("/api/ai-extract-pages", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ pages, mode: "all", bookTitle: bookName.trim() }),
              signal: ctrlB.signal
            });
            clearTimeout(tmrB);
            var dataB = await resB.json();
            if (resB.ok && dataB.extracted) extractedChunk = dataB.extracted;
            var fxB = dataB && dataB.extracted && dataB.extracted.stats && dataB.extracted.stats.figuresFixed;
            if (fxB > 0) toast.success("\u0627\u062A\u0623\u0643\u062F\u062A \u0623\u0631\u0642\u0627\u0645 " + fxB + " \u0631\u0633\u0645\u0629 \u0645\u0646 \u0627\u0644\u0631\u0633\u0645\u0629 \u0646\u0641\u0633\u0647\u0627 \u2713");
          } catch (eB) {
            if (eB && eB.name === "AbortError") throw eB;
          }
          if (!extractedChunk && attempt === 0) await new Promise(function(r) {
            setTimeout(r, 1200);
          });
        }
        if (!extractedChunk) {
          skippedChunks++;
          continue;
        }
        var qs = extractedChunk.questions || [];
        for (var qi = 0; qi < qs.length; qi++) {
          var key = bookQuestionKey(qs[qi]);
          if (key && seenKeys[key]) continue;
          if (key) seenKeys[key] = true;
          collected.push(qs[qi]);
        }
      }
      if (bookMode === "top" && collected.length > bookCount) {
        setStatusMsg("\u062C\u0627\u0631\u064A \u0627\u062E\u062A\u064A\u0627\u0631 \u0623\u0647\u0645 " + bookCount + " \u0633\u0624\u0627\u0644\u2026");
        var picked = null;
        try {
          var ctrlS = new AbortController();
          var tmrS = setTimeout(function() {
            ctrlS.abort();
          }, 3e5);
          var resS = await fetch("/api/ai-extract-pages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ selectTop: { questions: collected, count: bookCount } }),
            signal: ctrlS.signal
          });
          clearTimeout(tmrS);
          var dataS = await resS.json();
          if (resS.ok && dataS.extracted && Array.isArray(dataS.extracted.questions) && dataS.extracted.questions.length > 0) picked = dataS.extracted.questions;
        } catch (eS) {
          if (eS && eS.name === "AbortError") throw eS;
        }
        collected = picked || collected.slice(0, bookCount);
      }
      if (collected.length === 0) {
        toast.error("\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u0633\u062A\u062E\u0631\u062C \u0623\u0633\u0626\u0644\u0629 \u0645\u0646 \u0627\u0644\u0635\u0641\u062D\u0627\u062A \u062F\u064A \u2014 \u062C\u0631\u0628 \u0635\u0641\u062D\u0627\u062A \u062A\u0627\u0646\u064A\u0629 \u0623\u0648 \u062A\u0623\u0643\u062F \u0625\u0646 \u0627\u0644\u0635\u0641\u062D\u0627\u062A \u0641\u064A\u0647\u0627 \u0623\u0633\u0626\u0644\u0629 \u0645\u0637\u0628\u0648\u0639\u0629 \u0648\u0627\u0636\u062D\u0629");
        setStatusMsg("");
        setExtracting(false);
        return;
      }
      if (!title.trim() && !appendingFile) setTitle(bookName.trim() || "\u0643\u062A\u0627\u0628 \u2014 \u0635\u0641\u062D\u0627\u062A " + labelsList.join("\u060C "));
      setStatusMsg("");
      await finishExtraction(collected, { doc, pages: bookRescuePages });
      var okMsg = (appendingFile ? "\u062A\u0645\u062A \u0625\u0636\u0627\u0641\u0629 " : "\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C ") + collected.length + (appendingFile ? " \u0633\u0624\u0627\u0644 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062C\u062F\u064A\u062F!" : " \u0633\u0624\u0627\u0644 \u0645\u0646 " + total + " \u0635\u0641\u062D\u0629 \u0645\u0646 \u0627\u0644\u0643\u062A\u0627\u0628!");
      if (skippedChunks > 0) okMsg += " (\u0641\u0634\u0644\u062A " + skippedChunks + " \u062F\u0641\u0639\u0629 \u0635\u0641\u062D\u0627\u062A \u2014 \u062C\u0631\u0628 \u0635\u0641\u062D\u0627\u062A\u0647\u0627 \u062A\u0627\u0646\u064A)";
      toast.success(okMsg);
    } catch (err) {
      if (err && err.name === "AbortError") {
        toast.error("\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C - \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649");
      } else {
        toast.error("\u062E\u0637\u0623: " + (err.message || ""));
      }
      setStatusMsg("");
    }
    setExtracting(false);
  };
  var renderStep1 = function() {
    return <div className="space-y-4">
        <div className="text-center py-4">
          <Sparkles className="h-10 w-10 text-purple-500 mx-auto mb-3" />
          <h3 className="text-lg font-bold">استخراج الذكاء الاصطناعي</h3>
          <p className="text-sm text-muted-foreground mt-1">ارفع ملف أو استخرج من فيديو يوتيوب واحفظ الأسئلة مباشرة</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={function() {
      setExtractType("exam");
    }} className={"p-4 rounded-xl border-2 text-center transition-all " + (extractType === "exam" ? "border-primary bg-primary/5 shadow-md" : "border-muted hover:border-primary/30")}>
            <FileText className={"h-8 w-8 mx-auto mb-2 " + (extractType === "exam" ? "text-primary" : "text-muted-foreground")} />
            <p className={"font-bold text-sm " + (extractType === "exam" ? "text-primary" : "")}>امتحان</p>
            <p className="text-[10px] text-muted-foreground mt-1">Exam</p>
          </button>
          <button type="button" onClick={function() {
      setExtractType("homework");
    }} className={"p-4 rounded-xl border-2 text-center transition-all " + (extractType === "homework" ? "border-primary bg-primary/5 shadow-md" : "border-muted hover:border-primary/30")}>
            <ClipboardList className={"h-8 w-8 mx-auto mb-2 " + (extractType === "homework" ? "text-primary" : "text-muted-foreground")} />
            <p className={"font-bold text-sm " + (extractType === "homework" ? "text-primary" : "")}>واجب</p>
            <p className="text-[10px] text-muted-foreground mt-1">Homework</p>
          </button>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">الصف الدراسي *</Label>
          <select value={grade} onChange={function(e) {
      setGrade(e.target.value);
    }} className="w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm">
            <option value="">اختر الصف</option>
            {gradesList.map(function(g) {
      return <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>;
    })}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">العنوان *</Label>
          <Input value={title} onChange={function(e) {
      setTitle(e.target.value);
    }} placeholder={extractType === "exam" ? "\u0645\u062B\u0627\u0644: \u0627\u0645\u062A\u062D\u0627\u0646 \u0627\u0644\u0628\u0627\u0628 \u0627\u0644\u0627\u0648\u0644" : "\u0645\u062B\u0627\u0644: \u0648\u0627\u062C\u0628 \u0627\u0644\u0643\u0633\u0648\u0631 \u0627\u0644\u0627\u0633\u0628\u0648\u0639\u064A"} />
        </div>
        <Button className="w-full" onClick={function() {
      if (canProceedStep1) setStep(2);
    }} disabled={!canProceedStep1}>التالي - اختيار المصدر</Button>
      </div>;
  };
  var renderStep2 = function() {
    return <div className="space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <button type="button" onClick={function() {
      setStep(1);
    }} className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"><X className="h-4 w-4" /> رجوع</button>
          <div className="flex items-center gap-2 flex-1">
            <Badge variant="outline" className={"text-xs " + (extractType === "exam" ? "border-blue-500/50 text-blue-600" : "border-emerald-500/50 text-emerald-600")}>{extractType === "exam" ? "\u0627\u0645\u062A\u062D\u0627\u0646" : "\u0648\u0627\u062C\u0628"}</Badge>
            <span className="text-sm font-medium truncate">{title}</span>
            <Badge variant="secondary" className="text-xs">{grade}</Badge>
          </div>
        </div>

        {
      /* (2026-و40-w) بانر وضع الإضافة: بنستخرج من ملف تاني والأسئلة هتتنضاف تحت الحالية */
    }
        {appendingFile && <div className="p-2.5 rounded-lg border border-dashed border-primary/40 bg-primary/5 text-[11px] font-semibold text-primary">
            ➕ بنضيف ملف تاني — الأسئلة الحالية ({extractedQuestions.length}) محفوظة، والجديدة هتتنزّل تحتها في آخر القايمة
          </div>}
        <div className="flex gap-2 p-1 rounded-lg bg-muted">
          <button type="button" onClick={function() {
      setInputMode("file");
    }} className={"flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-sm font-medium transition-all " + (inputMode === "file" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>
            <Upload className="h-4 w-4" /> رفع ملف
          </button>
          <button type="button" onClick={function() {
      setInputMode("youtube");
    }} className={"flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-sm font-medium transition-all " + (inputMode === "youtube" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>
            <PlayCircle className="h-4 w-4" /> فيديو
          </button>
          {
      /* (2026-و106) وضع «من درس» — استخراج على الدرس من كل فيديوهاته */
    }
          <button type="button" onClick={function() {
      setInputMode("lesson");
      if (lessonGroups.length === 0) loadLessonGroups();
    }} className={"flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-sm font-medium transition-all " + (inputMode === "lesson" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>
            <MonitorPlay className="h-4 w-4" /> من درس
          </button>
          {
      /* (2026-و40) وضع الكتاب — صفحات محددة من كتاب كبير */
    }
          <button type="button" onClick={function() {
      setInputMode("book");
      if (savedBooks.length === 0 && !savedBooksLoading) loadSavedBooks();
    }} className={"flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-sm font-medium transition-all " + (inputMode === "book" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>
            <BookOpen className="h-4 w-4" /> كتاب
          </button>
        </div>

        {
      /* (ز43) تنظيف رموز الاستخراج — حرف الـ N وبقايا escapes + تفكيك الاختيارات المدموجة */
    }
        <button
      type="button"
      onClick={runCleanupGarbage}
      disabled={cleanupBusy}
      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-medium hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors disabled:opacity-60"
    >
          {cleanupBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>🧹</span>}
          {cleanupBusy ? "\u0628\u064A\u064A\u0646\u0636\u0641\u2026" : "\u{1F9F9} \u062A\u0646\u0638\u064A\u0641 \u0631\u0645\u0648\u0632 \u0627\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C \u2014 \u062D\u0631\u0641 \u0627\u0644\u0640 N \u0648\u0627\u0644\u0631\u0645\u0648\u0632 \u0627\u0644\u063A\u0631\u064A\u0628\u0629 + \u062A\u0641\u0643\u064A\u0643 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A \u0627\u0644\u0645\u062F\u0645\u0648\u062C\u0629 (\u0636\u063A\u0637\u0629 \u0648\u0627\u062D\u062F\u0629 \u0639\u0644\u0649 \u0643\u0644 \u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A \u0648\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A)"}
        </button>

        {
      /* (ز29) إصلاح شامل — أسئلة قديمة اتحفظت ورسماتها ناقصة عند الطلاب */
    }
        <button
      type="button"
      onClick={runBackfill}
      disabled={backfillBusy}
      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-medium hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors disabled:opacity-60"
    >
          {backfillBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wrench className="h-4 w-4" />}
          {backfillBusy ? "\u062C\u0627\u0631\u064A \u0641\u062D\u0635 \u0648\u0625\u0635\u0644\u0627\u062D \u0631\u0633\u0645\u0627\u062A \u0643\u0644 \u0627\u0644\u0623\u0633\u0626\u0644\u0629..." : "\u{1F6E0} \u0631\u0633\u0645\u0629 \u0645\u0634 \u0638\u0627\u0647\u0631\u0629 \u0639\u0646\u062F \u0627\u0644\u0637\u0627\u0644\u0628\u061F \u062F\u0648\u0633 \u0647\u0646\u0627 \u2014 \u0625\u0635\u0644\u0627\u062D \u0634\u0627\u0645\u0644 \u0644\u0643\u0644 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629"}
        </button>

        {inputMode === "file" ? <div className="space-y-4">
            {
      /* (ز33 — طلب المستر: «أنا عاوز أسئلة بس عادي سواء بالاجابة أو مش
        بالاجابة هو بيحل» — ملف واحد بس، من غير ملف إجابات منفصل —
        نفس أسلوب المنصات الحديثة) */
    }
            <div className="p-4 rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 space-y-3">
              <div className="text-center">
                <Upload className="h-8 w-8 text-primary mx-auto mb-2" />
                <p className="text-sm font-bold">ارفع ملف الأسئلة — ملف واحد بس</p>
                <p className="text-[11px] text-muted-foreground leading-relaxed mt-1">PDF أو صورة أو Word — سواء الإجابات مكتوبة جواه أو لأ:
                  <span className="font-bold text-primary"> لو مكتوبة الـ AI هيقراها، ولو مش مكتوبة هَيحل كل سؤال بنفسه</span> — مش محتاج ملف إجابات منفصل خالص</p>
              </div>
              <div className="flex items-center gap-2">
                <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,image/*" className="hidden" onChange={function(e) {
      setFile(e.target.files?.[0] || null);
      setFileUrl("");
    }} />
                <Button type="button" variant="outline" onClick={function() {
      fileRef.current?.click();
    }} className="flex-1"><Upload className="h-4 w-4 ml-2" />{file ? file.name : "\u0627\u062E\u062A\u0631 \u0645\u0644\u0641 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0645\u0646 \u0627\u0644\u062C\u0647\u0627\u0632"}</Button>
              </div>
              {file && <p className="text-xs text-muted-foreground text-center">{(file.size / 1024 / 1024).toFixed(1)} MB</p>}
              <div className="flex items-center gap-3"><div className="flex-grow h-px bg-border" /><span className="text-[11px] text-muted-foreground">أو</span><div className="flex-grow h-px bg-border" /></div>
              <div className="space-y-1.5">
                <Label className="text-xs">أو لصق رابط الملف (جوجل درايف أو أي رابط)</Label>
                <Input placeholder="https://drive.google.com/file/d/… أو أي رابط مباشر" value={fileUrl} onChange={function(e) {
      setFileUrl(e.target.value);
      if (e.target.value.trim()) {
        setFile(null);
      }
    }} dir="ltr" />
                <p className="text-[10px] text-muted-foreground">لينكات الدرايف بتتفتح لوحدها — بس اتأكد إن مشاركة الملف على «أي شخص لديه الرابط»</p>
              </div>
            </div>
          </div> : inputMode === "youtube" ? <div className="p-4 rounded-xl border-2 border-dashed border-red-300 bg-red-50 dark:bg-red-950/20 space-y-3">
            <div className="text-center">
              <PlayCircle className="h-8 w-8 text-red-500 mx-auto mb-2" />
              <p className="text-sm font-medium">استخراج من فيديو — أي لينك</p>
              <p className="text-[10px] text-muted-foreground">أي لينك فيديو من أي موقع — المنصة بتقرا محتوى الفيديو وتستخرج الأسئلة منه</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">رابط الفيديو *</Label>
              <Input placeholder="https://youtube.com/watch?v=… أو https://archive.org/download/…" value={youtubeUrl} onChange={function(e) {
      setYoutubeUrl(e.target.value);
    }} dir="ltr" />
            </div>
            {getYtId(youtubeUrl) && <div className="relative w-full aspect-video rounded-lg overflow-hidden border">
                <Image src={"https://img.youtube.com/vi/" + getYtId(youtubeUrl) + "/mqdefault.jpg"} alt="YouTube thumbnail" fill className="object-cover" sizes="400px" unoptimized />
                <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                  <PlayCircle className="h-12 w-12 text-white/80" />
                </div>
              </div>}
            <div className="space-y-1.5">
              <Label className="text-xs">عدد الأسئلة المطلوبة</Label>
              <div className="flex items-center gap-3">
                <input type="range" min={3} max={30} value={numQuestions} onChange={function(e) {
      setNumQuestions(parseInt(e.target.value));
    }} className="flex-1" />
                <span className="text-sm font-bold text-primary w-8 text-center">{numQuestions}</span>
              </div>
            </div>
          </div> : inputMode === "lesson" ? (
      /* ===== (2026-و106) وضع «من درس» — استخراج على الدرس من كل فيديوهاته ===== */
      <div className="p-4 rounded-xl border-2 border-dashed border-violet-300 bg-violet-50 dark:bg-violet-950/20 space-y-3">
            <div className="text-center">
              <MonitorPlay className="h-8 w-8 text-violet-500 mx-auto mb-2" />
              <p className="text-sm font-medium">استخراج من الدرس كامل — كل فيديوهاته</p>
              <p className="text-[10px] text-muted-foreground">اختار الدرس (متعدد الفيديوهات أو فردي) — المنصة تجمع محتوى كل فيديوهات الدرس وتستخرج أسئلة على الدرس كله</p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs">الدرس *</Label>
                <button type="button" onClick={loadLessonGroups} className="text-[10px] text-violet-600 dark:text-violet-400 font-bold hover:underline">تحديث القايمة</button>
              </div>
              <select value={lessonId} onChange={function(e) {
        setLessonId(e.target.value);
      }} className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                <option value="">{lessonLoading ? "\u062C\u0627\u0631\u064A \u0627\u0644\u062A\u062D\u0645\u064A\u0644..." : "\u0627\u062E\u062A\u0631 \u0627\u0644\u062F\u0631\u0633"}</option>
                {lessonGroups.map(function(g) {
        return <option key={g.key} value={g.key}>{g.title} ({g.count} فيديو — {g.grade})</option>;
      })}
              </select>
              {lessonGroups.length === 0 && !lessonLoading && <p className="text-[10px] text-muted-foreground">مفيش دروس لسه — ضيف فيديوهات من تاب «الفيديوهات» الأول</p>}
            </div>
            {lessonId && (function() {
        var sel = lessonGroups.filter(function(g) {
          return g.key === lessonId;
        })[0];
        if (!sel) return null;
        return <div className="rounded-lg border border-violet-300/60 bg-white/60 dark:bg-transparent p-3">
                  <p className="text-xs font-bold text-violet-700 dark:text-violet-300 mb-1.5">فيديوهات الدرس ({sel.parts.length}):</p>
                  <div className="space-y-1 max-h-36 overflow-y-auto custom-scrollbar">
                    {sel.parts.map(function(p, pi) {
          var isYt = !!getYtId(p.url || "");
          return <div key={p.id} className="flex items-center gap-2 text-[11px]">
                          <span className="font-bold text-violet-500 w-5 shrink-0">{pi + 1}.</span>
                          <span className="truncate flex-1">{p.title}</span>
                          <Badge variant="outline" className="text-[9px] shrink-0">{isYt ? "\u064A\u0648\u062A\u064A\u0648\u0628" : String(p.url || p.filePath || "").match(/\.(mp4|webm|m3u8|mov)/i) ? "\u0644\u064A\u0646\u0643 \u0645\u0628\u0627\u0634\u0631 \u2713" : "\u0645\u0644\u0641/\u0644\u064A\u0646\u0643"}</Badge>
                        </div>;
        })}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-2">لينكات اليوتيوب بتنضم بالاسم، ولينكات الفيديو المباشرة والمرفوعة بتقرا محتوياتها أوتوماتيك — والكل يروح للذكاء الاصطناعي في طلب واحد</p>
                </div>;
      })()}
            <div className="space-y-1.5">
              <Label className="text-xs">عدد الاسئلة المطلوبة</Label>
              <div className="flex items-center gap-3">
                <input type="range" min={3} max={30} value={numQuestions} onChange={function(e) {
        setNumQuestions(parseInt(e.target.value));
      }} className="flex-1" />
                <span className="text-sm font-bold text-primary w-8 text-center">{numQuestions}</span>
              </div>
            </div>
          </div>
    ) : (
      /* ===== (2026-و40) وضع الكتاب — صفحات محددة من كتاب PDF كبير ===== */
      <div className="p-4 rounded-xl border-2 border-dashed border-sky-400/40 bg-sky-50 dark:bg-sky-950/20 space-y-3">
            <div className="text-center">
              <BookOpen className="h-8 w-8 text-sky-500 mx-auto mb-2" />
              <p className="text-sm font-medium">📚 كتاب — صفحات محددة</p>
              <p className="text-[10px] text-muted-foreground">افتح كتاب PDF كبير وحدد الصفحات — المنصة تقراها صفحة صفحة وتستخرج الأسئلة بترتيب الكتاب</p>
            </div>
            <div className="flex items-center gap-2">
              <input ref={bookFileRef} type="file" accept=".pdf" className="hidden" onChange={function(e) {
        handleBookFile(e.target.files?.[0] || null);
      }} />
              <Button type="button" variant="outline" onClick={function() {
        bookFileRef.current?.click();
      }} className="flex-1 border-sky-400/40 text-sky-700 dark:text-sky-400">
                {bookPdfLoading ? <Loader2 className="h-4 w-4 ml-2 animate-spin" /> : <BookOpen className="h-4 w-4 ml-2" />}
                {bookFile ? bookFile.name : "\u0627\u062E\u062A\u0631 \u0645\u0644\u0641 \u0627\u0644\u0643\u062A\u0627\u0628 (PDF)"}
              </Button>
              {
        /* (و117) زرار «احفظ في المكتبة» — يظهر أول ما الكتاب يفتح (ملف) —
           طلب المستر: «زي Math Genius أدوس أحفظ في المكتبة» */
      }
              {bookFile && <Button type="button" variant="outline" onClick={saveBookToLibrary} disabled={bookSaving} title="حفظ الكتاب في المكتبة — هيفضل ثابت هنا وفي تاب الكتب والملازم، وكل مرة تفتحه بالضغط عليه بس" className="border-emerald-400/50 text-emerald-700 dark:text-emerald-400 shrink-0">
                  {bookSaving ? <Loader2 className="h-4 w-4 ml-1 animate-spin" /> : <Save className="h-4 w-4 ml-1" />}
                  احفظ في المكتبة
                </Button>}
            </div>
            {
        /* (و45 بطلب المستر) الاستخراج بملف أو لينك — في وضع الكتاب كمان:
          لو الكتاب على لينك (Drive أو أي موقع) حط اللينك وهيتحمل من خلال
          بروكسي المنصة (بيحل CORS) ويفتح زي الملف بالظبط — الملف لو متحط
          بياخد الأسبقية. الملف الصغير الأسرع، واللينك أحسن للكتب الكبيرة */
      }
            <div className="space-y-1.5">
              <div className="flex items-center gap-3"><div className="flex-grow h-px bg-sky-200" /><span className="text-[11px] text-muted-foreground">أو ضع رابط PDF</span><div className="flex-grow h-px bg-sky-200" /></div>
              <div className="flex items-center gap-2">
                <Input placeholder="https://drive.google.com/… أو https://example.com/book.pdf" value={bookUrl} onChange={function(e) {
        setBookUrl(e.target.value);
      }} dir="ltr" className="flex-1" />
                <Button type="button" variant="outline" onClick={openBookFromLink} disabled={bookLinkLoading || !bookUrl.trim()} className="border-sky-400/40 text-sky-700 dark:text-sky-400 shrink-0">
                  {bookLinkLoading ? <Loader2 className="h-4 w-4 ml-2 animate-spin" /> : <LinkIcon className="h-4 w-4 ml-2" />}
                  افتح الرابط
                </Button>
              </div>
              {
        /* (و117) زرار «احفظ في المكتبة» بلصق اللينك — طلب المستر الحرفي:
           «لما أحط اللينك أول ما أدوس يكون في زرار صغير أدوس أحفظ في المكتبة»
           — بيتحفظ باللينك نفسه من غير رفع — مثالي لكتب درايف الكبيرة */
      }
              {bookUrl.trim() && <Button type="button" variant="outline" onClick={saveBookToLibrary} disabled={bookSaving} title="حفظ الكتاب بالمكتبة باللينك — من غير رفع — هيفضل ثابت في الكتب المحفوظة وكل مرة تفتحه بالضغط عليه بس" className="w-full border-emerald-400/50 text-emerald-700 dark:text-emerald-400">
                  {bookSaving ? <Loader2 className="h-4 w-4 ml-2 animate-spin" /> : <Save className="h-4 w-4 ml-2" />}
                  احفظ في المكتبة
                </Button>}
              <p className="text-[10px] text-muted-foreground">لو حطيت ملف ورابط، الملف هو اللي هيفتح. اللينك بيتحمل عن طريق المنصة (حماية + بلا مشاكل CORS) — مستحسن للكتب الكبيرة على Drive</p>
            </div>
            {
        /* (2026-و44 + و107) الكتب المحفوظة — تدفق مرتب بطلب المستر:
          ١ اختار المرحلة → ٢ كتب المرحلة بتظهر — دوس على الكتاب يفتح → ٣ حدد الصفحات */
      }
            <div className="space-y-1.5">
              {
        /* (و107) ١ — اختيار المرحلة الأول: أول ما تختار كتب المرحلة بتظهر على طول */
      }
              <div className="space-y-1">
                <Label className="text-xs font-bold text-sky-700 dark:text-sky-300">١) اختار مرحلة الكتاب</Label>
                <select value={bookGradeFilter} onChange={function(e) {
        setBookGradeFilter(e.target.value);
        if (e.target.value && savedBooks.length === 0 && !savedBooksLoading) loadSavedBooks();
        if (e.target.value) setShowSavedBooks(true);
      }} className="w-full h-9 rounded-md border border-sky-300/60 bg-transparent px-3 text-sm">
                  <option value="">كل الكتب — أو اختار مرحلة تتصفي بيها</option>
                  {gradesList.map(function(g) {
        return <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>;
      })}
                </select>
              </div>
              <button type="button" onClick={function() {
        var next = !showSavedBooks;
        setShowSavedBooks(next);
        if (next && savedBooks.length === 0 && !savedBooksLoading) loadSavedBooks();
      }} className="w-full flex items-center justify-between rounded-md border border-sky-300/60 bg-white/70 dark:bg-transparent px-3 py-2 text-sm font-bold text-sky-700 dark:text-sky-300 hover:bg-sky-100/60 dark:hover:bg-sky-900/30 transition-colors cursor-pointer">
                <span>٢) الكتب المحفوظة {bookGradeFilter ? filteredSavedBooks.length + " \u0645\u0646 " + savedBooks.length + " \u2014 " + bookGradeFilter : savedBooks.length > 0 ? "(" + savedBooks.length + ")" : ""} — دوس على الكتاب يفتح على طول</span>
                <ChevronDown className={"h-4 w-4 transition-transform" + (showSavedBooks ? " rotate-180" : "")} />
              </button>
              {showSavedBooks && <div className="max-h-60 overflow-y-auto custom-scrollbar rounded-md border border-border">
                  {savedBooksLoading ? <div className="flex items-center justify-center py-4"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div> : filteredSavedBooks.length === 0 ? <p className="text-xs text-muted-foreground text-center py-4 px-3">{bookGradeFilter ? "\u0645\u0641\u064A\u0634 \u0643\u062A\u0628 \u0645\u062D\u0641\u0648\u0638\u0629 \u0644\u0644\u0645\u0631\u062D\u0644\u0629 \u062F\u064A \u2014 \u063A\u064A\u0631 \u0627\u0644\u0641\u0644\u062A\u0631 \u0623\u0648 \u0636\u064A\u0641 \u0643\u062A\u0628 \u0645\u0646 \u062A\u0627\u0628 \xAB\u0627\u0644\u0643\u062A\u0628 \u0648\u0627\u0644\u0645\u0644\u0627\u0632\u0645\xBB" : "\u0645\u0641\u064A\u0634 \u0643\u062A\u0628 \u0645\u062D\u0641\u0648\u0638\u0629 \u2014 \u0636\u064A\u0641 \u0627\u0644\u0643\u062A\u0628 \u0645\u0646 \u062A\u0627\u0628 \xAB\u0627\u0644\u0643\u062A\u0628 \u0648\u0627\u0644\u0645\u0644\u0627\u0632\u0645\xBB \u0628\u0627\u0644\u0645\u0644\u0641 \u0623\u0648 \u0628\u0627\u0644\u0644\u064A\u0646\u0643 \u0648\u0647\u062A\u0644\u0627\u0642\u064A\u0647\u0627 \u0647\u0646\u0627 \u062B\u0627\u0628\u062A\u0629"}</p> : filteredSavedBooks.map(function(b) {
        var srcLabel = b.sourceUrl ? "\u{1F517} \u0644\u064A\u0646\u0643 \u062E\u0627\u0631\u062C\u064A" : b.filePath ? "\u{1F4C4} \u0645\u0644\u0641 \u0645\u062D\u0641\u0648\u0638" : "";
        return <div key={b.id} className="flex items-center gap-1 border-b border-border/50 last:border-0 hover:bg-muted/60 transition-colors">
                        {
          /* الضغط على الكتاب نفسه = فتحه كمصدر للاستخراج */
        }
                        <button type="button" onClick={function() {
          openSavedBook(b);
        }} className="flex-1 min-w-0 text-right px-3 py-2 cursor-pointer">
                          <p className="text-xs font-bold truncate">📕 {b.title}</p>
                          <p className="text-[10px] text-muted-foreground">{srcLabel}{b.grade ? " \u2014 " + b.grade : ""}</p>
                        </button>
                        <div className="flex items-center gap-0.5 pl-1 pr-2 shrink-0">
                          {
          /* (و120) 👁 معاينة الكتاب — «أشوفه» من غير ما يتغير مصدر الاستخراج */
        }
                          {bookPreviewSrc(b) && <button type="button" onClick={function() {
          setPreviewBook(b);
        }} title="معاينة الكتاب (اقراه من غير ما تغير المصدر)" className="h-7 w-7 rounded-md flex items-center justify-center text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 transition-colors cursor-pointer" aria-label="معاينة">
                              👁
                            </button>}
                          {
          /* (و120) 🗑 حذف الكتاب نهائيًا من المكتبة */
        }
                          <button type="button" onClick={function() {
          deleteSavedBook(b);
        }} title="حذف الكتاب نهائيًا" disabled={bookDeleting === String(b.id || "")} className="h-7 w-7 rounded-md flex items-center justify-center text-destructive hover:bg-destructive/10 transition-colors cursor-pointer disabled:opacity-40" aria-label="حذف">
                            {bookDeleting === String(b.id || "") ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "\u{1F5D1}"}
                          </button>
                        </div>
                      </div>;
      })}
                </div>}
            </div>
            {bookFile && <p className="text-xs text-muted-foreground text-center">{(bookFile.size / 1024 / 1024).toFixed(1)} MB</p>}
            {bookNumPages > 0 && <p className="text-xs text-center font-medium text-sky-600 dark:text-sky-400">عدد صفحات الملف: {bookNumPages}</p>}
            {
        /* (2026-س1) ترقيم الصفحات — سؤال المستر: الغلاف يتعد ولا يتشال؟
          الاتنين مدعومين: بترقيم الملف (الغلاف = 1) أو بترقيم الكتاب المطبوع */
      }
            {bookNumPages > 0 && <div className="space-y-2 p-3 rounded-lg border border-sky-300/60 bg-white/70 dark:bg-transparent">
                <p className="text-xs font-bold text-sky-700 dark:text-sky-300">ترقيم الصفحات — بتعد إزاي؟</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button type="button" onClick={function() {
        setBookNumbering("file");
      }} className={"text-right p-2.5 rounded-lg border-2 transition-all " + (bookNumbering === "file" ? "border-sky-500 bg-sky-500/10" : "border-border hover:border-sky-300")}>
                    <p className="text-xs font-bold">🔢 بترقيم الملف</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">الغلاف هو صفحة 1 — الصفحات زي ما هي في الملف</p>
                  </button>
                  <button type="button" onClick={function() {
        setBookNumbering("book");
        if (bookCoverPages === 0) setBookCoverPages(1);
      }} className={"text-right p-2.5 rounded-lg border-2 transition-all " + (bookNumbering === "book" ? "border-emerald-500 bg-emerald-500/10" : "border-border hover:border-emerald-300")}>
                    <p className="text-xs font-bold">📖 بترقيم الكتاب المطبوع</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">الصفحة اللي مكتوب عليها 10 في الكتاب = صفحة 10 — حتى لو في الملف مكانها غيّر</p>
                  </button>
                </div>
                {bookNumbering === "book" && <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Label className="text-xs shrink-0">عدد صفحات الغلاف/المقدمات قبل صفحة 1:</Label>
                      <Input type="number" min={0} max={Math.max(0, bookNumPages - 1)} value={bookCoverPages} onChange={function(e) {
        setBookCoverPages(Math.max(0, parseInt(e.target.value) || 0));
      }} className="h-8 w-20 text-center" />
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 rounded-md p-2 leading-relaxed">
                      ✅ المنصة هتحول لوحدها: صفحة الكتاب <b>10</b> = صفحة الملف <b>{10 + bookCover}</b> — اكتب أرقام الكتاب اللي مطبوعة وهتقرا الصفحات الصح بالظبط.
                    </p>
                  </div>}
              </div>}
            {
        /* (و117) ٣ — قايمة الصفحات بإيدي المستر — طلب المستر الحرفي:
           «عاوز آخذ الواجب صفحة 7 وصفحة 9، عاوز أشيل 8» — اللي مش مكتوب مش بيتقرا أبدًا */
      }
            <p className="text-xs font-bold text-sky-700 dark:text-sky-300">٣) اكتب أرقام الصفحات المطلوبة {bookNumbering === "book" ? "(\u0628\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u0643\u062A\u0627\u0628)" : "(\u0628\u062A\u0631\u0642\u064A\u0645 \u0627\u0644\u0645\u0644\u0641)"}</p>
            <div className="space-y-1.5">
              <Input value={bookPagesText} onChange={function(e) {
        setBookPagesText(e.target.value);
      }} placeholder="مثال: 7، 9، 12-15، 20 — أو 1-30 لنطاق كامل" />
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                اكتب كل صفحة مفصولة بفاصلة أو مسافة أو «و» — ولو صفحات متتالية اكتب أولها وآخرها بشرطة (مثال: 12-15) — والأرقام العربي (٧) بتتفهم عادي.
                {bookNumbering === "book" ? " \u0625\u0646\u062A \u0643\u0627\u062A\u0628 \u0628\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u0643\u062A\u0627\u0628 \u0627\u0644\u0645\u0637\u0628\u0648\u0639\u0629 \u0648\u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u062A\u062D\u0648\u0644 \u0644\u0644\u0645\u0644\u0641 \u0644\u0648\u062D\u062F\u0647\u0627." : ""} اللي مش مكتوب عمره ما هيتقرا.
              </p>
            </div>
            {bookNumPages > 0 && bookPagesOutOfRange && <p className="text-[11px] text-red-500">
                {bookNumbering === "book" ? "\u0641\u064A\u0647 \u0631\u0642\u0645 \u0635\u0641\u062D\u0629 \u062E\u0627\u0631\u062C \u0627\u0644\u0643\u062A\u0627\u0628 \u2014 \u0628\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u0643\u062A\u0627\u0628 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0645\u0646 1 \u0625\u0644\u0649 " + bookMaxPage + " (\u0628\u0639\u062F \u0627\u0644\u063A\u0644\u0627\u0641 " + bookCover + ")" : "\u0641\u064A\u0647 \u0631\u0642\u0645 \u0635\u0641\u062D\u0629 \u062E\u0627\u0631\u062C \u0627\u0644\u0643\u062A\u0627\u0628 \u2014 \u0627\u0644\u0635\u0641\u062D\u0627\u062A \u0645\u0646 1 \u0625\u0644\u0649 " + bookNumPages}
              </p>}
            {bookPagesSelected > 0 && <p className="text-[11px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 p-2 rounded-md">
                هيتستخرج {bookPagesSelected} صفحة: {bookPagesBook.slice(0, 12).join("\u060C ")}{bookPagesBook.length > 12 ? " \u2026" : ""}
                {bookNumbering === "book" && bookCover > 0 ? " \u2014 (\u0645\u0644\u0641: " + bookPagesFile.slice(0, 12).join("\u060C ") + (bookPagesFile.length > 12 ? " \u2026" : "") + ")" : ""}
              </p>}
            {bookPagesSelected > 30 && <p className="text-[11px] text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 p-2 rounded-md">اخترت {bookPagesSelected} صفحة — ممكن ياخد وقت أطول. لو التقيل عليك اشتغل على مراحل (مثلاً 1–30 وبعدين 31–60).</p>}
            <div className="flex gap-2 flex-wrap">
              <label className={"flex items-center gap-1.5 text-sm cursor-pointer p-2 rounded-md border " + (bookMode === "all" ? "border-primary bg-primary/5" : "border-border")}>
                <input type="radio" name="bookMode" checked={bookMode === "all"} onChange={function() {
        setBookMode("all");
      }} />
                كل الأسئلة في الصفحات
              </label>
              <label className={"flex items-center gap-1.5 text-sm cursor-pointer p-2 rounded-md border " + (bookMode === "top" ? "border-primary bg-primary/5" : "border-border")}>
                <input type="radio" name="bookMode" checked={bookMode === "top"} onChange={function() {
        setBookMode("top");
      }} />
                أهم
                <Input type="number" min={1} max={100} value={bookCount} onClick={function(e) {
        e.stopPropagation();
      }} onChange={function(e) {
        setBookCount(Math.max(1, parseInt(e.target.value) || 10));
      }} className="h-7 w-16 text-xs" />
                سؤال
              </label>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">اسم الكتاب (اختياري — بيتخزن كعنوان)</Label>
              <Input placeholder="مثال: كتاب الشرح — الفصل الأول" value={bookName} onChange={function(e) {
        setBookName(e.target.value);
      }} />
            </div>
          </div>
    )}

        {statusMsg && <div className="flex items-center gap-2 p-3 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400"><Loader2 className="h-4 w-4 animate-spin" /><p className="text-sm">{statusMsg}</p></div>}
        <Button className="w-full" size="lg" onClick={function() {
      if (inputMode === "book") handleExtractBook();
      else if (inputMode === "lesson") handleExtractLesson();
      else handleExtract();
    }} disabled={!canExtract || extracting}>
          {extracting ? <Loader2 className="h-5 w-5 ml-2 animate-spin" /> : inputMode === "book" ? <BookOpen className="h-5 w-5 ml-2" /> : <Sparkles className="h-5 w-5 ml-2" />}
          {extracting ? "\u062C\u0627\u0631\u064A \u0627\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C..." : inputMode === "book" ? "\u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0645\u0646 \u0627\u0644\u0635\u0641\u062D\u0627\u062A" : inputMode === "lesson" ? "\u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0645\u0646 \u0627\u0644\u062F\u0631\u0633 \u0643\u0627\u0645\u0644" : inputMode === "youtube" ? "\u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0645\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648" : "\u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0627\u0644\u0627\u0633\u0626\u0644\u0629"}
        </Button>
      </div>;
  };
  var renderStep3 = function() {
    return <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button type="button" onClick={function() {
      setStep(2);
    }} className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"><X className="h-4 w-4" /> رجوع</button>
            <Badge variant="outline" className={"text-xs " + (extractType === "exam" ? "border-blue-500/50 text-blue-600" : "border-emerald-500/50 text-emerald-600")}>{extractType === "exam" ? "\u0627\u0645\u062A\u062D\u0627\u0646" : "\u0648\u0627\u062C\u0628"}</Badge>
            <span className="text-sm font-medium truncate">{title}</span>
            <Badge variant="secondary" className="text-xs">{grade}</Badge>
            {inputMode === "youtube" && <Badge variant="outline" className="text-xs border-red-300 text-red-600"><PlayCircle className="h-3 w-3 ml-1" />يوتيوب</Badge>}
          </div>
          <Badge className="bg-purple-500/10 text-purple-600 dark:text-purple-400 border-0">{extractedQuestions.length} سؤال</Badge>
        </div>
        <p className="text-xs text-muted-foreground">راجع الأسئلة المستخرجة وعدلها قبل الحفظ. اختر الإجابة الصحيحة بجانب كل اختيار للـ MCQ، أو راجع الإجابة النموذجية للأسئلة المقالية.</p>
        {
      /* (2026-و40-w) زرار بارز في أعلى المراجعة: استخراج من ملف تاني — الأسئلة الجديدة بتتنضاف تحت الحالية (ممنوع الاستبدال) */
    }
        {extractedQuestions.length > 0 && <button
      type="button"
      onClick={startAppendFile}
      className="w-full flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-primary/50 bg-primary/5 text-primary font-bold text-sm hover:bg-primary/10 transition-colors"
    >
            ➕ أضف ملف تاني — أسئلته هتتنزّل تحت الحالية
          </button>}
        {statusMsg && <div className="flex items-center gap-2 p-3 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400"><Loader2 className="h-4 w-4 animate-spin" /><p className="text-sm">{statusMsg}</p></div>}
        <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar">
          {extractedQuestions.map(function(q, qi) {
      var qType = isWritingQuestion(q) ? "writing" : "mcq";
      var prevSrc = qi > 0 ? String(extractedQuestions[qi - 1].srcName || "") : "";
      var curSrc = String(q.srcName || "");
      var showFileDivider = qi > 0 && prevSrc !== curSrc;
      var hasTablePreview = !!(q.table && Array.isArray(q.table.rows) && q.table.rows.length > 0);
      var hasFigurePreview = !!(q.figure && (q.figure.bbox || q.figure.url));
      return <Fragment key={qi}>
                {showFileDivider && <div className="flex items-center gap-2 pt-1">
                    <span className="h-px flex-1 bg-primary/20" />
                    <span className="text-[10px] font-bold text-primary/70">{curSrc || "\u0627\u0644\u0645\u0644\u0641 " + fileBatchCount}</span>
                    <span className="h-px flex-1 bg-primary/20" />
                  </div>}
            <div className="p-3 rounded-lg border bg-card space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-primary">سؤال {qi + 1}</span>
                  <Badge variant="outline" className={"text-[9px] " + (qType === "mcq" ? "border-blue-500/40 text-blue-600" : "border-amber-500/40 text-amber-600")}>{qType === "mcq" ? "\u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A" : "\u0645\u0642\u0627\u0644\u064A"}</Badge>
                  <span className="text-[10px] text-muted-foreground">{q.points || 1} نقطة</span>
                  {
        /* (2026-و40-w) بادج ورقة العمل: فيها جدول / فيها رسمة + صفحة المصدر */
      }
                  {hasTablePreview && <Badge variant="outline" className="text-[9px] border-sky-500/40 text-sky-600">📋 فيها جدول</Badge>}
                  {hasFigurePreview && <Badge variant="outline" className="text-[9px] border-violet-500/40 text-violet-600">📐 فيها رسمة</Badge>}
                  {typeof q.sourcePage === "number" && q.sourcePage > 0 && <Badge variant="outline" className="text-[9px] border-amber-500/40 text-amber-600">صفحة {q.sourcePage}{curSrc ? " \u2014 " + curSrc : ""}</Badge>}
                    {
        /* (استخراج أدق 2026-و10) تحذير صريح للأسئلة اللي الـ AI ماقدرش
          يقرا إجابتها من ورقة الإجابات بثقة — ممنوع تخرج عشوائية */
      }
                    {qType === "mcq" && (q.needsReview || q.correct === -1 || q.correct === void 0) && <Badge variant="outline" className="text-[9px] border-red-500/50 bg-red-500/10 text-red-600">⚠ مش متأكد من الإجابة — ثبّتها بإيدك</Badge>}
                    {q.keyQuote && <Badge variant="outline" className="text-[9px] border-emerald-500/40 text-emerald-600" title="النص المقروء حرفياً من ورقة الإجابات">📄 من المفتاح: {String(q.keyQuote).slice(0, 24)}</Badge>}
                  </div>
                  <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0 text-destructive" onClick={function() {
        deleteQuestion(qi);
      }}><Trash2 className="h-3 w-3" /></Button>
                </div>
                <Input value={q.question || ""} onChange={function(e) {
        updateQuestion(qi, "question", e.target.value);
      }} placeholder="نص السؤال..." className="text-sm" />
                {hasMathMarkup(q.question || "") && <div className="p-2 rounded-md bg-primary/5 border border-primary/20">
                    <p className="text-[9px] font-semibold text-muted-foreground mb-1">👁 معاينة عرض الطالب:</p>
                    <p className="text-sm text-foreground" dir="ltr" style={{ textAlign: "left" }}><FractionText text={q.question || ""} /></p>
                  </div>}

                {
        /* (2026-و40-w) معاينة الجدول (الخانات المظللة الطالب يكتبها) + الرسمة المقصوصة */
      }
                {hasTablePreview && <div className="p-2 rounded-md bg-sky-500/5 border border-sky-500/20">
                    <p className="text-[9px] font-semibold text-muted-foreground mb-1">📋 معاينة الجدول — الخانات المظللة الطالب يكتبها:</p>
                    <WorksheetTableReadonly table={q.table} />
                  </div>}
                {hasFigurePreview && <div className="p-2 rounded-md bg-violet-500/5 border border-violet-500/20">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="text-[9px] font-semibold text-muted-foreground">📐 رسمة السؤال:</p>
                      <div className="flex items-center gap-1">
                        {
        /* (ز29) تعديل القص يدويًا من الصفحة الأصلية — نفس بقية المنصات */
      }
                        <button type="button" onClick={function() {
        setCropEdit({ qi, kind: "q", oi: -1, page: parseInt(String(q.figure && q.figure.page || q.sourcePage || 1), 10) || 1, bbox: q.figure && q.figure.bbox || null });
      }} className="text-[9px] font-bold text-violet-600 dark:text-violet-400 hover:underline">✂️ عدّل القص</button>
                        {
        /* (و43) زرار إزالة الرسمة المسجلة (رفع غلط أو قص ناقص) */
      }
                        {q.figure && q.figure.url && <Button type="button" variant="ghost" size="sm" className="h-6 text-[10px] text-destructive" onClick={function() {
        removeFigure(qi);
      }}>✕ إزالة</Button>}
                      </div>
                    </div>
                    <WorksheetFigure figure={q.figure} />
                  </div>}
                {
        /* (و45 بطلب المستر) تحذير «السؤال ده محتاج رسم» اتلغى خالص —
          كان بينبّه غلط على أسئلة مش محتاجة رسمة. القص أوتوماتيك شغال،
          وزرار 📷 لرفع رسمة السؤال يدويًا لسه موجود اختياريًا تحت. */
      }
                {!(q.figure && (q.figure.url || q.figure.bbox)) && <label className="inline-flex items-center gap-1 mt-1 cursor-pointer text-[11px] text-muted-foreground hover:text-foreground transition-colors">
                    📷 رفع رسمة للسؤال (اختياري)
                    <input type="file" accept="image/*" hidden onChange={function(e) {
        var fPick = e.target.files && e.target.files[0] ? e.target.files[0] : null;
        handleFigureAttach(qi, fPick);
        e.target.value = "";
      }} />
                  </label>}

                {qType === "mcq" ? <>
                    <div className="grid grid-cols-2 gap-2">
                      {(q.options || []).map(function(opt, oi) {
        return <div key={oi} className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <button type="button" className={"w-5 h-5 rounded-full border-2 flex items-center justify-center text-[10px] transition-colors " + (q.correct === oi ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/30 hover:border-primary/50")} onClick={function() {
          updateQuestion(qi, "correct", oi);
        }}>{String.fromCharCode(65 + oi)}</button>
                              <Input value={opt} onChange={function(e) {
          updateQuestion(qi, "option_" + oi, e.target.value);
        }} placeholder={"\u0627\u062E\u062A\u064A\u0627\u0631 " + (oi + 1)} className="h-8 text-xs" />
                            </div>
                            {
          /* (و43) صورة الاختيار: رفع يدوي + thumbnail + زرار إزالة */
        }
                            {(function() {
          var optFig = Array.isArray(q.optionFigures) ? q.optionFigures[oi] : null;
          var optFigUrl = optFig && optFig.url || "";
          return <div className="flex items-center gap-1.5 pr-6">
                                  <input
            ref={function(el) {
              optionFigureInputRefs.current[qi + "_" + oi] = el;
            }}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={function(e) {
              var fPick = e.target.files && e.target.files[0] ? e.target.files[0] : null;
              handleOptionFigureAttach(qi, oi, fPick);
              e.target.value = "";
            }}
          />
                                  {optFigUrl ? <>
                                      {
            /* eslint-disable-next-line @next/next/no-img-element */
          }
                                      <img src={optFigUrl} alt={"\u0635\u0648\u0631\u0629 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631 " + (oi + 1)} className="max-h-12 rounded border bg-white object-contain" />
                                      {
            /* (ز29) تعديل قص صورة الاختيار من الصفحة الأصلية */
          }
                                      <Button type="button" variant="ghost" size="sm" className="h-6 px-1.5 text-[10px] text-violet-600 dark:text-violet-400" title="عدّل قص صورة الاختيار من الملف الأصلي" onClick={function() {
            setCropEdit({ qi, kind: "of", oi, page: parseInt(String(optFig && optFig.page || q.sourcePage || 1), 10) || 1, bbox: optFig && optFig.bbox || null });
          }}>✂️</Button>
                                      <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0 text-destructive" title="إزالة صورة الاختيار" onClick={function() {
            removeOptionFigure(qi, oi);
          }}><X className="h-3 w-3" /></Button>
                                    </> : <>
                                      <Button type="button" variant="ghost" size="sm" className="h-6 px-1.5 text-[10px] text-muted-foreground" title="رفع صورة للاختيار (اختياري)" onClick={function() {
            var el = optionFigureInputRefs.current[qi + "_" + oi];
            if (el) el.click();
          }}>📷</Button>
                                      {
            /* (ز29) قص صورة الاختيار يدويًا من الصفحة الأصلية */
          }
                                      <Button type="button" variant="ghost" size="sm" className="h-6 px-1.5 text-[10px] text-violet-600 dark:text-violet-400" title="قص صورة الاختيار من الملف الأصلي" onClick={function() {
            setCropEdit({ qi, kind: "of", oi, page: parseInt(String(q.sourcePage || 1), 10) || 1, bbox: null });
          }}>✂️</Button>
                                    </>}
                                </div>;
        })()}
                            {hasMathMarkup(opt || "") && <p className="text-xs text-foreground pr-6" dir="ltr" style={{ textAlign: "left" }}><FractionText text={opt || ""} /></p>}
                          </div>;
      })}
                    </div>
                    {q.modelAnswer && <div className="mt-1 p-2 rounded-md bg-muted/40 border border-border/30">
                        <p className="text-[10px] font-semibold text-muted-foreground mb-0.5">الإجابة النموذجية:</p>
                        <p className="text-xs text-foreground whitespace-pre-wrap" dir="auto"><FractionText text={q.modelAnswer} /></p>
                      </div>}
                  </> : <>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">النقاط</Label>
                        <Input type="number" min={1} value={q.points || 5} onChange={function(e) {
        updateQuestion(qi, "points", parseInt(e.target.value) || 5);
      }} className="h-8 text-xs" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">الإجابات المقبولة (مفصولة بفاصلة)</Label>
                        <Input value={(q.acceptedAnswers || []).join("\u060C ")} onChange={function(e) {
        updateQuestion(qi, "acceptedAnswers", e.target.value.split("\u060C").map(function(s) {
          return s.trim();
        }).filter(Boolean));
      }} placeholder="مثال: 5, x=5, x = 5" className="h-8 text-xs" dir="ltr" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">الإجابة النموذجية (خطوة بخطوة)</Label>
                      <MathKeyboard
        value={q.modelAnswer || ""}
        onChange={function(val) {
          updateQuestion(qi, "modelAnswer", val);
        }}
        placeholder="اكتب الحل الكامل خطوة بخطوة..."
        rows={3}
      />
                    </div>
                  </>}
              </div>
              </Fragment>;
    })}
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={addQuestion}><Plus className="h-4 w-4 ml-1" />إضافة سؤال اختيارات</Button>
          <Button variant="outline" size="sm" onClick={addWritingQuestion} className="border-amber-500/50 text-amber-600 hover:bg-amber-500/10"><Plus className="h-4 w-4 ml-1" />إضافة سؤال مقالي</Button>
        </div>
        {
      /* ===== (25-ب1) إعدادات الامتحان قبل الحفظ — طلبات المستر:
          سوتش إظهار الإجابات (افتراضي مطفأ) + المؤقت بالدقائق + موعد الظهور ===== */
    }
        {extractType === "exam" && <div className="space-y-3 p-3 rounded-lg border border-dashed border-emerald-400/50 bg-emerald-500/5">
            <div>
              <Label className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">إعدادات الامتحان</Label>
              <p className="text-[10px] text-muted-foreground mt-0.5">تقدر تعدلها في أي وقت لاحقًا من تاب «الامتحانات»</p>
            </div>
            <div className="flex items-center justify-between gap-3 p-2 rounded-lg border bg-background">
              <div className="min-w-0">
                <p className="text-xs font-medium">إظهار الإجابات للطالب بعد التسليم</p>
                <p className="text-[10px] text-muted-foreground">
                  {examShowResult ? "\u0627\u0644\u0637\u0627\u0644\u0628 \u0647\u064A\u0634\u0648\u0641 \u0646\u062A\u064A\u062C\u0629 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631\u064A \u0648\u0627\u0644\u0623\u062E\u0637\u0627\u0621 \u0641\u0648\u0631 \u0627\u0644\u062A\u0633\u0644\u064A\u0645" : "\u0627\u0644\u0637\u0627\u0644\u0628 \u0647\u064A\u0634\u0648\u0641 \xAB\u0627\u0646\u062A\u0638\u0631 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0645\u0646 \u0627\u0644\u0645\u0633\u062A\u0631\xBB \u0641\u0642\u0637 (\u0627\u0641\u062A\u0631\u0627\u0636\u064A)"}
                </p>
              </div>
              <Switch checked={examShowResult} onCheckedChange={function(v) {
      setExamShowResult(v);
    }} />
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">مدة الامتحان بالدقائق (اختياري)</Label>
                <Input
      type="number"
      min={1}
      value={examTimeLimit}
      onChange={function(e) {
        setExamTimeLimit(e.target.value);
      }}
      placeholder="بلا وقت"
      className="w-36 h-8 text-xs"
    />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">موعد ظهور الامتحان للطلاب (اختياري)</Label>
                <Input
      type="datetime-local"
      value={examScheduledAt}
      onChange={function(e) {
        setExamScheduledAt(e.target.value);
      }}
      placeholder="يظهر فورًا"
      className="h-8 text-xs"
    />
              </div>
              {examScheduledAt && <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-8 text-[11px] text-destructive"
      onClick={function() {
        setExamScheduledAt("");
      }}
    >إلغاء الموعد (يظهر فورًا)</Button>}
            </div>
          </div>}
        <div className="flex gap-2 pt-2">
          {
      /* (و47) الحل بالذكاء الاصطناعي — قبل الحفظ: بيحل كل الأسئلة (اختيارات/رسومات/مقالي)
        والأستاذ يعدل في الحل من الشاشة دي قبل ما يحفظ للطلبة */
    }
          <Button
      variant="outline"
      className="border-violet-500/60 text-violet-600 dark:text-violet-400 hover:bg-violet-500/10"
      onClick={aiSolveAll}
      disabled={aiSolving || saving || extractedQuestions.length === 0}
      title="الذكاء الاصطناعي يحل كل الأسئلة: يحدد إجابة الاختيارات (ويشوف رسومات الاختيارات بعينه ويحط على الصحيحة) ويكتب حل بسيط للمقالي — وبعد كده تعدل براحتك"
    >
            {aiSolving ? <Loader2 className="h-4 w-4 ml-1 animate-spin" /> : <Sparkles className="h-4 w-4 ml-1" />}
            {aiSolving ? "\u0628\u064A\u062D\u0644\u2026" : "\u062D\u0644 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A"}
          </Button>
          <Button className="flex-1" onClick={handleSave} disabled={saving || extractedQuestions.length === 0}>
            {saving ? <Loader2 className="h-4 w-4 ml-1 animate-spin" /> : <Save className="h-4 w-4 ml-1" />}
            {saving ? "\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638..." : "\u062D\u0641\u0638 \u0641\u064A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A"}
          </Button>
          <Button variant="outline" onClick={resetAll}>الغاء</Button>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">
          {aiSolving ? "\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0628\u064A\u062D\u0644 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u062F\u0641\u0639\u0629 \u062F\u0641\u0639\u0629 \u2014 \u0633\u064A\u0628\u0647 \u064A\u062E\u0644\u0635 \u062B\u0645 \u0631\u0627\u062C\u0639 \u0627\u0644\u062D\u0644\u0648\u0644" : "\u{1F4A1} \u0645\u0644\u0641 \u0645\u0634 \u0645\u062D\u0644\u0648\u0644\u061F \u062F\u0648\u0633 \xAB\u062D\u0644 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A\xBB \u2014 \u064A\u062D\u0644 \u0643\u0644 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0648\u064A\u062D\u062F\u062F \u0631\u0633\u0645\u0629 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0635\u062D\u064A\u062D\u0629\u060C \u0648\u0628\u0639\u062F\u064A\u0646 \u0639\u062F\u0651\u0644 \u0623\u064A \u062D\u0644 \u0642\u0628\u0644 \u0627\u0644\u062D\u0641\u0638"}
        </p>
      </div>;
  };
  return <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2"><Sparkles className="h-5 w-5 text-purple-500" />استخراج الذكاء الاصطناعي | AI Extraction</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-center gap-2 mb-6">
          {[1, 2, 3].map(function(s) {
    var isActive = step === s;
    var isDone = step > s;
    return <div key={s} className="flex items-center gap-2">
                <div className={"w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors " + (isDone ? "bg-emerald-500 text-white" : isActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{isDone ? <Check className="h-4 w-4" /> : s}</div>
                {s < 3 && <div className={"w-12 h-0.5 " + (isDone ? "bg-emerald-500" : "bg-muted")} />}
              </div>;
  })}
        </div>
        <div className="flex justify-center gap-6 mb-4 text-[10px] text-muted-foreground">
          <span className={step >= 1 ? "text-primary font-medium" : ""}>النوع والبيانات</span>
          <span className={step >= 2 ? "text-primary font-medium" : ""}>اختيار المصدر</span>
          <span className={step >= 3 ? "text-primary font-medium" : ""}>مراجعة وحفظ</span>
        </div>
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
        {
    /* (ز29) محرر قص الرسمات اليدوي — يشتغل من مصدر القص الأخير أو الملف المخزن على السيرفر */
  }
        {cropEdit && <FigureCropEditor
    target={cropEdit}
    source={{ file: lastCropSourceRef.current && lastCropSourceRef.current.file || null, doc: lastCropSourceRef.current && lastCropSourceRef.current.doc || null }}
    sourceMediaId={sourceMediaRef.current || ""}
    adminId={adminId}
    onSaved={function(url, bbox, page) {
      applyFigureCrop(cropEdit, url, bbox, page);
    }}
    onClose={function() {
      setCropEdit(null);
    }}
  />}
        {
    /* (و120) معاينة الكتاب — «أشوفه» من غير ما يتغير مصدر الاستخراج — زي Math Genius */
  }
        {previewBook && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-2 sm:p-6" onMouseDown={function(e) {
    if (e.target === e.currentTarget) setPreviewBook(null);
  }}>
            <div className="bg-background rounded-xl border shadow-2xl w-full max-w-4xl h-[92vh] flex flex-col">
              <div className="flex items-center justify-between gap-2 p-3 border-b shrink-0">
                <p className="text-sm font-bold truncate">👁 معاينة: {previewBook.title}</p>
                <div className="flex items-center gap-1 shrink-0">
                  <a href={bookPreviewSrc(previewBook)} target="_blank" rel="noreferrer" className="text-xs text-sky-600 dark:text-sky-400 hover:underline px-2">فتح في تاب جديد</a>
                  <Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={function() {
    setPreviewBook(null);
  }} aria-label="إغلاق">✕</Button>
                </div>
              </div>
              <div className="flex-1 min-h-0">
                <iframe src={bookPreviewSrc(previewBook)} title={"\u0645\u0639\u0627\u064A\u0646\u0629 " + (previewBook.title || "\u0627\u0644\u0643\u062A\u0627\u0628")} className="w-full h-full rounded-b-xl bg-white" />
              </div>
            </div>
          </div>}
      </CardContent>
    </Card>;
}
