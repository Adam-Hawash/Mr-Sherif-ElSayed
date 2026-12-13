"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
var MAX_AUTO_SUBMIT_STRIKES = 4;
var PENALTY_FREE_STRIKES = 2;
export var PICKER_OPEN_EVENT = "mg-picker-open";
export var PICKER_CLOSE_EVENT = "mg-picker-close";
export function useAntiCheat(opts) {
  var active = !!opts.active;
  var [strikes, setStrikes] = useState(0);
  var [warningOpen, setWarningOpen] = useState(false);
  var strikesRef = useRef(0);
  var lastStrikeAtRef = useRef(0);
  var giveUpFiredRef = useRef(false);
  var suspendedRef = useRef(0);
  var optsRef = useRef(opts);
  optsRef.current = opts;
  useEffect(function() {
    if (!active) {
      setWarningOpen(false);
    }
  }, [active]);
  var registerDeparture = useCallback(function() {
    var o = optsRef.current;
    if (!o.active) return;
    if (suspendedRef.current > 0) return;
    var now = Date.now();
    if (now - lastStrikeAtRef.current < 800) return;
    lastStrikeAtRef.current = now;
    strikesRef.current = strikesRef.current + 1;
    var s = strikesRef.current;
    setStrikes(s);
    setWarningOpen(true);
    try {
      var kind = optsRef.current.kind === "hw" ? "hw" : "exam";
      if (s === 1) {
        if (kind === "hw") toast("\u0631\u0627\u064A\u062D \u0641\u064A\u0646 \u064A\u0627 \u0628\u0637\u0644\u061F \u{1F605} \u0631\u062C\u0648\u0639 \u0643\u0645\u0651\u0644 \u0648\u0627\u062C\u0628\u0643 \u2014 \u0625\u062D\u0646\u0627 \u0645\u0639\u0627\u0643!", { duration: 5e3 });
        else toast("\u0631\u0627\u064A\u062D \u0641\u064A\u0646 \u064A\u0627 \u0628\u0637\u0644\u061F \u{1F605} \u0631\u062C\u0648\u0639 \u0643\u0645\u0644 \u0627\u0645\u062A\u062D\u0627\u0646\u0643 \u2014 \u0625\u062D\u0646\u0627 \u0645\u0639\u0627\u0643!", { duration: 5e3 });
      } else if (s === 2) toast.warning("\u062A\u0627\u0646\u064A \u0645\u0631\u0629! \u26A0\uFE0F \u062E\u062F \u0628\u0627\u0644\u0643 \u2014 \u0623\u064A \u0645\u063A\u0627\u062F\u0631\u0629 \u0628\u0639\u062F \u0643\u062F\u0647 \u0641\u064A\u0647\u0627 \u062E\u0635\u0645 \u0646\u0642\u0627\u0637.", { duration: 5e3 });
      else if (s === 3) {
        if (kind === "hw") toast.error("\u26A0\uFE0F \u062E\u0635\u0645 \u0646\u0642\u0627\u0637! \u0643\u0644 \u0645\u063A\u0627\u062F\u0631\u0629 \u0628\u0639\u062F \u0643\u062F\u0647 = \u22125 \u062F\u0631\u062C\u0627\u062A. \u0645\u0627\u062A\u0628\u0642\u0627\u0634 \u063A\u0628\u064A \u0648\u0627\u0646\u062A \u062C\u0627\u064A \u0648\u0627\u062C\u0628 \u{1F624}", { duration: 6e3 });
        else toast.error("\u26A0\uFE0F \u062E\u0635\u0645 \u0646\u0642\u0627\u0637! \u0643\u0644 \u0645\u063A\u0627\u062F\u0631\u0629 \u0628\u0639\u062F \u0643\u062F\u0647 = \u22125 \u062F\u0631\u062C\u0627\u062A. \u0645\u0627\u062A\u0628\u0642\u0627\u0634 \u063A\u0628\u064A \u0648\u0627\u0646\u062A \u062C\u0627\u064A \u0627\u0645\u062A\u062D\u0627\u0646 \u{1F624}", { duration: 6e3 });
      }
    } catch (e) {
    }
    if (o.onStrike) {
      try {
        o.onStrike(s);
      } catch (e) {
      }
    }
    if (s >= MAX_AUTO_SUBMIT_STRIKES && !giveUpFiredRef.current) {
      giveUpFiredRef.current = true;
      if (o.onGiveUp) {
        try {
          o.onGiveUp();
        } catch (e) {
        }
      }
    }
  }, []);
  useEffect(function() {
    if (!active) return;
    var onVis = function() {
      if (document.visibilityState === "hidden") registerDeparture();
    };
    document.addEventListener("visibilitychange", onVis);
    return function() {
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [active, registerDeparture]);
  useEffect(function() {
    if (!active) return;
    var onPickerOpen = function() {
      suspendedRef.current = suspendedRef.current + 1;
      var done = false;
      var finish = function() {
        if (done) return;
        done = true;
        window.removeEventListener("focus", onBack);
        document.removeEventListener("visibilitychange", onVisBack);
        clearTimeout(safety);
        suspendedRef.current = Math.max(0, suspendedRef.current - 1);
        lastStrikeAtRef.current = 0;
      };
      var onBack = function() {
        setTimeout(finish, 600);
      };
      var onVisBack = function() {
        if (document.visibilityState === "visible") setTimeout(finish, 600);
      };
      var onCloseEvt = function() {
        setTimeout(finish, 600);
      };
      var safety = setTimeout(finish, 5 * 60 * 1e3);
      window.addEventListener("focus", onBack);
      document.addEventListener("visibilitychange", onVisBack);
      document.addEventListener(PICKER_CLOSE_EVENT, onCloseEvt);
    };
    document.addEventListener(PICKER_OPEN_EVENT, onPickerOpen);
    var onDocClick = function(e) {
      try {
        var t = e && e.target;
        if (t && t.tagName === "INPUT" && t.type === "file") onPickerOpen();
      } catch (err) {
      }
    };
    document.addEventListener("click", onDocClick, true);
    return function() {
      document.removeEventListener(PICKER_OPEN_EVENT, onPickerOpen);
      document.removeEventListener("click", onDocClick, true);
    };
  }, [active]);
  var dismissWarning = useCallback(function() {
    setWarningOpen(false);
  }, []);
  return {
    strikes,
    maxStrikes: MAX_AUTO_SUBMIT_STRIKES,
    penaltyFreeStrikes: PENALTY_FREE_STRIKES,
    penaltyPoints: Math.max(0, strikes - PENALTY_FREE_STRIKES) * 5,
    warningOpen,
    dismissWarning,
    reset: function() {
      strikesRef.current = 0;
      giveUpFiredRef.current = false;
      setStrikes(0);
      setWarningOpen(false);
    },
    /* (2026-و73) تعليق/فك يدوي — متاح لأي UI رفع ملفات جاي */
    suspend: function() {
      suspendedRef.current = suspendedRef.current + 1;
    },
    resume: function() {
      suspendedRef.current = Math.max(0, suspendedRef.current - 1);
      lastStrikeAtRef.current = 0;
    }
  };
}
export function AntiCheatModal({ open, strikes, studentName, kindLabel, onDismiss }) {
  var first = strikes <= 1;
  var kind = kindLabel || "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646";
  var isHw = kind === "\u0627\u0644\u0648\u0627\u062C\u0628";
  var yourThing = isHw ? "\u0648\u0627\u062C\u0628\u0643" : "\u0627\u0645\u062A\u062D\u0627\u0646\u0643";
  var theThing = isHw ? "\u0627\u0644\u0648\u0627\u062C\u0628" : "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646";
  return <AnimatePresence>
      {open && <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
    dir="rtl"
  >
          <motion.div
    initial={{ scale: 0.85, y: 24 }}
    animate={{ scale: 1, y: 0 }}
    exit={{ scale: 0.9, opacity: 0 }}
    transition={{ type: "spring", stiffness: 320, damping: 24 }}
    className={`w-full max-w-sm rounded-2xl border-2 p-6 text-center shadow-2xl ${first ? "bg-card border-amber-400" : "bg-card border-rose-400"}`}
  >
            <div className="text-5xl mb-3">{first ? "\u{1F440}" : "\u26A0\uFE0F"}</div>
            <h3 className={`text-xl font-black mb-2 ${first ? "text-amber-600" : "text-rose-600"}`}>
              {first ? "\u0631\u0627\u064A\u062D \u0641\u064A\u0646 \u064A\u0627 \u0628\u0637\u0644\u061F" : "\u0628\u0627\u0644\u062A\u0627\u0644\u064A \u0628\u062C\u062F!"}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed mb-4">
              {first ? "\u0633\u064A\u0628\u062A " + kind + " \u0644\u062D\u0638\u0629! " + (studentName ? "\u064A\u0627 " + studentName : "\u064A\u0627 \u0635\u0627\u062D\u0628\u064A") + " \u2014 \u0643\u0645\u0651\u0644 " + yourThing + "\u060C \u0645\u062D\u062F\u0634 \u0628\u064A\u0633\u064A\u0628 " + kind + " \u0641\u064A \u0627\u0644\u0646\u0635 \u{1F605}" : "\u062F\u064A \u0627\u0644\u0645\u063A\u0627\u062F\u0631\u0629 \u0631\u0642\u0645 " + strikes + ". \u0644\u0648 \u0639\u062F\u0651\u064A\u062A 4 \u0645\u063A\u0627\u062F\u0631\u0627\u062A " + kind + " \u0647\u064A\u062A\u0633\u0644\u0645 \u0644\u0648\u062D\u062F\u0647\u060C \u0648\u0643\u0644 \u0645\u063A\u0627\u062F\u0631\u0629 \u0628\u0639\u062F \u0627\u0644\u062A\u0627\u0646\u064A\u0629 \u0628\u062A\u0641\u0635\u0644\u0643 5 \u062F\u0631\u062C\u0627\u062A!"}
            </p>
            <div className="flex items-center justify-center gap-1.5 mb-4">
              {[1, 2, 3, 4].map(function(n) {
    return <span key={n} className={`h-2.5 w-2.5 rounded-full ${n <= strikes ? "bg-rose-500" : "bg-muted"}`} />;
  })}
            </div>
            <Button onClick={onDismiss} className="w-full h-12 text-base font-bold">
              رجعت أكمل {theThing} 💪
            </Button>
          </motion.div>
        </motion.div>}
    </AnimatePresence>;
}
export function AntiCheatBadge({ strikes, maxStrikes }) {
  if (strikes <= 0) return null;
  return <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/40 px-2.5 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400" title="مخالفات مغادرة الامتحان">
      👁 {strikes}/{maxStrikes}
    </span>;
}
export function notifyPickerOpen() {
  try {
    document.dispatchEvent(new CustomEvent(PICKER_OPEN_EVENT));
  } catch (e) {
  }
}
export function notifyPickerClose() {
  try {
    document.dispatchEvent(new CustomEvent(PICKER_CLOSE_EVENT));
  } catch (e) {
  }
}
