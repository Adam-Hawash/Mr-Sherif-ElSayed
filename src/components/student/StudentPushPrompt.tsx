"use client";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BellRing, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  enableStudentPush,
  isStudentPushEnabled,
  isStudentPushPromptDismissed,
  dismissStudentPushPrompt,
  getPushPermissionState,
  detectPushContext,
  healStudentPushIfNeeded
} from "@/lib/student-push-client";
export function StudentPushPrompt({ studentId }) {
  const [mounted, setMounted] = useState(false);
  const [perm, setPerm] = useState("default");
  const [ctx, setCtx] = useState("ok");
  const [enabled, setEnabled] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(function() {
    if (!studentId) return;
    var p = getPushPermissionState();
    var c = detectPushContext();
    var en = isStudentPushEnabled(studentId);
    setPerm(p);
    setCtx(c);
    setEnabled(en);
    setDismissed(isStudentPushPromptDismissed());
    setMounted(true);
    if (p === "granted" && !en && c === "ok") {
      healStudentPushIfNeeded(studentId).then(function(healed) {
        if (healed) {
          setEnabled(true);
          try {
            dismissStudentPushPrompt();
          } catch (e) {
          }
        }
      }).catch(function() {
      });
    }
  }, [studentId]);
  const enable = useCallback(async function() {
    if (!studentId || busy) return;
    setBusy(true);
    var r = await enableStudentPush(studentId);
    setBusy(false);
    if (r.ok) {
      setPerm(getPushPermissionState());
      setEnabled(true);
      dismissStudentPushPrompt();
      toast.success("\u062A\u0645\u0627\u0645 \u0643\u062F\u0647! \u{1F389} \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0645\u0641\u0639\u0651\u0644\u0629 \u0639\u0644\u0649 \u062A\u0644\u064A\u0641\u0648\u0646\u0643 \u2014 \u062A\u0646\u0628\u064A\u0647 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0648\u0627\u0644\u0648\u0627\u062C\u0628 \u0648\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0648\u0633\u0624\u0627\u0644 \u0627\u0644\u062A\u062D\u062F\u064A \u0647\u064A\u0648\u0635\u0644\u0643 \u0623\u0648\u0644 \u0628\u0623\u0648\u0644", { duration: 6e3 });
    } else if (r.reason === "inapp") {
      toast.error("\u0627\u0646\u062A \u0641\u0627\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u0645\u0646 \u0645\u062A\u0635\u0641\u062D \u062C\u0648\u0647 \u062A\u0637\u0628\u064A\u0642 \u062A\u0627\u0646\u064A (\u0641\u064A\u0633\u0628\u0648\u0643/\u0648\u0627\u062A\u0633\u0627\u0628) \u2014 \u0627\u0641\u062A\u062D \u0627\u0644\u0644\u064A\u0646\u0643 \u0641\u064A \u0643\u0631\u0648\u0645 \u0639\u0644\u0649 \u0645\u0648\u0628\u0627\u064A\u0644\u0643 \u0648\u0641\u0639\u0651\u0644 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0647\u0646\u0627\u0643 \u0648\u0647\u064A\u0634\u062A\u063A\u0644\u0648\u0627 \u062A\u0645\u0627\u0645", { duration: 12e3 });
    } else if (r.reason === "ios-browser") {
      toast.error("\u0639\u0644\u0649 \u0627\u0644\u0622\u064A\u0641\u0648\u0646: \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u064A \u0633\u0641\u0627\u0631\u064A \u0648\u0627\u0636\u063A\u0637 \xAB\u062A\u062B\u0628\u064A\u062A \u0627\u0644\u062A\u0637\u0628\u064A\u0642\xBB (\u0623\u0648 \u0627\u0644\u0645\u0634\u0627\u0631\u0643\u0629 \u2190 Add to Home Screen) \u0648\u0627\u0641\u062A\u062D\u0647\u0627 \u0645\u0646 \u0627\u0644\u0623\u064A\u0642\u0648\u0646\u0629 \u0648\u0641\u0639\u0651\u0644 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0645\u0646 \u0647\u0646\u0627\u0643", { duration: 12e3 });
    } else if (r.reason === "denied") {
      setPerm("denied");
      toast.error("\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0645\u062A\u0642\u0641\u0644\u0629 \u0645\u0646 \u0627\u0644\u0645\u062A\u0635\u0641\u062D \u2014 \u0627\u0641\u062A\u062D \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0645\u0648\u0642\u0639 (\u0627\u0644\u0642\u0641\u0644 \u062C\u0646\u0628 \u0627\u0644\u0644\u064A\u0646\u0643) \u0648\u0633\u0645\u062D \u0644\u064A\u0647\u0627", { duration: 8e3 });
    } else if (r.reason === "dismissed") {
      toast.error("\u0645\u0642\u0641\u0644\u062A\u0634 \u0646\u0627\u0641\u0630\u0629 \u0627\u0644\u0625\u0630\u0646 \u2014 \u0627\u0636\u063A\u0637 \xAB\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A\xBB \u062A\u0627\u0646\u064A \u0648\u0648\u0627\u0641\u0642 \u0639\u0644\u0649 \u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0645\u062A\u0635\u0641\u062D", { duration: 8e3 });
    } else if (r.reason === "unsupported") {
      toast.error("\u0627\u0644\u0645\u062A\u0635\u0641\u062D \u062F\u0647 \u0645\u0634 \u0628\u064A\u062F\u0639\u0645 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u2014 \u062C\u0631\u0628 \u0643\u0631\u0648\u0645 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644", { duration: 8e3 });
    } else {
      toast.error("\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u062A\u0641\u0639\u064A\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A", { duration: 6e3 });
    }
  }, [studentId, busy]);
  const close = useCallback(function() {
    setDismissed(true);
    dismissStudentPushPrompt();
  }, []);
  const visible = !!(mounted && studentId && !enabled && !dismissed && (perm === "default" || perm === "denied"));
  return <AnimatePresence>
      {visible && <motion.div
    initial={{ opacity: 0, y: 24, scale: 0.97 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, y: 16, scale: 0.97 }}
    transition={{ duration: 0.35, ease: "easeOut" }}
    className="fixed bottom-4 left-1/2 z-[55] w-[min(94vw,480px)] -translate-x-1/2"
    role="dialog"
    aria-label="تفعيل إشعارات الموبايل"
  >
          <div className="relative overflow-hidden rounded-2xl border-2 border-amber-500/60 bg-zinc-950/95 shadow-[0_0_30px_rgba(245,158,11,0.3)] backdrop-blur">
            <button
    type="button"
    onClick={close}
    className="absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white/10"
    aria-label="قفل كارت الإشعارات"
    title="قفل — مش هيظهر تاني"
  >
              <X className="h-4 w-4 text-zinc-400" />
            </button>
            <div className="flex items-start gap-3 p-4 pb-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15" aria-hidden>
                <BellRing className="h-5 w-5 animate-bounce text-amber-300" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-amber-200">فعّل الإشعارات 🔔 — أنت في التحدي!</p>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">
                  {perm === "denied" ? "\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0645\u062A\u0642\u0641\u0644\u0629 \u0645\u0646 \u0627\u0644\u0645\u062A\u0635\u0641\u062D \u0639\u0644\u0649 \u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u2014 \u0627\u0641\u062A\u062D \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0645\u0648\u0642\u0639 (\u0627\u0644\u0642\u0641\u0644 \u{1F512} \u062C\u0646\u0628 \u0627\u0644\u0644\u064A\u0646\u0643) \u0648\u0633\u0645\u062D \u0644\u064A\u0647\u0627 \u0639\u0634\u0627\u0646 \u0627\u0644\u062A\u0646\u0628\u064A\u0647\u0627\u062A \u062A\u0648\u0635\u0644\u0643 \u0639\u0644\u0649 \u0645\u0648\u0628\u0627\u064A\u0644\u0643." : "\u062E\u0644\u064A \u062A\u0646\u0628\u064A\u0647 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0627\u0644\u062C\u062F\u064A\u062F \u0648\u0627\u0644\u0648\u0627\u062C\u0628 \u0648\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0648\u0633\u0624\u0627\u0644 \u0627\u0644\u062A\u062D\u062F\u064A \u064A\u0648\u0635\u0644\u0643 \u0639\u0644\u0649 \u062A\u0644\u064A\u0641\u0648\u0646\u0643 \u0641\u0648\u0631\u064B\u0627 \u2014"}
                  <span className="font-bold text-amber-300"> واعلى واحد هيجمع نقاط هيكسب 200 جنيه من مستر شريف كاش 💰</span>
                </p>
                {ctx !== "ok" && <p className="mt-1 text-[10px] leading-relaxed text-orange-300">
                    {ctx === "inapp" ? "\u0645\u0644\u0627\u062D\u0638\u0629: \u0627\u0646\u062A \u062F\u0627\u062E\u0644 \u0645\u0646 \u0645\u062A\u0635\u0641\u062D \u062C\u0648\u0647 \u062A\u0637\u0628\u064A\u0642 \u2014 \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u064A \u0643\u0631\u0648\u0645 \u0627\u0644\u0623\u0648\u0644 \u0639\u0634\u0627\u0646 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u062A\u0634\u062A\u063A\u0644." : "\u0645\u0644\u0627\u062D\u0638\u0629: \u0639\u0644\u0649 \u0627\u0644\u0622\u064A\u0641\u0648\u0646 \u0644\u0627\u0632\u0645 \u062A\u062B\u0628\u062A \u0627\u0644\u0645\u0646\u0635\u0629 \u0643\u062A\u0637\u0628\u064A\u0642 \u0627\u0644\u0623\u0648\u0644 (Add to Home Screen)."}
                  </p>}
                <Button
    onClick={enable}
    disabled={busy}
    className="mt-2.5 min-h-11 w-full gap-2 border-0 bg-gradient-to-l from-amber-500 to-orange-500 font-bold text-zinc-950 shadow-[0_0_16px_rgba(245,158,11,0.3)] hover:from-amber-400 hover:to-orange-400"
  >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}
                  {perm === "denied" ? "\u062C\u0631\u0628 \u0627\u0644\u062A\u0641\u0639\u064A\u0644 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0627\u0644\u0633\u0645\u0627\u062D \u0645\u0646 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A" : "\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u062F\u0644\u0648\u0642\u062A\u064A"}
                </Button>
              </div>
            </div>
            <div className="h-1 bg-gradient-to-l from-transparent via-amber-500 to-transparent opacity-70" />
          </div>
        </motion.div>}
    </AnimatePresence>;
}
export default StudentPushPrompt;
