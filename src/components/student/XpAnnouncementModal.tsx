// @ts-nocheck
"use client";
/* ============================================================
   (و138) اشعار أول ما الطالب يفتح الموبايل — بالحرف بطلب المستر:
   «تدي اشعارات على كل الموبايلات واشعارات اول ما الطالب يفتح
   الموبايل يقول له سجل دخول في تحدي جديد نزل وكده».

   - مودال واحد لكل جيل من التحدي (generation) — بيظهر أول ما
     الطالب يفتح المنصة، وبيختفي بعد ما يشوفه مرة.
   - بعد المقفول: زرار تفعيل إشعارات الموبايل (Push) — عشان
     التحديات الجاية توصل للنوتيفيكيشن حتى والمنصة مقفولة.
   ============================================================ */
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Bell, BellOff, Loader2, Rocket, Trophy, CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { getMyPhone } from "@/lib/my-identity";
import { enableStudentPush, isStudentPushEnabled } from "@/lib/student-push-client";
/* (و148) تحدي الـ XP في منصة مستر شريف السيد بس — ماث جينيس وذكولا من غيره */
import { isXpChallengePlatform } from "@/lib/xp-challenge-platform";

export function XpAnnouncementModal() {
  var [open, setOpen] = useState(false);
  var [gen, setGen] = useState("");
  var [prize, setPrize] = useState("200 جنيه");
  var [showPushCard, setShowPushCard] = useState(false);
  var [pushBusy, setPushBusy] = useState(false);

  useEffect(function() {
    /* (و148) منصة مستر شريف السيد بس — على ماث جينيس وذكولا مفيش
       إشعار تحدي جديد ولا كارت تفعيل البوش بتاعه */
    if (!isXpChallengePlatform()) return;
    var phone = getMyPhone();
    if (!phone) return;
    (async function() {
      try {
        var r = await fetch("/api/xp/challenge?phone=" + encodeURIComponent(phone), { cache: "no-store" });
        if (!r.ok) return;
        var d = await r.json();
        if (!d || !d.ok) return;
        var g = String(d.generation || "gen0");
        setGen(g);
        setPrize(String(d.prize || "200 جنيه"));
        var seen = "";
        try {
          seen = String(localStorage.getItem("xp_challenge_seen_" + g) || "");
        } catch (e) {
        }
        if (!seen) setOpen(true);
        if (!isStudentPushEnabled(phone) && (typeof Notification === "undefined" || Notification.permission !== "granted")) {
          setShowPushCard(true);
        }
      } catch (e) {
      }
    })();
  }, []);

  function dismiss() {
    try {
      if (gen) localStorage.setItem("xp_challenge_seen_" + gen, "1");
    } catch (e) {
    }
    setOpen(false);
  }

  async function startAndEnablePush() {
    dismiss();
    var phone = getMyPhone();
    if (!phone) return;
    setPushBusy(true);
    try {
      var res = await enableStudentPush(phone);
      if (res.ok) {
        setShowPushCard(false);
        toast.success("الإشعارات شغّالة — كل تحدٍ جديد هيوصلك على الموبايل");
      } else if (res.reason === "inapp" || res.reason === "ios-browser") {
        toast.info("افتح المنصة من كروم (أو أضفها للشاشة الرئيسية كتطبيق) عشان الإشعارات تشتغل");
      } else if (res.reason === "denied") {
        toast.error("الإشعارات متقفلة من المتصفح — افتح إعدادات الموقع وفعّلها");
      }
    } catch (e) {
    } finally {
      setPushBusy(false);
    }
  }

  return <>
    <Dialog open={open} onOpenChange={function(o) {
      if (!o) dismiss();
    }}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Rocket className="h-5 w-5 text-orange-500" />
            التحدي الجديد نزل!
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-500/40 bg-gradient-to-l from-orange-500/10 via-amber-500/10 to-transparent p-3 space-y-2">
            <p className="text-sm font-black text-foreground leading-relaxed">
              التحدي الأول خلص ✅ — وبدأنا تحدي جديد من النهاردة
            </p>
            <ul className="text-xs text-muted-foreground leading-relaxed space-y-1.5">
              <li className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5 text-orange-500 shrink-0" /> تحدي 15 يوم — سؤال واحد كل يوم، وبدأنا من يوم 1</li>
              <li className="flex items-center gap-2"><Rocket className="h-3.5 w-3.5 text-orange-500 shrink-0" /> 15 سؤال بتدرّج من السهل للصعب</li>
              <li className="flex items-center gap-2"><Trophy className="h-3.5 w-3.5 text-amber-500 shrink-0" /> الجائزة <span className="font-black text-amber-700 dark:text-amber-400">{prize}</span> زي ما هي</li>
            </ul>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              ادخل كل يوم وحل سؤالك — يوم من غير حل بيرجعك من يوم 1، فمتفوّتش!
            </p>
          </div>
          <Button className="w-full gap-2 font-black" onClick={startAndEnablePush} disabled={pushBusy}>
            {pushBusy ? <Loader2 className="size-4 animate-spin" /> : <Bell className="size-4" />}
            يلا نبدأ + فعّل الإشعارات
          </Button>
          <Button variant="ghost" className="w-full text-muted-foreground" onClick={dismiss}>
            شوف التحدي الأول
          </Button>
        </div>
      </DialogContent>
    </Dialog>

    {showPushCard && !open ? <PushEnableCard onEnabled={function() {
      setShowPushCard(false);
    }} busy={pushBusy} setBusy={setPushBusy} /> : null}
  </>;
}

function PushEnableCard(props) {
  var onEnabled = props.onEnabled;
  return <div
      className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-start gap-3"
      dir="rtl"
    >
      <Bell className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-foreground">فعّل إشعارات الموبايل</p>
        <p className="text-xs text-muted-foreground leading-relaxed mt-1">
          عشان يوصلك تحدي كل يوم جديد على موبايلك حتى لو المنصة مقفولة.
        </p>
        <Button size="sm" className="mt-2 gap-1.5" onClick={async function() {
          var phone = getMyPhone();
          if (!phone) {
            toast.error("سجّل دخول الأول");
            return;
          }
          try {
            var res = await enableStudentPush(phone);
            if (res.ok) {
              toast.success("الإشعارات شغّالة ✓");
              onEnabled();
            } else if (res.reason === "inapp" || res.reason === "ios-browser") {
              toast.info("افتح المنصة من كروم أو أضفها للشاشة الرئيسية كتطبيق");
            } else if (res.reason === "denied") {
              toast.error("الإشعارات متقفلة من المتصفح — افتح إعدادات الموقع وفعّلها");
            }
          } catch (e) {
            toast.error("مشكلة — جرّب تاني");
          }
        }}>
          <Bell className="size-3.5" /> فعّل الإشعارات
        </Button>
      </div>
      <button
        onClick={onEnabled}
        className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        aria-label="إخفاء"
      >
        <BellOff className="h-4 w-4" />
      </button>
    </div>;
}
