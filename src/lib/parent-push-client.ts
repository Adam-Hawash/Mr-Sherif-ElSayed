"use client";
export function urlBase64ToUint8Array(base64String) {
  var padding = "=".repeat((4 - base64String.length % 4) % 4);
  var base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  var rawData = "";
  try {
    rawData = atob(base64);
  } catch (e) {
    return new Uint8Array(0);
  }
  var outputArray = new Uint8Array(rawData.length);
  for (var i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}
export function detectPushContext() {
  try {
    if (typeof window === "undefined" || !navigator) return "ok";
    var ua = String(navigator.userAgent || "");
    var inAppMarkers = ["FBAN/", "FBAV/", "FB_IAB", "Instagram", "Line/", "MicroMessenger", "musical_ly", "Bytedance", "TikTok", "Snapchat", "Pinterest", "Twitter", "X/", "LinkedIn", "GSA/", " Hey ", "WhatsApp"];
    for (var i = 0; i < inAppMarkers.length; i++) {
      if (ua.indexOf(inAppMarkers[i]) !== -1) return "inapp";
    }
    if (/Android/.test(ua) && /;\s*wv\)/.test(ua)) return "inapp";
    var isIOS = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    if (isIOS) {
      var standalone = false;
      try {
        standalone = window.matchMedia("(display-mode: standalone)").matches;
      } catch (e1) {
      }
      if (!standalone && !navigator.standalone) return "ios-browser";
    }
    return "ok";
  } catch (e) {
    return "ok";
  }
}
export function getPushPermissionState() {
  try {
    if (typeof window === "undefined") return "unsupported";
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported";
    var p = Notification.permission;
    if (p === "granted") return "granted";
    if (p === "denied") return "denied";
    return "default";
  } catch (e) {
    return "unsupported";
  }
}
function flagKey(parentId) {
  return "parent_push_enabled_" + String(parentId || "");
}
export function isParentPushEnabled(parentId) {
  try {
    return String(localStorage.getItem(flagKey(parentId)) || "") === "1";
  } catch (e) {
    return false;
  }
}
export function setParentPushFlag(parentId, on) {
  try {
    if (on) localStorage.setItem(flagKey(parentId), "1");
    else localStorage.removeItem(flagKey(parentId));
  } catch (e) {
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
export async function enableParentPush(parentId) {
  var result = await enableParentPushOnce(parentId);
  if (!result.ok && ["denied", "dismissed", "unsupported", "inapp", "ios-browser"].indexOf(result.reason || "") === -1) {
    await wait(900);
    result = await enableParentPushOnce(parentId);
  }
  return result;
}
async function enableParentPushOnce(parentId) {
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
      console.error("[parent-push] sw registration failed:", swErr);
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
          console.error("[parent-push] subscribe attempt " + (si + 1) + " failed:", sErr);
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
          body: JSON.stringify({ parentId, subscription: sub.toJSON() })
        });
        var saveJson = await saveRes.json();
        if (saveRes.ok && saveJson && saveJson.ok) saved = true;
      } catch (svErr) {
      }
      if (!saved && sv === 0) await wait(700);
    }
    if (!saved) return { ok: false, reason: "save-failed" };
    setParentPushFlag(parentId, true);
    return { ok: true };
  } catch (e) {
    console.error("[parent-push] enable failed:", e);
    return { ok: false, reason: "error" };
  }
}
export async function disableParentPush(parentId) {
  try {
    var reg = await navigator.serviceWorker.getRegistration("/");
    if (reg) {
      var sub = await reg.pushManager.getSubscription();
      if (sub) {
        try {
          await fetch("/api/push/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        } catch (e) {
        }
        try {
          await sub.unsubscribe();
        } catch (e) {
        }
      }
    }
    setParentPushFlag(parentId, false);
    return true;
  } catch (e) {
    setParentPushFlag(parentId, false);
    return false;
  }
}
export async function sendTestParentPush(parentId) {
  try {
    var res = await fetch("/api/push/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ parentId })
    });
    var json = await res.json();
    var sentN = json && typeof json.sent === "number" ? json.sent : -1;
    return { ok: !!(json && json.ok), sent: sentN, message: String(json && json.message || "") };
  } catch (e) {
    return { ok: false, sent: -1, message: "" };
  }
}
export async function healParentPushIfNeeded(parentId) {
  try {
    if (getPushPermissionState() !== "granted") return { healed: false, sent: 0 };
    if (detectPushContext() !== "ok") return { healed: false, sent: 0 };
    var r = await enableParentPushOnce(parentId);
    if (!r.ok) return { healed: false, sent: 0 };
    setParentPushFlag(parentId, true);
    var t = await sendTestParentPush(parentId);
    return { healed: true, sent: t.sent, message: t.message };
  } catch (e) {
    return { healed: false, sent: 0 };
  }
}
