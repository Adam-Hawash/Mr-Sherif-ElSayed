"use client";
import { getMyPhone } from "@/lib/my-identity";
import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Send, MessageSquarePlus, CheckCircle2, Clock3, User, Phone, GraduationCap, Bot } from "lucide-react";
import { toast } from "sonner";
export function StudentComplaints({ studentId, studentName, studentPhone, grade }) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [mine, setMine] = useState([]);
  const [loading, setLoading] = useState(true);
  const loadMine = useCallback(async function() {
    if (!studentId) return;
    try {
      const res = await fetch("/api/complaints?studentId=" + encodeURIComponent(studentId) + "&phone=" + encodeURIComponent(getMyPhone()));
      const data = await res.json();
      setMine(Array.isArray(data.complaints) ? data.complaints : []);
    } catch (e) {
    } finally {
      setLoading(false);
    }
  }, [studentId]);
  useEffect(function() {
    loadMine();
  }, [loadMine]);
  useEffect(function() {
    if (!studentId) return;
    var t = setInterval(function() {
      if (!document.hidden) loadMine();
    }, 6e4);
    function onVis() {
      if (!document.hidden) loadMine();
    }
    document.addEventListener("visibilitychange", onVis);
    return function() {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [studentId, loadMine]);
  async function submit() {
    const msg = message.trim();
    if (msg.length < 3) {
      toast.error("\u0627\u0643\u062A\u0628 \u0627\u0644\u0645\u0634\u0643\u0644\u0629 \u0627\u0644\u0623\u0648\u0644 \u{1F642}");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, message: msg })
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
        return;
      }
      toast.success(data.message || "\u0648\u0635\u0644\u062A \u0634\u0643\u0648\u0627\u0643 \u0644\u0644\u0645\u0633\u062A\u0631 \u2705");
      setMessage("");
      loadMine();
    } catch (e) {
      toast.error("\u0627\u0644\u0634\u0628\u0643\u0629 \u0641\u064A\u0647\u0627 \u0645\u0634\u0643\u0644\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setSending(false);
    }
  }
  return <div className="space-y-4 max-w-2xl mx-auto">
      {
    /* كارت إرسال شكوى */
  }
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-primary" />
            عندك مشكلة؟ اكتبها هنا
          </CardTitle>
          <p className="text-xs text-muted-foreground">مشكلتك هتوصل للمستر شخصيًا وبيتصلحها بإذن الله</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {
    /* بيانات الطالب — تلقائي من حسابه */
  }
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary" className="gap-1 py-1.5"><User className="h-3 w-3" />{studentName || "\u0637\u0627\u0644\u0628"}</Badge>
            {studentPhone && <Badge variant="secondary" className="gap-1 py-1.5" dir="ltr"><Phone className="h-3 w-3" />{studentPhone}</Badge>}
            {grade && <Badge variant="secondary" className="gap-1 py-1.5"><GraduationCap className="h-3 w-3" />{grade}</Badge>}
          </div>
          <textarea
    value={message}
    onChange={function(e) {
      setMessage(e.target.value);
    }}
    placeholder="اكتب مشكلتك بالتفصيل... (مثال: الفيديو مش بيفتح / الواجب مش نازل / عاوز أفهم حاجة في الحصة)"
    rows={4}
    maxLength={4e3}
    className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm min-h-[96px] resize-y focus:outline-none focus:ring-2 focus:ring-primary/40"
  />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-muted-foreground">{message.length}/4000</span>
            <Button onClick={submit} disabled={sending || message.trim().length < 3} className="min-h-[44px]">
              {sending ? <Loader2 className="h-4 w-4 ml-1 animate-spin" /> : <Send className="h-4 w-4 ml-1" />}
              ابعت الشكوى
            </Button>
          </div>
        </CardContent>
      </Card>

      {
    /* شكاوايا الطالب */
  }
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">شكاواياي ({mine.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div> : mine.length === 0 ? <p className="text-xs text-muted-foreground text-center py-6">لسه مبعتش أي شكاوى</p> : <div className="space-y-3 max-h-96 overflow-y-auto pr-1" style={{ scrollbarWidth: "thin" }}>
              {mine.map(function(c) {
    const resolved = c.status === "resolved";
    const hasReply = Boolean(c.reply && String(c.reply).trim());
    return <div key={c.id} className={"rounded-xl border p-3 space-y-2 " + (resolved ? "border-emerald-300/60 dark:border-emerald-800/60" : hasReply ? "border-primary/40 bg-primary/5" : "")}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        {c.source === "ai" ? <Badge variant="outline" className="text-[10px] gap-1"><Bot className="h-3 w-3" />عن طريق المساعد الذكي</Badge> : null}
                        {resolved ? <Badge className="text-[10px] bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 gap-1"><CheckCircle2 className="h-3 w-3" />تم الحل</Badge> : hasReply ? <Badge className="text-[10px] bg-primary/10 text-primary border border-primary/30 gap-1"><CheckCircle2 className="h-3 w-3" />تم الرد ✓</Badge> : <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300 dark:text-amber-400 gap-1"><Clock3 className="h-3 w-3" />قيد المراجعة</Badge>}
                      </div>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(c.createdAt).toLocaleDateString("ar-EG", { day: "numeric", month: "short" })}
                        {" \u2022 "}
                        {new Date(c.createdAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <p className="text-sm whitespace-pre-wrap break-words">{c.message}</p>
                    {c.reply ? <div className="rounded-lg bg-primary/5 border border-primary/20 p-2.5">
                        <p className="text-[10px] font-bold text-primary mb-1">الرد عليك:</p>
                        <p className="text-xs whitespace-pre-wrap break-words">{c.reply}</p>
                      </div> : null}
                  </div>;
  })}
            </div>}
        </CardContent>
      </Card>
    </div>;
}
