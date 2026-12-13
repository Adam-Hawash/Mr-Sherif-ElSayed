"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { CheckCircle2, Trash2, Search, ShieldBan, Smartphone, Monitor, Tablet } from "lucide-react";
export function RejectedStudentsPanel({ onStatsRefresh }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [search, setSearch] = useState("");
  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const [r1, r2] = await Promise.all([
        fetch("/api/students?status=rejected&pageSize=1000").then((res) => res.json()).catch(() => ({})),
        fetch("/api/students?status=refused&pageSize=1000").then((res) => res.json()).catch(() => ({}))
      ]);
      const a = r1 && r1.students || [];
      const b = r2 && r2.students || [];
      const seen = new Set(a.map((s) => s.id));
      setStudents([...a, ...b.filter((s) => !seen.has(s.id))]);
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0645\u0631\u0641\u0648\u0636\u064A\u0646");
    }
    setLoading(false);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const q = search.trim().toLowerCase();
  const list = q ? students.filter(function(s) {
    return (s.name || "").toLowerCase().indexOf(q) !== -1 || (s.phone || "").indexOf(q) !== -1 || (s.parentName || "").toLowerCase().indexOf(q) !== -1 || (s.parentPhone || "").indexOf(q) !== -1 || (s.grade || "").toLowerCase().indexOf(q) !== -1;
  }) : students;
  const restore = async (id, name) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/students/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved" })
      });
      if (!res.ok) throw new Error();
      toast.success(`\u062A\u0645 \u0642\u0628\u0648\u0644 \xAB${name}\xBB \u062A\u0627\u0646\u064A \u2014 \u0627\u0644\u062D\u0633\u0627\u0628 \u0631\u062C\u0639 \u0634\u063A\u0627\u0644 \u2705`);
      load(false);
      if (onStatsRefresh) onStatsRefresh();
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0625\u0631\u062C\u0627\u0639 \u0627\u0644\u062D\u0633\u0627\u0628 \u2014 \u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A");
    }
    setBusyId("");
  };
  const removeForever = async (id, name) => {
    if (!window.confirm(`\u062D\u0630\u0641 \xAB${name}\xBB \u0646\u0647\u0627\u0626\u064A\u064B\u0627 \u0628\u0643\u0644 \u0628\u064A\u0627\u0646\u0627\u062A\u0647\u061F \u0645\u0627 \u064A\u0642\u062F\u0631 \u064A\u062A\u0631\u062C\u0639\u0634 \u0628\u0639\u062F\u0647\u0627.`)) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/students/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0647\u0627\u0626\u064A\u064B\u0627");
      load(false);
      if (onStatsRefresh) onStatsRefresh();
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062D\u0630\u0641 \u0627\u0644\u0637\u0627\u0644\u0628");
    }
    setBusyId("");
  };
  const deviceIcon = (t) => t === "computer" ? <Monitor className="h-3.5 w-3.5" /> : t === "tablet" ? <Tablet className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />;
  return <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldBan className="h-5 w-5 text-red-600 dark:text-red-400" />
            <div>
              <CardTitle className="text-base">الطلاب المرفوضين</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                الحسابات المرفوضة (حارس أدوات المطوّر القديم أو رفض دفع أو إيقاف إداري) — زرار «قبول تاني» يرجّع الحساب شغال فورًا
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={students.length > 0 ? "destructive" : "secondary"}>{students.length} مرفوض</Badge>
            <div className="relative">
              <Search className="h-4 w-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
    value={search}
    onChange={(e) => setSearch(e.target.value)}
    placeholder="ابحث بالاسم أو رقم الطالب أو ولي الأمر..."
    className="pr-9 w-56"
  />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? <p className="text-sm text-muted-foreground py-8 text-center">جاري تحميل الطلاب المرفوضين…</p> : list.length === 0 ? <div className="py-10 text-center">
            <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500 mb-3" />
            <p className="font-bold text-sm">مفيش طلاب مرفوضين 🎉</p>
            <p className="text-xs text-muted-foreground mt-2">
              كل الحسابات في حالة سليمة — أي حساب يُرفض هيظهر هنا عشان ترجعه بضغطة واحدة
            </p>
          </div> : <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>الطالب</TableHead>
                  <TableHead>الصف</TableHead>
                  <TableHead>ولي الأمر</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>آخر تحديث</TableHead>
                  <TableHead className="text-left">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((s) => <TableRow key={s.id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-bold text-sm">{s.name}</span>
                        <span className="text-xs text-muted-foreground" dir="ltr">{s.phone}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">{s.grade || "\u2014"}</TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-xs font-medium">{s.parentName || "\u2014"}</span>
                        <span className="text-xs text-muted-foreground" dir="ltr">{s.parentPhone || ""}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="destructive">مرفوض</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{s.updatedAt ? new Date(s.updatedAt).toLocaleDateString("ar-EG") : "\u2014"}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 justify-end">
                        <Button
    size="sm"
    variant="default"
    disabled={busyId === s.id}
    onClick={() => restore(s.id, s.name)}
  >
                          <CheckCircle2 className="h-4 w-4" />
                          قبول تاني
                        </Button>
                        <Button
    size="sm"
    variant="ghost"
    disabled={busyId === s.id}
    className="text-destructive hover:text-destructive hover:bg-destructive/10"
    onClick={() => removeForever(s.id, s.name)}
  >
                          <Trash2 className="h-4 w-4" />
                          حذف
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>)}
              </TableBody>
            </Table>
          </div>}
        <p className="text-[11px] text-muted-foreground mt-3 leading-relaxed">
          بعد «قبول تاني» الطالب يقدر يسجل دخول فورًا بنفس رقمه وكلمة سره — والرفض القديم بيتشال نهائيًا من سجل الحالة.
        </p>
      </CardContent>
    </Card>;
}
