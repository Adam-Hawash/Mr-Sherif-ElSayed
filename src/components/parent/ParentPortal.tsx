// eslint-disable-next-line react-hooks/exhaustive-deps
"use client";
import { useCallback, useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore } from "@/stores/app-store";
import { UserCheck, Loader2, RefreshCw, LogOut, BookOpenCheck, ClipboardList, AlertCircle, TrendingUp, MonitorPlay, ChevronDown, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import FractionText, { hasMathMarkup } from "@/components/FractionText";
import BidiText from "@/components/BidiText";
import ParentNotificationsCard from "@/components/parent/ParentNotificationsCard";
import PushPermissionBanner from "@/components/parent/PushPermissionBanner";
function pct(score, max) {
  if (!max || max <= 0) return 0;
  return Math.round(score / max * 100);
}
function scoreColor(p) {
  if (p >= 85) return "text-emerald-600 dark:text-emerald-400";
  if (p >= 50) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}
function ResultList({ rows, icon, emptyMsg, type, answersOpen, openId, detailFor, loadingId, onToggle }) {
  if (rows.length === 0) {
    return <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
        <p className="text-sm text-muted-foreground">{emptyMsg}</p>
      </div>;
  }
  return <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
      {rows.map(function(r) {
    var p = pct(r.score, r.maxScore);
    var detail = detailFor(r.id);
    return <div key={r.id} className="rounded-xl border border-border bg-card px-3 py-2.5">
            <div
      className={"flex items-center gap-3" + (answersOpen ? " cursor-pointer hover:bg-muted/40 -mx-3 px-3 py-2.5 -my-2.5 rounded-xl transition-colors" : "")}
      onClick={answersOpen ? function() {
        onToggle(type, r);
      } : void 0}
      role={answersOpen ? "button" : void 0}
    >
              <div className="shrink-0 h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center">
                {icon === "hw" ? <BookOpenCheck className="h-4.5 w-4.5 text-primary" /> : <ClipboardList className="h-4.5 w-4.5 text-primary" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground truncate">{r.title}</p>
                <p className="text-[11px] text-muted-foreground">
                  {new Date(r.submittedAt).toLocaleDateString("ar-EG")} — {r.score} من {r.maxScore}
                </p>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full bg-primary/70" style={{ width: Math.min(100, Math.max(2, p)) + "%" }} />
                </div>
              </div>
              <div className={"shrink-0 text-base font-extrabold " + scoreColor(p)}>{p}%</div>
              {answersOpen && <ChevronDown className={"shrink-0 h-4 w-4 text-muted-foreground transition-transform" + (openId === r.id ? " rotate-180" : "")} />}
            </div>
            {
      /* (2026-و39) تفاصيل إجابات الابن سؤال-بسؤال — تتفتح عند ضغط الصف */
    }
            {answersOpen && openId === r.id && <div className="mt-3 pt-3 border-t max-h-96 overflow-y-auto custom-scrollbar">
                {loadingId === r.id ? <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div> : detail ? <div className="space-y-2">
                    {detail.questions.length === 0 && <p className="text-xs text-muted-foreground text-center py-3">مفيش أسئلة مسجلة في العنصر ده</p>}
                    {detail.questions.map(function(qq) {
      return <div key={qq.idx} className={"rounded-xl border p-3 space-y-1.5 " + (qq.isCorrect ? "border-emerald-300 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/20" : "border-red-300 bg-red-50/50 dark:border-red-900 dark:bg-red-950/20")}>
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-foreground leading-relaxed break-words">{qq.idx + 1}. {qq.text ? hasMathMarkup(qq.text) ? <FractionText text={qq.text} /> : qq.text : "(\u0633\u0624\u0627\u0644 \u0645\u0646 \u063A\u064A\u0631 \u0646\u0635)"}</p>
                            <Badge variant="secondary" className="text-[10px] shrink-0">{qq.kind === "writing" || !qq.kind && (!qq.options || qq.options.length === 0) ? "\u0645\u0642\u0627\u0644\u064A" : "\u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A"}</Badge>
                          </div>
                          <p className="text-xs text-foreground whitespace-pre-wrap break-words" dir="auto">إجابته: {qq.studentAnswer ? hasMathMarkup(qq.studentAnswer) ? <FractionText text={qq.studentAnswer} /> : qq.studentAnswer : "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629"}</p>
                          {qq.correctAnswer && <p className="text-xs text-emerald-700 dark:text-emerald-400 whitespace-pre-wrap break-words" dir="auto">الإجابة الصحيحة: {hasMathMarkup(qq.correctAnswer) ? <FractionText text={qq.correctAnswer} /> : qq.correctAnswer}</p>}
                          {qq.kind === "writing" && typeof qq.awardedPoints === "number" && <p className="text-[11px] font-semibold text-muted-foreground">الدرجة: {qq.awardedPoints}/{qq.maxPoints}</p>}
                          {qq.kind === "writing" && qq.feedback && <div className="rounded-lg bg-muted/60 p-2 mt-1">
                              <p className="text-[11px] font-bold mb-0.5 flex items-center gap-1"><span>📝</span> ملاحظة المصحح الذكي:</p>
                              <p className="text-xs text-foreground whitespace-pre-wrap break-words"><BidiText text={qq.feedback} /></p>
                            </div>}
                        </div>;
    })}
                  </div> : null}
              </div>}
          </div>;
  })}
    </div>;
}
export function ParentPortal() {
  const T = useT();
  var store = useAppStore();
  var currentParent = store.currentParent;
  var setCurrentParent = store.setCurrentParent;
  var setView = store.setView;
  var data = useState(null);
  var results = data[0];
  var setResults = data[1];
  var ld = useState(true);
  var loading = ld[0];
  var setLoading = ld[1];
  var saState = useState(true);
  var showAnswers = saState[0];
  var setShowAnswers = saState[1];
  var openState = useState("");
  var openResultId = openState[0];
  var setOpenResultId = openState[1];
  var detailsState = useState({});
  var answerDetails = detailsState[0];
  var setAnswerDetails = detailsState[1];
  var loadIdState = useState("");
  var loadingDetailId = loadIdState[0];
  var setLoadingDetailId = loadIdState[1];
  var selState = useState("");
  var selectedStudentId = selState[0];
  var setSelectedStudentId = selState[1];
  var dlgState = useState(false);
  var addOpen = dlgState[0];
  var setAddOpen = dlgState[1];
  var modeState = useState("link");
  var addMode = modeState[0];
  var setAddMode = modeState[1];
  var f1 = useState("");
  var fName = f1[0];
  var setFName = f1[1];
  var f2 = useState("");
  var fPhone = f2[0];
  var setFPhone = f2[1];
  var f3 = useState("");
  var fPwd = f3[0];
  var setFPwd = f3[1];
  var f4 = useState("");
  var fGrade = f4[0];
  var setFGrade = f4[1];
  var addingState = useState(false);
  var adding = addingState[0];
  var setAdding = addingState[1];
  var toggleResultDetail = useCallback(async function(type, row) {
    if (openResultId === row.id) {
      setOpenResultId("");
      return;
    }
    setOpenResultId(row.id);
    if (answerDetails[row.id]) return;
    setLoadingDetailId(row.id);
    try {
      var pid = currentParent && currentParent.id ? currentParent.id : "";
      var sid = selectedStudentId ? "&studentId=" + encodeURIComponent(selectedStudentId) : "";
      var res = await fetch("/api/parent/answers?parentId=" + encodeURIComponent(pid) + "&type=" + type + "&resultId=" + encodeURIComponent(row.id) + sid, { cache: "no-store" });
      var json = await res.json();
      if (res.ok) {
        setAnswerDetails(function(prev) {
          var n = {};
          for (var k in prev) n[k] = prev[k];
          n[row.id] = json;
          return n;
        });
      } else {
        toast.error(json.error || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0625\u062C\u0627\u0628\u0627\u062A", { duration: 8e3 });
        setOpenResultId("");
      }
    } catch (e) {
      toast.error("\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
      setOpenResultId("");
    }
    setLoadingDetailId("");
  }, [openResultId, answerDetails, currentParent, selectedStudentId]);
  var load = useCallback(async function() {
    if (!currentParent || !currentParent.id) return;
    setLoading(true);
    try {
      var sid = selectedStudentId ? "&studentId=" + encodeURIComponent(selectedStudentId) : "";
      var res = await fetch("/api/parent/results?parentId=" + encodeURIComponent(currentParent.id) + sid, { cache: "no-store" });
      var json = await res.json();
      if (res.ok) setResults(json);
      else toast.error(json.error || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A", { duration: 8e3 });
    } catch (e) {
      toast.error("\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setLoading(false);
  }, [currentParent && currentParent.id, selectedStudentId]);
  var addStudent = useCallback(async function() {
    if (!currentParent || !currentParent.id) return;
    setAdding(true);
    try {
      var res = await fetch("/api/parents/add-student", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parentId: currentParent.id,
          mode: addMode,
          studentName: fName,
          studentPhone: fPhone,
          studentPassword: fPwd,
          grade: fGrade
        })
      });
      var json = await res.json();
      if (res.ok && json.ok) {
        toast.success(addMode === "create" ? "\u0627\u062A\u0639\u0645\u0644 \u062D\u0633\u0627\u0628 " + (json.added && json.added.name) + " \u0648\u0627\u062A\u0631\u0628\u0637 \u0628\u062D\u0633\u0627\u0628\u0643 \u2014 \u0641\u064A \u0627\u0646\u062A\u0638\u0627\u0631 \u0645\u0648\u0627\u0641\u0642\u0629 \u0627\u0644\u0645\u0633\u062A\u0631" : "\u0627\u062A\u0636\u0627\u0641 " + (json.added && json.added.name) + " \u0644\u062D\u0633\u0627\u0628\u0643");
        setAddOpen(false);
        setFName("");
        setFPhone("");
        setFPwd("");
        setFGrade("");
        if (json.added && json.added.id) setSelectedStudentId(String(json.added.id));
        else load();
      } else {
        toast.error(json && json.error || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0637\u0627\u0644\u0628", { duration: 8e3 });
      }
    } catch (e) {
      toast.error("\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setAdding(false);
  }, [currentParent && currentParent.id, addMode, fName, fPhone, fPwd, fGrade]);
  useEffect(function() {
    if (!currentParent) {
      setView("parent-login");
      return;
    }
    load();
  }, [currentParent, load, setView]);
  if (!currentParent) return null;
  var student = results ? results.student : currentParent.student || null;
  var students = results && results.students || [];
  var homeworks = results ? results.homeworks : [];
  var exams = results ? results.exams : [];
  var hwAvg = homeworks.length > 0 ? Math.round(homeworks.reduce(function(acc, r) {
    return acc + pct(r.score, r.maxScore);
  }, 0) / homeworks.length) : null;
  var exAvg = exams.length > 0 ? Math.round(exams.reduce(function(acc, r) {
    return acc + pct(r.score, r.maxScore);
  }, 0) / exams.length) : null;
  return <div className="min-h-[calc(100vh-4rem)] px-4 py-8">
      <div className="max-w-3xl mx-auto space-y-5">
        {
    /* هيدر ولي الأمر */
  }
        <div className="relative rounded-2xl p-[2px] bg-gradient-to-br from-gold-400 via-gold-600 to-gold-400">
          <Card className="rounded-2xl border-0 shadow-lg">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="shrink-0 h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <UserCheck className="h-6 w-6 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-lg font-bold text-foreground">{currentParent.name || T("\u0648\u0644\u064A \u0623\u0645\u0631", "Parent")}</h1>
                  <p className="text-xs text-muted-foreground">{T("\u0645\u062A\u0627\u0628\u0639\u0629 \u062D\u0633\u0627\u0628 \u0627\u0644\u0627\u0628\u0646 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629", "Follow your son's account")}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {
    /* (و64) الزراير الموحدة في النافبار فوق — ممنوع التكرار هنا */
  }
                  <Button size="sm" variant="outline" onClick={function() {
    load();
  }} disabled={loading} className="h-9">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                    <span className="sr-only">{T("\u062A\u062D\u062F\u064A\u062B", "Refresh")}</span>
                  </Button>
                  <Button size="sm" variant="outline" onClick={function() {
    setCurrentParent(null);
    setView("landing");
  }} className="h-9">
                    <LogOut className="h-4 w-4" />
                    <span className="hidden sm:inline">{T("\u062E\u0631\u0648\u062C", "Logout")}</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {
    /* (2026-و89) تفعيل إشعارات الموبايل (Web Push) — بوب-أب بعد الدخول + كارت حالة */
  }
        <PushPermissionBanner parentId={currentParent && currentParent.id ? currentParent.id : ""} />

        {
    /* (2026-و87) إشعارات ولي الأمر — أول حاجة يشوفها بعد الهيدر */
  }
        <ParentNotificationsCard parentId={currentParent && currentParent.id ? currentParent.id : ""} />

        {
    /* كارت الطالب */
  }
        {student ? <Card className="border-primary/20">
            <CardContent className="p-5">
              {
    /* (2026-و79) مبدّل الأبناء — لو ولي الأمر عنده أكتر من ابن */
  }
              {students.length > 1 && <div className="flex items-center gap-2 flex-wrap mb-4 pb-4 border-b">
                  <Users className="h-4 w-4 text-primary shrink-0" />
                  {students.map(function(s) {
    var active = student && s.id === student.id;
    return <button
      key={s.id}
      type="button"
      onClick={function() {
        setSelectedStudentId(s.id);
        setOpenResultId("");
      }}
      className={"rounded-full px-3 py-1.5 text-xs font-bold border transition-colors " + (active ? "bg-primary text-primary-foreground border-primary" : "bg-muted/40 border-border hover:bg-muted")}
    >
                        {s.name}
                      </button>;
  })}
                </div>}
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-muted-foreground mb-0.5">{T("\u0627\u0644\u0637\u0627\u0644\u0628", "Student")}</p>
                  {
    /* (2026-و39) اسم الابن بقى زرار — الضغط عليه بيفتح وضع عرض إجابات الابن */
  }
                  <button
    type="button"
    onClick={function() {
      setShowAnswers(!showAnswers);
    }}
    title="شوف إجابات ابنك"
    className="group inline-flex items-center gap-1 max-w-full text-left cursor-pointer"
  >
                    <span className="text-lg font-bold text-foreground truncate group-hover:text-primary transition-colors underline decoration-primary/40 underline-offset-4">{student.name}</span>
                    <ChevronDown className={"shrink-0 h-4 w-4 text-primary transition-transform" + (showAnswers ? " rotate-180" : "")} />
                  </button>
                  <p className="text-xs text-muted-foreground">{student.grade}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  {
    /* (2026-و79) زرار إضافة طالب — طلب المستر: «يدوس إضافة طالب ويحط بيانات الطالب الثاني»
       (2026-و92) الحد الأقصى 6 طلاب — الزرار بيتقفل عند الستة */
  }
                  {students.length >= 6 ? <span className="text-[10px] text-muted-foreground leading-tight text-left">الحد الأقصى<br />6 طلاب ✓</span> : <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={function() {
    setAddMode("link");
    setAddOpen(true);
  }}>
                      <UserPlus className="h-4 w-4" />
                      {T("\u0625\u0636\u0627\u0641\u0629 \u0637\u0627\u0644\u0628", "Add Student")}
                    </Button>}
                  {student.status === "pending" && <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 px-3 py-1 text-xs font-bold">
                      <AlertCircle className="h-3.5 w-3.5" /> حساب ابنك في انتظار موافقة المستر
                    </span>}
                  {(student.status === "approved" || student.status === "paid") && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-3 py-1 text-xs font-bold">
                      حساب مفعل ✓
                    </span>}
                  {student.isPaidAccess && <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-bold">
                      وصول مدفوع
                    </span>}
                </div>
              </div>

              {
    /* ملخص سريع */
  }
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="rounded-xl border border-border bg-muted/30 p-3 text-center">
                  <p className="text-[11px] text-muted-foreground">متوسط الواجبات ({homeworks.length} واجب)</p>
                  <p className={"text-2xl font-extrabold mt-1 " + (hwAvg === null ? "text-muted-foreground" : scoreColor(hwAvg))}>{hwAvg === null ? "\u2014" : hwAvg + "%"}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3 text-center">
                  <p className="text-[11px] text-muted-foreground">متوسط الامتحانات ({exams.length} امتحان)</p>
                  <p className={"text-2xl font-extrabold mt-1 " + (exAvg === null ? "text-muted-foreground" : scoreColor(exAvg))}>{exAvg === null ? "\u2014" : exAvg + "%"}</p>
                </div>
              </div>
            </CardContent>
          </Card> : !loading && <Card className="border-amber-500/40">
              <CardContent className="p-5 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-sm text-foreground">حساب ابنك مش موجود في المنصة حاليًا — لو حصلت أي مشكلة تواصل مع المستر.</p>
              </CardContent>
            </Card>}

        {
    /* (2026-و39) كارت متابعة الفيديوهات — نسبة المشاهدة بتاعة الابن —
       بيتخفي لوحده لو البيانات مش متاحة (videos = null) */
  }
        {student && results && results.videos && <Card className="border-primary/20">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <MonitorPlay className="h-4.5 w-4.5 text-primary" />
                <h2 className="font-bold text-sm">متابعة الفيديوهات</h2>
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-sm font-semibold text-foreground">نسبة المشاهدة: {results.videos.percent}%</p>
                <p className="text-[11px] text-muted-foreground">
                  {results.videos.count === 0 ? "\u0627\u0628\u0646\u0643 \u0644\u0633\u0647 \u0645\u0627\u0641\u062A\u062D\u0634 \u0623\u064A \u0641\u064A\u062F\u064A\u0648" : "\u0627\u0628\u0646\u0643 \u062E\u0644\u0635 " + results.videos.completed + " \u0645\u0646 " + results.videos.count + " \u0641\u064A\u062F\u064A\u0648"}
                </p>
              </div>
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden" role="img" aria-label={"\u0646\u0633\u0628\u0629 \u0645\u0634\u0627\u0647\u062F\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A " + results.videos.percent + " \u0628\u0627\u0644\u0645\u0626\u0629"}>
                <div className="h-full rounded-full bg-primary/70" style={{ width: Math.min(100, Math.max(2, results.videos.percent)) + "%" }} />
              </div>
            </CardContent>
          </Card>}

        {
    /* الواجبات */
  }
        {student && <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <BookOpenCheck className="h-4.5 w-4.5 text-primary" />
                <h2 className="font-bold text-sm">الواجبات المسلمة</h2>
              </div>
              <ResultList
    rows={homeworks}
    icon="hw"
    emptyMsg="ابنك لسه ماسلمش أي واجب"
    type="homework"
    answersOpen={showAnswers}
    openId={openResultId}
    detailFor={function(id) {
      return answerDetails[id] || null;
    }}
    loadingId={loadingDetailId}
    onToggle={toggleResultDetail}
  />
            </CardContent>
          </Card>}

        {
    /* الامتحانات */
  }
        {student && <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4.5 w-4.5 text-primary" />
                <h2 className="font-bold text-sm">الامتحانات</h2>
              </div>
              <ResultList
    rows={exams}
    icon="ex"
    emptyMsg="ابنك لسه مااخدش أي امتحان"
    type="exam"
    answersOpen={showAnswers}
    openId={openResultId}
    detailFor={function(id) {
      return answerDetails[id] || null;
    }}
    loadingId={loadingDetailId}
    onToggle={toggleResultDetail}
  />
            </CardContent>
          </Card>}

        {student && <p className="text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5" />
            الدرجات بتتحدث فورًا بعد كل واجب أو امتحان
          </p>}
      </div>

      {
    /* (2026-و79) دايلوج إضافة طالب — ربط حساب موجود أو حساب جديد */
  }
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><UserPlus className="h-4.5 w-4.5 text-primary" />إضافة طالب لحسابك</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2">
              <Button type="button" size="sm" variant={addMode === "link" ? "default" : "outline"} className="flex-1 h-9" onClick={function() {
    setAddMode("link");
  }}>ربط حساب موجود</Button>
              <Button type="button" size="sm" variant={addMode === "create" ? "default" : "outline"} className="flex-1 h-9" onClick={function() {
    setAddMode("create");
  }}>حساب جديد لابنك</Button>
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">اسم الطالب {addMode === "link" ? "(\u0632\u064A \u0645\u0627 \u0647\u0648 \u0645\u062A\u0633\u062C\u0644 \u0628\u0627\u0644\u0638\u0628\u0637)" : ""}</Label>
                <Input value={fName} onChange={function(e) {
    setFName(e.target.value);
  }} placeholder="مثال: أحمد محمد علي" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">رقم تليفون الطالب</Label>
                <Input value={fPhone} onChange={function(e) {
    setFPhone(e.target.value);
  }} placeholder="01xxxxxxxxx" dir="ltr" inputMode="numeric" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{addMode === "link" ? "\u0628\u0627\u0633\u0648\u0631\u062F \u0627\u0644\u0637\u0627\u0644\u0628 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629" : "\u0628\u0627\u0633\u0648\u0631\u062F \u062C\u062F\u064A\u062F \u0644\u0644\u0637\u0627\u0644\u0628"}</Label>
                <form className="contents" noValidate autoComplete="current-password" onSubmit={function(e) { e.preventDefault(); }}><Input value={fPwd} onChange={function(e) {
    setFPwd(e.target.value);
  }} type="password" dir="ltr" name="password" /></form>
              </div>
              {addMode === "create" && <div className="space-y-1">
                  <Label className="text-xs">الصف الدراسي</Label>
                  <Input value={fGrade} onChange={function(e) {
    setFGrade(e.target.value);
  }} placeholder="مثال: تالتة إعدادي" />
                </div>}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {addMode === "link" ? "\u0647\u0631\u0628\u0637 \u062D\u0633\u0627\u0628 \u0627\u0628\u0646\u0643 \u0627\u0644\u0645\u0648\u062C\u0648\u062F \u0628\u062D\u0633\u0627\u0628\u0643 \u0643\u0648\u0644\u064A \u0623\u0645\u0631 \u2014 \u0644\u0627\u0632\u0645 \u0627\u0644\u0631\u0642\u0645 \u0648\u0627\u0644\u0627\u0633\u0645 \u0648\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u062A\u0637\u0627\u0628\u0642 \u062D\u0633\u0627\u0628\u0647\u060C \u0648\u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0643 \u064A\u0643\u0648\u0646 \u0647\u0648 \u0627\u0644\u0645\u0633\u062C\u0644 \u0639\u0644\u064A\u0647 \u0643\u0648\u0644\u064A \u0623\u0645\u0631." : "\u0647\u0646\u0639\u0645\u0644 \u062D\u0633\u0627\u0628 \u062C\u062F\u064A\u062F \u0644\u0627\u0628\u0646\u0643 \u0628\u062D\u0627\u0644\u0629 \xAB\u0641\u064A \u0627\u0646\u062A\u0638\u0627\u0631 \u0645\u0648\u0627\u0641\u0642\u0629 \u0627\u0644\u0645\u0633\u062A\u0631\xBB \u2014 \u0648\u0628\u0639\u062F \u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0629 \u0647\u064A\u0628\u0627\u0646 \u0641\u064A \u062D\u0633\u0627\u0628\u0643 \u0641\u0648\u0631\u064B\u0627."}
            </p>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={function() {
    setAddOpen(false);
  }} disabled={adding}>إلغاء</Button>
              <Button onClick={addStudent} disabled={adding || !fName.trim() || !fPhone.trim() || !fPwd.trim()}>
                {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                إضافة
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>;
}
