// eslint-disable-next-line react-hooks/exhaustive-deps
"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Loader2, Timer } from "lucide-react";
import { toast } from "sonner";
import { GUARD_COUNTDOWN_KEY } from "@/lib/video-guard-events";
import { useAppStore } from "@/stores/app-store";
function useConfig(key, defaultValue) {
  var st = useState(defaultValue);
  var value = st[0];
  var setValue = st[1];
  useEffect(function() {
    fetch("/api/site-config").then(function(r) {
      return r.json();
    }).then(function(cfgs) {
      var arr = Array.isArray(cfgs) ? cfgs : [];
      for (var i = 0; i < arr.length; i++) {
        if (arr[i] && arr[i].key === key && arr[i].value !== "") setValue(arr[i].value);
      }
    }).catch(function() {
    });
  }, []);
  return [value, setValue];
}
export function VideoProtectionSettings() {
  var adminId = useAppStore(function(s) {
    return s.currentAdmin?.id || "";
  });
  var wmEnabledC = useConfig("wm_enabled", "1");
  var wmEnabled = wmEnabledC[0];
  var setWmEnabled = wmEnabledC[1];
  var opacityC = useConfig("wm_opacity", "55");
  var wmOpacity = opacityC[0];
  var setWmOpacity = opacityC[1];
  var intervalC = useConfig("wm_interval", "14");
  var wmInterval = intervalC[0];
  var setWmInterval = intervalC[1];
  var guardC = useConfig(GUARD_COUNTDOWN_KEY, "8");
  var guardSecs = guardC[0];
  var setGuardSecs = guardC[1];
  var guardSaving = useState(false);
  var guardSavingOn = guardSaving[0];
  var setGuardSaving = guardSaving[1];
  var saveGuardSecs = async function() {
    var n = parseInt(guardSecs, 10);
    if (isNaN(n) || n < 3 || n > 120) {
      toast.error("\u0627\u0643\u062A\u0628 \u0631\u0642\u0645 \u0645\u0646 3 \u0644\u0640 120 \u062B\u0627\u0646\u064A\u0629");
      return;
    }
    setGuardSaving(true);
    try {
      var res = await fetch("/api/site-config?adminId=" + encodeURIComponent(adminId), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: GUARD_COUNTDOWN_KEY, value: String(n) }) });
      if (!res.ok) throw new Error();
      toast.success("\u0627\u062A\u062D\u0641\u0638\u062A \u0627\u0644\u0645\u0647\u0644\u0629: " + n + " \u062B\u0627\u0646\u064A\u0629 \u2014 \u0628\u062A\u0634\u062A\u063A\u0644 \u0639\u0644\u0649 \u0627\u0644\u0637\u0644\u0627\u0628 \u0645\u0646 \u0623\u0648\u0644 \u062A\u062D\u0645\u064A\u0644 \u062C\u062F\u064A\u062F \u0644\u0644\u0645\u0646\u0635\u0629");
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0645\u0647\u0644\u0629");
    }
    setGuardSaving(false);
  };
  var ls = useState(false);
  var loading = ls[0];
  var setLoading = ls[1];
  var save = async function(key, value) {
    setLoading(true);
    try {
      var res = await fetch("/api/site-config?adminId=" + encodeURIComponent(adminId), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, value }) });
      if (!res.ok) throw new Error();
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0625\u0639\u062F\u0627\u062F");
    }
    setLoading(false);
  };
  return <Card className="border-primary/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          حماية الفيديوهات
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {
    /* الووترمارك الذكي */
  }
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">الوترمارك الذكي (رقم الطالب)</p>
            <p className="text-xs text-muted-foreground mt-0.5">رقم الطالب بارز + تيل شفاف بيلف على الأركان — مبيغطيش المحتوى وبيبان في أي تسجيل شاشة</p>
          </div>
          <Switch
    checked={wmEnabled === "1"}
    onCheckedChange={function(on) {
      var v = on ? "1" : "0";
      setWmEnabled(v);
      save("wm_enabled", v);
      toast.success(on ? "\u0627\u0644\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0634\u063A\u0627\u0644 \u2705" : "\u0627\u0644\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0645\u062A\u0642\u0641\u0644 \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0647\u064A\u0638\u0647\u0631 \u0628\u062F\u0648\u0646 \u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628");
    }}
  />
        </div>

        <div className={wmEnabled === "1" ? "space-y-5" : "space-y-5 opacity-50 pointer-events-none"}>
          {
    /* وضوح الووترمارك */
  }
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold">وضوح الووترمارك</p>
              <span className="text-xs font-bold text-primary">{wmOpacity}%</span>
            </div>
            <Slider
    value={[parseInt(wmOpacity) || 55]}
    min={15}
    max={95}
    step={5}
    onValueChange={function(vals) {
      setWmOpacity(String(vals[0]));
    }}
    onValueCommit={function(vals) {
      save("wm_opacity", String(vals[0]));
    }}
  />
            <p className="text-[10px] text-muted-foreground mt-1">قليل = أقل غطاء على الشرح · كتير = أوضح في تسجيلات الشاشة</p>
          </div>

          {
    /* سرعة اللف */
  }
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold">تغيير مكان الووترمارك كل</p>
              <span className="text-xs font-bold text-primary">{wmInterval} ثانية</span>
            </div>
            <Slider
    value={[parseInt(wmInterval) || 14]}
    min={4}
    max={60}
    step={1}
    onValueChange={function(vals) {
      setWmInterval(String(vals[0]));
    }}
    onValueCommit={function(vals) {
      save("wm_interval", String(vals[0]));
    }}
  />
            <p className="text-[10px] text-muted-foreground mt-1">الووترمارك بيلف بين 6 أماكن (أركان + منتصفات الحواف) فمستحيل يغطي جزء ثابت من الشرح</p>
          </div>
        </div>

        {
    /* (وN20) مهلة حارس الفيديو وأدوات المطوّر — طلب المستر الحرفي */
  }
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-3">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-primary" />
            <p className="text-sm font-bold">مهلة حارس الفيديو وأدوات المطوّر (ثواني)</p>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            العد التنازلي اللي بيظهر للطالب قبل رفض حسابه — تنبيه فتح الفيديو + شاشة السودة اللي بتطلع أول ما حد يفتح
            Developer Tools. الافتراضي <b className="text-foreground">8 ثواني</b> (يقبل من 3 لـ 120). لو الطالب قفل
            الأدوات أو الفيديو خلال العدّ بيتسامح وبيكمل عادي — لو العد خلص الشاشة بتقف واقفة لحد ما يقفل الأدوات — من غير أي رفض لحساب ولا طرد للطالب (الرفض القديم اتلغى خالص عشان ما يخرجش طالب بالغلط)
            من تاب الطلاب المرفوضين.
          </p>
          <div className="flex items-center gap-2">
            <Input
    type="number"
    min={3}
    max={120}
    value={guardSecs}
    onChange={function(e) {
      setGuardSecs(e.target.value);
    }}
    className="w-24 text-center font-bold"
    aria-label="مهلة العد التنازلي بالثواني"
  />
            <Button
    size="sm"
    onClick={saveGuardSecs}
    disabled={guardSavingOn}
    className="font-bold"
  >
              {guardSavingOn && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              حفظ المهلة
            </Button>
            <span className="text-[10px] text-muted-foreground">بتشتغل على الطلاب من أول تحميل جديد للمنصة</span>
          </div>
        </div>

        {
    /* ملخص المنظومة */
  }
        <div className="rounded-lg bg-muted/50 p-3 text-[11px] leading-relaxed text-muted-foreground space-y-1">
          <p className="font-bold text-foreground text-xs">🛡️ منظومة الحماية الشغالة:</p>
          <p>• معرف اليوتيوب مش بيظهر خالص للطالب — التشغيل بتم عن طريق تذكرة سرية واحدة الاستخدام (صفحة المشغل المحمية بس اللي بتشوف الـ ID مشفّر)</p>
          <p>• الصور المصغرة بتتحمل من السيرفر — مفيش لينكات يوتيوب في مصدر الصفحة</p>
          <p>• كليك يمين + F12 + Ctrl+Shift+I/J/C + Ctrl+U مقفولين بتنبيه لطيف (في أي حتة في الصفحة)، ولو أدوات المطوّر اتفتحت — من زرار F12 أو من التلات نقط أو أي طريق: شاشة سودة فورية بيعدّ العد اللي حددته فوق، القفل خلال العد أو بعده = الرجوع فورًا للمنصة من مكان ما وقف — من غير أي رفض نهائي ولا طرد لأي طالب</p>
          <p>• ملء الشاشة بيحصل جوه المشغل المحمي — الووترمارك يفضل ظاهر دايمًا</p>
          <p>• ملفات الفيديو المرفوعة بتتخدم بتوكن موقّع مرتبط بالطالب وصلاحية قصيرة</p>
          <p className="text-amber-600 dark:text-amber-400">• ملاحظة صادقة: تسجيل الشاشة الخارجي مش بيتمنع 100% في أي منصة — الووترمارك برقم الطالب هو الردع الأقوى لأن أي تسجيل يطلع فيه اسمه ورقمه</p>
        </div>
      </CardContent>
    </Card>;
}
