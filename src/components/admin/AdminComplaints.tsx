"use client";
import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Flag, CheckCircle2, Clock3, RefreshCw, User, Phone, GraduationCap, Bot, MessageSquareReply, UserRound, UserRoundCheck } from "lucide-react";
import { toast } from "sonner";
export function AdminComplaints() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState("");
  const [replyFor, setReplyFor] = useState("");
  const [replyText, setReplyText] = useState("");
  const load = useCallback(async function() {
    setLoading(true);
    try {
      const res = await fetch("/api/complaints");
      const data = await res.json();
      setItems(Array.isArray(data.complaints) ? data.complaints : []);
    } catch (e) {
      toast.error("\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0634\u0643\u0627\u0648\u0649");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(function() {
    load();
  }, [load]);
  async function patch(id, body) {
    setBusyId(id);
    try {
      const res = await fetch("/api/complaints/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "\u0645\u0634 \u0642\u0627\u062F\u0631 \u064A\u062D\u0641\u0638 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
        return;
      }
      toast.success(data.message || "\u062A\u0645 \u0627\u0644\u062D\u0641\u0638 \u2705");
      setReplyFor("");
      setReplyText("");
      load();
    } catch (e) {
      toast.error("\u0627\u0644\u0634\u0628\u0643\u0629 \u0641\u064A\u0647\u0627 \u0645\u0634\u0643\u0644\u0629");
    } finally {
      setBusyId("");
    }
  }
  const filtered = items.filter(function(c) {
    if (filter === "new") return c.status === "new";
    return true;
  });
  const newCount = items.filter(function(c) {
    return c.status === "new";
  }).length;
  return <Card>
      <CardContent className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Flag className="h-5 w-5 text-primary" />
              الشكاوي | Complaints
            </h3>
            {newCount > 0 && <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 text-[10px]">{newCount} جديدة</Badge>}
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-3.5 w-3.5 ml-1" />تحديث</Button>
          </div>
        </div>

        {
    /* فلاتر */
  }
        <div className="flex gap-1.5 flex-wrap">
          {[
    ["all", "\u0627\u0644\u0643\u0644"],
    ["new", "\u0627\u0644\u062C\u062F\u064A\u062F\u0629"]
  ].map(function(f) {
    const active = filter === f[0];
    return <button
      key={f[0]}
      onClick={function() {
        setFilter(f[0]);
      }}
      className={"px-3 py-1.5 rounded-full text-xs font-medium border transition-colors min-h-[36px] " + (active ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:text-foreground")}
    >
                {f[1]}
              </button>;
  })}
        </div>

        {
    /* (2026-و85) توضيح: الحل = مسح نهائي */
  }
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          أول ما تعلّم «تم الحل» الشكوى بتتمسح من القايمة نهائيًا (الطالب بياخد إشعار بالحل والرد قبل المسح) — فالقايمة فيها الشكاوى الجديدة والمفتوحة بس.
          {
    /* (2026-و111) رسالة الحل بتوصل جهاز الطالب */
  }
          {" "}لو الشكوى جاية من جهاز طالب، ردك هيوصله رسالة أول ما يفتح المنصة من نفس الجهاز اللي بعت منه.
        </p>

        {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : filtered.length === 0 ? <p className="text-xs text-muted-foreground text-center py-10">مفيش شكاوى هنا — كله تمام ✅</p> : <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1" style={{ scrollbarWidth: "thin" }}>
            {filtered.map(function(c) {
    const resolved = c.status === "resolved";
    const isReplying = replyFor === c.id;
    return <div key={c.id} className={"rounded-xl border p-3.5 space-y-2.5 " + (resolved ? "opacity-70" : "")}>
                  {
      /* رأس الشكوى */
    }
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="gap-1 text-[11px]"><User className="h-3 w-3" />{c.studentName || "\u0637\u0627\u0644\u0628"}</Badge>
                      {c.phone && <Badge variant="secondary" className="gap-1 text-[11px]" dir="ltr"><Phone className="h-3 w-3" />{c.phone}</Badge>}
                      {c.grade && <Badge variant="secondary" className="gap-1 text-[11px]"><GraduationCap className="h-3 w-3" />{c.grade}</Badge>}
                      {c.source === "ai" && <Badge variant="outline" className="text-[10px] gap-1 text-purple-600 border-purple-300 dark:text-purple-400"><Bot className="h-3 w-3" />المساعد الذكي سجلها</Badge>}
                      {
      /* (2026-و26) شكوى من صفحة الشكاوى العامة — زائر من غير حساب */
    }
                      {c.source === "public" && <Badge variant="outline" className="text-[10px] gap-1 text-sky-600 border-sky-300 dark:text-sky-400"><UserRound className="h-3 w-3" />زائر — من غير حساب</Badge>}
                      {
      /* (2026-و111) الرقم المكتوب في الشكوى مطابق لطالب مسجل — طلب المستر */
    }
                      {c.matchedStudent && <Badge variant="outline" className="text-[10px] gap-1 text-emerald-600 border-emerald-300 dark:text-emerald-400">
                          <UserRoundCheck className="h-3 w-3" />
                          مسجل عندنا: {c.matchedStudent.name}{c.matchedStudent.grade ? " \u2014 " + c.matchedStudent.grade : ""} (باسورده في تاب الطلاب 🔑)
                        </Badge>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {resolved ? <Badge className="text-[10px] bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 gap-1"><CheckCircle2 className="h-3 w-3" />تم الحل</Badge> : <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300 dark:text-amber-400 gap-1"><Clock3 className="h-3 w-3" />جديدة</Badge>}
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(c.createdAt).toLocaleDateString("ar-EG", { day: "numeric", month: "short" })}
                        {" \u2022 "}
                        {new Date(c.createdAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  </div>

                  {
      /* نص الشكوى */
    }
                  <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">{c.message}</p>

                  {
      /* رد سابق */
    }
                  {c.reply ? <div className="rounded-lg bg-primary/5 border border-primary/20 p-2.5">
                      <p className="text-[10px] font-bold text-primary mb-1">ردك للطالب:</p>
                      <p className="text-xs whitespace-pre-wrap break-words">{c.reply}</p>
                    </div> : null}

                  {
      /* أزرار التحكم */
    }
                  <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                    {isReplying ? <div className="w-full space-y-2">
                        <textarea
      value={replyText}
      onChange={function(e) {
        setReplyText(e.target.value);
      }}
      placeholder="اكتب ردك للطالب... لو الشكوى في الباسورد — اكتب الباسورد الجديد في الرد وهتوصله رسالة على جهازه"
      rows={2}
      maxLength={2e3}
      className="w-full rounded-xl border bg-background px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-primary/40"
    />
                        <div className="flex gap-1.5 flex-wrap">
                          <Button
      size="sm"
      disabled={busyId === c.id || !replyText.trim()}
      onClick={function() {
        patch(c.id, { reply: replyText.trim(), status: "resolved" });
      }}
    >
                            {busyId === c.id ? <Loader2 className="h-3.5 w-3.5 ml-1 animate-spin" /> : <MessageSquareReply className="h-3.5 w-3.5 ml-1" />}
                            ابعته واعتبرها اتحلت
                          </Button>
                          <Button
      size="sm"
      variant="outline"
      disabled={busyId === c.id || !replyText.trim()}
      onClick={function() {
        patch(c.id, { reply: replyText.trim() });
      }}
    >
                            ابعت من غير ما تقفلها
                          </Button>
                          <Button size="sm" variant="ghost" onClick={function() {
      setReplyFor("");
      setReplyText("");
    }}>إلغاء</Button>
                        </div>
                      </div> : <>
                        <Button size="sm" variant="outline" onClick={function() {
      setReplyFor(c.id);
      setReplyText(c.reply || "");
    }}>
                          <MessageSquareReply className="h-3.5 w-3.5 ml-1" />رد
                        </Button>
                        {
      /* (2026-و85) «تم الحل» بتمسح الشكوى نهائيًا — مفيش رجوع للجديد */
    }
                        {!resolved && <Button
      size="sm"
      variant="outline"
      className="text-emerald-600 border-emerald-300 hover:bg-emerald-50 dark:text-emerald-400"
      disabled={busyId === c.id}
      onClick={function() {
        patch(c.id, { status: "resolved" });
      }}
    >
                            {busyId === c.id ? <Loader2 className="h-3.5 w-3.5 ml-1 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5 ml-1" />}
                            تم الحل (وتمسح)
                          </Button>}
                      </>}
                  </div>
                </div>;
  })}
          </div>}
      </CardContent>
    </Card>;
}
