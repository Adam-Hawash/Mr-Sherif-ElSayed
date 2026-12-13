"use client";
import { useEffect } from "react";
import { getDeviceCandidates, getDeviceId } from "@/lib/device";
const BAN_KEY = "dv_guard_banned";
const WARN_KEY = "dv_guard_warned";
const TAB_LOCK_KEY = "dv_guard_tab_locked";
export function DevToolsGuard() {
  useEffect(function() {
    if (typeof window === "undefined") return;
    try {
      for (var li = 0; li < localStorage.length; li++) {
        var lk = localStorage.key(li) || "";
        if (/admin/i.test(lk)) return;
      }
    } catch (e) {
    }
    function baseStyles() {
      return "position:fixed;inset:0;z-index:2147483647;background:#000;display:flex;align-items:center;justify-content:center;direction:rtl;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#fff;text-align:center;padding:24px";
    }
    function ensureOverlay() {
      var o = document.getElementById("dv-guard");
      if (!o) {
        o = document.createElement("div");
        o.id = "dv-guard";
        o.setAttribute("role", "alert");
        o.setAttribute("aria-live", "assertive");
        o.style.cssText = baseStyles();
        document.body.appendChild(o);
        try {
          document.body.style.overflow = "hidden";
        } catch (e) {
        }
      }
      return o;
    }
    function pausePlayer() {
      try {
        window.dispatchEvent(new CustomEvent("mg_guard_pause"));
      } catch (e) {
      }
    }
    function renderWarning() {
      var o = ensureOverlay();
      o.innerHTML = '<div style="max-width:540px;display:flex;flex-direction:column;align-items:center;gap:16px"><div style="font-size:60px;line-height:1">\u{1F6E1}\uFE0F</div><div style="font-size:24px;font-weight:900">\u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0645\u0637\u0648\u0651\u0631 \u0645\u0645\u0646\u0648\u0639\u0629 \u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u0635\u0629</div><div style="font-size:15px;color:#fca5a5;font-weight:800;line-height:1.9">\u0644\u0648 \u0641\u062A\u062D\u062A\u0647\u0627 \u0645\u0631\u0629 \u062A\u0627\u0646\u064A\u0629 \u2014 <b style="color:#ef4444">\u062D\u0633\u0627\u0628\u0643 \u0647\u064A\u062A\u0642\u0641\u0644 \u0645\u0646 \u0627\u0644\u0645\u0646\u0635\u0629</b> \u0648\u0627\u0644\u0645\u0646\u0635\u0629 \u0647\u062A\u0628\u0642\u0649 \u0634\u0627\u0634\u0629 \u0633\u0648\u062F\u0629 \u0639\u0644\u0649 \u062C\u0647\u0627\u0632\u0643</div><div style="font-size:13px;color:#d4d4d8;line-height:1.9">\u0627\u0642\u0641\u0644 \u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0645\u0637\u0648\u0651\u0631 \u062F\u0644\u0648\u0642\u062A\u064A \u0648\u0631\u062C\u0651\u0639 \u0627\u0644\u0635\u0641\u062D\u0629 \u0632\u064A \u0645\u0627 \u0643\u0627\u0646\u062A</div><div style="font-size:12px;color:#71717a">\u062A\u0645 \u0631\u0635\u062F \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u062F\u064A \u0639\u0644\u0649 \u0627\u0644\u0633\u064A\u0631\u0641\u0631</div></div>';
    }
    function renderFinal() {
      try {
        document.body.style.overflow = "hidden";
      } catch (e) {
      }
      var o = ensureOverlay();
      o.innerHTML = '<div style="max-width:560px;display:flex;flex-direction:column;align-items:center;gap:16px"><div style="font-size:60px;line-height:1">\u26D4</div><div style="font-size:26px;font-weight:900">\u0627\u062A\u0642\u0641\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0644\u0644\u0645\u0646\u0635\u0629</div><div style="font-size:14px;color:#d4d4d8;line-height:1.9">\u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0645\u0637\u0648\u0651\u0631 \u0645\u0645\u0646\u0648\u0639\u0629 \u062A\u0645\u0627\u0645\u064B\u0627 \u2014 \u0641\u062A\u062D\u062A\u0647\u0627 \u0628\u0639\u062F \u0627\u0644\u062A\u062D\u0630\u064A\u0631.<br/>\u0627\u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0645\u0631\u062A\u0628\u0637 \u0628\u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u0627\u062A\u0642\u0641\u0644 \u0648\u062F\u0647 \u0645\u0643\u0627\u0646 \u062F\u0627\u064A\u0645.</div><div style="font-size:12px;color:#71717a">\u0644\u0648 \u062F\u0647 \u062D\u0635\u0644 \u0628\u0627\u0644\u063A\u0644\u0637 \u0643\u0644\u0645 \u0627\u0644\u0645\u0633\u062A\u0631 \u0648\u0647\u0648 \u064A\u0631\u0627\u062C\u0639 \u0627\u0644\u0645\u0648\u0636\u0648\u0639</div></div>';
    }
    function hideOverlay() {
      var o = document.getElementById("dv-guard");
      if (o && o.parentNode) o.parentNode.removeChild(o);
      try {
        document.body.style.overflow = "";
      } catch (e) {
      }
    }
    function readStudentId() {
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i) || "";
          if (/admin/i.test(k)) continue;
          if (k === "ln" || /student/i.test(k)) {
            var raw = localStorage.getItem(k) || "";
            if (raw && raw.charAt(0) === "{") {
              var o = JSON.parse(raw);
              if (o && o.id) return String(o.id);
            }
          }
        }
      } catch (e) {
      }
      return "";
    }
    function reportStrike(offense) {
      try {
        var payload = { offense, studentId: readStudentId() };
        try {
          payload.candidates = getDeviceCandidates();
          payload.deviceId = getDeviceId();
        } catch (e) {
        }
        fetch("/api/security/devtools-strike", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true
        }).catch(function() {
        });
      } catch (e) {
      }
    }
    function clearSessions() {
      try {
        var kill = [];
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i) || "";
          if (k === "ln" || /student|parent/i.test(k)) kill.push(k);
        }
        for (var j = 0; j < kill.length; j++) localStorage.removeItem(kill[j]);
      } catch (e) {
      }
    }
    function punish() {
      try {
        localStorage.setItem(BAN_KEY, "1");
      } catch (e) {
      }
      try {
        sessionStorage.setItem(TAB_LOCK_KEY, "1");
      } catch (e) {
      }
      clearSessions();
      reportStrike(2);
      pausePlayer();
      renderFinal();
    }
    var warnActive = false;
    var cleanStreak = 0;
    var done = false;
    function onDetected() {
      if (done) return;
      var warned = false;
      try {
        warned = localStorage.getItem(WARN_KEY) === "1";
      } catch (e) {
      }
      if (!warned) {
        try {
          localStorage.setItem(WARN_KEY, "1");
        } catch (e) {
        }
        warnActive = true;
        renderWarning();
        pausePlayer();
        reportStrike(1);
      } else {
        done = true;
        punish();
      }
    }
    function tick() {
      if (done) return;
      var open = false;
      try {
        var trap = {};
        var fired = false;
        Object.defineProperty(trap, "dv", {
          configurable: false,
          enumerable: true,
          get: function() {
            fired = true;
            return 1;
          }
        });
        console.log("%c ", trap);
        console.clear && console.clear();
        open = fired;
      } catch (e) {
        open = false;
      }
      if (open) {
        cleanStreak = 0;
        onDetected();
      } else if (warnActive) {
        cleanStreak++;
        if (cleanStreak >= 3) {
          warnActive = false;
          cleanStreak = 0;
          hideOverlay();
        }
      }
      if (warnActive && !document.getElementById("dv-guard")) renderWarning();
    }
    var banned = false;
    try {
      banned = localStorage.getItem(BAN_KEY) === "1";
    } catch (e) {
    }
    try {
      if (sessionStorage.getItem(TAB_LOCK_KEY) === "1") banned = true;
    } catch (e) {
    }
    if (banned) {
      done = true;
      renderFinal();
      return;
    }
    var timer = setInterval(tick, 1200);
    return function() {
      clearInterval(timer);
    };
  }, []);
  return null;
}
