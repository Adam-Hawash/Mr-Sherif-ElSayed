export const WM_SIZES = ["sm", "md", "lg"];
export function clampNum(v, min, max, fallback) {
  const n = Number(v);
  if (!isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
export function clampSize(v, fallback = "md") {
  return v === "sm" || v === "md" || v === "lg" ? v : fallback;
}
export function clampOpacity(v, min, max, fallback) {
  const n = Number(v);
  if (!isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
}
export function clampBlink(v, fallback) {
  if (!v || typeof v !== "object") return { ...fallback };
  return {
    on: typeof v.on === "boolean" ? v.on : fallback.on,
    show: clampNum(v.show, 1, 120, fallback.show),
    hide: clampNum(v.hide, 0, 120, fallback.hide)
  };
}
export const DEFAULT_PLAYER_CONFIG = {
  v: 3,
  barHeightMobile: 40,
  barHeightDesktop: 46,
  topShieldHeight: 60,
  /* (MG-4) الشفافيات اترفعت — «الحاجات دي ميتة الشفافية بتاعتها بايظة» */
  qrTL: { on: true, x: 7, y: 6, size: "md", opacity: 0.55, blink: { on: false, show: 15, hide: 15 } },
  qrBR: { on: true, x: 93, y: 84, size: "md", opacity: 0.55, blink: { on: false, show: 15, hide: 15 } },
  nameItems: [
    { id: "nm-top", x: 50, y: 11, size: "md", opacity: 0.6, content: "both", blink: { on: false, show: 15, hide: 15 } },
    { id: "nm-bottom", x: 50, y: 80, size: "md", opacity: 0.6, content: "both", blink: { on: false, show: 15, hide: 15 } }
  ],
  /* (MG-5) اللوجو الوسطاني: اسم الطالب الثنائي وتحتيه رقمه — باين على طول */
  centerLogo: { on: true, x: 50, y: 42, size: "lg", opacity: 0.5, content: "name", blink: { on: false, show: 10, hide: 20 } },
  ytMark: { on: true, size: "lg" }
};
export const FALLBACK_PLAYER_CONFIG = {
  v: 3,
  barHeightMobile: 36,
  barHeightDesktop: 40,
  topShieldHeight: 0,
  qrTL: { on: true, x: 6, y: 6, size: "md", opacity: 0.55, blink: { on: false, show: 15, hide: 15 } },
  qrBR: { on: true, x: 94, y: 84, size: "md", opacity: 0.55, blink: { on: false, show: 15, hide: 15 } },
  nameItems: [],
  centerLogo: { on: false, x: 50, y: 46, size: "lg", opacity: 0.5, content: "name", blink: { on: false, show: 10, hide: 20 } },
  ytMark: { on: true, size: "lg" }
};
export function sanitizePlayerConfig(raw) {
  var d = DEFAULT_PLAYER_CONFIG;
  var fb = FALLBACK_PLAYER_CONFIG;
  var src = raw && typeof raw === "object" ? raw : {};
  var savedVer = Number(src.v) || 1;
  var upgrade = savedVer < 2;
  var out = {
    v: 3,
    barHeightMobile: clampNum(src.barHeightMobile, 32, 64, d.barHeightMobile),
    barHeightDesktop: clampNum(src.barHeightDesktop, 36, 72, d.barHeightDesktop),
    topShieldHeight: clampNum(src.topShieldHeight, 0, 96, d.topShieldHeight),
    qrTL: sanitizeQr(src.qrTL, d.qrTL, upgrade),
    qrBR: sanitizeQr(src.qrBR, d.qrBR, upgrade),
    nameItems: [],
    centerLogo: sanitizeLogo(src.centerLogo, d.centerLogo, upgrade),
    ytMark: sanitizeYtMark(src.ytMark, (raw && raw.__fallback ? fb : d).ytMark)
  };
  var items = Array.isArray(src.nameItems) ? src.nameItems : [];
  for (var i = 0; i < items.length && out.nameItems.length < 10; i++) {
    var it = items[i];
    if (!it || typeof it !== "object") continue;
    var nmOp = clampOpacity(it.opacity, 0.05, 0.85, 0.55);
    if (upgrade) nmOp = Math.max(nmOp, 0.55);
    out.nameItems.push({
      id: String(it.id || "nm-" + (i + 1)).slice(0, 24),
      x: clampNum(it.x, 0, 100, 50),
      y: clampNum(it.y, 0, 100, 10),
      size: clampSize(it.size, "md"),
      opacity: nmOp,
      content: it.content === "name" || it.content === "number" ? it.content : "both",
      blink: clampBlink(it.blink, { on: false, show: 15, hide: 15 })
    });
  }
  if (!out.nameItems.length && items.length === 0 && raw && raw.__fallback) {
    out.nameItems = [];
    out.centerLogo = sanitizeLogo(raw.centerLogo, fb.centerLogo, upgrade);
  }
  return out;
}
function sanitizeQr(v, d, upgrade) {
  var src = v && typeof v === "object" ? v : {};
  var op = clampOpacity(src.opacity, 0.05, 0.85, d.opacity);
  if (upgrade && src.opacity !== void 0) op = Math.max(op, 0.55);
  return {
    on: src.on !== false,
    x: clampNum(src.x, 0, 100, d.x),
    y: clampNum(src.y, 0, 100, d.y),
    size: clampSize(src.size, d.size),
    opacity: op,
    blink: clampBlink(src.blink, d.blink)
  };
}
function sanitizeLogo(v, d, upgrade) {
  var src = v && typeof v === "object" ? v : {};
  var op = clampOpacity(src.opacity, 0.03, 0.6, d.opacity);
  if (upgrade && src.opacity !== void 0 && src.opacity <= 0.2) op = Math.max(op, 0.42);
  return {
    on: src.on === true,
    x: clampNum(src.x, 0, 100, d.x),
    y: clampNum(src.y, 0, 100, d.y),
    size: clampSize(src.size, d.size),
    opacity: op,
    content: src.content === "brand" || src.content === "name" || src.content === "both" ? src.content : d.content,
    blink: clampBlink(src.blink, d.blink)
  };
}
function sanitizeYtMark(v, d) {
  var src = v && typeof v === "object" ? v : {};
  return {
    on: src.on !== false,
    size: clampSize(src.size, d.size)
  };
}
