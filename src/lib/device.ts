const DEVICE_KEY = "mg_device_id";
const FP_KEY = "mg_device_fp";
const COOKIE_KEY = "mg_device";
const ONE_YEAR = 365 * 24 * 60 * 60 * 1e3;
function fromCookie() {
  try {
    var parts = document.cookie.split(";");
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (p.indexOf(COOKIE_KEY + "=") === 0) {
        return decodeURIComponent(p.substring(COOKIE_KEY.length + 1));
      }
    }
  } catch (e) {
  }
  return "";
}
function saveCookie(id) {
  try {
    document.cookie = COOKIE_KEY + "=" + encodeURIComponent(id) + "; path=/; max-age=" + Math.floor(ONE_YEAR / 1e3) + "; SameSite=Lax";
  } catch (e) {
  }
}
function randomId() {
  var rnd = "";
  try {
    var buf = new Uint8Array(16);
    crypto.getRandomValues(buf);
    for (var i = 0; i < buf.length; i++) rnd += buf[i].toString(16).padStart(2, "0");
  } catch (e) {
    rnd = Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  return "dev_" + rnd;
}
function ensureUniqueId() {
  try {
    var a = window.localStorage.getItem(DEVICE_KEY);
    if (a && a.indexOf("dev_") === 0) return a;
  } catch (e) {
  }
  var c = fromCookie();
  if (c && c.indexOf("dev_") === 0) {
    try {
      window.localStorage.setItem(DEVICE_KEY, c);
    } catch (e) {
    }
    return c;
  }
  var id = randomId();
  try {
    window.localStorage.setItem(DEVICE_KEY, id);
  } catch (e) {
  }
  saveCookie(id);
  return id;
}
function maskVersions(s) {
  return s.replace(/\d+(\.\d+)*/g, "X");
}
function fnv1a(str, seed) {
  var h = seed >>> 0;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}
function canvasFingerprint() {
  try {
    var cv = document.createElement("canvas");
    cv.width = 220;
    cv.height = 60;
    var ctx = cv.getContext("2d");
    if (!ctx) return "nocanvas";
    ctx.textBaseline = "top";
    ctx.font = '16px "Arial"';
    ctx.fillStyle = "#f60";
    ctx.fillRect(0, 0, 110, 30);
    ctx.fillStyle = "#069";
    ctx.fillText("Maths-Genius- fingerprint \u{1F600}", 2, 12);
    ctx.fillStyle = "rgba(102,204,0,0.7)";
    ctx.fillText("\u0628\u0635\u0645\u0629 \u0627\u0644\u062C\u0647\u0627\u0632 12345", 4, 30);
    ctx.beginPath();
    ctx.arc(180, 30, 22, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(0,0,0,0.6)";
    ctx.stroke();
    var data = cv.toDataURL();
    var half = Math.floor(data.length / 2);
    var h1 = fnv1a(data.slice(0, half), 2166136261);
    var h2 = fnv1a(data.slice(half), 16777619);
    return "c" + h1.toString(36) + h2.toString(36);
  } catch (e) {
    return "cerr";
  }
}
function webglFingerprint() {
  try {
    var cv = document.createElement("canvas");
    var gl = cv.getContext("webgl") || cv.getContext("experimental-webgl");
    if (!gl) return "nogl";
    var ext = gl.getExtension("WEBGL_debug_renderer_info");
    var vendor = ext ? String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) || "") : String(gl.getParameter(gl.VENDOR) || "");
    var renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "") : String(gl.getParameter(gl.RENDERER) || "");
    return fnv1a(vendor + "~" + renderer, 26817297).toString(36);
  } catch (e) {
    return "glerr";
  }
}
function rawTraits() {
  var t = {};
  try {
    var n = navigator;
    var langs = "";
    try {
      langs = (n.languages || []).slice(0, 3).join(",");
    } catch (e) {
    }
    t.ua = maskVersions(n.userAgent || "");
    t.lang = n.language || "";
    t.langs = langs;
    t.platform = n.platform || "";
    t.sw = String(screen && screen.width ? screen.width : 0);
    t.sh = String(screen && screen.height ? screen.height : 0);
    t.cd = String(screen && screen.colorDepth ? screen.colorDepth : 24);
    t.aw = String(screen && screen.availWidth ? screen.availWidth : 0);
    t.ah = String(screen && screen.availHeight ? screen.availHeight : 0);
    try {
      t.orient = screen.orientation && screen.orientation.type || "";
    } catch (e) {
      t.orient = "";
    }
    t.dpr = String(window.devicePixelRatio || 1);
    t.cores = String(n.hardwareConcurrency || 0);
    t.mem = String(n.deviceMemory || "");
    t.touch = String(n.maxTouchPoints || 0);
    t.canvas = canvasFingerprint();
    t.webgl = webglFingerprint();
    try {
      t.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (e) {
      t.tz = "";
    }
  } catch (e) {
    t = { fallback: "1" };
  }
  return t;
}
var _traitsCache = null;
function getRawTraits() {
  if (!_traitsCache) _traitsCache = rawTraits();
  return _traitsCache;
}
function rawToDv3(t, orientOverride) {
  var parts = [
    t.ua || "",
    t.lang || "",
    t.langs || "",
    t.platform || "",
    (t.sw || "0") + "x" + (t.sh || "0") + "x" + (t.cd || "24"),
    (t.aw || "0") + "x" + (t.ah || "0"),
    orientOverride !== void 0 ? orientOverride : t.orient || "",
    t.dpr || "1",
    t.cores || "0",
    t.mem || "",
    t.touch || "0",
    t.canvas || "",
    t.webgl || "",
    t.tz || ""
  ];
  var raw = parts.join("|");
  var h1 = fnv1a(raw, 2166136261);
  var h2 = fnv1a(raw + "#v3", 16777619);
  var h3 = fnv1a(raw + "#deep", 648977);
  return "dv3_" + h1.toString(36) + h2.toString(36) + h3.toString(36);
}
function traitsFingerprint() {
  return rawToDv3(getRawTraits());
}
function rawToDv3Sub(t, keys, prefix) {
  var parts = [];
  for (var i = 0; i < keys.length; i++) parts.push(String(t[keys[i]] || ""));
  var raw = parts.join("|");
  var h1 = fnv1a(raw, 2166136261);
  var h2 = fnv1a(raw + "#sub", 16777619);
  return prefix + h1.toString(36) + h2.toString(36);
}
function stableFingerprints() {
  var t = getRawTraits();
  if (t.fallback === "1") return [];
  return [
    rawToDv3Sub(t, ["ua", "lang", "platform", "sw", "sh", "cd", "cores", "touch", "tz", "canvas", "webgl"], "dv3g_"),
    rawToDv3Sub(t, ["ua", "lang", "platform", "sw", "sh", "cd", "cores", "touch", "tz"], "dv3s_")
  ];
}
export function getDeviceTraits() {
  if (typeof window === "undefined") return {};
  return getRawTraits();
}
export function getDeviceId() {
  if (typeof window === "undefined") return "";
  var id = ensureUniqueId();
  try {
    var fp = traitsFingerprint();
    window.localStorage.setItem(FP_KEY, fp);
    saveCookie(fp);
  } catch (e) {
  }
  return id;
}
export function getDeviceCandidates() {
  if (typeof window === "undefined") return [];
  var ids = [];
  try {
    var a = window.localStorage.getItem(DEVICE_KEY);
    if (a) ids.push(a);
  } catch (e) {
  }
  var t = getRawTraits();
  ids.push(rawToDv3(t));
  ids.push(rawToDv3(t, "portrait-primary"));
  ids.push(rawToDv3(t, "landscape-primary"));
  ids.push(rawToDv3(t, ""));
  try {
    var st = stableFingerprints();
    for (var si = 0; si < st.length; si++) ids.push(st[si]);
  } catch (eS) {
  }
  try {
    var f = window.localStorage.getItem(FP_KEY);
    if (f) ids.push(f);
  } catch (e) {
  }
  var c = fromCookie();
  if (c) ids.push(c);
  var unique = [];
  for (var i = 0; i < ids.length; i++) {
    if (ids[i] && unique.indexOf(ids[i]) === -1) unique.push(ids[i]);
  }
  return unique;
}
export function getDeviceType() {
  if (typeof window === "undefined") return "";
  try {
    var ua = navigator.userAgent || "";
    var touch = (navigator.maxTouchPoints || 0) > 1;
    var minSide = Math.min(screen.width || 9999, screen.height || 9999);
    var iPadOS = /Macintosh/i.test(ua) && touch && minSide >= 600;
    if (/iPad|Tablet/i.test(ua) || /Android/i.test(ua) && !/Mobile/i.test(ua) || iPadOS) return "tablet";
    if (/Mobi|iPhone|iPod|Windows Phone/i.test(ua)) return "mobile";
    if (/Android/i.test(ua)) return "tablet";
    return "computer";
  } catch (e) {
    return "";
  }
}
