"use client";
import { useEffect } from "react";
export function RecordingGuard() {
  useEffect(function() {
    var toastTimer = null;
    function toast(msg) {
      var t = document.getElementById("rg-toast");
      if (!t) {
        t = document.createElement("div");
        t.id = "rg-toast";
        t.setAttribute("role", "alert");
        t.style.cssText = "position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:2147483646;background:rgba(20,20,28,.95);color:#fff;border:1px solid rgba(255,255,255,.18);padding:10px 18px;border-radius:12px;font-size:13px;font-weight:700;direction:rtl;white-space:nowrap;opacity:0;transition:opacity .25s;box-shadow:0 6px 24px rgba(0,0,0,.5);pointer-events:none;font-family:system-ui,-apple-system,sans-serif";
        document.body.appendChild(t);
      }
      t.textContent = msg;
      t.style.opacity = "1";
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function() {
        t.style.opacity = "0";
      }, 2400);
    }
    function onKey(e) {
      var k = (e.key || "").toLowerCase();
      if (e.ctrlKey && e.shiftKey && (k === "r" || k === "s")) {
        e.preventDefault();
        e.stopPropagation();
        toast("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629");
        return;
      }
      if (e.key === "F10") {
        e.preventDefault();
        e.stopPropagation();
        toast("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629");
        return;
      }
      if (/^f([1-9]|1[0-2])$/.test(k)) {
        e.preventDefault();
        e.stopPropagation();
        toast("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629");
        return;
      }
      if (k === "printscreen" || e.keyCode === 44) {
        toast("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629");
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText("\u{1F512} \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0645\u062D\u0645\u064A").catch(function() {
          });
        } catch (err) {
        }
        return;
      }
      if (k === "f12" || (e.ctrlKey || e.metaKey) && e.shiftKey && (k === "i" || k === "j" || k === "c" || k === "k") || (e.ctrlKey || e.metaKey) && (k === "u" || k === "s")) {
        e.preventDefault();
        e.stopPropagation();
        toast("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0642\u0641\u0648\u0644\u0629");
      }
    }
    function onCtx(e) {
      e.preventDefault();
      toast("\u{1F6AB} \u0643\u0644\u064A\u0643 \u064A\u0645\u064A\u0646 \u0645\u0645\u0646\u0648\u0639");
    }
    var styleEl = document.createElement("style");
    styleEl.id = "rg-guard-css";
    styleEl.textContent = "html{-webkit-touch-callout:none!important}body{-webkit-user-select:none!important;user-select:none!important}input,textarea,[contenteditable]{-webkit-user-select:text!important;user-select:text!important}img,video{-webkit-touch-callout:none!important;-webkit-user-drag:none!important}";
    document.head.appendChild(styleEl);
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("contextmenu", onCtx, true);
    return function() {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("contextmenu", onCtx, true);
      if (toastTimer) clearTimeout(toastTimer);
      var t = document.getElementById("rg-toast");
      if (t && t.parentNode) t.parentNode.removeChild(t);
      var s = document.getElementById("rg-guard-css");
      if (s && s.parentNode) s.parentNode.removeChild(s);
    };
  }, []);
  return null;
}
