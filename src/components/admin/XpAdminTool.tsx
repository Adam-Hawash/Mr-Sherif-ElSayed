// @ts-nocheck
"use client";
/* ============================================================
   (و137) أداة الأدمن — تحدي الإكس بي والتوقعات.
   بالحرف بطلب المستر: «حتى لو هعرف أظبطها من صفحة الأدمن، اعمل لي
   حاجة عشان أعرف أرجّعها وأظبطها من غير ما أقول لك»:
   - زرار ترميم واحد يشتغل في أي وقت — يرجّع كل طالب اتضرب بالعطل
     من حيث ما وقفوا بالحرف (اللي كان واقف في التحدي السادس يكمل).
   - بحث بأي طالب → حالة كاملة + تحكم كامل: رقم التحدي / رجوع لأفضل
     سلسلة / زوّد يوم / عدّل الرقم / تعديل الرصيد.
   - كل التوقعات: إلغاء واسترداد / احسبها كسبانة.
   - محاولات النهارده + أي نقاط اتاخدت النهارده — إلغاء بضغطة.
   ============================================================ */
import { useEffect, useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Flame, Search, Undo2, PlusCircle, Pencil, RotateCcw, Dices, Trash2, Loader2, Sparkles, Coins, Rocket, AlertTriangle, CalendarDays } from "lucide-react";

var SCROLL = "max-h-96 overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-stone-300 dark:[&::-webkit-scrollbar-thumb]:bg-stone-700";

function betStatusBadge(status) {
  if (status === "locked") return <Badge className="text-[10px] bg-amber-500 text-white">شغال</Badge>;
  if (status === "won") return <Badge className="text-[10px] bg-emerald-500 text-white">كسبانة</Badge>;
  if (status === "push") return <Badge className="text-[10px] bg-sky-500 text-white">رجعت نقاطه</Badge>;
  if (status === "refunded") return <Badge className="text-[10px] bg-stone-400 text-white">ملغي ومردود</Badge>;
  return <Badge className="text-[10px] bg-red-500 text-white">خسرانه</Badge>;
}

