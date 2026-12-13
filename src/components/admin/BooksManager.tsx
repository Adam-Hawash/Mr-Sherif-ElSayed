// eslint-disable-next-line react-hooks/exhaustive-deps
"use client";
import { useAppStore, GRADES } from "@/stores/app-store";
import { chunkedUpload } from "@/lib/chunked-upload";
import { isDriveUrl, isDriveFolderUrl, extractDriveFileId } from "@/lib/drive";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen,
  Upload,
  Loader2,
  Trash2,
  FileDown,
  RefreshCw
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
var MAX_BOOK_MB = 60;
var CONFIRM_BOOK_MB = 40;
function formatBookSize(bytes) {
  var mb = (bytes || 0) / 1024 / 1024;
  if (mb >= 1) return mb.toFixed(1) + " MB";
  var kb = (bytes || 0) / 1024;
  return kb >= 1 ? kb.toFixed(0) + " KB" : String(bytes || 0) + " B";
}
export function BooksManager() {
  const adminId = useAppStore(function(s) {
    return s.currentAdmin?.id || "";
  });
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadPct, setUploadPct] = useState(-1);
  const [uploadMsg, setUploadMsg] = useState("");
  const [addMode, setAddMode] = useState("file");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [grade, setGrade] = useState("");
  const [usage, setUsage] = useState("both");
  const [sourceUrl, setSourceUrl] = useState("");
  const [file, setFile] = useState(null);
  const fileRef = useRef(null);
  var loadBooks = async function() {
    if (!adminId) return;
    setLoading(true);
    try {
      var res = await fetch("/api/admin/books?adminId=" + encodeURIComponent(adminId));
      var data = await res.json();
      if (res.ok) setBooks(data.books || []);
      else toast.error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0643\u062A\u0628");
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setLoading(false);
  };
  useEffect(function() {
    if (!adminId) return;
    loadBooks();
  }, [adminId]);
  var handleSaveLink = async function() {
    if (!adminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646");
      return;
    }
    if (!title.trim()) {
      toast.error("\u0627\u0643\u062A\u0628 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0643\u062A\u0627\u0628 \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    if (!sourceUrl.trim()) {
      toast.error("\u0627\u0644\u0635\u0642 \u0644\u064A\u0646\u0643 \u0627\u0644\u0643\u062A\u0627\u0628 \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    if (isDriveUrl(sourceUrl)) {
      if (isDriveFolderUrl(sourceUrl) || !extractDriveFileId(sourceUrl)) {
        toast.error("\u062F\u0647 \u0644\u064A\u0646\u0643 \u0645\u062C\u0644\u062F \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u2014 \u0644\u0627\u0632\u0645 \u0644\u064A\u0646\u0643 \u0645\u0644\u0641 \u0648\u0627\u062D\u062F: \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0644\u0641 \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u2192 \u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637", { duration: 9e3 });
        return;
      }
    }
    setSaving(true);
    try {
      var res = await fetch("/api/admin/books?adminId=" + encodeURIComponent(adminId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          sourceUrl: sourceUrl.trim(),
          grade,
          usage
        })
      });
      var data = await res.json();
      if (res.ok && (data.success || data.book)) {
        toast.success(isDriveUrl(sourceUrl) ? "\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0643\u062A\u0627\u0628 \u0645\u0646 \u062C\u0648\u062C\u0644 \u062F\u0631\u0627\u064A\u0641 \u2713 \u2014 \u0627\u0644\u0637\u0644\u0627\u0628 \u0647\u064A\u0634\u0648\u0641\u0648\u0647 \u0645\u062F\u0645\u0648\u062C \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629!" : "\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0643\u062A\u0627\u0628 \u0628\u0627\u0644\u0644\u064A\u0646\u0643 \u0627\u0644\u062E\u0627\u0631\u062C\u064A!");
        setTitle("");
        setDescription("");
        setGrade("");
        setSourceUrl("");
        await loadBooks();
      } else {
        toast.error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0643\u062A\u0627\u0628");
      }
    } catch (err) {
      toast.error(err.message || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setSaving(false);
  };
  var handleUpload = async function() {
    if (!adminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646");
      return;
    }
    if (!title.trim()) {
      toast.error("\u0627\u0643\u062A\u0628 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0643\u062A\u0627\u0628 \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    if (!file) {
      toast.error("\u0627\u062E\u062A\u0631 \u0645\u0644\u0641 \u0627\u0644\u0643\u062A\u0627\u0628 (PDF) \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    var sizeMb = file.size / 1024 / 1024;
    if (sizeMb > MAX_BOOK_MB) {
      toast.error("\u0627\u0644\u0645\u0644\u0641 \u0623\u0643\u0628\u0631 \u0645\u0646 " + MAX_BOOK_MB + " \u0645\u064A\u062C\u0627 \u2014 \u0627\u0633\u062A\u062E\u062F\u0645 \u0648\u0636\u0639 \xAB\u0644\u064A\u0646\u0643 \u062E\u0627\u0631\u062C\u064A\xBB \u0644\u0644\u0643\u062A\u0628 \u0627\u0644\u0643\u0628\u064A\u0631\u0629");
      return;
    }
    if (sizeMb > CONFIRM_BOOK_MB && !window.confirm("\u0627\u0644\u0645\u0644\u0641 " + sizeMb.toFixed(1) + " \u0645\u064A\u062C\u0627 \u2014 \u0627\u0644\u0631\u0641\u0639 \u0645\u0645\u0643\u0646 \u064A\u0627\u062E\u062F \u0648\u0642\u062A. \u062A\u0643\u0645\u0644\u061F")) {
      return;
    }
    setSaving(true);
    setUploadPct(0);
    setUploadMsg("");
    try {
      var up = await chunkedUpload(file, "books", function(pct) {
        setUploadPct(pct);
      }, function(msg) {
        setUploadMsg(msg);
      });
      if (!up || !up.filePath) throw new Error("\u0641\u0634\u0644 \u0631\u0641\u0639 \u0627\u0644\u0645\u0644\u0641 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
      var res = await fetch("/api/admin/books?adminId=" + encodeURIComponent(adminId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          filePath: up.filePath,
          fileName: file.name,
          fileType: file.type || "application/pdf",
          sizeBytes: file.size,
          grade,
          usage
        })
      });
      var data = await res.json();
      if (res.ok && (data.success || data.book)) {
        toast.success("\u062A\u0645 \u0631\u0641\u0639 \u0627\u0644\u0643\u062A\u0627\u0628 \u0628\u0646\u062C\u0627\u062D!");
        setTitle("");
        setDescription("");
        setGrade("");
        setFile(null);
        if (fileRef.current) fileRef.current.value = "";
        await loadBooks();
      } else {
        toast.error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0643\u062A\u0627\u0628");
      }
    } catch (err) {
      toast.error(err.message || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0631\u0641\u0639");
    }
    setSaving(false);
    setUploadPct(-1);
    setUploadMsg("");
  };
  var handleDelete = async function(b) {
    if (!adminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646");
      return;
    }
    if (!window.confirm('\u062D\u0630\u0641 "' + (b.title || "") + '" \u0646\u0647\u0627\u0626\u064A\u064B\u0627\u061F \u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0634 \u0647\u064A\u0634\u0648\u0641\u0647 \u062A\u0627\u0646\u064A.')) return;
    try {
      var res = await fetch("/api/admin/books?adminId=" + encodeURIComponent(adminId) + "&id=" + encodeURIComponent(b.id), { method: "DELETE" });
      var data = await res.json();
      if (res.ok && data.success) {
        toast.success("\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0643\u062A\u0627\u0628");
        setBooks(function(prev) {
          return prev.filter(function(x) {
            return x.id !== b.id;
          });
        });
      } else {
        toast.error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0630\u0641");
      }
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
  };
  return <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2"><BookOpen className="h-5 w-5 text-sky-500" />الكتب والملازم | Books</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {
    /* ===== (و43) مبدّل الوضع: رفع ملف أو لينك خارجي ===== */
  }
        <div className="flex gap-2 p-1 rounded-lg bg-muted">
          <button
    type="button"
    onClick={function() {
      setAddMode("file");
    }}
    className={"flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-sm font-medium transition-all " + (addMode === "file" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
  >
            📁 رفع ملف (للملفات الصغيرة ≤ 60MB)
          </button>
          <button
    type="button"
    onClick={function() {
      setAddMode("link");
    }}
    className={"flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-sm font-medium transition-all " + (addMode === "link" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
  >
            🔗 لينك خارجي (مستحسن للكتب الكبيرة)
          </button>
        </div>

        {
    /* ===== نموذج الرفع (ملف) ===== */
  }
        {addMode === "file" && <div className="p-4 rounded-xl border-2 border-dashed border-sky-400/40 bg-sky-50 dark:bg-sky-950/20 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">عنوان الكتاب *</Label>
              <Input value={title} onChange={function(e) {
    setTitle(e.target.value);
  }} placeholder="مثال: مذكرة الفصل الأول" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">الصف (اختياري)</Label>
              <select value={grade} onChange={function(e) {
    setGrade(e.target.value);
  }} className="w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm">
                <option value="">كل الصفوف</option>
                {GRADES.map(function(g) {
    return <option key={g} value={g}>{g}</option>;
  })}
              </select>
            </div>
          </div>
          {
    /* (2026-و79) الكتاب ده هيستخدم في إيه؟ — واجب / أسئلة / الاتنين */
  }
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">الكتاب ده هيستخدم في إيه؟</Label>
              <select value={usage} onChange={function(e) {
    setUsage(e.target.value);
  }} className="w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm">
                <option value="both">الواجبات والأسئلة (الاتنين)</option>
                <option value="homework">الواجبات بس</option>
                <option value="questions">الأسئلة بس</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">وصف مختصر (اختياري)</Label>
            <Input value={description} onChange={function(e) {
    setDescription(e.target.value);
  }} placeholder="مثال: شرح + مسائل الباب الأول" />
          </div>
          <div className="flex items-center gap-2">
            <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="hidden" onChange={function(e) {
    setFile(e.target.files?.[0] || null);
  }} />
            <Button type="button" variant="outline" onClick={function() {
    fileRef.current?.click();
  }} className="flex-1 border-sky-400/40 text-sky-700 dark:text-sky-400">
              <Upload className="h-4 w-4 ml-2" />{file ? file.name : "\u0627\u062E\u062A\u0631 \u0645\u0644\u0641 \u0627\u0644\u0643\u062A\u0627\u0628 (PDF) \u2014 \u0623\u0642\u0635\u0649 \u062D\u062C\u0645 60 \u0645\u064A\u062C\u0627"}
            </Button>
          </div>
          {file && <p className="text-xs text-muted-foreground text-center">{(file.size / 1024 / 1024).toFixed(1)} MB</p>}
          {uploadPct >= 0 && <div className="space-y-1">
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-sky-500 transition-all" style={{ width: uploadPct + "%" }} />
              </div>
              {uploadMsg && <p className="text-[11px] text-muted-foreground text-center">{uploadMsg}</p>}
            </div>}
          <Button className="w-full" onClick={handleUpload} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 ml-1 animate-spin" /> : <Upload className="h-4 w-4 ml-1" />}
            {saving ? "\u062C\u0627\u0631\u064A \u0627\u0644\u0631\u0641\u0639..." : "\u0631\u0641\u0639 \u0627\u0644\u0643\u062A\u0627\u0628"}
          </Button>
        </div>}

        {
    /* ===== (و43) نموذج اللينك الخارجي — من غير رفع ولا تخزين في قاعدة البيانات ===== */
  }
        {addMode === "link" && <div className="p-4 rounded-xl border-2 border-dashed border-violet-400/40 bg-violet-50 dark:bg-violet-950/20 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">عنوان الكتاب *</Label>
              <Input value={title} onChange={function(e) {
    setTitle(e.target.value);
  }} placeholder="مثال: كتاب الشرح الكامل" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">الصف (اختياري)</Label>
              <select value={grade} onChange={function(e) {
    setGrade(e.target.value);
  }} className="w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm">
                <option value="">كل الصفوف</option>
                {GRADES.map(function(g) {
    return <option key={g} value={g}>{g}</option>;
  })}
              </select>
            </div>
          </div>
          {
    /* (2026-و79) الكتاب ده هيستخدم في إيه؟ — واجب / أسئلة / الاتنين */
  }
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">الكتاب ده هيستخدم في إيه؟</Label>
              <select value={usage} onChange={function(e) {
    setUsage(e.target.value);
  }} className="w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm">
                <option value="both">الواجبات والأسئلة (الاتنين)</option>
                <option value="homework">الواجبات بس</option>
                <option value="questions">الأسئلة بس</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">وصف مختصر (اختياري)</Label>
            <Input value={description} onChange={function(e) {
    setDescription(e.target.value);
  }} placeholder="مثال: 300 صفحة — كامل المنهج" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">اللينك *</Label>
            <Input value={sourceUrl} onChange={function(e) {
    setSourceUrl(e.target.value);
  }} placeholder="https://drive.google.com/file/d/... أو أي لينك تحميل مباشر" dir="ltr" />
            {
    /* (2026-س1) مؤشر جوجل درايف الحي */
  }
            {sourceUrl.trim() && isDriveUrl(sourceUrl) && (isDriveFolderUrl(sourceUrl) || !extractDriveFileId(sourceUrl) ? <p className="text-[11px] text-red-600 dark:text-red-400">⚠ ده لينك مجلد — لازم لينك ملف واحد (افتح الملف → مشاركة → نسخ الرابط)</p> : <p className="text-[11px] text-emerald-600 dark:text-emerald-400">✓ لينك جوجل درايف — الطلاب هيشوفوا الكتاب مدموج جوه المنصة من غير ما يخرجوا</p>)}
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            💡 الكتاب الكبير (200MB+) مش بيتخزن في قاعدة البيانات خالص — بنحفظ اللينك بس.
            لينكات <b>جوجل درايف</b> بتتعرض مباشرة للطلاب جوه المنصة، وللاستخراج منها في وضع (كتاب — صفحات محددة) حط اللينك وهيتفتح أوتوماتيك.
          </p>
          <Button className="w-full" onClick={handleSaveLink} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 ml-1 animate-spin" /> : <BookOpen className="h-4 w-4 ml-1" />}
            {saving ? "\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638..." : "\u062D\u0641\u0638 \u0627\u0644\u0643\u062A\u0627\u0628 \u0628\u0627\u0644\u0644\u064A\u0646\u0643"}
          </Button>
        </div>}

        {
    /* ===== القايمة ===== */
  }
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">الكتب المتضافة ({books.length})</h3>
          <Button variant="outline" size="sm" onClick={loadBooks} disabled={loading || !adminId}><RefreshCw className={"h-3.5 w-3.5 ml-1" + (loading ? " animate-spin" : "")} />تحديث</Button>
        </div>

        {loading ? <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-sky-500" /></div> : books.length === 0 ? <div className="text-center py-10 text-muted-foreground">
            <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">مفيش كتب متضافة لسه — ارفع أول كتاب من الفورم اللي فوق</p>
          </div> : <div className="space-y-2">
            {books.map(function(b) {
    var isLinkBook = !!b.sourceUrl;
    var isDriveBook = isLinkBook && isDriveUrl(b.sourceUrl || "");
    return <div key={b.id} className="flex items-center gap-3 p-3 rounded-lg border bg-card">
                  <div className="h-9 w-9 rounded-lg bg-sky-500/10 flex items-center justify-center shrink-0">
                    <BookOpen className="h-4 w-4 text-sky-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm truncate">{b.title}</p>
                    <div className="flex items-center gap-2 flex-wrap text-[10px] text-muted-foreground">
                      {b.grade && <Badge variant="outline" className="text-[10px]">{b.grade}</Badge>}
                      {
      /* (2026-و79) بادج تصنيف الكتاب */
    }
                      {b.usage === "homework" && <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30">واجبات</Badge>}
                      {b.usage === "questions" && <Badge variant="outline" className="text-[10px] bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/30">أسئلة</Badge>}
                      {(!b.usage || b.usage === "both") && <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">واجبات + أسئلة</Badge>}
                      {isDriveBook ? <Badge variant="outline" className="text-[10px] border-emerald-500/50 text-emerald-600 dark:text-emerald-400" title="جوجل درايف">🟢 جوجل درايف</Badge> : isLinkBook ? <Badge variant="outline" className="text-[10px] border-violet-400/60 text-violet-600 dark:text-violet-400" title={b.sourceUrl}>🔗 لينك خارجي</Badge> : <span>{formatBookSize(b.sizeBytes)}</span>}
                      {b.createdAt && <span>{new Date(b.createdAt).toLocaleDateString("ar-EG")}</span>}
                      {b.description && <span className="truncate max-w-[200px] hidden sm:inline">{b.description}</span>}
                    </div>
                  </div>
                  <a
      href={isLinkBook ? b.sourceUrl : b.filePath + (b.filePath.indexOf("?") !== -1 ? "&" : "?") + "dl=1"}
      target="_blank"
      rel="noreferrer"
      className="shrink-0"
    >
                    <Button variant="outline" size="sm" className="h-8 gap-1"><FileDown className="h-3.5 w-3.5" />تحميل</Button>
                  </a>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive" onClick={function() {
      handleDelete(b);
    }} title="حذف">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>;
  })}
          </div>}
      </CardContent>
    </Card>;
}
