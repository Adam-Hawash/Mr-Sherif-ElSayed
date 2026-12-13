"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Wallet,
  Check,
  X,
  Loader2,
  Eye,
  Trash2,
  Smartphone,
  CreditCard,
  Image as ImageIcon,
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  Receipt,
  Users,
  UserCheck,
  Lock,
  Unlock,
  Video,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { PlatformLoader } from "@/components/PlatformLoader";
import Image from "next/image";
var methodLabels = {
  vodafone_cash: { label: "\u0641\u0648\u062F\u0627\u0641\u0648\u0646 \u0643\u0627\u0634", icon: Smartphone, color: "text-red-600 bg-red-100 dark:bg-red-900/30" },
  instapay: { label: "\u0625\u0646\u0633\u062A\u0627 \u0628\u0627\u064A", icon: CreditCard, color: "text-violet-600 bg-violet-100 dark:bg-violet-900/30" },
  fawry: { label: "\u0641\u0648\u0631\u064A", icon: CreditCard, color: "text-blue-600 bg-blue-100 dark:bg-blue-900/30" }
};
var statusConfig = {
  pending: { label: "\u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", icon: Clock },
  approved: { label: "\u0645\u0642\u0628\u0648\u0644", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400", icon: CheckCircle2 },
  rejected: { label: "\u0645\u0631\u0641\u0648\u0636", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", icon: XCircle }
};
var studentStatusConfig = {
  pending: { label: "\u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", icon: Clock },
  approved: { label: "\u0645\u0642\u0628\u0648\u0644 (\u0645\u062C\u0627\u0646\u064A)", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400", icon: CheckCircle2 },
  rejected: { label: "\u0645\u0631\u0641\u0648\u0636", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", icon: XCircle },
  paid: { label: "\u0645\u0634\u0627\u0647\u062F\u0629 \u0628\u0641\u0644\u0648\u0633", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", icon: Wallet }
};
export function PaymentsPanel({ onRefresh }) {
  const [subTab, setSubTab] = useState("payments");
  const [payments, setPayments] = useState([]);
  const [counts, setCounts] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");
  const [search, setSearch] = useState("");
  const [viewingReceipt, setViewingReceipt] = useState(null);
  const [receiptBlobUrl, setReceiptBlobUrl] = useState(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptZoomUrl, setReceiptZoomUrl] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [showRejectNotes, setShowRejectNotes] = useState(null);
  const [rejectNotes, setRejectNotes] = useState("");
  const [showApproveConfirm, setShowApproveConfirm] = useState(null);
  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [expandedStudent, setExpandedStudent] = useState(null);
  const [studentVideos, setStudentVideos] = useState([]);
  const [studentVideosLoading, setStudentVideosLoading] = useState(false);
  const [accessActionLoading, setAccessActionLoading] = useState(null);
  const [statusLoading, setStatusLoading] = useState(null);
  var loadPayments = async function(showLoader = true) {
    if (showLoader) setLoading(true);
    try {
      var params = new URLSearchParams({ pageSize: "100" });
      if (filter !== "all") params.set("status", filter);
      var res = await fetch("/api/payments?" + params);
      if (!res.ok) {
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u062F\u0641\u0648\u0639\u0627\u062A");
        setLoading(false);
        return;
      }
      var data = await res.json();
      setPayments(data.payments || []);
      setCounts(data.counts || { total: 0, pending: 0, approved: 0, rejected: 0 });
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setLoading(false);
  };
  useEffect(function() {
    loadPayments();
  }, [filter]);
  var loadStudents = async function() {
    setStudentsLoading(true);
    try {
      var res = await fetch("/api/students?pageSize=200");
      if (res.ok) {
        var data = await res.json();
        setStudents(data.students || []);
      }
    } catch {
    }
    setStudentsLoading(false);
  };
  useEffect(function() {
    if (subTab === "students") loadStudents();
  }, [subTab]);
  var loadStudentVideos = async function(studentId, studentGrade) {
    setStudentVideosLoading(true);
    try {
      var videosRes = await fetch("/api/videos?grade=" + encodeURIComponent(studentGrade) + "&pageSize=100");
      var videosData = await videosRes.json();
      var gradeVideos = videosData.videos || [];
      var payRes = await fetch("/api/payments?studentId=" + studentId + "&status=approved&pageSize=200");
      var payData = await payRes.json();
      var approvedPayments = payData.payments || [];
      var approvedVideoIds = new Set(approvedPayments.map(function(p) {
        return p.videoId;
      }).filter(Boolean));
      var accessRes = await fetch("/api/video-access?studentId=" + studentId);
      var accessData = await accessRes.json();
      var accessVideoIds = new Set((accessData.accesses || []).map(function(a) {
        return a.videoId;
      }));
      var unlockedIds = /* @__PURE__ */ new Set([...approvedVideoIds, ...accessVideoIds]);
      var enriched = gradeVideos.map(function(v) {
        return {
          ...v,
          isUnlocked: unlockedIds.has(v.id),
          unlockReason: accessVideoIds.has(v.id) ? "granted" : approvedVideoIds.has(v.id) ? "payment" : "none"
        };
      });
      setStudentVideos(enriched);
    } catch {
      setStudentVideos([]);
    }
    setStudentVideosLoading(false);
  };
  var handleToggleStudent = function(student) {
    if (expandedStudent === student.id) {
      setExpandedStudent(null);
      setStudentVideos([]);
    } else {
      setExpandedStudent(student.id);
      loadStudentVideos(student.id, student.grade);
    }
  };
  var handleStatusChange = async function(studentId, newStatus) {
    setStatusLoading(studentId);
    try {
      var res = await fetch("/api/students/" + studentId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        var label = newStatus === "approved" ? "\u0645\u0642\u0628\u0648\u0644 (\u0645\u062C\u0627\u0646\u064A)" : newStatus === "rejected" ? "\u0645\u0631\u0641\u0648\u0636 (\u0628\u0641\u0644\u0648\u0633)" : newStatus;
        toast.success("\u062A\u0645 \u062A\u063A\u064A\u064A\u0631 \u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0625\u0644\u0649: " + label);
        loadStudents();
        onRefresh();
        if (expandedStudent === studentId) {
          var st = students.find(function(s) {
            return s.id === studentId;
          });
          if (st) loadStudentVideos(studentId, st.grade);
        }
      } else {
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u062D\u0627\u0644\u0629");
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setStatusLoading(null);
  };
  var handleDeleteStudent = async function(studentId) {
    try {
      var res = await fetch("/api/students/" + studentId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "rejected" })
      });
      if (res.ok) {
        toast.success('Student rejected and removed \u2014 if he tries to log in again he will get "Your account has been rejected"');
        if (expandedStudent === studentId) {
          setExpandedStudent(null);
          setStudentVideos([]);
        }
        loadStudents();
        onRefresh();
      } else {
        toast.error("Error rejecting student");
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
  };
  var handleGrantAccess = async function(studentId, videoId, videoTitle) {
    setAccessActionLoading(studentId + "_" + videoId);
    try {
      var res = await fetch("/api/video-access/grant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, videoId })
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0641\u062A\u062D \u0627\u0644\u0641\u064A\u062F\u064A\u0648: " + videoTitle);
        var st = students.find(function(s) {
          return s.id === studentId;
        });
        if (st) loadStudentVideos(studentId, st.grade);
      } else {
        toast.error("\u062E\u0637\u0623");
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setAccessActionLoading(null);
  };
  var handleRemoveAccess = async function(studentId, videoId, videoTitle) {
    setAccessActionLoading(studentId + "_" + videoId);
    try {
      var res = await fetch("/api/video-access/grant", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, videoId })
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0625\u063A\u0644\u0627\u0642 \u0627\u0644\u0641\u064A\u062F\u064A\u0648: " + videoTitle);
        var st = students.find(function(s) {
          return s.id === studentId;
        });
        if (st) loadStudentVideos(studentId, st.grade);
      } else {
        toast.error("\u062E\u0637\u0623");
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setAccessActionLoading(null);
  };
  var filteredPayments = payments.filter(function(p) {
    if (!search.trim()) return true;
    var s = search.toLowerCase();
    return (p.studentName || "").toLowerCase().includes(s) || (p.videoTitle || "").toLowerCase().includes(s) || (p.method || "").toLowerCase().includes(s) || String(p.amount).includes(s);
  });
  var filteredStudents = students.filter(function(st) {
    if (!studentSearch.trim()) return true;
    var s = studentSearch.toLowerCase();
    return (st.name || "").toLowerCase().includes(s) || (st.phone || "").includes(s) || (st.grade || "").toLowerCase().includes(s);
  });
  var handleViewReceipt = async function(paymentId) {
    var payment = payments.find(function(p) {
      return p.id === paymentId;
    });
    if (!payment || !payment.receiptPath) {
      toast.error("\u0644\u0627 \u064A\u0648\u062C\u062F \u0625\u064A\u0635\u0627\u0644");
      return;
    }
    setViewingReceipt(paymentId);
    setReceiptLoading(true);
    setReceiptBlobUrl(null);
    try {
      var receiptMediaId = String(payment.receiptPath || "");
      if (receiptMediaId.indexOf("/api/files/") === 0) receiptMediaId = receiptMediaId.split("/").pop() || "";
      var res = await fetch("/api/files/" + receiptMediaId);
      if (res.ok) {
        var blob = await res.blob();
        setReceiptBlobUrl(URL.createObjectURL(blob));
      } else {
        toast.error("\u0641\u0634\u0644 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0625\u064A\u0635\u0627\u0644");
        setViewingReceipt(null);
      }
    } catch {
      toast.error("\u062E\u0637\u0623");
      setViewingReceipt(null);
    }
    setReceiptLoading(false);
  };
  var notifyPaymentsChanged = function() {
    try {
      window.dispatchEvent(new Event("mg_payments_changed"));
    } catch (e) {
    }
  };
  var handleApprove = async function(paymentId) {
    setActionLoading(paymentId);
    try {
      var res = await fetch("/api/payments/" + paymentId, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "approved" }) });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0642\u0628\u0648\u0644 \u0627\u0644\u062F\u0641\u0639 \u0628\u0646\u062C\u0627\u062D");
        loadPayments(false);
        onRefresh();
        notifyPaymentsChanged();
        setShowApproveConfirm(null);
      } else {
        var d = await res.json();
        toast.error(d.error || "\u062E\u0637\u0623");
      }
    } catch {
      toast.error("\u062E\u0637\u0623");
    }
    setActionLoading(null);
  };
  var handleReject = async function(paymentId) {
    setActionLoading(paymentId);
    try {
      var res = await fetch("/api/payments/" + paymentId, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "rejected", adminNotes: rejectNotes }) });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0631\u0641\u0636 \u0627\u0644\u062F\u0641\u0639");
        loadPayments(false);
        onRefresh();
        notifyPaymentsChanged();
        setShowRejectNotes(null);
        setRejectNotes("");
      } else {
        var d = await res.json();
        toast.error(d.error || "\u062E\u0637\u0623");
      }
    } catch {
      toast.error("\u062E\u0637\u0623");
    }
    setActionLoading(null);
  };
  var handleDelete = async function(paymentId) {
    if (!confirm("\u0647\u0644 \u0623\u0646\u062A \u0645\u062A\u0623\u0643\u062F\u061F")) return;
    try {
      var res = await fetch("/api/payments/" + paymentId, { method: "DELETE" });
      if (res.ok) {
        toast.success("\u062A\u0645 \u0627\u0644\u062D\u0630\u0641");
        loadPayments(false);
        onRefresh();
        notifyPaymentsChanged();
      } else {
        toast.error("\u062E\u0637\u0623");
      }
    } catch {
      toast.error("\u062E\u0637\u0623");
    }
  };
  var closeReceiptDialog = function() {
    if (receiptBlobUrl) URL.revokeObjectURL(receiptBlobUrl);
    setViewingReceipt(null);
    setReceiptBlobUrl(null);
  };
  return <>
      {
    /* Sub-tab switcher */
  }
      <div className="flex gap-2 mb-4">
        <Button variant={subTab === "payments" ? "default" : "outline"} size="sm" onClick={function() {
    setSubTab("payments");
  }}>
          <Wallet className="h-4 w-4 ml-1" />
          المدفوعات
          {counts.pending > 0 && <Badge className="mr-2 h-5 w-5 p-0 flex items-center justify-center text-[10px] bg-amber-500 text-white">{counts.pending}</Badge>}
        </Button>
        <Button variant={subTab === "students" ? "default" : "outline"} size="sm" onClick={function() {
    setSubTab("students");
  }}>
          <Users className="h-4 w-4 ml-1" />
          الطلاب
        </Button>
      </div>

      {
    /* ===== PAYMENTS TAB ===== */
  }
      {subTab === "payments" && <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={function() {
    setFilter("pending");
  }}>
              <CardContent className="p-3 text-center">
                <Clock className="h-5 w-5 text-amber-500 mx-auto mb-1" />
                <p className="text-xl font-bold text-amber-600 dark:text-amber-400">{counts.pending}</p>
                <p className="text-[10px] text-muted-foreground">قيد المراجعة</p>
              </CardContent>
            </Card>
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={function() {
    setFilter("approved");
  }}>
              <CardContent className="p-3 text-center">
                <CheckCircle2 className="h-5 w-5 text-emerald-500 mx-auto mb-1" />
                <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{counts.approved}</p>
                <p className="text-[10px] text-muted-foreground">مقبول</p>
              </CardContent>
            </Card>
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={function() {
    setFilter("rejected");
  }}>
              <CardContent className="p-3 text-center">
                <XCircle className="h-5 w-5 text-red-500 mx-auto mb-1" />
                <p className="text-xl font-bold text-red-600 dark:text-red-400">{counts.rejected}</p>
                <p className="text-[10px] text-muted-foreground">مرفوض</p>
              </CardContent>
            </Card>
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={function() {
    setFilter("all");
  }}>
              <CardContent className="p-3 text-center">
                <Receipt className="h-5 w-5 text-primary mx-auto mb-1" />
                <p className="text-xl font-bold">{counts.total}</p>
                <p className="text-[10px] text-muted-foreground">الإجمالي</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-primary" />
                  إدارة المدفوعات
                </CardTitle>
                <div className="flex gap-2 items-center flex-wrap">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input value={search} onChange={function(e) {
    setSearch(e.target.value);
  }} placeholder="بحث..." className="h-8 w-44 pr-8 text-xs" />
                  </div>
                  <div className="flex gap-1 bg-muted rounded-lg p-1">
                    {["pending", "all", "approved", "rejected"].map(function(f) {
    return <Button key={f} variant={filter === f ? "default" : "ghost"} size="sm" className="text-xs h-7 px-2" onClick={function() {
      setFilter(f);
    }}>{f === "pending" ? "\u0645\u0639\u0644\u0642" : f === "approved" ? "\u0645\u0642\u0628\u0648\u0644" : f === "rejected" ? "Rejected" : "\u0627\u0644\u0643\u0644"}</Button>;
  })}
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : filteredPayments.length === 0 ? <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Wallet className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">لا يوجد مدفوعات</p>
                </div> : <div className="space-y-3 max-h-[600px] overflow-y-auto custom-scrollbar">
                  {filteredPayments.map(function(p) {
    var method = methodLabels[p.method] || { label: p.method, icon: Wallet, color: "text-muted-foreground bg-muted" };
    var status = statusConfig[p.status] || statusConfig.pending;
    var MethodIcon = method.icon;
    var StatusIcon = status.icon;
    return <div key={p.id} className={"p-4 rounded-xl border transition-all " + (p.status === "pending" ? "border-amber-200 dark:border-amber-800/50 bg-amber-50/50 dark:bg-amber-900/10" : "bg-card")}>
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <span className="font-semibold text-sm">{p.studentName || "\u0637\u0627\u0644\u0628"}</span>
                              <Badge className={"text-[10px] " + status.color}><StatusIcon className="h-3 w-3 ml-1" />{status.label}</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">فيديو: {p.videoTitle || "\u2014"}</p>
                          </div>
                          <div className="text-left shrink-0">
                            <p className="text-lg font-bold text-primary">{p.amount} <span className="text-xs font-normal text-muted-foreground">ج.م</span></p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 flex-wrap mb-3">
                          <div className={"flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium " + method.color}><MethodIcon className="h-3.5 w-3.5" />{method.label}</div>
                          <span className="text-[10px] text-muted-foreground">{new Date(p.createdAt).toLocaleDateString("ar-EG")}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {p.receiptPath && <Button size="sm" variant="outline" className="text-xs h-8" onClick={function() {
      handleViewReceipt(p.id);
    }}><Eye className="h-3.5 w-3.5 ml-1" />الإيصال</Button>}
                          {p.status === "pending" && <>
                            <Button size="sm" className="text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={function() {
      setShowApproveConfirm(p.id);
    }} disabled={actionLoading === p.id}>{actionLoading === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3 ml-1" />}قبول</Button>
                            <Button size="sm" variant="outline" className="text-xs h-8 text-destructive" onClick={function() {
      setShowRejectNotes(p.id);
      setRejectNotes("");
    }} disabled={actionLoading === p.id}>{actionLoading === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3 ml-1" />}رفض</Button>
                          </>}
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive ml-auto" onClick={function() {
      handleDelete(p.id);
    }}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </div>;
  })}
                </div>}
            </CardContent>
          </Card>
        </>}

      {
    /* ===== STUDENTS TAB ===== */
  }
      {subTab === "students" && <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                حالة الطلاب والفيديوهات
              </CardTitle>
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input value={studentSearch} onChange={function(e) {
    setStudentSearch(e.target.value);
  }} placeholder="بحث بالاسم أو الصف..." className="h-8 w-52 pr-8 text-xs" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {studentsLoading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : filteredStudents.length === 0 ? <div className="flex flex-col items-center justify-center py-16 text-center">
                <Users className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">لا يوجد طلاب</p>
              </div> : <div className="space-y-2 max-h-[600px] overflow-y-auto custom-scrollbar">
                {filteredStudents.map(function(st) {
    var isExpanded = expandedStudent === st.id;
    var stConf = studentStatusConfig[st.status] || studentStatusConfig.pending;
    var StIcon = stConf.icon;
    return <div key={st.id} className="rounded-xl border bg-card overflow-hidden">
                      <div className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/30 transition-colors" onClick={function() {
      handleToggleStudent(st);
    }}>
                        <div className={"h-9 w-9 rounded-full flex items-center justify-center shrink-0 " + (st.status === "approved" ? "bg-emerald-100 dark:bg-emerald-900/30" : st.status === "rejected" ? "bg-red-100 dark:bg-red-900/30" : "bg-amber-100 dark:bg-amber-900/30")}>
                          <UserCheck className={"h-4 w-4 " + (st.status === "approved" ? "text-emerald-600" : st.status === "rejected" ? "text-red-600" : "text-amber-600")} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold truncate">{st.name}</p>
                          <p className="text-[10px] text-muted-foreground">{st.grade} · {st.phone}</p>
                        </div>
                        <Badge className={"text-[10px] " + stConf.color}>
                          <StIcon className={"h-3 w-3 ml-1"} />
                          {stConf.label}
                        </Badge>
                        {isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
                      </div>

                      {isExpanded && <div className="border-t p-3 bg-muted/20 space-y-3">
                          {
      /* Status change buttons */
    }
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] text-muted-foreground ml-1">تغيير الحالة:</span>
                            {st.status !== "approved" && <Button size="sm" variant="outline" className={"text-xs h-7 " + (st.status === "approved" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "")} onClick={function(e) {
      e.stopPropagation();
      handleStatusChange(st.id, "approved");
    }} disabled={statusLoading === st.id}>
                                {statusLoading === st.id ? <Loader2 className="h-3 w-3 animate-spin ml-1" /> : <Check className="h-3 w-3 ml-1" />}
                                مقبول (مجاني)
                              </Button>}
{st.status !== "paid" && <Button size="sm" variant="outline" className="text-xs h-7 border-amber-500 text-amber-700 hover:bg-amber-50" onClick={function(e) {
      e.stopPropagation();
      handleStatusChange(st.id, "paid");
    }} disabled={statusLoading === st.id}>
  {statusLoading === st.id ? <Loader2 className="h-3 w-3 animate-spin ml-1" /> : <Wallet className="h-3 w-3 ml-1" />}
  مشاهدة بفلوس
  </Button>}
                            <Button size="sm" variant="ghost" className="text-xs h-7 text-destructive hover:bg-destructive/10" onClick={function(e) {
      e.stopPropagation();
      handleDeleteStudent(st.id);
    }}>
                              <Trash2 className="h-3 w-3 ml-1" />
                              حذف من المنصة
                            </Button>
                          </div>

                          {
      /* Videos list */
    }
                          {studentVideosLoading ? <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div> : studentVideos.length === 0 ? <div className="text-center py-6">
                              <Video className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                              <p className="text-xs text-muted-foreground">لا توجد فيديوهات لهذا الصف</p>
                            </div> : <div className="space-y-2">
                              <p className="text-xs font-semibold text-muted-foreground mb-2">فيديوهات الصف ({studentVideos.length}) — {st.status === "approved" ? "\u0627\u0644\u0637\u0627\u0644\u0628 \u064A\u0634\u0648\u0641 \u0627\u0644\u0643\u0644 \u0645\u062C\u0627\u0646\u0627\u064B" : "\u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u062D\u062A\u0627\u062C \u064A\u062F\u0641\u0639 \u0644\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A \u0627\u0644\u0645\u062F\u0641\u0648\u0639\u0629"}</p>
                              {studentVideos.map(function(v) {
      var loading2 = accessActionLoading === st.id + "_" + v.id;
      var isFree = !v.price || v.price === 0;
      var isUnlocked = v.isUnlocked || st.status === "approved";
      return <div key={v.id} className={"flex items-center gap-3 p-2.5 rounded-lg bg-background border " + (isUnlocked ? "border-emerald-500/30" : "")}>
                                    <div className={"h-8 w-8 rounded-lg flex items-center justify-center shrink-0 " + (isUnlocked ? "bg-emerald-100 dark:bg-emerald-900/30" : "bg-red-100 dark:bg-red-900/30")}>
                                      {isUnlocked ? <Unlock className="h-4 w-4 text-emerald-600" /> : <Lock className="h-4 w-4 text-red-600" />}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-medium truncate">{v.title}</p>
                                      <div className="flex items-center gap-2">
                                        <p className="text-[10px] text-muted-foreground">{isFree ? "\u0645\u062C\u0627\u0646\u064A" : v.price + " \u062C.\u0645"}</p>
                                        {isUnlocked && <span className="text-[9px] text-emerald-600">{v.unlockReason === "payment" ? "\u2713 \u0645\u062F\u0641\u0648\u0639" : v.unlockReason === "granted" ? "\u2713 \u0645\u0641\u062A\u0648\u062D" : "\u2713 \u0645\u062C\u0627\u0646\u064A (\u0645\u0642\u0628\u0648\u0644)"}</span>}
                                      </div>
                                    </div>
                                    {!isFree && st.status !== "approved" && <Button size="sm" variant="ghost" className={"h-7 w-7 p-0 shrink-0 " + (isUnlocked ? "text-emerald-600 hover:bg-emerald-50" : "text-blue-600 hover:bg-blue-50")} onClick={function(e) {
        e.stopPropagation();
        isUnlocked ? handleRemoveAccess(st.id, v.id, v.title) : handleGrantAccess(st.id, v.id, v.title);
      }} disabled={loading2}>
                                        {loading2 ? <Loader2 className="h-3 w-3 animate-spin" /> : isUnlocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                                      </Button>}
                                  </div>;
    })}
                            </div>}
                        </div>}
                    </div>;
  })}
              </div>}
          </CardContent>
        </Card>}

      {
    /* Receipt Dialog */
  }
      {viewingReceipt && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={closeReceiptDialog}>
          <div className="bg-card border rounded-2xl p-4 w-full max-w-lg mx-4 shadow-2xl" onClick={function(e) {
    e.stopPropagation();
  }}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm flex items-center gap-2"><ImageIcon className="h-4 w-4 text-primary" />صورة الإيصال</h3>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={closeReceiptDialog}><X className="h-4 w-4" /></Button>
            </div>
            {receiptLoading ? <PlatformLoader variant="compact" label="جاري فتح صورة الإيصال..." /> : receiptBlobUrl ? <div
    className="relative rounded-lg overflow-hidden border bg-black/5 aspect-[3/4] max-h-[70vh] cursor-zoom-in"
    onClick={function() {
      setReceiptZoomUrl(receiptBlobUrl);
    }}
    title="اضغط تكبير الصورة بالكامل"
  >
                <Image src={receiptBlobUrl} alt="إيصال" fill className="object-contain" unoptimized />
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/75 text-white text-[11px] font-bold px-3 py-1 pointer-events-none">🔍 اضغط تكبير الصورة بالكامل</div>
              </div> : <p className="text-center py-10 text-sm text-muted-foreground">فشل التحميل</p>}
          </div>
        </div>}

      {
    /* (ز19) تكبير الإيصال — الشاشة الكاملة بالحجم الطبيعي (سكرول + تكبير بنص فوق الصورة) */
  }
      {receiptZoomUrl && <div className="fixed inset-0 z-[120] bg-black/95 overflow-auto" onClick={function() {
    setReceiptZoomUrl(null);
  }}>
          <div className="min-h-full w-full flex items-start justify-center p-3 sm:p-6">
            {
    /* eslint-disable-next-line @next/next/no-img-element */
  }
            <img src={receiptZoomUrl} alt="إيصال بحجم كامل" className="max-w-none w-auto" style={{ minWidth: "min(90vw, 640px)" }} onClick={function(e) {
    e.stopPropagation();
  }} />
          </div>
          <div className="fixed top-3 left-3 flex items-center gap-2">
            <Button variant="outline" size="sm" className="bg-black/60 text-white border-white/30 hover:bg-black/80" onClick={function() {
    setReceiptZoomUrl(null);
  }}><X className="h-4 w-4 ml-1" />قفل</Button>
            <span className="rounded-full bg-black/60 text-white text-[11px] font-bold px-3 py-1.5">دوس في أي مكان برة الصورة تقفل</span>
          </div>
        </div>}

      {
    /* Approve Confirm Dialog */
  }
      {showApproveConfirm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={function() {
    setShowApproveConfirm(null);
  }}>
          <div className="bg-card border rounded-2xl p-6 w-full max-w-sm mx-4 shadow-2xl" onClick={function(e) {
    e.stopPropagation();
  }}>
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="h-14 w-14 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center"><CheckCircle2 className="h-7 w-7 text-emerald-600" /></div>
              <div>
                <h3 className="font-bold text-lg">تأكيد القبول</h3>
                <p className="text-sm text-muted-foreground mt-1">سيتم تفعيل الوصول للفيديو</p>
              </div>
              <div className="flex gap-2 w-full">
                <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={function() {
    handleApprove(showApproveConfirm);
  }} disabled={actionLoading === showApproveConfirm}>{actionLoading === showApproveConfirm ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 ml-1" />}نعم</Button>
                <Button variant="outline" className="flex-1" onClick={function() {
    setShowApproveConfirm(null);
  }}>إلغاء</Button>
              </div>
            </div>
          </div>
        </div>}

      {
    /* Reject Dialog */
  }
      {showRejectNotes && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={function() {
    setShowRejectNotes(null);
  }}>
          <div className="bg-card border rounded-2xl p-6 w-full max-w-sm mx-4 shadow-2xl" onClick={function(e) {
    e.stopPropagation();
  }}>
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="h-14 w-14 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center"><XCircle className="h-7 w-7 text-red-600" /></div>
              <div className="w-full text-right">
                <h3 className="font-bold text-lg">سبب الرفض (اختياري)</h3>
              </div>
              <Textarea value={rejectNotes} onChange={function(e) {
    setRejectNotes(e.target.value);
  }} placeholder="مثال: الإيصال غير واضح..." rows={3} className="w-full text-sm" />
              <div className="flex gap-2 w-full">
                <Button className="flex-1 bg-red-600 hover:bg-red-700 text-white" onClick={function() {
    handleReject(showRejectNotes);
  }} disabled={actionLoading === showRejectNotes}>{actionLoading === showRejectNotes ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4 ml-1" />}رفض</Button>
                <Button variant="outline" className="flex-1" onClick={function() {
    setShowRejectNotes(null);
    setRejectNotes("");
  }}>إلغاء</Button>
              </div>
            </div>
          </div>
        </div>}
    </>;
}