export function XpAdminTool() {
  var [data, setData] = useState(null);
  var [loading, setLoading] = useState(false);
  var [busy, setBusy] = useState("");
  var [q, setQ] = useState("");
  var [gradeF, setGradeF] = useState("");
  var [editFor, setEditFor] = useState(null);
  var [editVal, setEditVal] = useState("");
  var [dayFor, setDayFor] = useState(null);
  var [dayVal, setDayVal] = useState("");
  var [ptsFor, setPtsFor] = useState(null);
  var [ptsVal, setPtsVal] = useState("");
  var [confirmNew, setConfirmNew] = useState(false);

  var load = useCallback(async function(query, grade) {
    setLoading(true);
    try {
      var parts = [];
      if (query) parts.push("q=" + encodeURIComponent(query));
      if (grade) parts.push("grade=" + encodeURIComponent(grade));
      var r = await fetch("/api/admin/xp-admin" + (parts.length ? "?" + parts.join("&") : ""), { cache: "no-store" });
      var d = await r.json();
      if (d && d.ok) setData(d);
      else toast.error(String((d || {}).error || "مشكلة في التحميل"));
    } catch (e) {
      toast.error("مشكلة في الاتصال");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(function() {
    load("");
  }, [load]);

  async function act(payload, okMsg) {
    setBusy(JSON.stringify(payload).slice(0, 60));
    try {
      var r = await fetch("/api/admin/xp-admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      var d = await r.json();
      if (d && d.ok) {
        toast.success(okMsg || "تم");
        await load(q, gradeF);
        return d;
      } else {
        toast.error(String((d || {}).error || "فشل التنفيذ"));
      }
    } catch (e) {
      toast.error("مشكلة في الاتصال");
    } finally {
      setBusy("");
    }
    return null;
  }

  function StudentControls(row) {
    var p = row.profile || {};
    var c = row.challenge || null;
    return <div className="flex items-center gap-1 flex-wrap">
        <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" disabled={!!busy} onClick={function() {
      act({ action: "restore_best", studentId: row.studentId }, "رجّعت " + row.name + " لأفضل سلسلة له (" + Math.max(p.bestStreak || 0, 0) + ")");
    }}>
            <Undo2 className="size-3" /> رجّعه لأفضل سلسلة
          </Button>
        <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" disabled={!!busy} onClick={function() {
      act({ action: "add_day", studentId: row.studentId }, "زودت يوم لـ " + row.name);
    }}>
            <PlusCircle className="size-3" /> زوّد يوم
          </Button>
        <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" onClick={function() {
      setDayFor(row);
      setDayVal(String(c ? c.currentDay || 1 : 1));
    }}>
            <Pencil className="size-3" /> عدّل رقم التحدي
          </Button>
        <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" disabled={!!busy} onClick={function() {
      setEditFor(row);
      setEditVal(String(p.streak || 0));
    }}>
            <Pencil className="size-3" /> عدّل السلسلة
          </Button>
        <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" disabled={!!busy} onClick={function() {
      setPtsFor(row);
      setPtsVal("");
    }}>
            <Coins className="size-3" /> عدّل الرصيد
          </Button>
        <Button size="sm" variant="ghost" className="h-7 text-[11px] gap-1 text-red-600 hover:text-red-700" disabled={!!busy} onClick={function() {
      act({ action: "streak_set", studentId: row.studentId, streak: 0 }, "أعدت " + row.name + " من الأول");
    }}>
            <RotateCcw className="size-3" /> إعادة من الأول
          </Button>
      </div>;
  }

  function ParticipantCard(row) {
    return <div className="rounded-xl border p-3 space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-sm">{row.name}</span>
          <Badge variant="outline" className="text-[10px]">{row.grade || "بدون صف"}</Badge>
          <Badge className="text-[10px] bg-orange-500 text-white">{row.pos > 0 ? (row.phase === 2 ? "التحدي التاني والأخير · سؤال " + row.pos + " من 20" : "التحدي الأول · سؤال " + row.pos + " من 15") : "ما شاركش في التحدي لسه"}</Badge>
          <Badge variant="outline" className="text-[10px]">نقاط التحدي: {row.challengePoints}</Badge>
          <Badge variant="outline" className="text-[10px]">الرصيد: {row.xpBalance}</Badge>
          {row.solvedToday ? <Badge className="text-[10px] bg-emerald-500 text-white">حلّ النهاردة ✓</Badge> : <Badge variant="outline" className="text-[10px]">ما حلّش النهاردة</Badge>}
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" disabled={!!busy} onClick={function() {
      act({ action: "challenge_day_shift", studentId: row.studentId, shift: 1 }, "عدّيت لـ " + row.name + " يوم للأمام (سؤال " + Math.min(row.pos + 1, row.phase === 2 ? 20 : 15) + ")");
    }}>
            <PlusCircle className="size-3" /> زوّد له يوم
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" disabled={!!busy} onClick={function() {
      act({ action: "challenge_day_shift", studentId: row.studentId, shift: -1 }, "رجّعت لـ " + row.name + " يوم (سؤال " + Math.max(1, row.pos - 1) + ")");
    }}>
            <Undo2 className="size-3" /> نقّص له يوم
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" disabled={!!busy} onClick={function() {
      setPtsFor(row);
      setPtsVal("");
    }}>
            <Coins className="size-3" /> زوّد/خصم نقاط
          </Button>
          <Button size="sm" variant="ghost" className="h-7 text-[11px] gap-1 text-red-600 hover:text-red-700" disabled={!!busy} onClick={function() {
      act({ action: "reset_student_challenge", studentId: row.studentId }, "أعدت التحدي لـ " + row.name + " من الأول");
    }}>
            <RotateCcw className="size-3" /> إعادة التحدي من الأول
          </Button>
        </div>
      </div>;
  }

  function StudentCard(row, showControls) {
    var p = row.profile || null;
    var c = row.challenge || null;
    return <div className="rounded-xl border p-3 space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-sm">{row.name}</span>
          <span className="text-[11px] text-muted-foreground" dir="ltr">{row.phone}</span>
          {p ? <Badge variant="outline" className="text-[10px]">رصيد: {p.xp} نقطة</Badge> : <Badge variant="outline" className="text-[10px]">مفيش رصيد لسه</Badge>}
          {p ? <Badge variant="outline" className="text-[10px]">سلسلة: {p.streak} · أفضل: {p.bestStreak}</Badge> : null}
          {c ? <Badge className="text-[10px] bg-orange-500 text-white">التحدي رقم {c.currentDay}</Badge> : <Badge variant="outline" className="text-[10px]">ما بدأش التحدي</Badge>}
          {c && c.lastAnsweredDate ? <Badge variant="outline" className="text-[10px]">آخر حل: {c.lastAnsweredDate}</Badge> : null}
        </div>
        {showControls ? StudentControls(row) : null}
      </div>;
  }

  return <div className="space-y-4" dir="rtl">
      <Card className="border-amber-300/60">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start gap-2">
            <Flame className="size-5 text-orange-500 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <h3 className="font-black text-sm">أداة XP والتوقعات</h3>
              <p className="text-[11px] text-muted-foreground leading-relaxed mt-1">
                التحكم الكامل في تحدي الطلاب وسلاسلهم ونقاطهم وتوقعاتهم من غير أي كود — لو حصل أي غلط تاني، اظبطه من هنا بنفسك.
              </p>
              {data && data.repairStatus ? <p className="text-[10px] text-emerald-600 font-bold mt-1">آخر ترميم مسجّل: {data.repairStatus} (طلاب تم إصلاحهم)</p> : null}
            </div>
          </div>

          {
    /* (و160) كارت «التحدي ده وصل ليوم كام؟» — بالحرف بطلب المستر:
       «انا اعرف التحدي ده اليوم كام من ساعه ما نزل؟ ده اليوم كام من ساعه ما نزل؟»
       + التجديد التلقائي للتحدي التاني والأخير لللي خلصوا الـ15 */
  }
          <div className="rounded-xl border-2 border-sky-500/50 bg-sky-500/5 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4 text-sky-600 shrink-0" />
              <h4 className="font-black text-sm">التحدي ده وصل ليوم كام من ساعة ما نزل؟</h4>
            </div>
            {data && data.newChallenge && data.newChallenge.startDay ? <p className="text-[12px] font-bold leading-relaxed">
              التحدي نزل يوم <span dir="ltr" className="font-black text-sky-700 dark:text-sky-400">{data.newChallenge.startDay}</span>
              {' '}— احنا النهاردة في <span className="font-black text-amber-700 dark:text-amber-400">اليوم {data.newChallenge.dayNow || 1} من {data.newChallenge.totalDays || 15}</span>
              {' '}من التحدي الأول — وفاضل <span className="font-black">{data.newChallenge.daysLeft || 0}</span> يوم.
            </p> : <p className="text-[11px] text-muted-foreground">مفيش تاريخ بداية مسجّل لسه.</p>}
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              التحدي التاني والأخير (20 يوم) بيبدأ تلقائيًا لأي طالب يخلص الـ15/15 — دخلوه{' '}<span className="font-black text-foreground">{data && data.newChallenge ? data.newChallenge.challenge2Count || 0 : 0}</span>
              {' '}طالب لحد دلوقتي
              {data && data.newChallenge && data.newChallenge.challenge2MaxPos ? <> — أعلى تقدم: <span dir="ltr" className="font-black">اليوم {data.newChallenge.challenge2MaxPos} من {data.newChallenge.challenge2Days || 20}</span> ({data.newChallenge.challenge2TopName || "طالب"})</> : null}
              {data && data.newChallenge && data.newChallenge.challenge2Done ? <> — وخلّصوا الـ{data.newChallenge.challenge2Days || 20}/{data.newChallenge.challenge2Days || 20}: {data.newChallenge.challenge2Done} طالب 🏆</> : null}.
            </p>
          </div>

          <Button className="w-full gap-2 font-black" disabled={!!busy || loading} onClick={function() {
    act({ action: "repair_now" }, "تم الترميم — الطلاب رجعوا من حيث ما وقفوا");
  }}>
            <Sparkles className="size-4" /> ترميم ضحايا العطل الآن — رجّعهم من حيث ما وقفوا
          </Button>
          <p className="text-[10px] text-muted-foreground leading-relaxed">
            الزرار ده يشتغل في أي وقت وبأمان: بيرجّع كل طالب اتضرب بعطل 13-14 ديسمبر لتحديه وسلسلته القديمة بالحرف، وحل الطلاب النهارده بيتعد مكمل عادي. تقدر تدوس عليه أكتر من مرة — النتيجة نفسها بالظبط.
          </p>

          <div className="rounded-xl border-2 border-red-500/50 bg-red-500/5 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-red-600" />
              <h4 className="font-black text-sm text-red-700 dark:text-red-400">التحدي الجديد — إعادة كاملة</h4>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              زرار واحد بيلغي التحدي الشغّال، وبيمسح كل السلاسل والأدوات القديمة ولوحات الترتيب (فلاش كاردز + المحاولات القديمة)، وبيبدأ تحدي جديد 15 يوم (15 سؤال من السهل للصعب — الجائزة {data && data.newChallenge ? data.newChallenge.prize : "200 جنيه"}) من يوم 1 للكل، وبيبعت إشعار لكل الموبايلات (طلاب + أولياء أمور) — كل ده مرة واحدة وبس.
            </p>
            {data && data.newChallenge && data.newChallenge.startDay ? <p className="text-[10px] text-muted-foreground">التحدي الجديد الحالي بدأ يوم: <span dir="ltr" className="font-bold">{data.newChallenge.startDay}</span> · عدد السلاسل المسجلة: {data.xp ? data.xp.length : 0}</p> : null}
            {data && data.newChallenge ? <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 px-2 py-2 text-center">
                <p className="text-[10px] text-muted-foreground">احنا في اليوم</p>
                <p className="text-lg font-black text-amber-700 dark:text-amber-400" dir="ltr">{data.newChallenge.dayNow || 1} / {data.newChallenge.totalDays || 15}</p>
              </div>
              <div className="rounded-lg border border-sky-400/50 bg-sky-500/10 px-2 py-2 text-center">
                <p className="text-[10px] text-muted-foreground">فاضل</p>
                <p className="text-lg font-black text-sky-700 dark:text-sky-400" dir="ltr">{data.newChallenge.daysLeft || 0} يوم</p>
              </div>
              <div className="rounded-lg border border-emerald-400/50 bg-emerald-500/10 px-2 py-2 text-center">
                <p className="text-[10px] text-muted-foreground">مشاركين</p>
                <p className="text-lg font-black text-emerald-700 dark:text-emerald-400" dir="ltr">{data.newChallenge.participantsCount || 0}</p>
              </div>
            </div> : null}
            <Button className="w-full gap-2 font-black bg-red-600 hover:bg-red-700 text-white" disabled={!!busy || loading} onClick={function() {
    setConfirmNew(true);
  }}>
              <Rocket className="size-4" /> ابدأ تحدي جديد — امسح كل القديم وابدأ من يوم 1
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="size-4 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2" />
              <Input value={q} onChange={function(e) {
        setQ(e.target.value);
      }} onKeyDown={function(e) {
        if (e.key === "Enter") load(q);
      }} placeholder="ابحث باسم الطالب أو رقم تليفونه..." className="pr-9 text-sm" dir="rtl" />
            </div>
            <Button size="sm" disabled={loading} onClick={function() {
      load(q, gradeF);
    }}>ابحث</Button>
          </div>

          {q && <div className="space-y-2">
              <p className="text-xs font-bold text-muted-foreground">نتايج البحث ({data && data.search ? data.search.length : 0})</p>
              {!data || !data.search || data.search.length === 0 ? <p className="text-xs text-muted-foreground py-2">مفيش نتايج</p> : <div className="space-y-2">
                  {data.search.map(function(row) {
        return <div key={row.studentId}>{StudentCard(row, true)}</div>;
      })}
                </div>}
            </div>}

          <div className="space-y-2">
            <p className="text-xs font-bold text-muted-foreground">تقدم الطلاب في التحدي ({data && data.challenge ? data.challenge.length : 0})</p>
            {!data || !data.challenge || data.challenge.length === 0 ? <p className="text-xs text-muted-foreground py-2">لسه مفيش تقدم مسجل</p> : <div className={SCROLL + " space-y-2"}>
                {data.challenge.map(function(row) {
        return <div key={row.studentId}>{StudentCard(row, false)}</div>;
      })}
              </div>}
          </div>

          {
    /* (و157) المشاركون في تحدي XP اليومي + فلترة الصف — بطلب المستر:
       «يظهر عدد الطلاب اللي شاركوا في التحدي وكل طالب معاه كام نقطة
       واقدر اجيب الصفوف... ازود للطالب ده 20 نقطة انقص للطالب ده» */
  }
          <div className="rounded-xl border-2 border-orange-500/40 bg-orange-500/5 p-3 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Flame className="size-4 text-orange-500" />
              <h4 className="font-black text-sm flex-1">كل الطلاب في تحدي XP — المشاركين وغير المشاركين ({data && data.participants ? data.participants.length : 0})</h4>
              <span className="text-[10px] font-bold text-muted-foreground">مشاركين فعليًا: {data && data.newChallenge ? data.newChallenge.participantsCount : 0}{data && data.newChallenge && data.newChallenge.challenge2Count ? " — في التحدي التاني والأخير: " + data.newChallenge.challenge2Count : ""}</span>
              <select
                value={gradeF}
                onChange={function(e) {
      setGradeF(e.target.value);
      load(q, e.target.value);
    }}
                className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs font-bold"
                dir="rtl"
              >
                <option value="">كل الصفوف</option>
                {(data && data.grades || []).map(function(g) {
      return <option key={g} value={g}>{g}</option>;
    })}
              </select>
            </div>
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              كل الطلاب معاهم موقعهم والتحدي اللي فيه (الأول 15 يوم / التاني والأخير 20 يوم) ونقاطهم — تقدر تزوّد/تخصم نقاط، تزوّد/تخصم يوم لو حضرش، أو تعيد التحدي له من الأول.
            </p>
            {!data || !data.participants || data.participants.length === 0 ? <p className="text-xs text-muted-foreground py-2">مفيش طلاب هنا{gradeF ? " في الصف " + gradeF : ""} — أو الفلتر مش مطابق لأي صف</p> : <div className={SCROLL + " space-y-2"}>
                {data.participants.map(function(row) {
        return <div key={row.studentId}>{ParticipantCard(row)}</div>;
      })}
              </div>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Dices className="size-4 text-amber-500" />
            <h3 className="font-black text-sm">كل التوقعات ({data && data.bets ? data.bets.length : 0})</h3>
          </div>
          {!data || !data.bets || data.bets.length === 0 ? <p className="text-xs text-muted-foreground py-2">لسه مفيش توقعات</p> : <div className={SCROLL + " space-y-2"}>
              {data.bets.map(function(b) {
        return <div key={b.id} className="rounded-xl border p-3 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm">{b.studentName}</span>
                      <span className="text-[11px] text-muted-foreground">على {String(b.targetType) === "homework" ? "واجب" : "امتحان"}: {b.examTitle}</span>
                      <Badge variant="outline" className="text-[10px]">مشاركة: {b.stake} نقطة</Badge>
                      <Badge variant="outline" className="text-[10px]">توقع: {b.prediction} من {b.totalQuestions}</Badge>
                      {betStatusBadge(b.status)}
                      {b.payout > 0 ? <span className="text-[10px] text-muted-foreground">مرصّد: {b.payout}</span> : null}
                    </div>
                    {b.status === "locked" ? <div className="flex items-center gap-1 flex-wrap">
                        <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" disabled={!!busy} onClick={function() {
          act({ action: "bet_refund", betId: b.id }, "ألغيت التوقع ورددت " + b.stake + " نقطة للطالب");
        }}>
                          <Undo2 className="size-3" /> ألغيه وردّ نقاطه
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-[11px] gap-1" disabled={!!busy} onClick={function() {
          act({ action: "bet_win", betId: b.id }, "حسبته كسبانة — ردّيت ضعف النقاط للطالب");
        }}>
                          احسبه كسبانة
                        </Button>
                      </div> : null}
                  </div>;
      })}
            </div>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 space-y-3">
          <h3 className="font-black text-sm">محاولات النهارده في لوحات الترتيب — إلغاء نقاط اتاخدت تاني</h3>
          <p className="text-[10px] text-muted-foreground">لو طلاب أعادوا التحدي النهارده بسبب العطل وخدوا نقاط تاني — من هنا تقدر تلغي أي محاولة بالنقاط بتاعتها.</p>
          {(!data || ((!data.attempts || data.attempts.length === 0) && (!data.flashcards || data.flashcards.length === 0))) ? <p className="text-xs text-muted-foreground py-2">مفيش محاولات متسجلة النهارده</p> : <div className={SCROLL + " space-y-2"}>
              {(data.attempts || []).map(function(a) {
        return <div key={"a-" + a.id} className="rounded-xl border p-3 flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px] bg-stone-100">محاولة ساحة</Badge>
                    <span className="font-bold text-sm">{a.name}</span>
                    <span className="text-[11px] text-muted-foreground">{a.correctCount}/{a.totalQuestions} صح</span>
                    <Badge variant="outline" className="text-[10px]">{a.score} نقطة</Badge>
                    <Button size="sm" variant="ghost" className="h-7 text-[11px] gap-1 text-red-600 hover:text-red-700 mr-auto" disabled={!!busy} onClick={function() {
          act({ action: "board_delete", kind: "attempt", id: a.id }, "ألغيت المحاولة ونقاطها");
        }}>
                      <Trash2 className="size-3" /> ألغيها
                    </Button>
                  </div>;
      })}
              {(data.flashcards || []).map(function(f) {
        return <div key={"f-" + f.id} className="rounded-xl border p-3 flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px] bg-stone-100">فلاش كاردز</Badge>
                    <span className="font-bold text-sm">{f.name}</span>
                    <span className="text-[11px] text-muted-foreground">{f.correctCount}/{f.totalCards} صح</span>
                    <Badge variant="outline" className="text-[10px]">{f.score} نقطة</Badge>
                    <Button size="sm" variant="ghost" className="h-7 text-[11px] gap-1 text-red-600 hover:text-red-700 mr-auto" disabled={!!busy} onClick={function() {
          act({ action: "board_delete", kind: "flashcard", id: f.id }, "ألغيت الجولة ونقاطها");
        }}>
                      <Trash2 className="size-3" /> ألغيها
                    </Button>
                  </div>;
      })}
            </div>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 space-y-3">
          <h3 className="font-black text-sm">أي نقاط اتاخدت النهارده — إلغاء بضغطة</h3>
          <p className="text-[10px] text-muted-foreground">كل نقطة موجبة اتاضافت لأي طالب النهارده من أي مصدر — لو شك إنها غلط، ألغيها من هنا والرصيد بيتعدّل لوحده.</p>
          {!data || !data.todayPoints || data.todayPoints.length === 0 ? <p className="text-xs text-muted-foreground py-2">مفيش نقاط اتاخدت النهارده</p> : <div className={SCROLL + " space-y-2"}>
              {data.todayPoints.map(function(l) {
        return <div key={l.id} className="rounded-xl border p-3 flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm">{l.studentName}</span>
                    <Badge variant="outline" className="text-[10px]">+{l.amount}</Badge>
                    <span className="text-[11px] text-muted-foreground">{l.note || l.source}</span>
                    <Button size="sm" variant="ghost" className="h-7 text-[11px] gap-1 text-red-600 hover:text-red-700 mr-auto" disabled={!!busy} onClick={function() {
          act({ action: "reverse_ledger", ledgerId: l.id }, "ألغيت " + l.amount + " نقطة ورجعتها");
        }}>
                      <Undo2 className="size-3" /> ألغيها
                    </Button>
                  </div>;
      })}
            </div>}
        </CardContent>
      </Card>

      <Dialog open={!!editFor} onOpenChange={function(o) {
      if (!o) setEditFor(null);
    }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-sm">تعديل سلسلة {editFor ? editFor.name : ""}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground leading-relaxed">اكتب رقم السلسلة اللي عايزه (الصفر يعني إعادة من الأول). آخر يوم حل بيتحدّت لامبارح عشان الطالب يكمّل عادي بكرة.</p>
            <Input type="number" min={0} max={365} value={editVal} onChange={function(e) {
        setEditVal(e.target.value);
      }} dir="ltr" className="text-center font-black text-lg" />
            <Button className="w-full" disabled={!!busy} onClick={async function() {
        var d = await act({ action: "streak_set", studentId: editFor && editFor.studentId, streak: Number(editVal) || 0 }, "عدّلت السلسلة");
        if (d) setEditFor(null);
      }}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : "احفظ"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!dayFor} onOpenChange={function(o) {
      if (!o) setDayFor(null);
    }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-sm">تعديل رقم التحدي لـ {dayFor ? dayFor.name : ""}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground leading-relaxed">اكتب رقم التحدي اللي الطالب واقف عنده (من 1 لـ 10) — مثلاً 6 يعني التحدي السادس هو اللي هيحله الجاي.</p>
            <Input type="number" min={1} max={10} value={dayVal} onChange={function(e) {
        setDayVal(e.target.value);
      }} dir="ltr" className="text-center font-black text-lg" />
            <Button className="w-full" disabled={!!busy} onClick={async function() {
        var d = await act({ action: "challenge_set", studentId: dayFor && dayFor.studentId, day: Number(dayVal) || 1, cyclePoints: dayFor && dayFor.challenge ? dayFor.challenge.cyclePoints || 0 : 0 }, "عدّلت رقم التحدي");
        if (d) setDayFor(null);
      }}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : "احفظ"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!ptsFor} onOpenChange={function(o) {
      if (!o) setPtsFor(null);
    }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-sm">تعديل رصيد {ptsFor ? ptsFor.name : ""}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground leading-relaxed">اكتب عدد النقاط: رقم موجب للإضافة وسالب للخصم (مثلاً -20 يخصم 20 نقطة).</p>
            <Input type="number" value={ptsVal} onChange={function(e) {
        setPtsVal(e.target.value);
      }} dir="ltr" className="text-center font-black text-lg" />
            <Button className="w-full" disabled={!!busy} onClick={async function() {
        var d = await act({ action: "points_adjust", studentId: ptsFor && ptsFor.studentId, amount: Number(ptsVal) || 0 }, "عدّلت الرصيد");
        if (d) setPtsFor(null);
      }}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : "احفظ"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmNew} onOpenChange={function(o) {
      if (!o) setConfirmNew(false);
    }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2"><AlertTriangle className="size-4 text-red-600" /> متأكد من بدء التحدي الجديد؟</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <ul className="text-xs text-muted-foreground leading-relaxed space-y-1 list-disc pr-4">
              <li>التحدي الشغّال حاليًا هيتلغى فورًا</li>
              <li>كل سلاسل الطلاب هتتمسح — الكل هيبدأ من يوم 1</li>
              <li>الأدوات القديمة ولوحات الترتيب (فلاش كاردز + المحاولات القديمة) هتتمسح بنقاطها</li>
              <li>هيبعت إشعار لكل الموبايلات المسجّلة (طلاب + أولياء أمور)</li>
            </ul>
            <p className="text-[11px] font-bold text-red-600">العملية دي ما بيلغيهاش — اتأكد إنك عايز تبدأ من الأول فعلًا.</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" className="flex-1" onClick={function() {
        setConfirmNew(false);
      }}>لا، استني</Button>
              <Button className="flex-1 bg-red-600 hover:bg-red-700 text-white gap-1.5" disabled={!!busy} onClick={async function() {
        var d = await act({ action: "new_challenge" }, "اتبدأ التحدي الجديد — الكل من يوم 1 والإشعارات اتبعتت");
        if (d) setConfirmNew(false);
      }}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />} أيوة، ابدأ
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>;
}
