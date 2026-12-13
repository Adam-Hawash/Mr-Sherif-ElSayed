"use client";
import { useCallback, useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BellRing, BellOff, Loader2, Smartphone, Send, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import {
  enableParentPush,
  disableParentPush,
  sendTestParentPush,
  isParentPushEnabled,
  getPushPermissionState,
  detectPushContext,
  healParentPushIfNeeded
} from "@/lib/parent-push-client";
function DeviceHintNote({ tone }) {
  var box = tone === "emerald" ? "border-emerald-500/20 bg-emerald-500/[0.05]" : tone === "amber" ? "border-amber-500/25 bg-amber-500/[0.06]" : "border-primary/20 bg-primary/[0.05]";
  var iconColor = tone === "emerald" ? "text-emerald-600" : tone === "amber" ? "text-amber-600" : "text-primary";
  return <div className={"flex items-start gap-2 rounded-xl border px-3.5 py-2.5 " + box}>
      <Smartphone className={"h-4 w-4 shrink-0 mt-0.5 " + iconColor} />
      <p className="text-[11.5px] leading-relaxed text-foreground/85 font-medium">
        <span className="font-black">مهم: الإشعارات بتوصل على الجهاز اللي بتفعّل منها لوحده</span> — يعني تفعيلها من جهاز تاني/كمبيوتر مش هيوصلك حاجة على موبايلك.
        عشان توصلك على موبايلك: افتح المنصة من كروم على <span className="font-black">موبايلك الشخصي</span>، سجّل دخولك بحسابك، واضغط «سماح بالتنبيهات» هناك مرة واحدة — وده الجهاز الأساسي اللي كل الإشعارات هتوصلك منه.
        <span className="block mt-1 text-foreground/70">ولما الإشعار يوصلك اضغط عليه — كده الموبايل بيأكد إنها رسايل مهمة وبتفضل تظهر عادي ومش مزعجة.</span>
      </p>
    </div>;
}
export default function PushPermissionBanner({ parentId }) {
  var permState = useState("default");
  var perm = permState[0];
  var setPerm = permState[1];
  var enabledState = useState(false);
  var enabled = enabledState[0];
  var setEnabled = enabledState[1];
  var busyState = useState(false);
  var busy = busyState[0];
  var setBusy = busyState[1];
  var testBusyState = useState(false);
  var testBusy = testBusyState[0];
  var setTestBusy = testBusyState[1];
  var openState = useState(false);
  var open = openState[0];
  var setOpen = openState[1];
  var readyState = useState(false);
  var ready = readyState[0];
  var setReady = readyState[1];
  var ctxState = useState("ok");
  var ctx = ctxState[0];
  var setCtx = ctxState[1];
  var healingState = useState(false);
  var healing = healingState[0];
  var setHealing = healingState[1];
  useEffect(function() {
    if (!parentId) return;
    var p = getPushPermissionState();
    var c = detectPushContext();
    setPerm(p);
    setCtx(c);
    var localEnabled = isParentPushEnabled(parentId);
    setEnabled(localEnabled);
    setReady(true);
    if (p === "granted" && !localEnabled) {
      enableParentPush(parentId).then(function(r) {
        if (r && r.ok) {
          setEnabled(true);
          try {
            sessionStorage.setItem("parent_push_dismissed", "1");
          } catch (e) {
          }
        }
      }).catch(function() {
      });
      return;
    }
    if (c !== "ok") return;
    try {
      var dismissed = String(sessionStorage.getItem("parent_push_dismissed") || "") === "1";
      if (p === "default" && !isParentPushEnabled(parentId) && !dismissed) {
        var to = setTimeout(function() {
          setOpen(true);
        }, 1400);
        return function() {
          clearTimeout(to);
        };
      }
    } catch (e) {
    }
  }, [parentId]);
  var enable = useCallback(async function() {
    if (!parentId || busy) return;
    setBusy(true);
    var r = await enableParentPush(parentId);
    setBusy(false);
    if (r.ok) {
      setPerm(getPushPermissionState());
      setEnabled(true);
      setOpen(false);
      toast.success("\u062A\u0645\u0627\u0645 \u0643\u062F\u0647! \u{1F389} \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0645\u0641\u0639\u0651\u0644\u0629 \u0639\u0644\u0649 \u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u2014 \u0623\u0648\u0644 \u0645\u0627 \u0627\u0628\u0646\u0643 \u064A\u0633\u0644\u0651\u0645 \u0627\u0645\u062A\u062D\u0627\u0646 \u0623\u0648 \u0648\u0627\u062C\u0628 \u0647\u062A\u0648\u0635\u0644\u0643 \u062F\u0631\u062C\u062A\u0647 \u0647\u0646\u0627 \u0623\u0648\u0644 \u0628\u0623\u0648\u0644", { duration: 6e3 });
    } else if (r.reason === "inapp") {
      setOpen(false);
      toast.error("\u0627\u0646\u062A \u0641\u0627\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u0645\u0646 \u0645\u062A\u0635\u0641\u062D \u062C\u0648\u0647 \u062A\u0637\u0628\u064A\u0642 \u062A\u0627\u0646\u064A (\u0641\u064A\u0633\u0628\u0648\u0643/\u0625\u0646\u0633\u062A\u062C\u0631\u0627\u0645/\u0648\u0627\u062A\u0633\u0627\u0628) \u2014 \u0627\u0644\u0645\u062A\u0635\u0641\u062D\u0627\u062A \u062F\u064A \u0645\u0634 \u0628\u062A\u0633\u0645\u062D \u0628\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0623\u0635\u0644\u064B\u0627. \u0627\u0646\u0633\u062E \u0644\u064A\u0646\u0643 \u0627\u0644\u0645\u0646\u0635\u0629 \u0648\u0627\u0641\u062A\u062D\u0647 \u0641\u064A \u0643\u0631\u0648\u0645 (\u0623\u0648 \u0633\u0641\u0627\u0631\u064A \u0639\u0644\u0649 \u0627\u0644\u0622\u064A\u0641\u0648\u0646) \u0648\u0633\u062C\u0651\u0644 \u062F\u062E\u0648\u0644\u0643 \u0648\u0641\u0639\u0651\u0644 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0647\u0646\u0627\u0643 \u0648\u0647\u064A\u0634\u062A\u063A\u0644\u0648\u0627 \u062A\u0645\u0627\u0645", { duration: 14e3 });
    } else if (r.reason === "ios-browser") {
      setOpen(false);
      toast.error("\u0639\u0644\u0649 \u0627\u0644\u0622\u064A\u0641\u0648\u0646: \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0628\u062A\u0634\u062A\u063A\u0644 \u0628\u0639\u062F \u062A\u062B\u0628\u064A\u062A \u0627\u0644\u0645\u0646\u0635\u0629 \u0643\u062A\u0637\u0628\u064A\u0642 \u2014 \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u064A \u0633\u0641\u0627\u0631\u064A \u0648\u0627\u0636\u063A\u0637 \u0632\u0631\u0627\u0631 \xAB\u062A\u062B\u0628\u064A\u062A \u0627\u0644\u062A\u0637\u0628\u064A\u0642\xBB (\u0623\u0648 \u0632\u0631\u0627\u0631 \u0627\u0644\u0645\u0634\u0627\u0631\u0643\u0629 \u2190 Add to Home Screen) \u0648\u0627\u0641\u062A\u062D\u0647\u0627 \u0645\u0646 \u0627\u0644\u0623\u064A\u0642\u0648\u0646\u0629 \u0648\u0641\u0639\u0651\u0644 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0645\u0646 \u0647\u0646\u0627\u0643", { duration: 14e3 });
    } else if (r.reason === "denied") {
      setPerm("denied");
      setOpen(false);
      toast.error("\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0645\u062A\u0642\u0641\u0644\u0629 \u0645\u0646 \u0627\u0644\u0645\u062A\u0635\u0641\u062D \u2014 \u0627\u0641\u062A\u062D \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0645\u0648\u0642\u0639 (\u0627\u0644\u0642\u0641\u0644 \u062C\u0646\u0628 \u0627\u0644\u0644\u064A\u0646\u0643) \u0648\u0633\u0645\u062D \u0644\u064A\u0647\u0627", { duration: 8e3 });
    } else if (r.reason === "dismissed") {
      toast.error("\u0645\u0642\u0641\u0644\u062A\u0634 \u0646\u0627\u0641\u0630\u0629 \u0627\u0644\u0625\u0630\u0646 \u2014 \u0627\u0636\u063A\u0637 \xAB\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0627\u0644\u0622\u0646\xBB \u062A\u0627\u0646\u064A \u0648\u0648\u0627\u0641\u0642 \u0639\u0644\u0649 \u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0645\u062A\u0635\u0641\u062D", { duration: 8e3 });
    } else if (r.reason === "unsupported") {
      setOpen(false);
      toast.error("\u0627\u0644\u0645\u062A\u0635\u0641\u062D \u062F\u0647 \u0645\u0634 \u0628\u064A\u062F\u0639\u0645 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u2014 \u062C\u0631\u0628 \u0643\u0631\u0648\u0645 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644", { duration: 8e3 });
    } else if (r.reason === "sw-failed") {
      toast.error("\u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u062A\u062C\u0647\u0632 \u0646\u0641\u0633\u0647\u0627 \u062F\u0644\u0648\u0642\u062A\u064A (\u0623\u0648\u0644 \u0632\u064A\u0627\u0631\u0629 \u0628\u062A\u0627\u062E\u062F \u062B\u0648\u0627\u0646\u064A) \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0629", { duration: 8e3 });
    } else if (r.reason === "no-key") {
      toast.error("\u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0645\u0634 \u062C\u0627\u0647\u0632 \u0644\u0633\u0647 \u2014 \u0627\u0633\u062A\u0646\u0649 \u062B\u0648\u0627\u0646\u064A \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A", { duration: 8e3 });
    } else if (r.reason === "subscribe-failed") {
      toast.error("\u0627\u0644\u0645\u062A\u0635\u0641\u062D \u0631\u0641\u0636 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u0644\u062D\u0638\u0629 \u062F\u064A \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0648\u0647\u064A\u0646\u062C\u062D", { duration: 8e3 });
    } else if (r.reason === "save-failed") {
      toast.error("\u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0636\u0639\u064A\u0641 \u2014 \u0645\u0634 \u0642\u0627\u062F\u0631\u064A\u0646 \u0646\u062D\u0641\u0638 \u0627\u0644\u062A\u0641\u0639\u064A\u0644\u060C \u0627\u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0646\u062A \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A", { duration: 8e3 });
    } else {
      toast.error("\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A", { duration: 6e3 });
    }
  }, [parentId, busy]);
  var disable = useCallback(async function() {
    if (!parentId) return;
    await disableParentPush(parentId);
    setEnabled(false);
    toast.info("\u062A\u0645 \u0625\u064A\u0642\u0627\u0641 \u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644 \u0639\u0644\u0649 \u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u2014 \u062A\u0642\u062F\u0631 \u062A\u0641\u0639\u0651\u0644\u0647\u0627 \u062A\u0627\u0646\u064A \u0641\u064A \u0623\u064A \u0648\u0642\u062A");
  }, [parentId]);
  var test = useCallback(async function() {
    if (!parentId || testBusy || healing) return;
    setTestBusy(true);
    var r = await sendTestParentPush(parentId);
    if (r.ok && typeof r.sent === "number" && r.sent > 0) {
      setTestBusy(false);
      toast.success(r.message || "\u0627\u062A\u0628\u0639\u062A \u0627\u0644\u0625\u0634\u0639\u0627\u0631 \u2014 \u0628\u0635 \u0639\u0644\u0649 \u0634\u0627\u0634\u0629 \u0645\u0648\u0628\u0627\u064A\u0644\u0643 \u{1F4F1}", { duration: 6e3 });
      return;
    }
    setTestBusy(false);
    setHealing(true);
    var h = await healParentPushIfNeeded(parentId);
    setHealing(false);
    if (h.healed && h.sent > 0) {
      toast.success("\u0631\u062C\u0651\u0639\u0646\u0627 \u0646\u0638\u0628\u0637 \u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 \u0648\u0627\u062A\u0628\u0639\u062A \u0627\u0644\u0625\u0634\u0639\u0627\u0631 \u2014 \u0628\u0635 \u0639\u0644\u0649 \u0634\u0627\u0634\u0629 \u0645\u0648\u0628\u0627\u064A\u0644\u0643 \u{1F4F1}", { duration: 8e3 });
      return;
    }
    if (r.ok) {
      toast.warning("\u0645\u0641\u064A\u0634 \u062C\u0647\u0627\u0632 \u0645\u062A\u0633\u062C\u0644 \u0639\u0644\u0649 \u0627\u0644\u062D\u0633\u0627\u0628 \u062F\u0647 \u0644\u0633\u0647 \u2014 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0628\u062A\u064A\u062C\u064A \u0639\u0644\u0649 \u0627\u0644\u062C\u0647\u0627\u0632 \u0627\u0644\u0644\u064A \u0627\u062A\u0641\u0639\u0651\u0644 \u0645\u0646\u0647\u0627 \u0628\u0633. \u0645\u0646 \u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u0627\u0636\u063A\u0637 \xAB\u0625\u064A\u0642\u0627\u0641\xBB \u062B\u0645 \u0641\u0639\u0651\u0644\u0647\u0627 \u062A\u0627\u0646\u064A \u0648\u0648\u0627\u0641\u0642 \u0639\u0644\u0649 \u0625\u0630\u0646 \u0627\u0644\u0645\u062A\u0635\u0641\u062D\u060C \u0648\u0628\u0639\u062F\u0647\u0627 \u062C\u0631\u0628 \u0627\u0644\u0625\u0634\u0639\u0627\u0631 \u0627\u0644\u062A\u062C\u0631\u064A\u0628\u064A \u0647\u064A\u0648\u0635\u0644\u0643 \u0641\u0648\u0631\u064B\u0627", { duration: 12e3 });
    } else {
      toast.error("\u0645\u0641\u064A\u0634 \u0625\u0634\u0639\u0627\u0631 \u0648\u0635\u0644 \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646 \u0627\u0644\u062A\u0641\u0639\u064A\u0644 \u0645\u0643\u062A\u0648\u0628 \xAB\u0645\u0641\u0639\u0651\u0644\u0629\xBB \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    }
  }, [parentId, testBusy, healing]);
  var dismiss = useCallback(function() {
    try {
      sessionStorage.setItem("parent_push_dismissed", "1");
    } catch (e) {
    }
    setOpen(false);
  }, []);
  if (!parentId || !ready) return null;
  if (ctx === "inapp") {
    return <Card className="border-amber-500/30 bg-amber-500/[0.06]">
        <CardContent className="p-4">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 h-9 w-9 rounded-xl bg-amber-500/15 flex items-center justify-center"><BellOff className="h-4.5 w-4.5 text-amber-600" /></div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground">الإشعارات مش بتشتغل من المتصفح ده</p>
              <p className="text-[11px] text-muted-foreground leading-relaxed">انت فاتح المنصة من متصفح جوه تطبيق تاني (فيسبوك/إنستجرام/واتساب وحداهم مش بيسمحوا بالإشعارات). <span className="font-black text-foreground">انسخ لينك المنصة وافتحه في كروم</span> على موبايلك — سجّل دخولك وفعّل الإشعارات وهتوصلك عادي ✓</p>
            </div>
          </div>
        </CardContent>
      </Card>;
  }
  if (ctx === "ios-browser" && perm !== "granted") {
    return <Card className="border-amber-500/30 bg-amber-500/[0.06]">
        <CardContent className="p-4">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 h-9 w-9 rounded-xl bg-amber-500/15 flex items-center justify-center"><BellOff className="h-4.5 w-4.5 text-amber-600" /></div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground">على الآيفون: ثبّت المنصة كتطبيق الأول</p>
              <p className="text-[11px] text-muted-foreground leading-relaxed">إشعارات الآيفون بتشتغل من التطبيق المثبت على الشاشة الرئيسية — افتح المنصة في سفاري واضغط <span className="font-black text-foreground">زرار «تثبيت التطبيق»</span> (أو المشاركة ⬆️ ← Add to Home Screen)، وافتح المنصة من الأيقونة وسجّل دخولك وفعّل الإشعارات ✓</p>
            </div>
          </div>
        </CardContent>
      </Card>;
  }
  if (enabled && perm === "granted") {
    return <Card className="border-emerald-500/25 bg-emerald-500/[0.06]">
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="shrink-0 h-9 w-9 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">إشعارات الموبايل مفعّلة على الجهاز ده ✓</p>
                <p className="text-[11px] text-muted-foreground">التفعيل لكل جهاز لوحده — عايز الإشعار يوصلك على موبايل تاني أو اللاب؟ افتح المنصة منه وفعّلها هناك كمان</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={test} disabled={testBusy || healing}>
                {testBusy || healing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                جرّب إشعار تجريبي
              </Button>
              <Button size="sm" variant="ghost" className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-destructive" onClick={disable}>
                <BellOff className="h-3.5 w-3.5" />
                إيقاف
              </Button>
            </div>
          </div>
          {
      /* (و91) تنبيه نصي — التفعيل من موبايل ولي الأمر هو الجهاز الأساسي */
    }
          <div className="mt-3 pt-3 border-t border-emerald-500/15">
            <DeviceHintNote tone="emerald" />
          </div>
        </CardContent>
      </Card>;
  }
  if (perm === "denied") {
    return <Card className="border-amber-500/30 bg-amber-500/[0.06]">
        <CardContent className="p-4">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 h-9 w-9 rounded-xl bg-amber-500/15 flex items-center justify-center">
              <BellOff className="h-4.5 w-4.5 text-amber-600" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground">الإشعارات متقفلة من المتصفح</p>
              <p className="text-[11px] text-muted-foreground leading-relaxed">افتح إعدادات الموقع (أيقونة القفل 🔒 جنب اللينك) وسمح بالإشعارات عشان درجات ابنك توصلك على الموبايل</p>
            </div>
          </div>
          {
      /* (و91) تنبيه نصي — يفعّلها من موبايله الشخصي */
    }
          <div className="mt-3 pt-3 border-t border-amber-500/15">
            <DeviceHintNote tone="amber" />
          </div>
        </CardContent>
      </Card>;
  }
  if (perm === "unsupported") {
    return <Card className="border-border">
        <CardContent className="p-4">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 h-9 w-9 rounded-xl bg-muted flex items-center justify-center">
              <BellOff className="h-4.5 w-4.5 text-muted-foreground" />
            </div>
            <p className="text-[13px] text-muted-foreground font-medium leading-relaxed">المتصفح ده مش بيدعم إشعارات الموبايل — افتح المنصة من كروم على الموبايل وفعّلها من هنا</p>
          </div>
        </CardContent>
      </Card>;
  }
  return <>
      <Card className="border-primary/25 bg-primary/[0.04]">
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="shrink-0 h-9 w-9 rounded-xl bg-primary/12 flex items-center justify-center">
                <BellRing className="h-4.5 w-4.5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">فعّل إشعارات الموبايل 🔔</p>
                <p className="text-[11px] text-muted-foreground">درجات ابنك توصلك أول بأول على شاشة موبايلك بره المنصة</p>
              </div>
            </div>
            <Button size="sm" className="h-9 shrink-0 gap-1.5 text-xs font-bold" onClick={function() {
    setOpen(true);
  }}>
              <BellRing className="h-3.5 w-3.5" />
              سماح بالتنبيهات
            </Button>
          </div>
          {
    /* (و91) تنبيه نصي — التفعيل من موبايل ولي الأمر هو الجهاز الأساسي */
  }
          <div className="mt-3 pt-3 border-t border-primary/15">
            <DeviceHintNote tone="primary" />
          </div>
        </CardContent>
      </Card>

      {
    /* ============ البوب-أب الودود (مش برومبت البراوزر الخام) ============ */
  }
      <Dialog open={open} onOpenChange={function(v) {
    if (!v) dismiss();
  }}>
        <DialogContent className="max-w-md rounded-2xl border-primary/25 p-0 overflow-hidden gap-0" dir="rtl">
          <div className="relative bg-gradient-to-br from-primary/15 via-primary/5 to-transparent px-6 pt-7 pb-5 text-center">
            <div className="mx-auto mb-3 relative">
              <div className="absolute inset-0 rounded-full bg-primary/20 blur-lg" aria-hidden="true" />
              <div className="relative h-16 w-16 rounded-2xl bg-primary text-primary-foreground grid place-items-center shadow-lg">
                <BellRing className="h-8 w-8" />
              </div>
            </div>
            <DialogHeader className="space-y-1.5">
              <DialogTitle className="text-lg font-black text-foreground leading-snug">خلي درجات ابنك توصلك أول بأول! 🔔</DialogTitle>
              <DialogDescription className="text-[13px] leading-relaxed text-muted-foreground font-medium">
                عشان تتابع درجات ابنك أو بنتك أول بأول على الموبايل بره وتوصلك كل التنبيهات المهمة، اضغط هنا ووافق على الإشعارات عشان المستر يقدر يبعت لك تقارير الدرجات أول بأول!
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="px-6 pb-6 pt-1 space-y-3">
            <div className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary/[0.05] px-3.5 py-2.5">
              <Smartphone className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <p className="text-[11.5px] leading-relaxed text-foreground/80 font-medium">
                أول ما يوصلك الإشعار على شاشة موبايلك، اضغط عليه — هيفتح لك المنصة على شاشة تسجيل دخولك، وبعد الدخول تلاقي كل الإشعارات جوه المنصة.
              </p>
            </div>
            {
    /* (و91) وضّح لولي الأمر إن التفعيل لازم يكون من موبايله هو — من غير أي QR */
  }
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-2.5">
              <Smartphone className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-[11.5px] leading-relaxed text-foreground/85 font-medium">
                مهم: الإشعارات بتوصل على الجهاز اللي بتفعّل منها لوحده — عشان توصلك على موبايلك، افتح المنصة من كروم على <span className="font-black">موبايلك الشخصي</span>، سجّل دخولك، واضغط «تفعيل الإشعارات الآن» هناك — وده الجهاز الأساسي اللي كل الإشعارات هتوصلك منه.
              </p>
            </div>
            <Button className="w-full min-h-[48px] font-black text-base gap-2" onClick={enable} disabled={busy}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <BellRing className="h-5 w-5" />}
              {busy ? "\u0644\u062D\u0638\u0629 \u0648\u0627\u062D\u062F\u0629\u2026" : "\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0627\u0644\u0622\u0646"}
            </Button>
            <button type="button" onClick={dismiss} className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors min-h-[36px] cursor-pointer">
              لاحقًا — مش دلوقتي
            </button>
            <p className="text-center text-[10px] text-muted-foreground/70 leading-relaxed">
              لو موبايلك آيفون: الإشعارات بتشتغل بعد إضافة المنصة للشاشة الرئيسية (زرار المشاركة ← Add to Home Screen)
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>;
}
