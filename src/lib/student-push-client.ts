"use client";
import {
  urlBase64ToUint8Array,
  detectPushContext,
  getPushPermissionState
} from "./parent-push-client";
export { detectPushContext, getPushPermissionState };
function flagKey(studentId) {
  return "student_push_enabled_" + String(studentId || "");
}
export function isStudentPushEnabled(studentId) {
  try {
    return String(localStorage.getItem(flagKey(studentId)) || "") === "1";
  } catch (e) {
    return false;
  }
}
export function setStudentPushFlag(studentId, on) {
  try {
    if (on) localStorage.setItem(flagKey(studentId), "1");
    else localStorage.removeItem(flagKey(studentId));
  } catch (e) {
  }
}
function cairoTodayKey() {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(/* @__PURE__ */ new Date());
  } catch (e) {
    return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  }
}
function dismissKey() {
  return "student_push_prompt_dismissed_" + cairoTodayKey();
}
export function dismissStudentPushPrompt() {
  try {
    localStorage.setItem(dismissKey(), "1");
    localStorage.removeItem("student_push_prompt_dismissed");
  } catch (e) {
  }
}
export function isStudentPushPromptDismissed() {
  try {
    return String(localStorage.getItem(dismissKey()) || "") === "1";
  } catch (e) {
    return false;
  }
}
function wait(ms) {
  return new Promise(function(r) {
    setTimeout(r, ms);
  });
}
function withTimeout(p, ms) {
  return new Promise(function(resolve, reject) {
    var done = false;
    var to = setTimeout(function() {
      if (!done) {
        done = true;
        reject(new Error("timeout"));
      }
    }, ms);
    p.then(function(v) {
      if (!done) {
        done = true;
        clearTimeout(to);
        resolve(v);
      }
    }).catch(function(e) {
      if (!done) {
        done = true;
        clearTimeout(to);
        reject(e);
      }
    });
  });
}
function subscriptionKeyMatches(sub, publicKey) {
  try {
    if (!sub || !sub.options || !sub.options.applicationServerKey) return false;
    var buf = sub.options.applicationServerKey;
    var bytes = new Uint8Array(buf);
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    var b64 = btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return b64 === String(publicKey || "").replace(/=+$/, "");
  } catch (e) {
    return false;
  }
}
async function ensureSWReady() {
  var reg = await navigator.serviceWorker.getRegistration("/");
  if (!reg) {
    reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  } else {
    try {
      reg.update();
    } catch (e) {
    }
  }
  var start = Date.now();
  while (!reg.active && Date.now() - start < 6e3) {
    await wait(150);
  }
  if (!reg.active) {
    try {
      await withTimeout(navigator.serviceWorker.ready, 5e3);
    } catch (e) {
    }
    if (!reg.active) {
      try {
        reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await wait(400);
      } catch (e2) {
      }
    }
  }
  return reg;
}
export async function enableStudentPush(studentId) {
  var result = await enableStudentPushOnce(studentId);
  if (!result.ok && ["denied", "dismissed", "unsupported", "inapp", "ios-browser"].indexOf(result.reason || "") === -1) {
    await wait(900);
    result = await enableStudentPushOnce(studentId);
  }
  return result;
}
async function enableStudentPushOnce(studentId) {
  try {
    var ctx = detectPushContext();
    if (ctx === "inapp") return { ok: false, reason: "inapp" };
    if (ctx === "ios-browser") return { ok: false, reason: "ios-browser" };
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      return { ok: false, reason: "unsupported" };
    }
    var perm = await Notification.requestPermission();
    if (perm !== "granted") return { ok: false, reason: perm === "denied" ? "denied" : "dismissed" };
    var reg;
    try {
      reg = await ensureSWReady();
    } catch (swErr) {
      console.error("[student-push] sw registration failed:", swErr);
      return { ok: false, reason: "sw-failed" };
    }
    if (!reg.active) return { ok: false, reason: "sw-failed" };
    var publicKey = "";
    for (var ki = 0; ki < 2 && !publicKey; ki++) {
      try {
        var keyRes = await fetch("/api/push/vapid", { cache: "no-store" });
        var keyJson = await keyRes.json();
        publicKey = String(keyJson && keyJson.publicKey || "");
        if (!keyJson.ok) publicKey = "";
      } catch (kErr) {
      }
      if (!publicKey && ki === 0) await wait(500);
    }
    if (!publicKey) return { ok: false, reason: "no-key" };
    var sub = null;
    try {
      var existing = await reg.pushManager.getSubscription();
      if (existing && subscriptionKeyMatches(existing, publicKey)) {
        sub = existing;
      } else if (existing) {
        try {
          await existing.unsubscribe();
        } catch (eUn) {
        }
        await wait(300);
      }
    } catch (eGet) {
    }
    if (!sub) {
      var lastErr = null;
      for (var si = 0; si < 3 && !sub; si++) {
        try {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey)
          });
        } catch (sErr) {
          lastErr = sErr;
          console.error("[student-push] subscribe attempt " + (si + 1) + " failed:", sErr);
          await wait(si === 0 ? 350 : 800);
        }
      }
      if (!sub) return { ok: false, reason: "subscribe-failed" };
    }
    var saved = false;
    for (var sv = 0; sv < 2 && !saved; sv++) {
      try {
        var saveRes = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({ kind: "student", studentId, subscription: sub.toJSON() })
        });
        var saveJson = await saveRes.json();
        if (saveRes.ok && saveJson && saveJson.ok) saved = true;
      } catch (svErr) {
      }
      if (!saved && sv === 0) await wait(700);
    }
    if (!saved) return { ok: false, reason: "save-failed" };
    setStudentPushFlag(studentId, true);
    return { ok: true };
  } catch (e) {
    console.error("[student-push] enable failed:", e);
    return { ok: false, reason: "error" };
  }
}
export async function healStudentPushIfNeeded(studentId) {
  try {
    if (getPushPermissionState() !== "granted") return false;
    if (detectPushContext() !== "ok") return false;
    var r = await enableStudentPushOnce(studentId);
    if (r.ok) {
      setStudentPushFlag(studentId, true);
      return true;
    }
    return false;
  } catch (e) {
    return false;
  }
}
