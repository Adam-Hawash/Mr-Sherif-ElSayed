import { NextResponse } from "next/server";
import crypto from "crypto";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { getYouTubeId, mediaIdFromPath, signVideoToken, ensurePlayTicketTable } from "@/lib/video-guard-server";
import { sanitizePlayerConfig } from "@/lib/player-config";
export function convertUniversalVideoUrl(raw) {
  const u = String(raw || "").trim();
  if (!u) return "";
  const dm = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([A-Za-z0-9_-]{10,})/);
  if (dm) return "https://drive.google.com/uc?export=download&id=" + dm[1];
  if (/dropbox\.com\//i.test(u)) {
    if (/([?&])dl=0/i.test(u)) return u.replace(/([?&])dl=0/gi, "$1raw=1");
    if (u.indexOf("raw=") === -1) return u + (u.indexOf("?") === -1 ? "?" : "&") + "raw=1";
    return u;
  }
  return u;
}
export function isCloudinaryVideoUrl(u) {
  return /^https:\/\/res\.cloudinary\.com\/[^\/]+\/video\/upload\//.test(String(u || "").trim());
}
export function archiveOrgItemId(u) {
  const s = String(u || "");
  const m = s.match(/archive\.org\/(?:download|details|embed|metadata)\/([^\/\?#]+)/i) || s.match(/archive\.org\/(?:\d+\/)?items\/([^\/\?#]+)/i);
  return m ? decodeURIComponent(m[1]) : "";
}
export function archiveOrgFileBase(nameOrUrl) {
  let s = String(nameOrUrl || "").split("?")[0].split("#")[0];
  const parts = s.split("/");
  s = parts[parts.length - 1] || "";
  s = s.replace(/\.(mp4|m4v|mkv|webm|mov|ogv)$/i, "");
  return s.replace(/_(512kb|h\.264|hd|hq|ia|mp4|smart|thumb)$/i, "").toLowerCase();
}
export function archiveOrgBuild(id, j, curUrl) {
  try {
    const files = j && j.files || [];
    const vids = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i] || {};
      const nm = String(f.name || "");
      if (!/\.(mp4|m4v|mkv|webm|mov|ogv)$/i.test(nm)) continue;
      if (/(_thumbs|\.ia\.|_source\.)/i.test(nm)) continue;
      if (f.source === "original" && /\.(avi|mpg|mpeg)$/i.test(nm)) continue;
      vids.push({
        h: parseInt(String(f.height || ""), 10) || 0,
        name: nm,
        size: parseInt(String(f.size || ""), 10) || 0,
        src: String(f.source || "")
      });
    }
    if (!vids.length) return null;
    const origTop = (v) => v.src === "original" && /\.(mp4|m4v|mkv|webm|mov|ogv)$/i.test(v.name) ? 1 : 0;
    vids.sort((a, b) => {
      const ao = origTop(a), bo = origTop(b);
      if (ao !== bo) return bo - ao;
      if (a.h !== b.h) return b.h - a.h;
      return b.size - a.size;
    });
    const out = [];
    const seen = {};
    for (let i = 0; i < vids.length; i++) {
      const key = vids[i].src === "original" ? "orig:" + vids[i].name : String(vids[i].h);
      if (seen[key]) continue;
      seen[key] = true;
      const filePart = vids[i].name.split("/").map(encodeURIComponent).join("/");
      out.push({ h: vids[i].h, url: "https://archive.org/download/" + encodeURIComponent(id) + "/" + filePart });
    }
    if (out.length < 2) return null;
    const curBase = archiveOrgFileBase(curUrl);
    let def = out[0];
    if (curBase) {
      for (let i = 0; i < out.length; i++) {
        if (archiveOrgFileBase(out[i].url) === curBase) {
          def = out[i];
          break;
        }
      }
    }
    return { levels: out, defaultUrl: def.url };
  } catch (e) {
    return null;
  }
}
async function archiveOrgLevels(url) {
  try {
    const id = archiveOrgItemId(url);
    if (!id) return null;
    let j = null;
    try {
      const r = await fetch("https://archive.org/metadata/" + encodeURIComponent(id), {
        signal: AbortSignal.timeout(5e3),
        cache: "no-store"
      });
      if (r.ok) j = await r.json().catch(() => null);
    } catch (e) {
      j = null;
    }
    if (!j) return null;
    return archiveOrgBuild(id, j, url);
  } catch (e) {
    return null;
  }
}
export const dynamic = "force-dynamic";
function htmlEscape(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function obfuscate(plain) {
  const key = crypto.randomBytes(12).toString("base64url");
  const kb = Buffer.from(key);
  const pb = Buffer.from(plain);
  const out = Buffer.alloc(pb.length);
  for (let i = 0; i < pb.length; i++) out[i] = pb[i] ^ kb[i % kb.length];
  return { k: key, b: out.toString("base64") };
}
function pageError(msg, status) {
  return new NextResponse(
    '<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#0b0b0f;color:#e5e7eb;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;padding:24px;box-sizing:border-box}p{font-size:15px;line-height:1.9;max-width:440px}</style></head><body><p>' + htmlEscape(msg) + "</p></body></html>",
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store, private" } }
  );
}
function isDirectMediaUrl(u) {
  if (!u) return false;
  const s = String(u).trim();
  if (!/^https?:\/\//i.test(s) && !s.startsWith("/")) return false;
  return /\.(mp4|webm|m3u8|mov|ogg|ogv)(\?.*)?$/i.test(s);
}
export async function GET(request, { params }) {
  try {
    const { ticket } = await params;
    const { searchParams } = new URL(request.url);
    const resume = parseFloat(searchParams.get("resume") || "0") || 0;
    if (!ticket) return pageError("\u062A\u0630\u0643\u0631\u0629 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0646\u0627\u0642\u0635\u0629 \u2014 \u0627\u0642\u0641\u0644 \u0627\u0644\u0645\u0634\u063A\u0644 \u0648\u0627\u0641\u062A\u062D \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0646 \u0627\u0644\u0623\u0648\u0644.", 400);
    await ensurePlayTicketTable();
    let row = null;
    try {
      row = await db.playTicket.findUnique({ where: { id: ticket } });
    } catch (e) {
      await ensurePlayTicketTable(true);
      try {
        row = await db.playTicket.findUnique({ where: { id: ticket } });
      } catch (e2) {
        row = null;
      }
    }
    if (!row) return pageError("\u062A\u0630\u0643\u0631\u0629 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629 \u2014 \u0627\u0642\u0641\u0644 \u0627\u0644\u0645\u0634\u063A\u0644 \u0648\u0627\u0641\u062A\u062D \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0646 \u0627\u0644\u0623\u0648\u0644 \u0648\u0647\u064A\u0641\u062A\u062D \u0639\u0627\u062F\u064A.", 403);
    var pcfgRaw = null;
    try {
      const pcRow = await db.siteConfig.findUnique({ where: { key: "player_config" } });
      if (pcRow && pcRow.value) pcfgRaw = JSON.parse(pcRow.value);
    } catch (e) {
      pcfgRaw = null;
    }
    var pcfg = pcfgRaw ? sanitizePlayerConfig(pcfgRaw) : null;
    if (row.videoId && row.videoId.indexOf("gal_") === 0) {
      const galId = row.videoId.slice(4);
      let g = null;
      try {
        g = await db.galleryImage.findUnique({ where: { id: galId } });
      } catch (e) {
      }
      if (!g || !g.videoUrl) return pageError("\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F.", 404);
      const gYt = getYouTubeId(g.videoUrl || "");
      const gUni = gYt ? "" : convertUniversalVideoUrl(String(g.videoUrl || ""));
      if (!gYt && !gUni) return pageError("\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u062F\u0647 \u0645\u0641\u064A\u0647\u0648\u0634 \u0644\u064A\u0646\u0643 \u062A\u0634\u063A\u064A\u0644 \u2014 \u0636\u064A\u0641 \u0631\u0627\u0628\u0637 \u064A\u0648\u062A\u064A\u0648\u0628 \u0623\u0648 \u0623\u064A \u0644\u064A\u0646\u0643 \u0641\u064A\u062F\u064A\u0648 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645.", 415);
      var gCfg = {
        videoId: "gal_" + galId,
        kind: gYt ? "youtube" : "file",
        resume: 0,
        wm: { enabled: false, opacity: 0, interval: 14, name: "", phone: "" },
        /* (MG-2) أطوال الشريط/الدرع بتتطبق على مشغل المعرض كمان (من غير
           ووترمارك — فيديوهات المعرض ترويجية من غير اسم طالب) */
        pcfg
      };
      if (gYt) {
        const gob = obfuscate(gYt);
        gCfg.blob = gob.b;
        gCfg.key = gob.k;
      } else {
        gCfg.fileUrl = gUni;
        if (isCloudinaryVideoUrl(gUni)) gCfg.cloudinary = true;
      }
      const gJson = JSON.stringify(gCfg).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
      return new NextResponse(PLAYER_PAGE.replace("__CFG__", gJson).replace("__TITLE__", htmlEscape(g.title || "\u0641\u064A\u062F\u064A\u0648")), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store, private, max-age=0",
          "X-Frame-Options": "SAMEORIGIN",
          "Referrer-Policy": "no-referrer"
        }
      });
    }
    const video = await db.video.findUnique({ where: { id: row.videoId } });
    if (!video) return pageError("\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F.", 404);
    var wmEnabled = "1", wmOpacity = 55, wmInterval = 14;
    try {
      const cfgs = await db.siteConfig.findMany({ where: { key: { in: ["wm_enabled", "wm_opacity", "wm_interval"] } } });
      for (var i = 0; i < cfgs.length; i++) {
        if (cfgs[i].key === "wm_enabled") wmEnabled = cfgs[i].value === "0" ? "0" : "1";
        if (cfgs[i].key === "wm_opacity") wmOpacity = Math.max(15, Math.min(95, parseInt(cfgs[i].value || "55") || 55));
        if (cfgs[i].key === "wm_interval") wmInterval = Math.max(4, Math.min(60, parseInt(cfgs[i].value || "14") || 14));
      }
    } catch (e) {
    }
    var wmName = "", wmPhone = "";
    if (row.studentId) {
      try {
        const st = await db.student.findUnique({ where: { id: row.studentId } });
        if (st) {
          wmName = st.name || "";
          wmPhone = st.phone || "";
        }
      } catch (e) {
      }
    }
    var wmQr = "";
    if (wmEnabled === "1" && (wmName || wmPhone)) {
      try {
        const qrSvg = await QRCode.toString("Mr Sherif ElSayed | " + wmName + " | " + wmPhone, {
          type: "svg",
          margin: 0,
          width: 64,
          errorCorrectionLevel: "M",
          color: { dark: "#000000", light: "#ffffff" }
        });
        wmQr = "data:image/svg+xml;base64," + Buffer.from(qrSvg, "utf8").toString("base64");
      } catch (e) {
        wmQr = "";
      }
    }
    const ytId = getYouTubeId(video.url || "");
    const mediaId = mediaIdFromPath(video.filePath || "");
    const directUrl = !ytId && !mediaId ? convertUniversalVideoUrl(String(video.url || "")) : "";
    const videoIdEsc = htmlEscape(video.id);
    const titleEsc = htmlEscape(video.title || "");
    if (!ytId && !mediaId && !directUrl) {
      return pageError("\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u062F\u0647 \u0645\u0641\u064A\u0647\u0648\u0634 \u0644\u064A\u0646\u0643 \u062A\u0634\u063A\u064A\u0644 \u2014 \u0636\u064A\u0641 \u0631\u0627\u0628\u0637 \u064A\u0648\u062A\u064A\u0648\u0628 \u0623\u0648 \u0623\u064A \u0644\u064A\u0646\u0643 \u0641\u064A\u062F\u064A\u0648\u060C \u0623\u0648 \u0627\u0631\u0641\u0639 \u0645\u0644\u0641 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0646\u0641\u0633\u0647 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645.", 415);
    }
    const cfg = {
      videoId: video.id,
      kind: ytId ? "youtube" : "file",
      resume,
      wm: {
        enabled: wmEnabled === "1",
        opacity: wmOpacity / 100,
        interval: wmInterval,
        name: wmName,
        phone: wmPhone,
        qr: wmQr
      },
      /* (MG-2) إعدادات الشكل المحفوظة — لو null المشغل يستخدم احتياطه */
      pcfg
    };
    if (ytId) {
      const ob = obfuscate(ytId);
      cfg.blob = ob.b;
      cfg.key = ob.k;
    } else if (mediaId) {
      cfg.fileUrl = "/api/files/" + mediaId + "?token=" + (await signVideoToken(mediaId, row.studentId || "anon")) + "&req=" + encodeURIComponent(row.studentId || "anon");
    } else if (directUrl) {
      cfg.fileUrl = directUrl;
      if (isCloudinaryVideoUrl(directUrl)) cfg.cloudinary = true;
      if (!/\.m3u8(\?|$)/i.test(String(cfg.fileUrl))) {
        const archLv = await archiveOrgLevels(String(cfg.fileUrl));
        if (archLv && archLv.levels.length > 1) {
          cfg.archive = archLv.levels;
          cfg.fileUrl = archLv.defaultUrl;
        }
      }
    }
    const cfgJson = JSON.stringify(cfg).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
    const html = PLAYER_PAGE.replace("__CFG__", cfgJson).replace("__TITLE__", titleEsc);
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store, private, max-age=0",
        "X-Frame-Options": "SAMEORIGIN",
        "Referrer-Policy": "no-referrer"
      }
    });
  } catch (error) {
    console.error("player route error:", error);
    return pageError("\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A.", 500);
  }
}
export const PLAYER_PAGE = `<!doctype html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta name="referrer" content="no-referrer">
<title>__TITLE__</title>
<style>
  *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
  #stage{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000}
  #wrap{position:relative;width:100%;max-width:100vw;background:#000;overflow:hidden}
  #wrap.fs{width:100vw;height:100vh;max-width:none}
  #yt,#fileVid{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}
  /* (\u063220) \u0645\u0648\u0627\u0626\u0645 \u0627\u0644\u062C\u0648\u062F\u0629 HD \u2014 \u0627\u0644\u0623\u0635\u0644 \u0627\u0644\u062C\u0630\u0631\u064A \u0644\u0640\xAB\u0627\u0644\u0645\u0646\u0635\u0629 360 \u0648\u0627\u0644\u064A\u0648\u062A\u064A\u0648\u0628 1080\xBB:
     \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u064A\u062D\u062F\u062F \u0627\u0644\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0627\u0644\u0644\u064A \u0628\u062A\u0638\u0647\u0631 \u0641\u064A \u2699 **\u0628\u0645\u0642\u0627\u0633 \u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0641\u0639\u0644\u064A** \u2014
     \u0648\u062D\u0627\u0648\u064A\u0627\u062A\u0646\u0627 (\u0645\u0648\u062F\u0627\u0644 \u0627\u0644\u0628\u0648\u0631\u062A\u0627\u0644 390\xD7219 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644 / 1024\xD7576 \u0639\u0644\u0649
     \u0627\u0644\u062F\u064A\u0633\u0643\u062A\u0648\u0628) \u0623\u0635\u063A\u0631 \u0645\u0646 \u062D\u062F \u0627\u0644\u0640HD \u0641\u0642\u0627\u064A\u0645\u0629 \u2699 \u0628\u062A\u0642\u0641\u0644 \u0639\u0644\u0649 360p \u0648\u0627\u0644\u0641\u064A\u062F\u064A\u0648
     \u0628\u064A\u062A\u0641\u062A\u062D 360. \u0627\u0644\u062D\u0644: **\u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u064A\u0631\u0646\u062F\u0631 \u062F\u0627\u062E\u0644\u064A\u064B\u0627 \u0628\u0645\u0642\u0627\u0633 HD (\u0623\u0642\u0644 \u062D\u0627\u062C\u0629
     1280\xD7720)** \u0648\u0628\u064A\u062A\u0643\u0648\u0651\u0645 \u0628\u0635\u0631\u064A\u064B\u0627 \u0628\u0640 CSS transform:scale \u0639\u0644\u0649 \u0627\u0644\u0640 iframe
     \u0646\u0641\u0633\u0647 \u2014 **\u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u062C\u0648\u0647 \u0627\u0644\u0640 iframe \u0645\u0634 \u0628\u064A\u0634\u0648\u0641 \u0627\u0644\u0640 transform \u062E\u0627\u0644\u0635**
     (\u0627\u0644\u0640 viewport \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u0628\u064A\u0641\u0636\u0644 1280\xD7720) \u0641\u0642\u0627\u064A\u0645\u0629 \u2699 \u0628\u062A\u0637\u0644\u0639 \u0628\u0627\u0644\u062C\u0648\u062F\u0627\u062A
     \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0643\u0644\u0647\u0627 \u0632\u064A \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u0627\u0644\u0638\u0628\u0637 (\u062D\u062A\u0649 1080p) \u0648\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0643\u0627\u0645\u0644 100%
     \u0628\u0644\u0627 \u0623\u064A \u0642\u0635 (transform-origin center + \u0627\u0644\u0646\u0633\u0628\u0629 \u0645\u062D\u0641\u0648\u0638\u0629).
     \u0627\u0644\u062F\u064A\u0633\u0643\u062A\u0648\u0628 \u0627\u0644\u0643\u0628\u064A\u0631 (\u0645\u0644\u0621 \u0634\u0627\u0634\u0629 \u22651280\xD7720): scale=1 = \u0645\u0642\u0627\u0633 \u0637\u0628\u064A\u0639\u064A \u0628\u0627\u0644\u0638\u0628\u0637 */
  #ytQWrap,#ytPlain{position:absolute;top:50%;left:50%;border:0;background:#000;
    transform:translate(-50%,-50%) scale(var(--mgYtS,1));transform-origin:center center}
  #ytQWrap > #ytHost{position:absolute;inset:0;width:100%;height:100%}
  #ytPlain{width:100%;height:100%;display:block}

  /* ===== \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 (MG-2 \u2014 \u0643\u0644 \u062D\u0627\u062C\u0629 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u0623\u062F\u0645\u0646) =====
     \u0643\u0644 \u0639\u0646\u0635\u0631 \u0628\u064A\u062A\u0645\u0648\u0636\u0639 \u0628\u0645\u0631\u0643\u0632\u0647 x%/y% \u0645\u0646 \u0645\u0633\u062A\u0637\u064A\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 + \u062D\u062C\u0645 sm/md/lg
     + \u0634\u0641\u0627\u0641\u064A\u0629 \u062E\u0627\u0635\u0629 \u0628\u064A\u0647 \u2014 \u0627\u0644\u0643\u0648\u0646\u0641\u062C \u062C\u0627\u064A \u0645\u0646 CFG.pcfg (\u0644\u0648 \u0645\u0641\u064A\u0634 \u2192 \u0633\u0644\u0648\u0643 MG-1).
     \u0643\u0644 \u0627\u0644\u0639\u0646\u0627\u0635\u0631 pointer-events:none \u2014 \u0645\u0628\u062A\u0645\u0646\u0639\u0634 \u0623\u064A \u062A\u0641\u0627\u0639\u0644 \u0645\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 */
  .wm{position:absolute;inset:0;z-index:40;pointer-events:none;user-select:none;overflow:hidden;
    /* \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0628\u062A\u0638\u0647\u0631 \u0623\u0648\u0644 \u0645\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0634\u062A\u063A\u0644 \u0628\u0627\u0644\u0638\u0628\u0637 \u2014 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0623\u0648\u0644\u0649 \u0646\u0636\u064A\u0641\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0639\u0644\u0627\u0645\u0627\u062A */
    opacity:0;transition:opacity .6s ease}
  .wm.on{opacity:1}
  /* \u062F\u0631\u0648\u0639 \u0627\u0644\u0645\u0646\u0635\u0629 (\u0641\u0648\u0642/\u062A\u062D\u062A) \u0644\u0644\u0645\u0644\u0641\u0627\u062A: \u0645\u062E\u0641\u064A\u0629 \u0643\u0645\u0627\u0646 \u0644\u062D\u062F \u0623\u0648\u0644 \u062A\u0634\u063A\u064A\u0644 \u2014 \u064A\u0648\u062A\u064A\u0648\u0628 \u062F\u0627\u064A\u0645\u064B\u0627 \u0638\u0627\u0647\u0631\u0629
     \u0639\u0634\u0627\u0646 \u0628\u062A\u063A\u0637\u064A \u0648\u0627\u062C\u0647\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u0646 \u0623\u0648\u0644 \u0644\u062D\u0638\u0629 */
  .preplay{opacity:0 !important;transition:opacity .5s ease}
  .wmCard,.wmNm{position:absolute;z-index:46;pointer-events:none;transform:translate(-50%,-50%)}
  .wmQr .in{display:inline-flex;flex-direction:column;align-items:center;gap:2px;
    background:rgba(0,0,0,.66);border:1px solid rgba(255,255,255,.42);color:#fff;
    border-radius:9px;padding:3px 4px;direction:rtl;white-space:nowrap;
    width:clamp(52px,6vw,80px);box-shadow:0 2px 10px rgba(0,0,0,.5)}
  .wmQr .qr{width:clamp(28px,3.4vw,44px);height:clamp(28px,3.4vw,44px);border-radius:4px;
    background:#fff;padding:2px;display:block}
  .wmQr .nm{font-size:clamp(7px,.85vw,10px);font-weight:800;unicode-bidi:plaintext;
    letter-spacing:0;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
  .wmQr .sep{display:none}
  .wmQr .ph{font-size:clamp(6.5px,.75vw,9px);font-weight:700;direction:ltr;
    unicode-bidi:plaintext;letter-spacing:0;white-space:nowrap;max-width:100%;
    overflow:hidden;text-overflow:ellipsis}
  .wmQr.s-sm .in{width:clamp(40px,4.6vw,62px)}
  .wmQr.s-sm .qr{width:clamp(20px,2.4vw,32px);height:clamp(20px,2.4vw,32px)}
  .wmQr.s-sm .nm{font-size:clamp(6px,.7vw,8px)}
  .wmQr.s-sm .ph{font-size:clamp(5.5px,.62vw,7px)}
  .wmQr.s-lg .in{width:clamp(66px,8vw,104px)}
  .wmQr.s-lg .qr{width:clamp(34px,4vw,52px);height:clamp(34px,4vw,52px)}
  .wmQr.s-lg .nm{font-size:clamp(9px,1.1vw,13px)}
  .wmQr.s-lg .ph{font-size:clamp(8px,.95vw,11px)}
  /* \u0634\u064A\u0628 \u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 + \u0631\u0642\u0645\u0647 (MG-5 \u2014 \u0627\u0633\u0645 \u062B\u0646\u0627\u0626\u064A \u0641\u0648\u0642 \u0648\u062A\u062D\u062A\u064A\u0647 \u0627\u0644\u0631\u0642\u0645\u060C \u0633\u0637\u0631\u064A\u0646 \u0648\u0627\u0636\u062D\u064A\u0646) */
  .wmNm .in{display:inline-block;background:rgba(0,0,0,.62);border:1px solid rgba(255,255,255,.4);color:#fff;
    border-radius:9px;padding:3px 9px;direction:rtl;white-space:nowrap;
    font-weight:800;unicode-bidi:plaintext;letter-spacing:0;box-shadow:0 2px 10px rgba(0,0,0,.45);text-align:center}
  .wmNm.s-sm .in{font-size:clamp(8px,1vw,11px)}
  .wmNm.s-md .in{font-size:clamp(11px,1.4vw,15px)}
  .wmNm.s-lg .in{font-size:clamp(14px,1.9vw,20px)}
  .wmNm .nm{display:block}
  .wmNm .ph{display:block;direction:ltr;unicode-bidi:plaintext;font-weight:700;opacity:.85;font-size:.82em;margin-top:1px}
  /* \u0644\u0648\u062C\u0648 \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u064A \u0646\u0635 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u2014 \u0646\u0635 \u0623\u0628\u064A\u0636 \u0628\u0638\u0644 \u0642\u0648\u064A \u064A\u0628\u0627\u0646 \u0639\u0644\u0649 \u0623\u064A \u0645\u0634\u0647\u062F */
  .wmLogo{position:absolute;z-index:40;pointer-events:none;transform:translate(-50%,-50%);
    font-weight:900;direction:ltr;white-space:nowrap;user-select:none;text-align:center;
    font-family:system-ui,-apple-system,'Segoe UI',sans-serif;letter-spacing:.5px;
    color:rgba(255,255,255,.95);
    text-shadow:0 2px 14px rgba(0,0,0,.55),0 0 3px rgba(0,0,0,.45)}
  /* (MG-3) \u0627\u0644\u0644\u0648\u062C\u0648 \u0627\u0644\u0648\u0633\u0637\u0627\u0646\u064A \u0645\u0645\u0643\u0646 \u064A\u0638\u0647\u0631 \u0639\u0644\u064A\u0647 \u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 \u0648\u0631\u0642\u0645\u0647 \u062A\u062D\u062A \u2014 \xAB\u0632\u064A \u0627\u0644\u0623\u0648\u0644\xBB */
  .wmLogo .in{display:block}
  .wmLogo .over{display:block;font-size:.42em;font-weight:900;letter-spacing:.5px;margin-bottom:.18em;opacity:.9;direction:ltr}
  .wmLogo .sub{display:block;font-size:.4em;font-weight:800;letter-spacing:0;margin-top:.2em;opacity:.95;direction:rtl;unicode-bidi:plaintext}
  .wmLogo .sub.ph{direction:ltr;unicode-bidi:plaintext}
  .wmLogo.s-sm{font-size:clamp(16px,2.5vw,34px)}
  .wmLogo.s-md{font-size:clamp(24px,4vw,56px)}
  .wmLogo.s-lg{font-size:clamp(36px,5.6vw,80px)}
  /* \u0627\u0644\u0645\u0633\u062A\u0637\u064A\u0644\u0627\u062A \u0627\u0644\u0633\u0648\u062F\u0629 \u062A\u062D\u062A \u062E\u0627\u0644\u0635 \u064A\u0645\u064A\u0646 \u0648\u0634\u0645\u0627\u0644 \u2014 \u062A\u063A\u0637\u064A\u0629 \u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643/\u0627\u0644\u0644\u0648\u062C\u0648
     \u0628\u062A\u0627\u0639\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u062A\u063A\u0637\u064A\u0629 \u0643\u0627\u0645\u0644\u0629 + \u0628\u062A\u0645\u0646\u0639 \u0627\u0644\u062F\u0648\u0633 \u0639\u0644\u064A\u0647\u0627 (\u0641\u064A\u0647 \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u0633) */
  /* (2026-\u06489) \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u0641\u0644\u064A \u0628\u0642\u0649 \u0628\u0646\u0641\u0633 \u0633\u0645\u0643 \u0627\u0644\u0639\u0644\u0648\u064A \u0628\u0627\u0644\u0638\u0628\u0637 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631:
     \xAB\u062A\u0635\u063A\u0651\u0631 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0644\u064A \u062A\u062D\u062A \u0634\u0648\u064A\u0629\u060C \u062A\u0642\u0635\u0651\u0631\u0647\u060C \u064A\u0643\u0648\u0646 \u0628\u0646\u0641\u0633 \u0633\u0645\u0643 \u0627\u0644\u0644\u064A \u0641\u0648\u0642\xBB \u2014
     \u0646\u0641\u0633 \u0627\u0644\u0645\u0639\u0627\u062F\u0644\u0629 40\u201350px \u0648\u0646\u0641\u0633 \u0627\u0644\u0637\u0642\u0645 (\u0623\u0633\u0648\u062F + \u0628\u0644\u0648\u0631 + Mr Sherif ElSayed) */
  /* (MG-1) \u0628\u062F\u0644 \u0627\u0644\u0645\u0633\u062A\u0637\u064A\u0644\u0627\u062A \u0627\u0644\u0633\u0648\u062F\u0629 \u0627\u0644\u0645\u0639\u062A\u0645\u0629 \u2014 \u062A\u062F\u0631\u062C\u0627\u062A \u0634\u0641\u0627\u0641\u0629 \u0646\u0627\u0639\u0645\u0629:
     \u0628\u062A\u063A\u0637\u064A \u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643/\u0627\u0644\u0644\u0648\u062C\u0648 \u0628\u062A\u0627\u0639\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0631\u0628\u0639 \u0623\u0633\u0648\u062F \u0635\u0631\u064A\u062D
     + pointer-events:auto \u0632\u064A \u0645\u0627 \u0647\u064A \u2014 \u0627\u0644\u062F\u0648\u0633 \u0639\u0644\u064A\u0647\u0627 \u0645\u0645\u0646\u0648\u0639\u0629 \u0644\u0633\u0647
     (MG-2) \u0627\u0644\u0627\u0631\u062A\u0641\u0627\u0639 \u0628\u0642\u0649 \u0645\u0631\u0628\u0648\u0637 \u0628\u0627\u0631\u062A\u0641\u0627\u0639 \u0627\u0644\u0634\u0631\u064A\u0637 var(--mgBarH) */
  #ytCoverR{position:absolute;z-index:45;bottom:0;right:0;width:min(215px,34%);height:calc(var(--mgBarH) + clamp(4px,0.7vw,10px));
    background:linear-gradient(to top,rgba(0,0,0,.55),rgba(0,0,0,0));pointer-events:auto}
  #ytCoverL{position:absolute;z-index:45;bottom:0;left:0;width:min(150px,26%);height:calc(var(--mgBarH) + clamp(4px,0.7vw,10px));
    background:linear-gradient(to top,rgba(0,0,0,.55),rgba(0,0,0,0));pointer-events:auto}
  /* \u062F\u0631\u0639 \u0641\u0648\u0642 \u0643\u0627\u0645\u0644 (2026-\u06372 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631: \xAB\u0627\u0639\u0645\u0644 blur \u0639\u0644\u0649 \u0643\u0644 \u062D\u0627\u062C\u0629\u060C
     \u0648\u063A\u0637\u0651\u064A \u0627\u0633\u0645 \u0627\u0644\u0642\u0646\u0627\u0629 \u0627\u0644\u0644\u064A \u0641\u0648\u0642 \u0628\u0627\u0644\u0643\u0627\u0645\u0644 \u2014 \u0639\u0644\u0627\u0645\u0629 \u0633\u0648\u062F\u0629 \u0623\u0648 \u0643\u0644\u0645\u0629 Mr Sherif ElSayed \u2014
     \u0623\u064A \u062D\u0627\u062C\u0629 \u0628\u0633 \u062A\u0643\u0648\u0646 \u0645\u063A\u0637\u064A\u0629\xBB): \u0634\u0631\u064A\u0637 \u062F\u0627\u0643\u0646 + \u0628\u0644\u0648\u0631 \u0628\u0639\u0631\u0636 \u0627\u0644\u0634\u0627\u0634\u0629 \u0643\u0644\u0647\u0627\u060C \u062B\u0627\u0628\u062A
     \u062F\u0627\u064A\u0645\u064B\u0627\u060C \u0628\u064A\u063A\u0637\u064A \u0639\u0646\u0648\u0627\u0646 \u064A\u0648\u062A\u064A\u0648\u0628 + \u0627\u0633\u0645 \u0627\u0644\u0642\u0646\u0627\u0629 + \u0623\u0632\u0631\u0627\u0631 \u0627\u0644\u0634\u064A\u0631/Watch on YouTube
     \u062A\u063A\u0637\u064A\u0629 100% \u2014 \u0645\u0633\u062A\u062D\u064A\u0644 \u064A\u0628\u0627\u0646\u0648\u0627 \u0648\u0644\u0627 \u062D\u062F \u064A\u0642\u062F\u0631 \u064A\u062F\u0648\u0633 \u0639\u0644\u064A\u0647\u0645 \u2014 \u0648\u0645\u0643\u062A\u0648\u0628 \u0639\u0644\u064A\u0647
     Mr Sherif ElSayed \u0628\u062F\u0644 \u0623\u064A \u0628\u0631\u0646\u062F\u0646\u062C \u064A\u0648\u062A\u064A\u0648\u0628.
     **(2026-\u06483 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631: \xAB\u0642\u0635\u0631\u0647 \u0634\u0648\u064A\u0629\u060C \u0645\u0627 \u062A\u062E\u0644\u064A\u0647\u0648\u0634 \u0646\u0627\u0632\u0644 \u0643\u062F\u0647 \u0637\u0648\u064A\u0644\xBB)** \u2014
     \u0627\u0644\u0634\u0631\u064A\u0637 \u0628\u0642\u0649 \u0631\u0641\u064A\u0639 (40\u201350px \u0628\u062F\u0644 96px) \u2014 \u0627\u0644\u062A\u063A\u0637\u064A\u0629 \u0632\u064A \u0645\u0627 \u0647\u064A \u0628\u0633 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627\u064A\u0627\u062E\u062F
     \u0645\u0633\u0627\u062D\u0629 \u0643\u0628\u064A\u0631\u0629 \u0645\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 */
  /* 2026-\u064860-b \u2014 \xAB\u0627\u0644\u062E\u0637 \u0627\u0644\u0644\u064A \u0641\u0648\u0642 \u062F\u0647 \u0643\u0628\u0651\u0631\u0647 \u0646\u0635 \u0633\u0645\xBB \u2014 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0639\u0644\u0648\u064A \u0628\u0642\u0649 \u0623\u0646\u0635\u0647
     (58\u201368px \u0628\u062F\u0644 40\u201350px) \u0648\u0643\u0644\u0645\u0629 Mr Sherif ElSayed \u0623\u0643\u0628\u0631 \u0634\u0648\u064A\u0629 */
  #topShield{position:absolute;top:0;left:0;right:0;z-index:22;pointer-events:none;
    height:max(58px,min(10%,68px)); /* (MG-2) \u0628\u064A\u062A\u0637\u0628\u0642 \u0639\u0644\u064A\u0647\u0627 \u0627\u0631\u062A\u0641\u0627\u0639 \u0645\u062D\u0641\u0648\u0638 \u0645\u0646 \u0627\u0644\u0643\u0648\u0646\u0641\u062C \u0639\u0628\u0631 JS */
    /* (MG-1) \u0628\u062F\u0644 \u0627\u0644\u062E\u0644\u0641\u064A\u0629 \u0627\u0644\u0645\u0639\u062A\u0645\u0629 \u2014 \u062A\u062F\u0631\u062C \u0634\u0641\u0627\u0641 \u0646\u0627\u0632\u0644 \u0645\u0646 \u0641\u0648\u0642 (from-black/40
       to-transparent) + \u0628\u0644\u0648\u0631 \u062E\u0641\u064A\u0641: \u0645\u0641\u064A\u0634 \u0645\u0631\u0628\u0639 \u0623\u0633\u0648\u062F\u060C \u0648\u0627\u0644\u0643\u0644\u0627\u0645 \u0627\u0644\u0623\u0628\u064A\u0636 \u0628\u0638\u0644 \u0648\u0627\u0636\u062D */
    background:linear-gradient(to bottom,rgba(0,0,0,.40),rgba(0,0,0,0));
    -webkit-backdrop-filter:blur(10px) saturate(.9);backdrop-filter:blur(10px) saturate(.9);
    display:flex;align-items:center;justify-content:flex-start;
    padding-right:14px;
    border-bottom:1px solid rgba(255,255,255,.10)}
  #topShield::after{content:'';position:absolute;top:100%;left:0;right:0;height:12px;
    background:linear-gradient(to bottom,rgba(0,0,0,.45),rgba(0,0,0,0))}
  /* (\u063221) \u064A\u0648\u062A\u064A\u0648\u0628: \u0627\u0644\u062F\u0631\u0639 \u0628\u064A\u062A\u0642\u0635 \u0639\u0644\u0649 \u0645\u0646\u0637\u0642\u0629 \u0627\u0644\u0639\u0646\u0648\u0627\u0646/\u0627\u0644\u0642\u0646\u0627\u0629 \u0628\u0633 (\u0641\u0648\u0642 \u0645\u0646 33%
     \u0644\u0644\u064A\u0633\u0627\u0631 \u0627\u0644\u0641\u0639\u0644\u064A \u2014 \u0627\u0644\u0634\u0645\u0627\u0644 \u0627\u0644\u0623\u064A\u0633\u0631 \u0633\u064A\u0628\u0647 \u0645\u0641\u062A\u0648\u062D \u0628\u0635\u0631\u064A\u064B\u0627 \u0639\u0634\u0627\u0646 \u0632\u0631\u0627\u0631 \u2699 \u0627\u0644\u062C\u0648\u062F\u0629
     \u0627\u0644\u0623\u0635\u0644\u064A (\u0627\u0644\u0644\u064A \u0641\u0648\u0642 \u0627\u0644\u0634\u0645\u0627\u0644 \u0641\u064A \u0648\u0627\u062C\u0647\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 RTL) \u064A\u0628\u0627\u0646 \u0644\u0644\u0637\u0627\u0644\u0628 \u0648\u064A\u0642\u062F\u0631 \u064A\u062F\u0648\u0633 \u0639\u0644\u064A\u0647
     \u2014 \u0627\u0644\u0628\u0644\u0648\u0643 \u0627\u0644\u0634\u0641\u0627\u0641 ytTitleBlock \u0647\u0648 \u0627\u0644\u0644\u064A \u0628\u064A\u0642\u0641\u0644 \u0627\u0644\u062F\u0648\u0633 \u0639\u0644\u0649 \u0627\u0644\u0639\u0646\u0648\u0627\u0646/\u0627\u0644\u0642\u0646\u0627\u0629)
     + \u062A\u0644\u0627\u0634\u064A \u0646\u0627\u0639\u0645 \u0644\u062D\u0627\u0641\u0629 \u0627\u0644\u062F\u0631\u0639 \u0627\u0644\u0634\u0645\u0627\u0644 (\u0628\u062F\u0644 \u0627\u0644\u0642\u0635 \u0627\u0644\u062D\u0627\u062F) */
  #topShield.ytmode{left:33%;
    -webkit-mask-image:linear-gradient(to right,transparent 0,#000 46px);mask-image:linear-gradient(to right,transparent 0,#000 46px)}
  #topShield .brand{color:rgba(255,255,255,.95);font-weight:900;
    font-family:system-ui,-apple-system,'Segoe UI',sans-serif;
    font-size:clamp(15px,2.3vw,22px);letter-spacing:.5px;direction:ltr;white-space:nowrap;
    text-shadow:0 1px 3px rgba(0,0,0,.6);pointer-events:none}
  /* \u062F\u0631\u0639 \u062A\u062D\u062A \u0643\u0627\u0645\u0644 (2026-\u06487 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631: \xAB\u0639\u0627\u0648\u0632\u0643 \u062A\u062D\u0637 \u0644\u064A \u0632\u064A blur \u0643\u062F\u0647 \u0632\u064A \u0628\u062A\u0627\u0639
     \u0627\u0644\u0645\u0633\u062A\u0637\u064A\u0644 \u0627\u0644\u0623\u0633\u0648\u062F \u0627\u0644\u0644\u064A \u0645\u0646 \u0641\u0648\u0642 \u0648\u0645\u0646 \u062A\u062D\u062A... \u064A\u062F\u0627\u0631\u064A \u0643\u0644 \u062D\u0627\u062C\u0629 \u0628\u0633 \u0645\u0627 \u064A\u0643\u0648\u0646\u0634
     \u064A\u062F\u0627\u0631\u064A \u0627\u0644\u062D\u062A\u0629 \u0627\u0644\u0644\u064A \u062A\u062D\u062A \u062F\u064A\xBB) \u2014 \u0646\u0641\u0633 \u0634\u0643\u0644 \u0627\u0644\u0637\u0642\u0645 \u0627\u0644\u0639\u0644\u0648\u064A \u0628\u0627\u0644\u0638\u0628\u0637: \u0634\u0631\u064A\u0637 \u062F\u0627\u0643\u0646
     + \u0628\u0644\u0648\u0631 \u0628\u0639\u0631\u0636 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0643\u0644\u0647\u0627\u060C \u062B\u0627\u0628\u062A \u062F\u0627\u064A\u0645\u064B\u0627\u060C \u0628\u064A\u063A\u0637\u064A \u0635\u0641 \u064A\u0648\u062A\u064A\u0648\u0628 \u062A\u062D\u062A \u062E\u0627\u0644\u0635
     (\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643/\u0627\u0644\u0644\u0648\u062C\u0648/\u0627\u0644\u0634\u064A\u0631/\u0633\u0637\u0631 \u0627\u0644\u0643\u0627\u0628\u0634\u0646) \u062A\u063A\u0637\u064A\u0629 \u0643\u0627\u0645\u0644\u0629 100%.
     \u0643\u0631\u0648\u062A QR \u0628\u062A\u0627\u0639\u062A\u0646\u0627 (bottom:66px) \u0641\u0648\u0642\u064A\u0647 \u0641\u0628\u062A\u0641\u0636\u0644 \u0638\u0627\u0647\u0631\u0629 \u0632\u064A \u0645\u0627 \u0627\u0644\u0645\u0633\u062A\u0631 \u0639\u0627\u064A\u0632\u060C
     \u0648\u0627\u0644\u0634\u0631\u064A\u0637 \u062C\u0648\u0647 \u0645\u0633\u062A\u0637\u064A\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0628\u0633 \u2014 \u0645\u0628\u064A\u0648\u0635\u0644\u0634 \u0644\u062D\u0627\u062C\u0629 \u0627\u0644\u0635\u0641\u062D\u0629 \u0627\u0644\u0644\u064A \u062A\u062D\u062A \u0627\u0644\u062E\u0627\u0644\u0635 */
  /* 2026-\u064819 \u2014 \xAB\u0646\u0632\u0651\u0644 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0644\u064A \u062A\u062D\u062A \u0634\u0648\u064A\u0647 \u2014 \u0645\u0627 \u064A\u0643\u0648\u0646\u0634 \u0639\u0627\u0644\u064A \u0643\u062F\u0647 \u0642\u0648\u064A\xBB \u2014
     \u0628\u0642\u0649 66px + 6\u201310px \u0628\u0633 (\u0639\u0644\u0649 \u0645\u0633\u062A\u0648\u0649 \u0633\u0637\u0631 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0628\u0627\u0644\u0638\u0628\u0637) \u0628\u062F\u0644 \u0645\u0627 \u0643\u0627\u0646
     \u0648\u0627\u0635\u0644 \u0644\u0623\u0648\u0644 \u0643\u0631\u0648\u062A \u0627\u0644\u0640 QR (96\u2013106px) \u2014 \u0648\u0627\u0644\u0643\u0631\u0648\u062A \u0641\u0648\u0642\u064A\u0647 \u0638\u0627\u0647\u0631\u0629 \u0632\u064A \u0645\u0627 \u0647\u064A (z-46 > z-44) */
  /* 2026-\u064840-w \u2014 \u0627\u0644\u0634\u0631\u064A\u0637 \u0643\u0644\u0647 \u0623\u0635\u063A\u0631: mgBar 60\u219245px \u0648\u0627\u0644\u062F\u0631\u0639 66\u219245+5\u20138px
     (\u0648\u0627\u0644\u0643\u0631\u0648\u062A \u0627\u0644\u0633\u0641\u0644\u064A\u0629 bottom:52px \u0641\u0648\u0642 \u062D\u0631\u0641\u0647 \u0628\u0627\u0644\u0638\u0628\u0637) \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0623\u0643\u0628\u0631 \u0648\u0623\u0648\u0636\u062D */
  #botShield{position:absolute;bottom:0;left:0;right:0;z-index:44;pointer-events:auto;
    /* (MG-2) \u0627\u0631\u062A\u0641\u0627\u0639\u0647 \u0645\u0631\u0628\u0648\u0637 \u0628\u0627\u0631\u062A\u0641\u0627\u0639 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0645\u062D\u0641\u0648\u0638 */
    height:calc(var(--mgBarH) + clamp(4px,0.6vw,7px));
    background:linear-gradient(to top,rgba(0,0,0,.50),rgba(0,0,0,0));
    -webkit-backdrop-filter:blur(8px) saturate(.9);backdrop-filter:blur(8px) saturate(.9);
    display:flex;align-items:center;justify-content:flex-start;
    padding-right:14px;
    border-top:1px solid rgba(255,255,255,.10)}
  #botShield::before{content:'';position:absolute;bottom:100%;left:0;right:0;height:10px;
    background:linear-gradient(to top,rgba(0,0,0,.35),rgba(0,0,0,0))}
  #botShield .brand{color:rgba(255,255,255,.92);font-weight:900;
    font-family:system-ui,-apple-system,'Segoe UI',sans-serif;
    font-size:clamp(12px,1.9vw,17px);letter-spacing:.5px;direction:ltr;white-space:nowrap;
    text-shadow:0 1px 3px rgba(0,0,0,.6);pointer-events:none}
  /* (\u063221) \u0632\u0631\u0627\u0631 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0628\u062A\u0627\u0639\u0646\u0627 \u0641\u0648\u0642 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0623\u0635\u0644\u064A \u2014 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0623\u0635\u0644\u064A
     \u0645\u0642\u0641\u0648\u0644 (fs:0) \u0639\u0634\u0627\u0646 \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0648\u0627\u0644\u062F\u0631\u0648\u0639 \u062A\u0641\u0636\u0644 \u0634\u063A\u0627\u0644\u0629 \u062C\u0648\u0647 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 */
  #fsBtn{position:absolute;bottom:calc(var(--mgBarH) + 10px);left:10px;z-index:50;width:38px;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.18);cursor:pointer;
    background:rgba(0,0,0,.55);color:#fff;display:flex;align-items:center;justify-content:center;opacity:.8;transition:opacity .3s ease}
  #fsBtn:hover{opacity:1;background:rgba(0,0,0,.75)}
  #fsBtn.hide{opacity:0;pointer-events:none}
  /* (\u063221) \u0628\u0644\u0648\u0643\u0627\u062A \u0627\u0644\u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0644\u0645\u064A\u062A\u0629 \u2014 \u0634\u0641\u0627\u0641\u0629 \u062A\u0645\u0627\u0645\u064B\u0627\u060C \u0634\u063A\u0644\u0647\u0627 \u0627\u0644\u0648\u062D\u064A\u062F \u0625\u0646 \u0627\u0644\u062F\u0648\u0633
     \u0645\u0627 \u062A\u0648\u0635\u0644\u0634 \u0644\u064A\u0648\u062A\u064A\u0648\u0628 \u0623\u0628\u062F\u064B\u0627 (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A: \xAB\u0639\u0644\u0627\u0645\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0644\u064A \u0628\u064A\u062F\u062E\u0644
     \u0644\u0644\u0642\u0646\u0627\u0629 \u0648\u0639\u0644\u0627\u0645\u0629 \u0627\u0633\u0645 \u0627\u0644\u0642\u0646\u0627\u0629 \u0645\u0627 \u064A\u0643\u0648\u0646\u0648\u0634 \u0634\u063A\u0627\u0644\u064A\u0646\xBB).
     **\u0645\u0642\u0627\u0633\u0627\u062A \u0645\u0642\u0627\u0633\u0629 \u0641\u0639\u0644\u064A\u064B\u0627 \u0645\u0646 \u0648\u0627\u062C\u0647\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 RTL (hl=ar) \u0639\u0644\u0649 \u062F\u064A\u0633\u0643\u062A\u0648\u0628 \u0648\u0645\u0648\u0628\u0627\u064A\u0644**:
     \u0648\u0627\u062C\u0647\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u062A\u0646\u0639\u0643\u0633 \u0645\u0639 \u0627\u0644\u0639\u0631\u0628\u064A \u2014 \u0641\u0628\u062A\u0644\u0627\u0642\u064A:
     \u2022 \u2699 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A (\u0642\u0627\u064A\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629) + \u0627\u0644\u0635\u0648\u062A + CC \u0641\u0648\u0642 \u0627\u0644\u0634\u0645\u0627\u0644 (0\u201333%) \u2192 **\u0644\u0633\u0629 \u0634\u063A\u0627\u0644\u0629**
     \u2022 \u0627\u0644\u0639\u0646\u0648\u0627\u0646 + \u0627\u0633\u0645 \u0627\u0644\u0642\u0646\u0627\u0629 + \u0627\u0644\u0623\u0641\u0627\u062A\u0627\u0631 \u0641\u0648\u0642 \u0645\u0646 33% \u0644\u0644\u064A\u0633\u0627\u0631 \u0627\u0644\u0643\u0644\u064A \u2192 ytTitleBlock (\u0645\u064A\u062A\u0629)
     \u2022 \u0644\u0648\u062C\u0648 \xABYouTube\xBB + \xAB\u0627\u0644\u0645\u0632\u064A\u062F \u0645\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A\xBB \u062A\u062D\u062A \u0627\u0644\u0634\u0645\u0627\u0644 (0\u201360%) \u2192 ytBrandBlock (\u0645\u064A\u062A\u0629)
     \u2022 \u0632\u0631\u0627\u0631 \u0627\u0644\u0634\u064A\u0631 \u062A\u062D\u062A \u0627\u0644\u064A\u0645\u064A\u0646 (84\u2013100%) \u2192 ytShareBlock (\u0645\u064A\u062A)
     \u0648\u0627\u0644\u062F\u0631\u0639 \u0627\u0644\u0639\u0644\u0648\u064A \u0627\u0644\u0645\u0631\u0626\u064A \u0628\u0642\u0627\u0644 pointer-events:none \u2014 \u0634\u0643\u0644 \u0628\u0633 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u064A\u0645\u0646\u0639
     \u062F\u0648\u0633\u0629 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u2699 \u2014 \u0648\u0627\u0644\u0628\u0644\u0648\u0643\u0627\u062A \u0627\u0644\u0634\u0641\u0627\u0641\u0629 \u0647\u064A \u0627\u0644\u0644\u064A \u0628\u062A\u0642\u0641\u0644 \u0627\u0644\u062F\u0648\u0633 \u0628\u0627\u0644\u0638\u0628\u0637 */
  #ytTitleBlock{position:absolute;z-index:21;top:0;left:33%;right:0;height:110px;pointer-events:auto;background:transparent}
  #ytBrandBlock{position:absolute;z-index:46;bottom:0;left:0;width:60%;height:44px;pointer-events:auto;background:transparent}
  #ytShareBlock{position:absolute;z-index:46;bottom:0;right:0;width:16%;height:44px;pointer-events:auto;background:transparent}
  /* (\u063222) \u062D\u0627\u0644\u0627\u062A \u0627\u0644\u0648\u0642\u0641 (pause): \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u064A\u0637\u0644\u0639 **\u0641\u0648\u0642 \u062E\u0637 \u0627\u0644\u0634\u0631\u064A\u0637** \u0632\u0631\u0627\u0631 \u0634\u064A\u0631 \u062F\u0627\u0626\u0631\u064A
     \u0639\u0627\u064A\u0645 \u062A\u062D\u062A \u0627\u0644\u064A\u0645\u064A\u0646 (\u0628\u064A\u0641\u062A\u062D \u0644\u0648\u062D\u0629 \xAB\u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637\xBB \u2014 \u0634\u0643\u0648\u0649 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A\u0629:
     \xAB\u0627\u0644\u0632\u0631\u0627\u0631 \u0627\u0644\u0644\u064A \u0639\u0644\u0649 \u0627\u0644\u064A\u0645\u064A\u0646 \u062F\u0647 \u0628\u064A\u0646\u0633\u062E \u0631\u0627\u0628\u0637 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u2014 \u0644\u0627 \u0645\u0634 \u0639\u0627\u0648\u0632\u0647 \u064A\u0646\u0633\u062E \u0631\u0627\u0628\u0637\u060C
     \u0639\u0627\u0648\u0632\u0647 \u062A\u0645\u0648\u062A\u0647\u0648\u0644\u064A\xBB) + \u0643\u0627\u0631\u062A \xAB\u0627\u0644\u0645\u0632\u064A\u062F \u0645\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A\xBB (\u0628\u064A\u0641\u062A\u062D \u0627\u0644\u0642\u0646\u0627\u0629) \u062A\u062D\u062A \u0627\u0644\u0634\u0645\u0627\u0644
     \u2014 \u0627\u0644\u0627\u062A\u0646\u064A\u0646 \u0623\u0639\u0644\u0649 \u0645\u0646 \u0627\u0644\u064044px \u0628\u062A\u0627\u0639\u0629 \u063221 \u0641\u0643\u0627\u0646 \u062C\u0632\u0621\u0647\u0645 \u0627\u0644\u0641\u0648\u0642\u0627\u0646\u064A \u0645\u0643\u0634\u0648\u0641 \u0648\u0627\u0644\u062F\u0648\u0633 \u0639\u0644\u064A\u0647
     \u0643\u0627\u0646 \u0634\u063A\u0627\u0644. \u0628\u0644\u0648\u0643\u0627\u062A \u0639\u0644\u0648\u064A\u0629 \u0634\u0641\u0627\u0641\u0629 \u0645\u0646 \u0641\u0648\u0642 \u0627\u0644\u0634\u0631\u064A\u0637 \u0644\u0641\u0648\u0642 \u062A\u0642\u0641\u0644\u0647\u0645 \u062A\u0645\u0627\u0645\u064B\u0627:
     \u2022 ytShareHi: \u064A\u0645\u064A\u0646 20% \xD7 90px \u0641\u0648\u0642 \u0627\u0644\u0634\u0631\u064A\u0637 \u2192 \u0627\u0644\u0632\u0631\u0627\u0631 \u0627\u0644\u062F\u0627\u0626\u0631\u064A \u0643\u0644\u0647 \u0645\u064A\u062A
     \u2022 ytBrandHi: \u0634\u0645\u0627\u0644 \u0645\u0646 54px (\u0639\u0634\u0627\u0646 \u0632\u0631\u0627\u0631 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0628\u062A\u0627\u0639\u0646\u0627 fsBtn \u0627\u0644\u0644\u064A \u0639\u0644\u0649
       \u0627\u0644\u0634\u0645\u0627\u0644 \u0645\u0627 \u064A\u062A\u063A\u0637\u064A\u0634) \xD7 \u0639\u0631\u0636 58% \xD7 116px \u2192 \u0643\u0627\u0631\u062A \xAB\u0627\u0644\u0645\u0632\u064A\u062F\xBB \u0643\u0644\u0647 \u0645\u064A\u062A
     \u0648\u0627\u0644\u0627\u062A\u0646\u064A\u0646 \u0641\u0648\u0642 \u062E\u0637 \u0627\u0644\u0634\u0631\u064A\u0637 \u0623\u0635\u0644\u0627\u064B \u0641\u0645\u0627 \u0628\u064A\u0645\u0633\u0648\u0634 \u0627\u0644\u0634\u0631\u064A\u0637 \u0648\u0644\u0627 \u0627\u0644\u0633\u062D\u0628 \u0648\u0644\u0627 \u2699
     (\u063222-\u0628) \u0627\u0644\u0627\u0631\u062A\u0641\u0627\u0639\u0627\u062A \u0628\u0640clamp \u0646\u0633\u0628\u064A\u0629 \u2014 \u0639\u0644\u0649 \u0645\u0648\u0628\u0627\u064A\u0644 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0628\u064A\u0628\u0642\u0649 \u0642\u0635\u064A\u0631
     (390\xD7219) \u0641\u0627\u0644\u0627\u0631\u062A\u0641\u0627\u0639 \u0627\u0644\u062B\u0627\u0628\u062A \u0643\u0627\u0646 \u0647\u064A\u063A\u0637\u064A \u0648\u0633\u0637 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u2014 \u062F\u0644\u0648\u0642\u062A\u064A \u0628\u064A\u062A\u0642\u0627\u0633
     \u0645\u0639 \u0627\u0644\u0635\u0646\u062F\u0648\u0642: \u0623\u0642\u0644 \u062D\u0627\u062C\u0629 \u0645\u0636\u0645\u0648\u0646\u0629 \u0644\u0644\u0632\u0631\u0627\u0631/\u0627\u0644\u0643\u0627\u0631\u062A \u0648\u0623\u0642\u0635\u0649 \u062D\u0627\u062C\u0629 \u0645\u0627 \u062A\u0644\u0645\u0633\u0634 \u0627\u0644\u0648\u0633\u0637 */
  #ytShareHi{position:absolute;z-index:46;bottom:44px;right:0;width:16%;height:clamp(48px,14%,72px);pointer-events:auto;background:transparent}
  #ytBrandHi{position:absolute;z-index:46;bottom:44px;left:54px;width:24%;height:clamp(56px,16%,84px);pointer-events:auto;background:transparent}
  /* ===== \u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u0628\u062A\u0627\u0639\u062A\u0646\u0627 (\u0628\u062F\u0648\u0646 \u0623\u064A \u0634\u0643\u0644 \u064A\u0648\u062A\u064A\u0648\u0628) ===== */
  #tapLayer{position:absolute;inset:0;z-index:20;background:transparent}
  /* (\u0627\u0644\u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u0628\u0642\u064A\u062A \u0628\u062A\u0627\u0639\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u2014 \u0645\u0641\u064A\u0634 \u0634\u0631\u064A\u0637 \u062A\u062D\u0643\u0645 \u0645\u0646 \u0639\u0646\u062F\u0646\u0627:
     \u0642\u0627\u0626\u0645\u0629 \u2699 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0647\u064A \u0627\u0644\u0648\u062D\u064A\u062F\u0629 \u0627\u0644\u0644\u064A \u0628\u062A\u063A\u064A\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 \u0641\u0639\u0644\u064B\u0627) */
  /* \u062F\u0631\u0639 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0627\u0644\u0628\u0644\u0648\u0631 (capShield) **\u0627\u062A\u0634\u0627\u0644 \u062E\u0627\u0644\u0635** (2026-\u06372 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631:
     \xAB\u062D\u0627\u0648\u0644 \u062A\u062E\u0641\u064A \u0644\u064A \u0627\u0644\u0640 blur \u0627\u0644\u0644\u064A \u062A\u062D\u062A \u062F\u0647 \u0639\u0634\u0627\u0646 \u0634\u0643\u0644\u0647 \u0645\u0634 \u0644\u0637\u064A\u0641\xBB + \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u2699
     \u0644\u0627\u0632\u0645 \u062A\u0628\u0642\u0649 \u0638\u0627\u0647\u0631\u0629 \u0648\u0634\u063A\u0627\u0644\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0628\u0644\u0648\u0631 \u0639\u0634\u0627\u0646 \u064A\u0642\u062F\u0631 \u064A\u0631\u0641\u0639 \u0627\u0644\u062C\u0648\u062F\u0629 \u0644\u0640 1080p).
     \u0645\u0646\u0639 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u062F\u0644\u0648\u0642\u062A\u064A \u0628\u0640 3 \u0637\u0628\u0642\u0627\u062A \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0634\u0631\u064A\u0637 \u0645\u0631\u0626\u064A:
     cc_load_policy=0 + \u0625\u0628\u0627\u062F\u0629 \u0645\u0648\u062F\u064A\u0648\u0644 \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u062F\u0648\u0631\u064A\u064B\u0627 (API)
     + \u0623\u0648\u0627\u0645\u0631 postMessage \u0644\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0643\u0644 3 \u062B\u0648\u0627\u0646\u064A */
  /* ===== \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u062D\u0643\u0645 \u0628\u062A\u0627\u0639\u0646\u0627 (\u062A\u0645\u0644\u064A\u064A\u0646 2026-\u06482 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A:
     \xAB\u0634\u0631\u064A\u0637 \u0627\u0644\u0644\u064A \u0628\u062C\u0631 \u0645\u0646\u0647 \u0648\u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062A\u0643\u0628\u064A\u0631 \u0648\u0627\u0644\u062A\u0635\u063A\u064A\u0631 \u0648\u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u0628\u0633\xBB) =====
     \u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u0642\u0641\u0648\u0644\u0629 \u062E\u0627\u0644\u0635 controls=0 \u2014 \u0648\u0634\u0631\u064A\u0637\u0646\u0627 3 \u0639\u0646\u0627\u0635\u0631 \u0628\u0633:
     \u2699 \u0627\u0644\u062C\u0648\u062F\u0629 + \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u0642\u062F\u0645 \u0628\u0627\u0644\u0633\u062D\u0628 + \u0632\u0631\u0627\u0631 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 (\u0643\u0628\u064A\u0631 \u0648\u0648\u0627\u0636\u062D).
     \u0627\u0644\u062A\u0634\u063A\u064A\u0644/\u0627\u0644\u0625\u064A\u0642\u0627\u0641 \u0628\u062F\u0648\u0633\u0629 \u0639\u0644\u0649 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0646\u0641\u0633\u0647 \u2014 \u0645\u0641\u064A\u0634 \u0643\u062A\u0645 \u0648\u0644\u0627 \u0648\u0642\u062A \u0648\u0644\u0627 \u0628\u0631\u0627\u0646\u062F.
     \u0627\u0644\u062E\u0644\u0641\u064A\u0629 SOLID \u0645\u0639\u062A\u0645\u0629 100% (2026-\u064A) */
  /* 2026-\u064840-w \u2014 \xAB\u0635\u063A\u0651\u0631 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u0641\u0644\u064A ~25% \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0628\u0627\u0646 \u0623\u0643\u0628\u0631\xBB:
     60px \u2192 45px \u0648\u0643\u0644 \u0627\u0644\u0639\u0646\u0627\u0635\u0631 \u062C\u0648\u0627\u0647 \xD70.75 \u062A\u0642\u0631\u064A\u0628\u064B\u0627 \u2014 \u0643\u0644 \u0627\u0644\u0623\u0632\u0631\u0627\u0631 \u0634\u063A\u0627\u0644\u0629 \u0632\u064A \u0645\u0627 \u0647\u064A */
  /* ===== \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u062D\u0643\u0645 \u0628\u062A\u0627\u0639\u0646\u0627 (\u062A\u0645\u0644\u064A\u064A\u0646 2026-\u06482 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A:
     \xAB\u0634\u0631\u064A\u0637 \u0627\u0644\u0644\u064A \u0628\u062C\u0631 \u0645\u0646\u0647 \u0648\u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062A\u0643\u0628\u064A\u0631 \u0648\u0627\u0644\u062A\u0635\u063A\u064A\u0631 \u0648\u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u0628\u0633\xBB) =====
     \u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u0642\u0641\u0648\u0644\u0629 \u062E\u0627\u0644\u0635 controls=0 \u2014 \u0648\u0634\u0631\u064A\u0637\u0646\u0627: \u2699 \u0627\u0644\u062C\u0648\u062F\u0629 + \u0634\u0631\u064A\u0637
     \u0627\u0644\u062A\u0642\u062F\u0645 \u0628\u0627\u0644\u0633\u062D\u0628 + \u0632\u0631\u0627\u0631 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629. \u0627\u0644\u062A\u0634\u063A\u064A\u0644/\u0627\u0644\u0625\u064A\u0642\u0627\u0641 \u0628\u062F\u0648\u0633\u0629 \u0639\u0644\u0649 \u0627\u0644\u0641\u064A\u062F\u064A\u0648.
     (MG-1 \u2014 \u0637\u0644\u0628 \u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0646\u0635\u0629): \u0634\u0631\u064A\u0637 \u0645\u062F\u0645\u062C \u0639\u0644\u0649 \u0643\u0644 \u0627\u0644\u0623\u062C\u0647\u0632\u0629 (36px \u0645\u0648\u0628\u0627\u064A\u0644 /
     40px \u062F\u064A\u0633\u0643\u062A\u0648\u0628) + \u062E\u0644\u0641\u064A\u0629 \u062A\u062F\u0631\u062C \u0634\u0641\u0627\u0641 \u0628\u062F\u0644 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0623\u0633\u0648\u062F \u0627\u0644\u0645\u0639\u062A\u0645
     + \u0623\u0632\u0631\u0627\u0631 \u0648\u0623\u064A\u0642\u0648\u0646\u0627\u062A \u0623\u0635\u063A\u0631 (16-18px) + \u0628\u0627\u0631 \u062A\u0642\u062F\u0645 \u0631\u0641\u064A\u0639 (h-1)
     + \u0623\u064A\u0642\u0648\u0646\u0627\u062A \u0648 \u0646\u0635 \u0623\u0628\u064A\u0636 \u0628\u0638\u0644 \u0648\u0627\u0636\u062D (drop-shadow) \u0639\u0634\u0627\u0646 \u0627\u0644\u0642\u0631\u0627\u0621\u0629 */
  :root{--mgBarHm:40px;--mgBarHd:46px}
  :root{--mgBarH:var(--mgBarHm)}
  @media(min-width:768px){:root{--mgBarH:var(--mgBarHd)}}
  #mgBar{position:absolute;bottom:0;left:0;right:0;z-index:60;height:var(--mgBarH);
    display:flex;align-items:center;gap:2px;direction:rtl;padding:0 6px;
    background:linear-gradient(to top,rgba(0,0,0,.50),rgba(0,0,0,.20) 55%,rgba(0,0,0,0));
    transition:opacity .3s ease;opacity:1}
  @media(min-width:768px){#mgBar{gap:3px;padding:0 8px}}
  /* \u0625\u062E\u0641\u0627\u0621 \u062A\u0644\u0642\u0627\u0626\u064A (2026-\u06483 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631: \u0627\u0644\u0634\u0631\u064A\u0637 \u064A\u062E\u062A\u0641\u064A \u0623\u0648\u0644 \u0645\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0645\u0634\u064A
     \u0648\u064A\u0638\u0647\u0631 \u0644\u062D\u0638\u0629 \u0627\u0644\u0625\u064A\u0642\u0627\u0641 \u2014 \u0639\u0634\u0627\u0646 \u0645\u064A\u0641\u0636\u0644\u0634 \u0645\u0634\u062A\u062A \u0627\u0644\u0637\u0627\u0644\u0628 \u0637\u0648\u0644 \u0627\u0644\u0645\u0634\u0627\u0647\u062F\u0629) */
  #mgBar.hide{opacity:0;pointer-events:none}
  body.nocursor{cursor:none}
  #mgBar .mBtn{flex:0 0 auto;width:26px;height:26px;border:0;border-radius:7px;
    background:transparent;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
  #mgBar .mBtn:hover{background:rgba(255,255,255,.12)}
  /* (MG-1) \u0627\u0644\u0623\u064A\u0642\u0648\u0646\u0627\u062A 16-18px \u0628\u0623\u0628\u064A\u0636 \u0648\u0638\u0644 \u0648\u0627\u0636\u062D \u2014 \u0645\u0642\u0631\u0648\u0621\u0629 \u0639\u0644\u0649 \u0623\u064A \u0645\u0634\u0647\u062F */
  #mgBar .mBtn svg,#mgBar .mBtnWide svg{filter:drop-shadow(0 1px 2px rgba(0,0,0,.7))}
  /* \u0632\u0631\u0627\u0631 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u2014 \u0645\u062F\u0645\u062C \u0632\u064A \u0628\u0627\u0642\u064A \u0627\u0644\u0623\u0632\u0631\u0627\u0631 */
  #mgBar .mBtn.big{width:30px;height:26px}
  #mgTrackWrap{flex:1 1 auto;direction:ltr;height:26px;display:flex;align-items:center;cursor:pointer;padding:0 4px;min-width:60px}
  #mgTrack{position:relative;width:100%;height:3px;border-radius:3px;background:rgba(255,255,255,.30);overflow:visible;transition:height .12s ease}
  /* \u0634\u0631\u064A\u0637 \u0632\u064A \u064A\u0648\u062A\u064A\u0648\u0628: \u0623\u0628\u064A\u0636 \u0646\u062D\u064A\u0641 \u2014 \u064A\u062A\u0648\u0633\u0639 \u0645\u0639 \u0627\u0644\u0647\u0648\u0641\u0631 + \u0625\u0628\u0647\u0627\u0645 \u062F\u0627\u064A\u0631\u0629 \u0628\u064A\u0636\u0627\u0621 */
  #mgTrackWrap:hover #mgTrack,#mgTrackWrap.seeking #mgTrack{height:5px}
  #mgThumb{position:absolute;top:50%;left:0;width:11px;height:11px;border-radius:50%;background:#fff;
    box-shadow:0 1px 5px rgba(0,0,0,.55);transform:translate(-50%,-50%) scale(0);transition:transform .12s ease;pointer-events:none;z-index:3}
  #mgTrackWrap:hover #mgThumb,#mgTrackWrap.seeking #mgThumb{transform:translate(-50%,-50%) scale(1)}
  #mgBuf{position:absolute;top:0;left:0;bottom:0;width:0;background:rgba(255,255,255,.35)}
  #mgFill{position:absolute;top:0;left:0;bottom:0;width:0;background:#fff}
  #mgBrand{flex:0 0 auto;color:rgba(255,255,255,.92);font-weight:900;font-size:12.5px;letter-spacing:.5px;
    direction:ltr;font-family:system-ui,sans-serif;margin-right:6px;text-shadow:0 1px 2px rgba(0,0,0,.6)}
  @media(max-width:420px){#mgBrand{display:none}}
  /* (MG-2) YouTube mark in the bar \u2014 decorative, pointer-events:none */
  #mgYtMark{flex:0 0 auto;display:inline-flex;align-items:center;gap:5px;pointer-events:none;
    margin-right:2px;opacity:.95;direction:ltr}
  #mgYtMark svg{filter:drop-shadow(0 1px 2px rgba(0,0,0,.7));display:block}
  #mgYtMark .lbl{font-size:var(--ytLbl,14px);font-weight:800;letter-spacing:.4px;color:#fff;
    text-shadow:0 1px 2px rgba(0,0,0,.6);font-family:system-ui,sans-serif}
  @media(max-width:520px){#mgYtMark .lbl{display:none}}
  /* ===== (\u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0639\u0627\u062F\u064A 2026-\u0648) \u0627\u0644\u0648\u0642\u062A + \u0632\u0631\u0627\u0631 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062C\u0648\u062F\u0629 \u2699 + \u0627\u0644\u0642\u0627\u064A\u0645\u0629 =====
     \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A: \xAB\u064A\u0643\u0648\u0646 \u0641\u064A\u0647 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0628\u062A\u0627\u0639\u062A \u0627\u0644\u062C\u0648\u062F\u0629.. \u062A\u0639\u0631\u0641 \u062D\u0627\u062C\u0627\u062A \u062A\u0643\u0648\u0646 \u0634\u0627\u064A\u0641\u0647\u0627\xBB */
  #mgTime{flex:0 0 auto;font-size:10.5px;font-weight:700;color:rgba(255,255,255,.85);
    direction:ltr;unicode-bidi:plaintext;letter-spacing:.2px;padding:0 6px;white-space:nowrap;
    font-variant-numeric:tabular-nums;text-shadow:0 1px 2px rgba(0,0,0,.6)}
  @media(max-width:620px){#mgTime{font-size:9.5px;padding:0 3px}}
  #mgBar .mBtnWide{flex:0 0 auto;min-width:26px;height:26px;border:0;border-radius:7px;
    background:transparent;color:#fff;display:flex;align-items:center;justify-content:center;
    gap:4px;padding:0 6px;cursor:pointer}
  #mgBar .mBtnWide:hover{background:rgba(255,255,255,.12)}
  #mgQLabel{font-size:10.5px;font-weight:800;color:rgba(255,255,255,.9);letter-spacing:.3px;white-space:nowrap}
  @media(max-width:520px){#mgQLabel{font-size:9px}}
  #mgQMenu{position:absolute;bottom:calc(var(--mgBarH) + 8px);left:12px;z-index:72;min-width:170px;display:none;
    background:rgba(13,13,20,.92);
    -webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);
    border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:6px;
    box-shadow:0 14px 40px rgba(0,0,0,.6);direction:rtl}
  #mgQMenu.open{display:block}
  #mgQMenu .qHead{padding:5px 12px 7px;color:rgba(255,255,255,.55);font-size:11px;font-weight:800;
    border-bottom:1px solid rgba(255,255,255,.1);margin-bottom:4px}
  #mgQMenu .qi{padding:9px 12px;border-radius:8px;color:#fff;font-size:13px;font-weight:700;cursor:pointer;
    display:flex;align-items:center;justify-content:space-between;gap:12px;white-space:nowrap}
  #mgQMenu .qi:hover{background:rgba(255,255,255,.13)}
  #mgQMenu .qi.on{background:rgba(255,255,255,.08)}
  #mgQMenu .qi .ck{font-size:14px;font-weight:900}
  #mgQMenu .qNote{padding:7px 12px 5px;color:rgba(255,255,255,.55);font-size:10.5px;line-height:1.7;border-top:1px solid rgba(255,255,255,.1);margin-top:4px}
  /* (\u063A\u0637\u0627\u0621 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 capLid **\u0627\u062A\u0634\u0627\u0644 \u0646\u0647\u0627\u0626\u064A\u064B\u0627** 2026-\u06482 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A:
     \xAB\u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u062A\u0642\u0635 \u0639\u0634\u0627\u0646 \u062A\u0642\u0635\u0635 \u0644\u064A \u062A\u062D\u062A \u0628\u0631\u0636\u0647\xBB \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0643\u0627\u0645\u0644 100%
     \u0644\u0622\u062E\u0631 \u0628\u0643\u0633\u0644\u060C \u0648\u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0645\u0645\u0646\u0648\u0639 \u062A\u0642\u0646\u064A\u064B\u0627 \u0628\u062F\u0648\u0646 \u0623\u064A \u062A\u063A\u0637\u064A\u0629 \u0645\u0631\u0626\u064A\u0629 \u0632\u064A\u0627\u062F\u0629) */
  #startOv{position:absolute;inset:0;z-index:80;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(2,2,8,.96);cursor:pointer}
  #startOv .big{width:80px;height:80px;border-radius:50%;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center;color:#fff}
  #startOv p{color:#fff;font-size:14px;font-weight:700;margin:0;font-family:system-ui,sans-serif}
  #endOv{position:absolute;inset:0;z-index:80;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(2,2,8,.94)}
  #endOv p{color:#fff;font-size:16px;font-weight:800;margin:0;font-family:system-ui,sans-serif}
  #endOv button{padding:10px 20px;border-radius:10px;border:0;background:rgba(255,255,255,.16);color:#fff;font-weight:700;font-size:14px;cursor:pointer}
  /* (\u0628\u0627\u062A\u0634 \u0627\u0644\u0644\u0648\u062C\u0648 \u0627\u0644\u0642\u062F\u064A\u0645 \u0648\u0627\u0644\u0632\u0631\u0627\u0631 \u0627\u0644\u0645\u0646\u0641\u0635\u0644 \u0644\u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u062A\u0634\u0627\u0644\u0648\u0627 2026-\u0624:
     \u0627\u0644\u0634\u0631\u064A\u0637 Opaque \u0628\u062A\u0627\u0639\u0646\u0627 \u0628\u064A\u063A\u0637\u064A \u0627\u0644\u0631\u0643\u0646\u064A\u0646 \u0645\u0646 \u0627\u0644\u0623\u0633\u0627\u0633 \u0623\u0635\u0644\u064B\u0627 \u2014 \u0648\u0627\u0644\u0644\u0648\u062C\u0648 \u0641\u064A \u0648\u0636\u0639
     RTL \u0628\u064A\u0628\u0642\u0649 \u062A\u062D\u062A \u0627\u0644\u0634\u0645\u0627\u0644 \u0632\u064A \u0645\u0627 \u0638\u0647\u0631 \u0641\u064A \u0633\u0643\u0631\u064A\u0646 \u0634\u0648\u062A \u0627\u0644\u0645\u0633\u062A\u0631 \u0648\u0627\u0644\u0628\u0627\u062A\u0634 \u0627\u0644\u0642\u062F\u064A\u0645
     \u0643\u0627\u0646 \u062A\u062D\u062A \u064A\u0645\u064A\u0646 \u0641\u0643\u0627\u0646 \u0645\u0634 \u0628\u064A\u0648\u0635\u0644\u0647 \u2014 \u0648\u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0628\u0642\u0649 \u0632\u0631\u0627\u0631 \u062C\u0648\u0647 \u0627\u0644\u0634\u0631\u064A\u0637) */
  /* ===== \u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u0641\u062D\u0635 ===== */
  #toast{position:fixed;top:18px;right:50%;transform:translateX(50%);z-index:10000;background:rgba(20,20,28,.95);color:#fff;
    border:1px solid rgba(255,255,255,.18);padding:10px 18px;border-radius:12px;font-size:13px;font-weight:600;direction:rtl;
    opacity:0;pointer-events:none;transition:opacity .25s;box-shadow:0 6px 24px rgba(0,0,0,.5)}
  #toast.show{opacity:1}
</style>
</head>
<body>
<div id="stage"><div id="wrap"></div></div>
<div id="toast"></div>
<script>
'use strict';
var CFG = __CFG__;
/* ===== \u0623\u062F\u0648\u0627\u062A ===== */
var wrap = document.getElementById('wrap');
var toastTimer = null;
function toast(msg){ var t=document.getElementById('toast'); t.textContent=msg; t.className='show'; if(toastTimer)clearTimeout(toastTimer); toastTimer=setTimeout(function(){t.className='';},2200); }
function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

/* ===== \u0641\u0643 \u062A\u0634\u0641\u064A\u0631 \u0645\u0639\u0631\u0641 \u0627\u0644\u064A\u0648\u062A\u064A\u0648\u0628 \u0641\u064A \u0627\u0644\u0630\u0627\u0643\u0631\u0629 \u0628\u0633 ===== */
function deobfuscate(b64, key){
  try{
    // \u0627\u0644\u0625\u0635\u0644\u0627\u062D \u0627\u0644\u0645\u0647\u0645: \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0628\u064A\u0639\u0645\u0644 XOR \u0628\u0627\u0644\u0628\u0627\u064A\u062A\u0627\u062A \u0627\u0644\u062E\u0627\u0645 \u0644\u0646\u0635 \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0646\u0641\u0633\u0647
    // (\u0627\u0644\u0645\u0641\u062A\u0627\u062D base64url \u2014 atob \u0628\u062A\u0631\u0641\u0636\u0647 \u0648\u0628\u062A\u0631\u062C\u0639 \u063A\u0644\u0637 \u0641\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0634 \u0628\u064A\u0641\u062A\u062D \u0623\u0628\u062F\u064B\u0627).
    // \u0628\u0646\u0633\u062A\u062E\u062F\u0645 \u0646\u0635 \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0632\u064A \u0645\u0627 \u0647\u0648 \u0643\u0628\u0627\u062F XOR \u2014 \u0645\u0637\u0627\u0628\u0642 \u062A\u0645\u0627\u0645\u064B\u0627 \u0644\u0644\u0633\u064A\u0631\u0641\u0631.
    var kb = String(key), pb = atob(b64), out = '';
    for(var i=0;i<pb.length;i++){ out += String.fromCharCode(pb.charCodeAt(i) ^ kb.charCodeAt(i % kb.length)); }
    return out;
  }catch(e){ return ''; }
}

/* ===== \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 (MG-2 \u2014 \u0643\u0644 \u062D\u0627\u062C\u0629 \u0645\u062A\u062D\u0643\u0645 \u0641\u064A\u0647\u0627 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u0623\u062F\u0645\u0646) =====
   \u0627\u0644\u0643\u0648\u0646\u0641\u062C CFG.pcfg (\u0645\u062D\u0641\u0648\u0638 \u0641\u064A SiteConfig 'player_config') \u0628\u064A\u062A\u062D\u0643\u0645 \u0641\u064A:
   - \u0627\u0631\u062A\u0641\u0627\u0639 \u0627\u0644\u0634\u0631\u064A\u0637 (\u0645\u0648\u0628\u0627\u064A\u0644/\u062F\u064A\u0633\u0643\u062A\u0648\u0628) \u0648\u0627\u0631\u062A\u0641\u0627\u0639 \u0627\u0644\u062F\u0631\u0639 \u0627\u0644\u0639\u0644\u0648\u064A
   - \u0643\u0631\u0648\u062A QR \u0627\u0644\u0637\u0627\u0644\u0628: \u062A\u0634\u063A\u064A\u0644/\u0625\u064A\u0642\u0627\u0641 + \u0645\u0643\u0627\u0646 x%/y% (\u0645\u0631\u0643\u0632 \u0627\u0644\u0639\u0646\u0635\u0631) + \u062D\u062C\u0645 + \u0634\u0641\u0627\u0641\u064A\u0629
   - \u0639\u0646\u0627\u0635\u0631 \u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 \u0648\u0631\u0642\u0645\u0647 (\u0628\u062A\u062A\u0631\u0633\u0645 \u062F\u064A\u0646\u0627\u0645\u064A\u0643\u064A\u064B\u0627 \u0644\u0643\u0644 \u0637\u0627\u0644\u0628): \u0645\u0643\u0627\u0646/\u062D\u062C\u0645/\u0634\u0641\u0627\u0641\u064A\u0629
   - \u0644\u0648\u062C\u0648 \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u064A \u0646\u0635 \u0627\u0644\u0641\u064A\u062F\u064A\u0648
   \u0644\u0648 \u0645\u0641\u064A\u0634 \u0643\u0648\u0646\u0641\u062C \u0645\u062D\u0641\u0648\u0638 \u2192 \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0632\u064A MG-1 (\u0643\u0627\u0631\u062A\u064A\u0646 QR \u0628\u0633) \u0648\u0627\u0644\u0634\u0631\u064A\u0637 \u0628\u0627\u0644\u0645\u0642\u0627\u0633\u0627\u062A \u0627\u0644\u062C\u062F\u064A\u062F\u0629 40/46 */
var wmName = String(CFG.wm.name || '').trim();
var wmPhone = String(CFG.wm.phone || '').trim();

/* \u0627\u062D\u062A\u064A\u0627\u0637 \u0644\u0648 \u0645\u0641\u064A\u0634 \u0643\u0648\u0646\u0641\u062C \u0645\u062D\u0641\u0648\u0638:
   - \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 = \u0633\u0644\u0648\u0643 MG-1 \u0628\u0627\u0644\u0638\u0628\u0637 (\u0643\u0627\u0631\u062A\u064A\u0646 QR \u0628\u0633 \u2014 \u0641\u0648\u0642 \u0634\u0645\u0627\u0644 \u0648\u062A\u062D\u062A \u064A\u0645\u064A\u0646)
   - \u0623\u0637\u0648\u0627\u0644 \u0627\u0644\u0634\u0631\u064A\u0637 = \u0627\u0644\u0645\u0642\u0627\u0633\u0627\u062A \u0627\u0644\u062C\u062F\u064A\u062F\u0629 (MG-2 \u0637\u0644\u0628 \u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0646\u0635\u0629: \u0627\u0644\u0634\u0631\u064A\u0637 \u064A\u0643\u0628\u0631
     \u0634\u0648\u064A\u0629 ~15% \u2014 40px \u0645\u0648\u0628\u0627\u064A\u0644 / 46px \u062F\u064A\u0633\u0643\u062A\u0648\u0628) \u2014 \u062F\u064A \u0645\u0634 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0627\u0644\u0643\u0648\u0646\u0641\u062C\u060C
     \u062F\u064A \u0627\u0644\u0623\u0633\u0627\u0633 \u0627\u0644\u062C\u062F\u064A\u062F \u062D\u062A\u0649 \u0642\u0628\u0644 \u0645\u0627 \u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0646\u0635\u0629 \u064A\u0641\u062A\u062D \u0644\u0648\u062D\u0629 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A */
var PCFALLBACK = {
  barHeightMobile: 40, barHeightDesktop: 46, topShieldHeight: 0,
  /* (MG-4) \u0627\u0644\u0634\u0641\u0627\u0641\u064A\u0627\u062A \u0627\u062A\u0631\u0641\u0639\u062A \u2014 \xAB\u0639\u0644\u0644\u064A \u0623\u0646\u062A \u0627\u0644\u0634\u0641\u0627\u0641\u064A\u0629 \u0645\u0646 \u0639\u0646\u062F\u0643\xBB */
  qrTL: { on: true, x: 6, y: 6, size: 'md', opacity: 0.55, blink: { on: false, show: 15, hide: 15 } },
  qrBR: { on: true, x: 94, y: 84, size: 'md', opacity: 0.55, blink: { on: false, show: 15, hide: 15 } },
  nameItems: [],
  centerLogo: { on: false, x: 50, y: 46, size: 'lg', opacity: 0.42, content: 'name', blink: { on: false, show: 10, hide: 20 } },
  ytMark: { on: true, size: 'lg' }
};

var PC = (function () {
  var fb = PCFALLBACK, c = CFG.pcfg || {};
  /* (MG-4) \u062A\u0631\u0642\u064A\u0629 v:1 \u2192 v:2 \u2014 \u0627\u0644\u0643\u0648\u0646\u0641\u062C \u0627\u0644\u0642\u062F\u064A\u0645 \u0634\u0641\u0627\u0641\u064A\u0627\u062A\u0647 \u0643\u0627\u0646\u062A \u0628\u0627\u0647\u062A\u0629 \u0641\u0628\u062A\u062A\u0631\u0641\u0639 */
  var savedVer = Number(c.v) || 1;
  var upgrade = savedVer < 2;
  function num(v, d, lo, hi) { var n = Number(v); if (!isFinite(n)) return d; return Math.min(hi, Math.max(lo, n)); }
  function size(v, d) { return (v === 'sm' || v === 'md' || v === 'lg') ? v : d; }
  function op(v, d, lo, hi) { var n = Number(v); if (!isFinite(n)) return d; return Math.min(hi, Math.max(lo, n)); }
  /* (MG-3) \u062F\u0648\u0631\u0629 \u0627\u0644\u0638\u0647\u0648\u0631/\u0627\u0644\u0627\u062E\u062A\u0641\u0627\u0621 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631: \xAB\u0623\u062A\u062D\u0643\u0645 \u0641\u064A \u0627\u0644\u0645\u062F\u0629 \u0628\u062A\u0627\u0639\u0629 \u0627\u062E\u062A\u0641\u0627\u0626\u0647\u0627\xBB */
  function blink(v, d) {
    var s = (v && typeof v === 'object') ? v : {};
    return { on: s.on === true, show: num(s.show, d.show, 1, 120), hide: num(s.hide, d.hide, 0, 120) };
  }
  function qr(v, d) {
    var s = (v && typeof v === 'object') ? v : {};
    var o = op(s.opacity, d.opacity, 0.05, 0.85);
    if (upgrade && s.opacity !== undefined) o = Math.max(o, 0.55); /* \u0627\u0644\u0642\u062F\u064A\u0645 0.26 \u0643\u0627\u0646 \u0645\u0634 \u0628\u0627\u064A\u0646 */
    return { on: s.on !== false, x: num(s.x, d.x, 0, 100), y: num(s.y, d.y, 0, 100), size: size(s.size, d.size), opacity: o, blink: blink(s.blink, d.blink) };
  }
  function logo(v, d) {
    var s = (v && typeof v === 'object') ? v : {};
    var content = (s.content === 'brand' || s.content === 'name' || s.content === 'both') ? s.content : d.content;
    var o = op(s.opacity, d.opacity, 0.03, 0.6);
    if (upgrade && s.opacity !== undefined && s.opacity <= 0.2) o = Math.max(o, 0.42); /* \u0627\u0644\u0642\u062F\u064A\u0645 0.14 \u0643\u0627\u0646 \u0645\u062E\u062A\u0641\u064A */
    return { on: s.on === true, x: num(s.x, d.x, 0, 100), y: num(s.y, d.y, 0, 100), size: size(s.size, d.size), opacity: o, content: content, blink: blink(s.blink, d.blink) };
  }
  function ytm(v, d) {
    var s = (v && typeof v === 'object') ? v : {};
    return { on: s.on !== false, size: size(s.size, d.size) };
  }
  var items = [];
  try {
    var arr = Array.isArray(c.nameItems) ? c.nameItems : [];
    /* (MG-5) \u0627\u0644\u062D\u062F \u0628\u0642\u0649 10 \u0639\u0646\u0627\u0635\u0631 + \u0643\u0644 \u0639\u0646\u0635\u0631 \u0644\u0647 \u0645\u062D\u062A\u0648\u0649 (\u0627\u0633\u0645 \u0628\u0633 / \u0631\u0642\u0645 \u0628\u0633 / \u0627\u0644\u0627\u062A\u0646\u064A\u0646) */
    for (var i = 0; i < arr.length && items.length < 10; i++) {
      var it = arr[i]; if (!it || typeof it !== 'object') continue;
      var no = op(it.opacity, 0.55, 0.05, 0.85);
      if (upgrade) no = Math.max(no, 0.55);
      items.push({ id: String(it.id || ('nm-' + i)), x: num(it.x, 50, 0, 100), y: num(it.y, 10, 0, 100), size: size(it.size, 'md'), opacity: no, content: (it.content === 'name' || it.content === 'number') ? it.content : 'both', blink: blink(it.blink, { on: false, show: 15, hide: 15 }) });
    }
  } catch (e) { items = []; }
  return {
    barHeightMobile: num(c.barHeightMobile, fb.barHeightMobile, 32, 64),
    barHeightDesktop: num(c.barHeightDesktop, fb.barHeightDesktop, 36, 72),
    topShieldHeight: num(c.topShieldHeight, fb.topShieldHeight, 0, 96),
    qrTL: qr(c.qrTL, fb.qrTL), qrBR: qr(c.qrBR, fb.qrBR),
    nameItems: items,
    centerLogo: logo(c.centerLogo, fb.centerLogo),
    ytMark: ytm(c.ytMark, fb.ytMark)
  };
})();

/* \u062A\u0637\u0628\u064A\u0642 \u0623\u0637\u0648\u0627\u0644 \u0627\u0644\u0634\u0631\u064A\u0637/\u0627\u0644\u062F\u0631\u0639 \u0639\u0644\u0649 \u0627\u0644\u0645\u062A\u063A\u064A\u0631\u0627\u062A \u2014 \u0628\u062A\u0634\u062A\u063A\u0644 \u0642\u0628\u0644 \u0627\u0644\u0628\u0646\u0627\u0621 \u0648\u0628\u0639\u062F \u0623\u064A \u0628\u0646\u0627\u0621 */
function applyPlayerChrome(){
  try{
    var r = document.documentElement;
    r.style.setProperty('--mgBarHm', PC.barHeightMobile + 'px');
    r.style.setProperty('--mgBarHd', PC.barHeightDesktop + 'px');
    var ts = document.getElementById('topShield');
    if (ts && PC.topShieldHeight) ts.style.height = PC.topShieldHeight + 'px';
  }catch(e){}
}
applyPlayerChrome();

/* (MG-5) \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062B\u0646\u0627\u0626\u064A \u2014 \u0623\u0648\u0644 \u0643\u0644\u0645\u062A\u064A\u0646 \u0628\u0633 (\u0627\u0644\u0631\u0628\u0627\u0639\u064A \u0645\u0645\u0646\u0648\u0639 \u2014 \u0637\u0644\u0628 \u062D\u0631\u0641\u064A) */
function wmShortName(){
  var p = String(wmName||'').split(/\\s+/).filter(Boolean);
  return p.slice(0,2).join(' ');
}
function wmCardHtml(){
  /* (MG-5) \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062B\u0646\u0627\u0626\u064A \u0641\u0648\u0642 \u0648\u062A\u062D\u062A\u064A\u0647 \u0627\u0644\u0631\u0642\u0645 \u2014 \u0645\u0646 \u063A\u064A\u0631 \xAB\u2022\xBB \u0648\u0645\u0646 \u063A\u064A\u0631 \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0631\u0628\u0627\u0639\u064A */
  var shortNm = wmShortName();
  var qr = CFG.wm.qr ? '<img class="qr" src="' + CFG.wm.qr + '" alt="">' : '';
  var lines = '';
  if (shortNm) lines += '<span class="nm">' + esc(shortNm) + '</span>';
  if (wmPhone) lines += '<span class="ph">' + esc(wmPhone) + '</span>';
  if (!lines) lines = '<span class="nm">' + esc(wmName || wmPhone) + '</span>';
  return '<div class="in">' + qr + lines + '</div>';
}
/* \u0645\u0648\u0636\u0639 \u0623\u064A \u0639\u0646\u0635\u0631 \u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0645\u0646 \u0627\u0644\u0643\u0648\u0646\u0641\u062C: \u0645\u0631\u0643\u0632\u0647 \u0639\u0644\u0649 x%/y% + \u0634\u0641\u0627\u0641\u064A\u062A\u0647
   (MG-3) + \u062A\u0633\u062C\u064A\u0644\u0647 \u0641\u064A \u0645\u062D\u0631\u0643 \u0627\u0644\u0638\u0647\u0648\u0631/\u0627\u0644\u0627\u062E\u062A\u0641\u0627\u0621 \u0644\u0648 \u0639\u0644\u064A\u0647 \u062F\u0648\u0631\u0629 blink */
var blinkReg = [];
function regBlink(el, it){
  try{
    var b = it && it.blink;
    if(!b || !b.on || !(b.hide > 0)) return;
    blinkReg.push({ el: el, show: Math.max(1, b.show || 10), hide: Math.max(1, b.hide || 20), opacity: it.opacity, t: 0, hidden: false });
  }catch(e){}
}
/* \u062A\u064A\u0643\u062A\u0631 \u0627\u0644\u062F\u0648\u0631\u0629 \u2014 \u0628\u064A\u062A\u0642\u062F\u0645 \u0628\u0633 \u0648\u0642\u062A \u0627\u0644\u062A\u0634\u063A\u064A\u0644 (\u0632\u064A \u062F\u0648\u0631\u0629 \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \u0628\u0627\u0644\u0638\u0628\u0637) */
var wmPlaying = false;
setInterval(function(){
  if(!wmPlaying || !blinkReg.length) return;
  for(var i = 0; i < blinkReg.length; i++){
    var b = blinkReg[i];
    if(!b.el || !b.el.parentNode) continue;
    b.t++;
    if(!b.hidden && b.t >= b.show){ b.hidden = true; b.t = 0; b.el.style.opacity = '0'; }
    else if(b.hidden && b.t >= b.hide){ b.hidden = false; b.t = 0; b.el.style.opacity = b.opacity; }
  }
}, 1000);
function placeWm(el, it){
  el.style.left = it.x + '%';
  el.style.top = it.y + '%';
  el.style.opacity = it.opacity;
  el.style.transition = 'opacity .8s ease';
  regBlink(el, it);
}
function buildWm(){
  if(!CFG.wm.enabled) return;
  blinkReg = [];
  var old = document.getElementById('wm');
  if(old) old.parentNode.removeChild(old);
  var layer = document.createElement('div');
  layer.id = 'wm'; layer.className = 'wm';
  var hasStudent = !!(wmName || wmPhone);
  /* 1) + 2) \u0643\u0631\u0648\u062A QR \u2014 \u0641\u0648\u0642 \u0634\u0645\u0627\u0644 \u0648\u062A\u062D\u062A \u064A\u0645\u064A\u0646 \u0627\u0641\u062A\u0631\u0627\u0636\u064A\u064B\u0627 (\u0645\u0643\u0627\u0646\u0647\u0645 \u0645\u0646 \u0627\u0644\u0643\u0648\u0646\u0641\u062C) */
  if(hasStudent){
    var ch = wmCardHtml();
    var tl = document.createElement('div'); tl.className = 'wmCard wmQr s-' + PC.qrTL.size; tl.innerHTML = ch; placeWm(tl, PC.qrTL); layer.appendChild(tl);
    var br = document.createElement('div'); br.className = 'wmCard wmQr s-' + PC.qrBR.size; br.innerHTML = ch; placeWm(br, PC.qrBR); layer.appendChild(br);
  }
  /* 3) \u0639\u0646\u0627\u0635\u0631 \u0627\u0633\u0645/\u0631\u0642\u0645 \u2014 (MG-5) \u0643\u0644 \u0639\u0646\u0635\u0631 \u0644\u0647 \u0645\u062D\u062A\u0648\u0649: both = \u0627\u0633\u0645 \u062B\u0646\u0627\u0626\u064A \u0641\u0648\u0642 \u0648\u062A\u062D\u062A\u0647 \u0627\u0644\u0631\u0642\u0645
     (\u0633\u0637\u0631\u064A\u0646 \u0648\u0627\u0636\u062D\u064A\u0646) | name = \u0627\u0633\u0645 \u0628\u0633 | number = \u0631\u0642\u0645 \u0628\u0633 \u2014 \u0648\u0627\u0644\u0627\u0633\u0645 \u062F\u0627\u064A\u0645\u064B\u0627 \u062B\u0646\u0627\u0626\u064A */
  if(hasStudent && PC.nameItems.length){
    var shortNm2 = wmShortName();
    for(var i = 0; i < PC.nameItems.length; i++){
      var it = PC.nameItems[i];
      var nm = document.createElement('div'); nm.className = 'wmNm s-' + it.size;
      var lines2 = '';
      if (it.content !== 'number' && shortNm2) lines2 += '<span class="nm">' + esc(shortNm2) + '</span>';
      if (it.content !== 'name' && wmPhone) lines2 += '<span class="ph">' + esc(wmPhone) + '</span>';
      if (!lines2) lines2 = '<span class="nm">' + esc(shortNm2 || wmPhone || wmName) + '</span>';
      nm.innerHTML = '<span class="in">' + lines2 + '</span>';
      placeWm(nm, it); layer.appendChild(nm);
    }
  }
  /* 4) \u0644\u0648\u062C\u0648 \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u064A \u0627\u0644\u0646\u0635 \u2014 (MG-5) \u0627\u0644\u0634\u0643\u0644 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u062D\u0631\u0641\u064A\u064B\u0627:
     name = **\u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 \u0627\u0644\u062B\u0646\u0627\u0626\u064A \u0643\u0628\u064A\u0631 \u0648\u062A\u062D\u062A\u064A\u0647 \u0627\u0644\u0631\u0642\u0645 \u0645\u0628\u0627\u0634\u0631\u0629** (\u0648\u0627\u0636\u062D \u2014 \u0633\u0637\u0631\u064A\u0646 \u0628\u0633)
     both = \u0627\u0633\u0645 \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u0648\u0642 + \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062B\u0646\u0627\u0626\u064A + \u0627\u0644\u0631\u0642\u0645
     brand = \u0627\u0633\u0645 \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0633 */
  if(PC.centerLogo.on){
    var lg = document.createElement('div'); lg.className = 'wmLogo s-' + PC.centerLogo.size;
    var lgContent = PC.centerLogo.content || 'name';
    var lgTwo = wmShortName();
    if(lgContent !== 'brand' && (lgTwo || wmPhone)){
      var lgInner = '';
      if(lgContent === 'both') lgInner += '<span class="over">Mr Sherif ElSayed</span>';
      lgInner += '<span class="in">' + esc(lgTwo || wmPhone) + '</span>';
      if (lgTwo && wmPhone) lgInner += '<span class="sub ph">' + esc(wmPhone) + '</span>';
      lg.innerHTML = lgInner;
    } else {
      lg.textContent = 'Mr Sherif ElSayed';
    }
    placeWm(lg, PC.centerLogo); layer.appendChild(lg);
  }
  wrap.appendChild(layer);
}
/* \u062F\u0631\u0639 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0639\u0644\u0648\u064A \u2014 **\u062F\u0627\u064A\u0645\u064B\u0627 \u0634\u063A\u0627\u0644** \u0628\u064A\u063A\u0637\u064A \u0639\u0646\u0648\u0627\u0646 \u064A\u0648\u062A\u064A\u0648\u0628/\u0627\u0633\u0645 \u0627\u0644\u0642\u0646\u0627\u0629/\u0632\u0631\u0627\u0631
   \u0627\u0644\u0634\u064A\u0631 \u2014 \u0628\u062F\u064A\u0644 \u0627\u0644\u0642\u0635: \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0643\u0627\u0645\u0644 100% \u0648\u0627\u0644\u0648\u0627\u062C\u0647\u0629 \u0645\u0633\u062A\u062D\u064A\u0644 \u062A\u0628\u0627\u0646 */
function ensureTopShield(){
  if(document.getElementById('topShield')) return;
  var ts = document.createElement('div'); ts.id='topShield';
  ts.innerHTML = '<span class="brand">Mr Sherif ElSayed</span>';
  try{ if(CFG.kind !== 'youtube') ts.classList.add('preplay'); else ts.classList.add('ytmode'); }catch(e){}
  wrap.appendChild(ts);
  applyPlayerChrome();
}
/* \u062F\u0631\u0639 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u0641\u0644\u064A \u0627\u0644\u0643\u0627\u0645\u0644 (2026-\u06487) \u2014 \u0646\u0641\u0633 \u0627\u0644\u0637\u0642\u0645 \u0627\u0644\u0639\u0644\u0648\u064A \u0628\u0633 \u062A\u062D\u062A:
   \u0628\u064A\u063A\u0637\u064A \u0635\u0641 \u064A\u0648\u062A\u064A\u0648\u0628 \u0643\u0644\u0647 (\u0627\u0634\u062A\u0631\u0627\u0643/\u0644\u0648\u062C\u0648/\u0634\u064A\u0631/\u0643\u0627\u0628\u0634\u0646) \u062A\u063A\u0637\u064A\u0629 \u0643\u0627\u0645\u0644\u0629 \u2014
   \u0648\u0643\u0631\u0648\u062A QR \u0641\u0648\u0642\u0647 \u0638\u0627\u0647\u0631\u0629\u060C \u0648\u0645\u062A\u0644\u0641\u0633\u0634 \u0623\u064A \u062D\u0627\u062C\u0629 \u0628\u0631\u0629 \u0645\u0633\u062A\u0637\u064A\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 */
function ensureBotShield(){
  /* (\u063221) \u064A\u0648\u062A\u064A\u0648\u0628: \u0645\u0641\u064A\u0634 \u062F\u0631\u0639 \u0633\u0641\u0644\u064A \u062E\u0627\u0644\u0635 \u2014 \u0627\u0644\u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0644\u0627\u0632\u0645 \u062A\u0641\u0636\u0644 \u062D\u0631\u0629
     (\u0627\u0644\u062F\u0631\u0639 \u0643\u0627\u0646 \u0647\u064A\u063A\u0637\u064A \u0632\u0631\u0627\u0631 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0648\u2699 \u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0648\u064A\u0645\u0646\u0639 \u0627\u0644\u062F\u0648\u0633 \u0639\u0644\u064A\u0647\u0627) */
  if(CFG.kind === 'youtube') return;
  if(document.getElementById('botShield')) return;
  var bs = document.createElement('div'); bs.id='botShield';
  bs.innerHTML = '<span class="brand">Mr Sherif ElSayed</span>';
  wrap.appendChild(bs);
}
/* \u0627\u0644\u0645\u0633\u062A\u0637\u064A\u0644\u0627\u062A \u0627\u0644\u0633\u0648\u062F\u0629 \u062A\u062D\u062A \u064A\u0645\u064A\u0646 \u0648\u0634\u0645\u0627\u0644 \u2014 \u062A\u063A\u0637\u064A\u0629 \u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643/\u0627\u0644\u0644\u0648\u062C\u0648 \u0628\u062A\u0627\u0639\u0629
   \u064A\u0648\u062A\u064A\u0648\u0628 (\u0641\u064A\u0647 \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u0633) \u2014 \u0648\u0628\u062A\u0645\u0646\u0639 \u0627\u0644\u062F\u0648\u0633 \u0639\u0644\u0649 \u0627\u0644\u0644\u064A \u062A\u062D\u062A\u0647\u0627 \u0643\u0645\u0627\u0646 */
function ensureYtCovers(){
  if(CFG.kind !== 'youtube') return;
  /* (\u063221) \u0628\u0644\u0648\u0643\u0627\u062A \u0627\u0644\u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0644\u0645\u064A\u062A\u0629 \u0628\u062F\u0644 \u0627\u0644\u0645\u0633\u062A\u0637\u064A\u0644\u0627\u062A \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \u2014 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \u0643\u0627\u0646\u062A
     \u0647\u062A\u063A\u0637\u064A \u0632\u0631\u0627\u0631 \u2699 \u0627\u0644\u0623\u0635\u0644\u064A \u0646\u0641\u0633\u0647. \u0634\u0641\u0627\u0641\u0629 \u062A\u0645\u0627\u0645\u064B\u0627 + pointer-events:auto */
  if(!document.getElementById('ytTitleBlock')){
    var nt = document.createElement('div'); nt.id = 'ytTitleBlock'; wrap.appendChild(nt);
  }
  if(!document.getElementById('ytBrandBlock')){
    var bb = document.createElement('div'); bb.id = 'ytBrandBlock'; wrap.appendChild(bb);
  }
  if(!document.getElementById('ytShareBlock')){
    var sb = document.createElement('div'); sb.id = 'ytShareBlock'; wrap.appendChild(sb);
  }
  /* (\u063222) \u0628\u0644\u0648\u0643\u0627\u062A \u0627\u0644\u0648\u0642\u0641 \u0627\u0644\u0639\u0644\u0648\u064A\u0629 \u2014 \u0632\u0631\u0627\u0631 \u0627\u0644\u0634\u064A\u0631 \u0627\u0644\u062F\u0627\u0626\u0631\u064A \u0627\u0644\u0639\u0627\u064A\u0645 + \u0643\u0627\u0631\u062A \xAB\u0627\u0644\u0645\u0632\u064A\u062F
     \u0645\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A\xBB \u0628\u064A\u0637\u0644\u0639\u0648\u0627 \u0641\u0648\u0642 \u062E\u0637 \u0627\u0644\u0634\u0631\u064A\u0637 \u0648\u0642\u062A \u0627\u0644\u0648\u0642\u0641\u060C \u0648\u0627\u0644\u0628\u0644\u0648\u0643\u0627\u062A \u0627\u0644\u0633\u0641\u0644\u064A\u0629
     (44px) \u0645\u0627 \u0643\u0627\u0646\u062A\u0634 \u0628\u062A\u0648\u0635\u0644\u0647\u0645 \u2014 \u062F\u0644\u0648\u0642\u062A\u064A \u0645\u064A\u062A\u064A\u0646 \u0645\u0646 \u0643\u0644 \u0627\u0644\u0627\u062A\u062C\u0627\u0647\u0627\u062A */
  if(!document.getElementById('ytShareHi')){
    var sh = document.createElement('div'); sh.id = 'ytShareHi'; wrap.appendChild(sh);
  }
  if(!document.getElementById('ytBrandHi')){
    var bh = document.createElement('div'); bh.id = 'ytBrandHi'; wrap.appendChild(bh);
  }
}
/* self-heal: \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0628\u064A\u0631\u062C\u0639 \u064A\u062A\u0631\u0633\u0645 \u0644\u0648 \u062D\u062F \u0634\u0627\u0644\u0647 \u0645\u0646 \u0627\u0644\u0640 DOM */
function ensureWm(){
  if(!CFG.wm.enabled) return;
  if(!document.getElementById('wm')) buildWm();
}
setInterval(function(){ ensureWm(); ensureYtCovers(); ensureBotShield(); applyPlayerChrome(); }, 4000);
try{ new MutationObserver(ensureWm).observe(wrap, {childList:true, subtree:true}); }catch(e){}

/* ===== \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 (\u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u062C\u0648\u0647 \u0627\u0644\u0639\u0646\u0635\u0631 \u0641\u0628\u064A\u0641\u0636\u0644 \u0638\u0627\u0647\u0631) ===== */
var isFakeFs = false;
var parentFs = false;
/* \u0644\u0648 \u0627\u0644\u0625\u0646\u0627\u0621 \u062C\u0648\u0647 \u0635\u0641\u062D\u0629 \u0627\u0644\u0645\u062F\u0631\u0633\u0629 (iframe) \u2192 \u0627\u0644\u0623\u0628 \u0647\u0648 \u0627\u0644\u0644\u064A \u0628\u064A\u0643\u0628\u0651\u0631 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0639\u0644\u0649
   \u0627\u0644\u0634\u0627\u0634\u0629 \u0643\u0644\u0647\u0627 (\u062D\u0642\u064A\u0642\u064A \u0623\u0648 \u0648\u0647\u0645\u064A \u0639\u0644\u0649 \u0622\u064A\u0641\u0648\u0646) \u2014 \u0625\u062D\u0646\u0627 \u0628\u0646\u0628\u0639\u062A \u0644\u0647 \u0631\u0633\u0627\u0644\u0629 \u0628\u0633. \u062F\u0647 \u0628\u064A\u062E\u0644\u064A
   \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0628\u0627\u0646 \u0628\u0627\u0644\u0639\u0631\u0636 16:9 \u0645\u0627\u0644\u064A \u0627\u0644\u0634\u0627\u0634\u0629 \u0639\u0644\u0649 \u0623\u064A \u0645\u0648\u0628\u0627\u064A\u0644\u060C \u0645\u0646 \u063A\u064A\u0631 \u062D\u062A\u062A \u0633\u0648\u062F\u0629 */
var EMBEDDED = false;
try { EMBEDDED = !!(window.parent && window.parent !== window); } catch(e) { EMBEDDED = true; }
window.addEventListener('message', function(ev){
  var d = ev.data;
  if(d && d.type === 'mg_fs_state'){ parentFs = !!d.on; layoutWrap(); }
});
function isFs(){ var d=document; return !!(d.fullscreenElement || d.webkitFullscreenElement); }
/* \u0642\u0641\u0644 \u0627\u0644\u062F\u0648\u0631\u0627\u0646 \u0639\u0644\u0649 \u0627\u0644\u0639\u0631\u0636 \u2014 \u0644\u0648 \u0627\u0634\u062A\u063A\u0644 \u0627\u0644\u062C\u0647\u0627\u0632 \u0647\u064A\u0644\u0641 \u0644\u0648\u062D\u062F\u0647\u060C \u0644\u0648 \u0641\u0634\u0644 \u0627\u0644\u062F\u0648\u0631\u0627\u0646 \u0627\u0644\u0642\u0633\u0631\u064A \u0628\u0627\u0644\u0640 CSS \u0628\u064A\u0627\u062E\u062F \u0645\u0643\u0627\u0646\u0647 */
function tryLockLs(){ try{ var so=screen.orientation; if(so&&so.lock){ var pr=so.lock('landscape'); if(pr&&pr.catch)pr.catch(function(){}); } }catch(e){} }
function tryUnlockLs(){ try{ var so=screen.orientation; if(so&&so.unlock)so.unlock(); }catch(e){} }
function clearRot(){
  wrap.style.position=''; wrap.style.top=''; wrap.style.left=''; wrap.style.transform='';
  wrap.style.width=''; wrap.style.height='';
}
/* ===== \u0639\u0631\u0636 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 **\u0643\u0627\u0645\u0644 100% \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0642\u0635** (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 2026-\u0647\u0640:
   "\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0634 \u0643\u0627\u0645\u0644 \u0625\u0646\u062A \u0642\u0627\u0635\u0635 \u0645\u0646\u0647 \u0627\u0644\u0623\u0637\u0631\u0627\u0641 \u2014 \u0644\u0627\u0632\u0645 \u064A\u0628\u0627\u0646 \u0643\u0644\u0647") \u2014 \u0645\u0641\u064A\u0634 \u0623\u064A \u0642\u0635\u060C
   \u0648\u0623\u064A \u0648\u0627\u062C\u0647\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u062A\u062A\u063A\u0637\u0649 \u0628\u0627\u0644\u062F\u0631\u0648\u0639 (\u0627\u0644\u062F\u0631\u0639 \u0627\u0644\u0639\u0644\u0648\u064A + \u0628\u0627\u062A\u0634 \u0627\u0644\u0644\u0648\u062C\u0648 + \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643). */
/* (\u063220) \u0645\u0648\u0627\u0626\u0645 \u0627\u0644\u062C\u0648\u062F\u0629 HD \u2014 \u0628\u064A\u0631\u0646\u062F\u0631 \u0627\u0644\u0645\u0634\u063A\u0644 \u062F\u0627\u062E\u0644\u064A\u064B\u0627 \u0628\u0645\u0642\u0627\u0633 HD (\u0623\u0642\u0644 \u062D\u0627\u062C\u0629
   1280\xD7720) \u0648\u064A\u0643\u0648\u0651\u0645\u0647 \u0628\u0640 CSS scale \u2014 \u0627\u0644\u0640 viewport \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u0644\u0644\u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u064A\u0641\u0636\u0644
   HD \u0641\u0642\u0627\u064A\u0645\u0629 \u2699 \u0628\u062A\u0639\u0631\u0636 \u0643\u0644 \u0627\u0644\u062C\u0648\u062F\u0627\u062A \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0632\u064A \u064A\u0648\u062A\u064A\u0648\u0628 (\u0633\u0642\u0641 \u0627\u0644\u0645\u0642\u0627\u0633 \u0627\u0644\u0635\u063A\u064A\u0631
   360p \u0627\u062A\u0634\u0627\u0644 \u0645\u0646 \u062C\u0630\u0648\u0631\u0647). \u0628\u062A\u062A\u0646\u0627\u062F\u0649 \u0645\u0639 \u0643\u0644 layoutWrap (\u0631\u064A\u0633\u0627\u064A\u0632/\u0645\u0644\u0621 \u0634\u0627\u0634\u0629/\u062F\u0648\u0631\u0627\u0646) */
function mgYtFit(){
  try{
    if(CFG.kind !== 'youtube') return;
    var w = (wrap && wrap.clientWidth) || window.innerWidth || 0;
    var h = (wrap && wrap.clientHeight) || window.innerHeight || 0;
    if(w<=0 || h<=0) return;
    var iw = Math.max(w,1280), ih = Math.max(h,720);
    var s = Math.min(w/iw, h/ih);
    var ids = ['ytQWrap','ytPlain'];
    for(var i=0;i<ids.length;i++){
      var el = document.getElementById(ids[i]);
      if(!el) continue;
      el.style.width = iw + 'px';
      el.style.height = ih + 'px';
      el.style.setProperty('--mgYtS', String(s));
    }
  }catch(e){}
}
function layoutWrap(){
  layoutWrapOrig();
  mgYtFit();
}
function layoutWrapOrig(){
  var fs = isFs() || isFakeFs || parentFs;
  if(!fs){
    wrap.className='';
    clearRot();
    tryUnlockLs();
    var w = window.innerWidth, h = window.innerHeight;
    var vw = Math.min(w, 1280);
    var vh = vw * 9 / 16;
    if(vh > h){ vh = h; vw = vh * 16 / 9; }
    wrap.style.width = vw + 'px'; wrap.style.height = vh + 'px';
    return;
  }
  if(parentFs){
    /* \u0627\u0644\u0623\u0628 \u0647\u0648 \u0627\u0644\u0644\u064A \u0644\u0641\u0651 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 90\xB0 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644 \u0627\u0644\u0637\u0648\u0644\u064A \u2014 \u0625\u062D\u0646\u0627 \u0628\u0646\u0645\u0644\u0651\u064A \u0645\u0633\u0627\u062D\u0629
       \u0627\u0644\u0625\u0646\u0627\u0621 \u0628\u0633 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u0646\u062F\u0648\u0651\u0631 \u062A\u0627\u0646\u064A (\u0627\u0644\u062F\u0648\u0631\u0627\u0646 \u0627\u0644\u0645\u0632\u062F\u0648\u062C \u0628\u064A\u0642\u0644\u0628 \u0627\u0644\u0641\u064A\u062F\u064A\u0648) */
    wrap.className='fs';
    clearRot();
    return;
  }
  tryLockLs();
  wrap.className='fs';
  var W = window.innerWidth, H = window.innerHeight;
  if(H > W){
    /* \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644 \u0644\u0633\u0647 \u0637\u0648\u0644\u064A (\u0627\u0644\u062F\u0648\u0631\u0627\u0646 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0645\u0642\u0641\u0648\u0644 \u0645\u062B\u0644\u0627\u064B) \u2192 \u062F\u0648\u0631\u0627\u0646 \u0642\u0633\u0631\u064A 90\xB0
       \u0639\u0634\u0627\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 + \u0627\u0644\u0643\u0646\u062A\u0631\u0648\u0644\u0632 + \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u064A\u0628\u0627\u0646\u0648\u0627 \u0628\u0627\u0644\u0639\u0631\u0636 \u0639\u0644\u0649 \u0627\u0644\u0634\u0627\u0634\u0629 \u0643\u0644\u0647\u0627 */
    wrap.style.position='fixed';
    wrap.style.width = H + 'px';
    wrap.style.height = W + 'px';
    wrap.style.top = '50%';
    wrap.style.left = '50%';
    wrap.style.transform = 'translate(-50%,-50%) rotate(90deg)';
  } else {
    clearRot();
  }
}
function toggleFs(){
  /* \u062C\u0648\u0647 \u0635\u0641\u062D\u0629 \u0627\u0644\u0645\u062F\u0631\u0633\u0629 \u2192 \u0627\u0644\u0623\u0628 \u0647\u0648 \u0627\u0644\u0644\u064A \u0628\u064A\u0643\u0628\u0651\u0631 (\u064A\u0634\u062A\u063A\u0644 \u0639\u0644\u0649 \u0643\u0644 \u0627\u0644\u0645\u062A\u0635\u0641\u062D\u0627\u062A \u062D\u062A\u0649 \u0622\u064A\u0641\u0648\u0646) */
  if(EMBEDDED){ try{ window.parent.postMessage({type:'mg_fs_toggle'}, '*'); }catch(e){} return; }
  var d=document;
  if(isFs()){ (d.exitFullscreen||d.webkitExitFullscreen||function(){}).call(d); if(isFakeFs){ isFakeFs=false; wrap.className=''; } setTimeout(layoutWrap,80); return; }
  if(isFakeFs){ isFakeFs=false; wrap.className=''; layoutWrap(); return; }
  var req = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
  if(req){ var pr = req.call(wrap); if(pr && pr.catch) pr.catch(function(){ fakeFs(); }); }
  else fakeFs();
  /* \u0625\u0639\u0627\u062F\u0629 \u062A\u0631\u062A\u064A\u0628 \u0628\u0639\u062F \u0644\u062D\u0638\u0629 \u2014 \u0642\u0641\u0644 \u0627\u0644\u062F\u0648\u0631\u0627\u0646 \u0645\u0645\u0643\u0646 \u064A\u0627\u062E\u062F \u0648\u0642\u062A */
  setTimeout(layoutWrap, 120);
  setTimeout(layoutWrap, 600);
}
function fakeFs(){ isFakeFs = true; wrap.className='fs'; layoutWrap(); }
window.addEventListener('resize', layoutWrap);
window.addEventListener('orientationchange', function(){ setTimeout(layoutWrap, 60); });
document.addEventListener('fullscreenchange', function(){ setTimeout(layoutWrap, 60); setTimeout(layoutWrap, 500); });
document.addEventListener('keydown', function(e){ if(e.key==='Escape' && isFakeFs){ isFakeFs=false; wrap.className=''; layoutWrap(); } });

/* ===== \u0627\u0644\u062A\u0642\u062F\u0645 \u2192 postMessage \u0644\u0644\u0623\u0628 (\u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0644\u064A\u0646\u0643) =====
   (\u0648N20) tm = \u0637\u0627\u0628\u0639 \u0632\u0645\u0646\u064A \u0633\u0627\u0639\u0629 \u0627\u0644\u062D\u0627\u0626\u0637 \u0639\u0644\u0649 \u062C\u0647\u0627\u0632 \u0627\u0644\u0637\u0627\u0644\u0628 \u2014 \u0627\u0644\u062D\u0627\u0631\u0633 \u0641\u064A \u0627\u0644\u0623\u0628
   \u0628\u064A\u0633\u062A\u062E\u062F\u0645\u0647 \u0644\u0643\u0634\u0641 \xAB\u0635\u062F\u0645\u0629 \u0627\u0644\u0628\u0644\u0627\u063A\u0627\u062A \u0627\u0644\u0645\u062A\u0623\u062E\u0631\u0629\xBB: \u0644\u0648 \u0628\u0644\u0627\u063A \u0648\u0635\u0644 \u0645\u062A\u0623\u062E\u0631 \u0639\u0646 \u0637\u0627\u0628\u0639\u0647
   \u0623\u0643\u062A\u0631 \u0645\u0646 10 \u062B\u0648\u0627\u0646\u064A \u0645\u0639\u0646\u0627\u0647\u0627 \u0627\u0644\u0635\u0641\u062D\u0629 \u0643\u0627\u0646\u062A \u0645\u062C\u0645\u0651\u062F\u0629 (\u062E\u062F\u0639\u0629 \u0625\u064A\u0642\u0627\u0641 \u0627\u0644\u0640 debugger
   \u0639\u0634\u0627\u0646 \u064A\u0634\u0648\u0641 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0641\u064A \u0627\u0644\u0640 iframe \u0628\u0633) \u2192 \u0625\u0634\u0627\u0631\u0629 \u0623\u062F\u0648\u0627\u062A \u0645\u0637\u0648\u0651\u0631 */
var lastCur = 0;
function reportProgress(cur, dur){
  try{ if(window.parent && window.parent !== window) window.parent.postMessage({type:'mg_vp', videoId:CFG.videoId, cur:cur, dur:dur, tm:Date.now()}, '*'); }catch(e){}
}
function reportEnded(){ try{ if(window.parent && window.parent !== window) window.parent.postMessage({type:'mg_ended', videoId:CFG.videoId}, '*'); }catch(e){} }

/* ===== \u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u0641\u062D\u0635 + \u0645\u0646\u0639 \u0627\u0644\u062D\u0641\u0638 (\u0623\u062D\u062F\u062B \u0642\u0631\u0627\u0631 \u0644\u0644\u0645\u0633\u062A\u0631 2026-\u0645) =====
   \u2022 \u0643\u0644\u064A\u0643 \u064A\u0645\u064A\u0646 \u2192 "\u{1F6AB} \u0643\u0644\u064A\u0643 \u064A\u0645\u064A\u0646 \u0645\u0645\u0646\u0648\u0639"
   \u2022 (2026-\u0646) \u0632\u0631\u0627\u0631 C \u0628\u0642\u0649 \u062D\u0631 \u2014 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0645\u0645\u0646\u0648\u0639 \u062E\u0627\u0644\u0635 \u0648\u0645\u0641\u064A\u0634 \u0632\u0631\u0627\u0631 \u064A\u0641\u062A\u062D\u0647 \u0623\u0635\u0644\u064B\u0627
   \u2022 F12 + \u0643\u0644 \u0632\u0631\u0627\u0631 function \u0645\u0646 F1 \u0644\u0640 F12 **\u0641\u064A\u0647\u0645 F10 \u0635\u0631\u0627\u062D\u0629\u064B** (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631
     \u0627\u0644\u062D\u0631\u0641\u064A: "explicitly intercept and prevent the F10 key (event.key === 'F10')")
     + Ctrl+Shift+I/J/C/K + Ctrl+U/Ctrl+S + Ctrl+Shift+R/S
     \u2192 "\u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629" (\u0645\u0641\u0627\u062A\u064A\u062D \u0645\u062A\u0635\u0641\u062D \u0641\u0639\u0644\u064B\u0627 \u0648\u0628\u062A\u0646\u0645\u0633\u0643 \u0628\u062C\u062F)
   \u2022 \u0632\u0631\u0627\u0631 PrintScreen \u2192 \u0645\u062D\u0627\u0648\u0644\u0629 \u062A\u0641\u0631\u064A\u063A \u0627\u0644\u062D\u0627\u0641\u0638\u0629 + \u0631\u0633\u0627\u0644\u0629
   \u2022 \u0645\u0644\u0627\u062D\u0638\u0629 \u0635\u0627\u062F\u0642\u0629: \u0627\u062E\u062A\u0635\u0627\u0631\u0627\u062A \u0646\u0638\u0627\u0645 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0646\u0641\u0633\u0647\u0627 (Win+Shift+S/R \u0644\u0644\u0642\u0635) \u0641\u0648\u0642
     \u0635\u0644\u0627\u062D\u064A\u0629 \u0623\u064A \u0645\u062A\u0635\u0641\u062D \u2014 \u0644\u0643\u0646 \u0643\u0644 \u0627\u062E\u062A\u0635\u0627\u0631\u0627\u062A \u0627\u0644\u0645\u062A\u0635\u0641\u062D \u0648\u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0645\u0637\u0648\u0631 \u0645\u0642\u0641\u0648\u0644\u0629 \u0647\u0646\u0627. */
document.addEventListener('contextmenu', function(e){ e.preventDefault(); toast('\u{1F6AB} \u0643\u0644\u064A\u0643 \u064A\u0645\u064A\u0646 \u0645\u0645\u0646\u0648\u0639'); });
document.addEventListener('dragstart', function(e){ e.preventDefault(); });
document.addEventListener('selectstart', function(e){ if(e.target && e.target.id !== 'toast') e.preventDefault(); });
document.addEventListener('keydown', function(e){
  var k = (e.key || '').toLowerCase();
  /* \u0645\u0644\u0627\u062D\u0638\u0629 2026-\u0646: \u0632\u0631\u0627\u0631 C \u0645\u0628\u0642\u0627\u0634 \u0644\u064A\u0647 \u0623\u064A \u0648\u0638\u064A\u0641\u0629 \u2014 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0645\u0645\u0646\u0648\u0639 \u062E\u0627\u0644\u0635
     \u0648\u0645\u0641\u064A\u0634 \u0623\u064A \u0637\u0631\u064A\u0642\u0629 \u0644\u0641\u062A\u062D\u0647 (\u0632\u0631\u0627\u0631 C \u0643\u0627\u0646 \u0628\u064A\u0641\u062A\u062D\u0647 \u0632\u0645\u0627\u0646 \u0648\u0627\u062A\u0634\u0627\u0644 \u0628\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631).
     Ctrl+Shift+C \u0628\u062A\u0627\u0639\u0629 \u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0645\u0637\u0648\u0631 \u0628\u064A\u062A\u0645\u0633\u0643 \u0641\u064A \u0641\u062D\u0635 \u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0645\u0637\u0648\u0631 \u062A\u062D\u062A */
  var blocked = false;
  /* F10 \u0635\u0631\u0627\u062D\u0629\u064B \u0628\u0640 event.key \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A:
     "explicitly intercept and prevent the F10 key (event.key === 'F10')
     from triggering any browser default behavior" */
  if(e.key === 'F10'){ e.preventDefault(); e.stopPropagation(); toast('\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629'); return; }
  /* F12 + \u0643\u0644 \u0632\u0631\u0627\u0631 function \u0645\u0646 F1 \u0644\u0640 F12 \u2014 **\u0641\u064A\u0647\u0645 F10** (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A
     2026-\u0644: "explicitly block the F10 key") */
  if(k === 'f12' || /^f([1-9]|1[0-2])$/.test(k)) blocked = true;
  if((e.ctrlKey || e.metaKey) && e.shiftKey && (k === 'i' || k === 'j' || k === 'c' || k === 'k')) blocked = true;
  if((e.ctrlKey || e.metaKey) && (k === 'u' || k === 's')) blocked = true;
  if((e.metaKey || e.ctrlKey) && e.altKey && (k === 'i' || k === 'j' || k === 'c')) blocked = true;
  if(blocked){ e.preventDefault(); e.stopPropagation(); toast('\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629'); return; }
  /* Ctrl + Shift + R / S \u2014 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0639\u0646\u064A\u062F\u0629 + \u062D\u0641\u0638 \u0627\u0644\u0635\u0641\u062D\u0629/\u0623\u062F\u0627\u0629 \u0627\u0644\u0642\u0635 */
  if(e.ctrlKey && e.shiftKey && (k === 'r' || k === 's')){
    e.preventDefault(); e.stopPropagation(); toast('\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629'); return;
  }
  /* \u0632\u0631\u0627\u0631 PrintScreen \u2192 \u062A\u062D\u0630\u064A\u0631 + \u062A\u0641\u0631\u064A\u063A \u0627\u0644\u062D\u0627\u0641\u0638\u0629 */
  if(k === 'printscreen' || e.keyCode === 44){
    toast('\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629');
    try{ if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText('\u{1F512} \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0645\u062D\u0645\u064A').catch(function(){}); }catch(err){}
  }
});
/* (2026-\u0632) \u062F\u0631\u0639 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0633\u0648\u062F\u0627 \xAB\u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0645\u062D\u0645\u064A \u2014 \u0627\u0644\u0633\u0643\u0631\u064A\u0646 \u0634\u0648\u062A \u0648\u0627\u0644\u062A\u0633\u062C\u064A\u0644 \u0645\u0645\u0646\u0648\u0639\xBB
   \u0627\u062A\u0634\u0627\u0644 \u062E\u0627\u0644\u0635 \u0628\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u0635\u0631\u064A\u062D \u2014 \u0643\u0627\u0646 \u0628\u064A\u0637\u0644\u0639 \u0644\u0648\u062D\u062F\u0647 \u0623\u0648\u0644 \u0645\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0641\u062A\u062D \u0648
   \u0643\u0644 \u062F\u0648\u0633\u0629 \u0625\u064A\u0642\u0627\u0641/\u062A\u0634\u063A\u064A\u0644 (\u0641\u0642\u062F\u0627\u0646 \u0641\u0648\u0643\u0633 \u0639\u0627\u062F\u064A \u0644\u0644\u0625\u0637\u0627\u0631) \u0648\u0627\u0644\u0645\u0633\u062A\u0631 \u0642\u0627\u0644 \u062D\u0631\u0641\u064A\u064B\u0627:
   "\u0644\u0627 \u0623\u0646\u0627 \u0639\u0627\u0648\u0632\u0643 \u0645\u0627 \u062A\u062C\u0628\u0647\u0627\u0644\u064A\u0634 \u062E\u0627\u0644\u0635". \u0645\u0641\u064A\u0634 \u0623\u064A \u0634\u0627\u0634\u0629 \u0641\u0648\u0642 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0648\u0644\u0627 \u0623\u064A
   \u0625\u064A\u0642\u0627\u0641 \u062A\u0644\u0642\u0627\u0626\u064A \u062E\u0627\u0644\u0635. \u0627\u0644\u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u062F\u0644\u0648\u0642\u062A\u064A: \u0645\u0646\u0639 \u0627\u0644\u0627\u062E\u062A\u0635\u0627\u0631\u0627\u062A \u0648\u0627\u0644\u0643\u0644\u064A\u0643
   \u064A\u0645\u064A\u0646 + \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0628\u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 \u0648\u0631\u0642\u0645\u0647 \u0641\u064A \u0643\u0644 \u0625\u0637\u0627\u0631. */
/* (2026-\u063211 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631): \u062F\u0631\u0639 \xAB\u0648\u0636\u0639 \u0627\u0644\u0641\u062D\u0635 \u0645\u0634 \u0645\u0633\u0645\u0648\u062D \u0647\u0646\u0627\xBB \u0627\u062A\u0634\u0627\u0644 \u062E\u0627\u0644\u0635.
   \u0627\u0644\u0643\u0634\u0641 \u0627\u0644\u0642\u062F\u064A\u0645 \u0643\u0627\u0646 \u0628\u064A\u0642\u064A\u0633 \u0641\u0631\u0642 \u0645\u0642\u0627\u0633 \u0646\u0627\u0641\u0630\u0629 \u0627\u0644\u0645\u062A\u0635\u0641\u062D (outer - inner) \u0648\u062F\u0647
   \u0628\u064A\u0639\u0645\u0644 \u0625\u0646\u0630\u0627\u0631\u0627\u062A \u0643\u0627\u0630\u0628\u0629 \u0643\u062A\u064A\u0631: \u0632\u0648\u0648\u0645 \u0627\u0644\u0645\u062A\u0635\u0641\u062D 125%/150% (\u0634\u0627\u064A\u0639 \u0639\u0644\u0649 \u0627\u0644\u0644\u0627\u0628\u062A\u0648\u0628\u0627\u062A)\u060C
   \u0633\u0627\u064A\u062F\u0628\u0627\u0631 \u0627\u0644\u0645\u062A\u0635\u0641\u062D \u0641\u064A \u0625\u064A\u062F\u062C/\u0623\u0648\u0628\u0631\u0627/\u0641\u0627\u064A\u0631\u0641\u0648\u0643\u0633\u060C \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u0646\u0632\u064A\u0644\u0627\u062A\u060C \u0648\u0625\u0646\u0641\u0648\u0628\u0627\u0631\u0627\u062A
   \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u2014 \u0641\u0637\u0644\u0627\u0628 \u0623\u0628\u0631\u064A\u0627\u0621 \u0643\u0627\u0646\u0648\u0627 \u0628\u064A\u0644\u0642\u0648\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0648\u0627\u0642\u0641 \u0628\u0631\u0633\u0627\u0644\u0629 \xAB\u0627\u0642\u0641\u0644 \u0623\u062F\u0648\u0627\u062A
   \u0627\u0644\u0645\u0637\u0648\u0651\u0631\xBB \u0645\u0639 \u0625\u0646\u0647\u0645 \u0645\u0627\u0641\u062A\u062D\u0648\u0634 \u0623\u064A \u0623\u062F\u0648\u0627\u062A. \u0627\u0644\u062D\u0645\u0627\u064A\u0627\u062A \u0627\u0644\u0644\u064A \u0645\u0641\u064A\u0647\u0627\u0634 \u0625\u0646\u0630\u0627\u0631\u0627\u062A \u0643\u0627\u0630\u0628\u0629
   \u0641\u0627\u0636\u0644\u0629 \u0632\u064A \u0645\u0627 \u0647\u064A: \u0645\u0646\u0639 \u0627\u062E\u062A\u0635\u0627\u0631\u0627\u062A \u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0645\u0637\u0648\u0651\u0631 + \u0645\u0646\u0639 \u0627\u0644\u0643\u0644\u064A\u0643 \u064A\u0645\u064A\u0646 + \u0645\u0646\u0639
   \u0627\u0644\u062D\u0641\u0638 + \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0628\u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 \u0648\u0631\u0642\u0645\u0647 \u0641\u064A \u0643\u0644 \u0625\u0637\u0627\u0631. */

/* ===== \u0645\u0634\u063A\u0651\u0644 \u064A\u0648\u062A\u064A\u0648\u0628 (\u063221 \u2014 \xAB\u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u062A\u0627\u0639 \u064A\u0648\u062A\u064A\u0648\u0628 \u0647\u0648 \u0647\u0648\xBB): \u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u064A\u0648\u062A\u064A\u0648\u0628
   \u0627\u0644\u0623\u0635\u0644\u064A\u0629 controls=1 \u2014 \u0642\u0627\u064A\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u2699 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 (360p\u21921080p) \u0634\u063A\u0627\u0644\u0629 \u0628\u062C\u062F\u060C
   \u0648\u0639\u0644\u0627\u0645\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \xABWatch on YouTube\xBB \u0648\u0639\u0644\u0627\u0645\u0629 \u0627\u0633\u0645 \u0627\u0644\u0642\u0646\u0627\u0629/\u0627\u0644\u0639\u0646\u0648\u0627\u0646 **\u0645\u064A\u062A\u064A\u0646**
   (\u0628\u0644\u0648\u0643\u0627\u062A \u0634\u0641\u0627\u0641\u0629 \u0641\u0648\u0642\u0647\u0645 \u2014 \u0645\u0633\u062A\u062D\u064A\u0644 \u062D\u062F \u064A\u062F\u0648\u0633 \u0639\u0644\u064A\u0647\u0645). \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0632\u0631\u0627\u0631\u0646\u0627 (fs:0)
   \u0639\u0634\u0627\u0646 \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u062A\u0641\u0636\u0644 \u0638\u0627\u0647\u0631\u0629. \u0627\u0644\u0640 ID \u0628\u064A\u062A\u0641\u0643 \u0641\u064A \u0627\u0644\u0630\u0627\u0643\u0631\u0629 \u0628\u0633 \u0632\u064A \u0645\u0627 \u0647\u0648 ===== */
var playerApi = null;
/* ===== \u0631\u0633\u0627\u0626\u0644 \u0627\u0644\u062E\u0637\u0623 + \u0625\u0639\u0627\u062F\u0629 \u0628\u0646\u0627\u0621 \u0627\u0644\u0645\u0634\u063A\u0644 (2026-\u062D \u2014 \u0639\u0644\u0627\u062C "\u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u064A\u062A\u062C\u0647\u0632 \u0648\u0645\u0634 \u0628\u064A\u0634\u062A\u063A\u0644") =====
   \u064A\u0648\u062A\u064A\u0648\u0628 \u0633\u0627\u0639\u0627\u062A \u0628\u064A\u0631\u0641\u0636 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u062E\u0627\u0644\u0635 (\u062E\u0637\u0623 auth/153 \u2014 \u062D\u0645\u0627\u064A\u0629 \u0636\u062F \u0627\u0644\u0628\u0648\u062A\u0627\u062A \u0639\u0644\u0649 \u0634\u0628\u0643\u0627\u062A
   \u0645\u0639\u064A\u0646\u0629\u060C \u0623\u0648 \u0641\u064A\u062F\u064A\u0648 \u0627\u062A\u062D\u0638\u0631 \u062A\u0636\u0645\u064A\u0646\u0647\u060C \u0623\u0648 \u0641\u064A\u062F\u064A\u0648 \u0627\u062A\u0645\u0633\u062D). \u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0642\u062F\u064A\u0645 \u0643\u0627\u0646 \u064A\u0641\u0634\u0644
   **\u0628\u0635\u0645\u062A** \u2014 \u0627\u0644\u0637\u0627\u0644\u0628 \u0628\u064A\u0636\u063A\u0637 \u0648\u064A\u0644\u0642\u064A "\u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u064A\u062A\u062C\u0647\u0632" \u0648\u0645\u0641\u064A\u0634 \u0623\u064A \u0631\u0633\u0627\u0644\u0629 \u0623\u0648 \u062D\u0644.
   \u062F\u0644\u0648\u0642\u062A\u064A:
   \u2022 onError \u0628\u064A\u0638\u0647\u0631 \u0633\u0628\u0628 \u0648\u0627\u0636\u062D \u0628\u0627\u0644\u0639\u0631\u0628\u064A \u0641\u0648\u0631\u064B\u0627 (\u062D\u0638\u0631 \u062A\u0636\u0645\u064A\u0646 / \u0641\u064A\u062F\u064A\u0648 \u0627\u062A\u0645\u0633\u062D / \u0634\u0628\u0643\u0629)
   \u2022 \u0644\u0648 \u064A\u0648\u062A\u064A\u0648\u0628 \u0631\u0641\u0636 \u0639\u0644\u0649 www \u2192 \u0628\u0646\u062C\u0631\u0628 \u0623\u0648\u062A\u0648\u0645\u0627\u062A\u064A\u0643 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 youtube-nocookie.com
   \u2022 \u0632\u0631\u0627\u0631 "\u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A" + \u0646\u0635\u064A\u062D\u0629 \u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0634\u0628\u0643\u0629 \u2014 \u0645\u0641\u064A\u0634 \u0634\u0627\u0634\u0629 \u0645\u064A\u0651\u062A \u0645\u0646 \u063A\u064A\u0631 \u0643\u0644\u0627\u0645 */
var ytHostKind = 'www';   /* 'www' | 'nocookie' */
var rebuildTries = 0;     /* \u0639\u062F\u0627\u062F \u0625\u0639\u0627\u062F\u0629 \u0628\u0646\u0627\u0621 \u0627\u0644\u0645\u0634\u063A\u0644 */
var lastErrCode = '';
var tickStarted = false;  /* \u0645\u0624\u0642\u062A \u0627\u0644\u062A\u0642\u062F\u0645 \u064A\u062A\u0633\u062C\u0644 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 \u0628\u0633 \u062D\u062A\u0649 \u0645\u0639 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0628\u0646\u0627\u0621 */
/* ===== (2026-\u06352 \u2014 \u0639\u0644\u0627\u062C \u062E\u0637\u0623 153 \u0639\u0644\u0649 \u0627\u0644\u0622\u064A\u0641\u0648\u0646) =====
   \u0627\u0644\u0645\u0633\u062A\u0631 \u0623\u0628\u0644\u063A: \u0639\u0644\u0649 \u0627\u0644\u0622\u064A\u0641\u0648\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0628\u064A\u0642\u0648\u0644 "\u062D\u062F\u062B \u062E\u0637\u0623 153" \u0648\u0628\u064A\u0631\u0634\u062D \u0627\u0644\u0630\u0647\u0627\u0628
   \u0644\u0644\u064A\u0648\u062A\u064A\u0648\u0628 \u0648\u0627\u0644\u0637\u0627\u0644\u0628 \u064A\u0642\u062F\u0631 \u064A\u0634\u0648\u0641 \u0645\u0646 \u0647\u0646\u0627\u0643. \u0627\u0644\u062A\u0634\u062E\u064A\u0635:
   1) \u064A\u0648\u062A\u064A\u0648\u0628 \u0633\u0627\u0639\u0627\u062A \u0628\u064A\u0642\u062A\u0644 \u0627\u0644\u0645\u0634\u063A\u0644 \u0645\u0646 \u062C\u0648\u0647 \u0645\u0646 \u063A\u064A\u0631 onError \u062E\u0627\u0644\u0635 \u2014 \u0628\u064A\u0631\u0633\u0645 \u0643\u0627\u0631\u062A\u0647
      \u0627\u0644\u062F\u0627\u062E\u0644\u064A\u0629 (\u062D\u062F\u062B \u062E\u0637\u0623 153 + \u0632\u0631\u0627\u0631 \u0627\u0644\u0630\u0647\u0627\u0628 \u0644\u0644\u064A\u0648\u062A\u064A\u0648\u0628) \u0639\u0644\u0649 \u0627\u0644\u0640 iframe\u060C
      \u0648\u0645\u0639 \u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u0623\u0635\u0644\u064A\u0647 (\u063221) \u0627\u0644\u0632\u0631\u0627\u0631 \u062F\u0647 **\u0645\u062A\u0627\u062D \u0644\u0644\u062F\u0648\u0633 \u0645\u0628\u0627\u0634\u0631\u0629** \u2014 \u062A\u0633\u0631\u064A\u0628 \u0644\u0644\u0642\u0646\u0627\u0629
   2) \u062E\u062F\u0639\u0629 \u0633\u0643\u0627\u0644\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 (ytQWrap + scale) \u0628\u062A\u0644\u062E\u0628\u0637 \u0645\u0634\u063A\u0644 \u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u0639\u0644\u0649 iOS
      \u0648\u0643\u0645\u0627\u0646 \u0645\u0642\u0627\u0633 \u0627\u0644\u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0628\u064A\u0628\u0642\u0649 \u0635\u063A\u064A\u0631 \u0645\u0634 \u0637\u0628\u064A\u0639\u064A
   \u0627\u0644\u0639\u0644\u0627\u062C: \u0625\u062E\u0641\u0627\u0621 \u0633\u0637\u062D \u064A\u0648\u062A\u064A\u0648\u0628 \u0641\u0648\u0631\u064B\u0627 \u0645\u0639 \u0623\u064A \u062E\u0637\u0623 + \u062D\u0627\u0631\u0633 \u0627\u0644\u0645\u0648\u062A \u0627\u0644\u0645\u0641\u0627\u062C\u0626 (\u0643\u0634\u0641 153
   \u0627\u0644\u0635\u0627\u0645\u062A) + \u0639\u0644\u0649 iOS \u0645\u0634\u063A\u0644 \u0628\u0645\u0642\u0627\u0633\u0647 \u0627\u0644\u062D\u0642\u064A\u0642\u064A \u0645\u0646 \u063A\u064A\u0631 scale */
var IS_IOS = /iP(hone|od|ad)/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function hideYtSurface(){
  /* \u0625\u062E\u0641\u0627\u0621 \u0633\u0637\u062D \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u0627\u0644\u0643\u0627\u0645\u0644 \u2014 \u0643\u0627\u0631\u062A \u062E\u0637\u0623 \u064A\u0648\u062A\u064A\u0648\u0628 (\u0632\u0631\u0627\u0631 \u0627\u0644\u0630\u0647\u0627\u0628 \u0644\u0644\u064A\u0648\u062A\u064A\u0648\u0628)
     \u0639\u0645\u0631\u0647 \u0645\u0627 \u064A\u0628\u0627\u0646 \u0648\u0644\u0627 \u062D\u062F \u064A\u0642\u062F\u0631 \u064A\u062F\u0648\u0633 \u0639\u0644\u064A\u0647 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u0635\u0631\u064A\u062D */
  try{ var qw = document.getElementById('ytQWrap'); if(qw) qw.style.display = 'none'; }catch(e){}
  try{ var h = document.getElementById('ytHost'); if(h) h.style.display = 'none'; }catch(e){}
  try{ var pl = document.getElementById('ytPlain'); if(pl) pl.style.display = 'none'; }catch(e){}
}
function showYtSurface(){
  try{ var qw = document.getElementById('ytQWrap'); if(qw) qw.style.display = ''; }catch(e){}
  try{ var h = document.getElementById('ytHost'); if(h) h.style.display = ''; }catch(e){}
  try{ var pl = document.getElementById('ytPlain'); if(pl) pl.style.display = ''; }catch(e){}
}
function msgForYtError(code){
  var c = String(code || '');
  if(c === '101' || c === '150') return '\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0631\u0641\u0648\u0636 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0647\u0646\u0627 \u2014 \u064A\u0627 \u0625\u0645\u0627 \u0635\u0627\u062D\u0628 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0642\u0641\u0644 \u0627\u0644\u062A\u0636\u0645\u064A\u0646\u060C \u064A\u0627 \u0625\u0645\u0627 \u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u0631\u0641\u0636 \u0639\u0644\u0649 \u0627\u0644\u0634\u0628\u0643\u0629 \u062F\u064A. \u063A\u064A\u0651\u0631 \u0627\u0644\u0634\u0628\u0643\u0629 (\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644 \u0628\u062F\u0644 \u0627\u0644\u0648\u0627\u064A \u0641\u0627\u064A) \u0648\u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A \u2014 \u0648\u0644\u0648 \u062A\u0643\u0631\u0631\u062A \u0628\u0644\u063A \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u0649';
  if(c === '100') return '\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u062F\u0647 \u0627\u062A\u0645\u0633\u062D \u0645\u0646 \u064A\u0648\u062A\u064A\u0648\u0628 \u0623\u0648 \u0628\u0642\u0649 \u062E\u0627\u0635 \u2014 \u0628\u0644\u063A \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u0649';
  if(c === '2') return '\u0641\u064A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u0639\u0631\u064A\u0641 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0646\u0641\u0633\u0647 \u2014 \u0628\u0644\u063A \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u0649';
  if(c === '5' || c === 'auth') return '\u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u0631\u0641\u0636 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0639\u0644\u0649 \u0627\u0644\u0634\u0628\u0643\u0629 \u062F\u064A \u062D\u0627\u0644\u064A\u064B\u0627 \u2014 \u063A\u064A\u0651\u0631 \u0627\u0644\u0634\u0628\u0643\u0629 (\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644 \u0628\u062F\u0644 \u0627\u0644\u0648\u0627\u064A \u0641\u0627\u064A \u0623\u0648 \u0627\u0644\u0639\u0643\u0633) \u0648\u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A';
  return '\u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u0631\u0641\u0636 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u062F\u0644\u0648\u0642\u062A\u064A (\u0643\u0648\u062F ' + c + ') \u2014 \u063A\u064A\u0651\u0631 \u0627\u0644\u0634\u0628\u0643\u0629 \u0648\u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A\u060C \u0648\u0644\u0648 \u062A\u0643\u0631\u0631\u062A \u0628\u0644\u063A \u0627\u0644\u0625\u062F\u0627\u0631\u0629';
}
function showPlayError(msg){
  var so = document.getElementById('startOv');
  if(!so) return;
  /* (2026-\u06352) \u0623\u064A \u062E\u0637\u0623 \u2192 \u0633\u0637\u062D \u064A\u0648\u062A\u064A\u0648\u0628 \u064A\u062E\u062A\u0641\u064A \u0641\u0648\u0631\u064B\u0627 (\u0643\u0627\u0631\u062A 153 \u0648\u0632\u0631\u0627\u0631 \u0627\u0644\u0630\u0647\u0627\u0628
     \u0644\u0644\u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u062E\u0635\u0647\u0645\u0634 \u064A\u0628\u0627\u0646\u0648\u0627 \u0648\u0644\u0627 \u064A\u062F\u0648\u0633 \u0639\u0644\u064A\u0647\u0645 \u062D\u062F) */
  hideYtSurface();
  so.style.display = 'flex';
  var old = document.getElementById('peBox');
  if(old && old.parentNode) old.parentNode.removeChild(old);
  var box = document.createElement('div');
  box.id = 'peBox';
  box.style.cssText = 'position:relative;z-index:6;background:rgba(127,29,29,.82);border:1px solid rgba(252,165,165,.45);border-radius:14px;padding:14px 18px;max-width:86%;direction:rtl;text-align:center;box-shadow:0 10px 34px rgba(0,0,0,.5)';
  box.innerHTML = '<p style="margin:0 0 10px;color:#fff;font-size:13.5px;font-weight:800;line-height:1.95">' + esc(msg) + '</p>' +
    '<button id="peRetry" type="button" style="background:#fff;color:#18181b;border:0;border-radius:10px;padding:9px 22px;font-weight:800;font-size:13.5px;cursor:pointer;font-family:system-ui,sans-serif">\u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A \u21BB</button>' +
    '<p style="margin:9px 0 0;color:rgba(255,255,255,.78);font-size:11px;line-height:1.8">\u0644\u0648 \u0638\u0647\u0631\u062A \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u062F\u064A \u062A\u0627\u0646\u064A \u2014 \u063A\u064A\u0651\u0631 \u0627\u0644\u0634\u0628\u0643\u0629 \u0623\u0648 \u0628\u0644\u063A \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u0649</p>';
  so.appendChild(box);
  var rb = document.getElementById('peRetry');
  if(rb) rb.addEventListener('click', function(e){ e.stopPropagation(); try{ if(box.parentNode) box.parentNode.removeChild(box); }catch(ex){} retryPlayback(); });
}
function retryPlayback(){
  /* \u0623\u0648\u0644 \u0625\u0639\u0627\u062F\u0629 \u2192 \u0646\u0641\u0633 \u0627\u0644\u0645\u0636\u064A\u0641 \u0628\u0645\u0634\u063A\u0644 \u0646\u0638\u064A\u0641. \u0628\u0639\u062F\u0647\u0627 \u2192 nocookie. \u0648\u0623\u064A \u0641\u0634\u0644 \u2192 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0636\u0645\u0648\u0646 */
  rebuildThenPlay(rebuildTries === 0 ? 'www' : 'nocookie');
  scheduleFallbackIfStuck();
}
function rebuildThenPlay(kind){
  if(rebuildTries >= 2){
    /* (2026-\u0637) \u0645\u0641\u064A\u0634 \u0634\u0627\u0634\u0629 \u0645\u064A\u0651\u062A \u062E\u0644\u0627\u0635 \u2014 \u0644\u0648 \u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u0631\u0641\u0636 \u0639\u0644\u0649 \u0643\u0644 \u0627\u0644\u0645\u0636\u064A\u0641\u064A\u0646
       \u2192 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0636\u0645\u0648\u0646 (\u0645\u0634\u063A\u0644 \u0645\u0628\u0627\u0634\u0631) \u0648\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0634\u062A\u063A\u0644 */
    activateFallback('rebuild-limit');
    return;
  }
  rebuildTries++;
  prevTickState = -1; /* (2026-\u06352) \u0645\u0634\u063A\u0644 \u062C\u062F\u064A\u062F \u2014 \u062D\u0627\u0644\u0629 \u0627\u0644\u062D\u0627\u0631\u0633 \u062A\u062A\u0635\u0631\u0651\u0641 */
  ytHostKind = (kind === 'nocookie') ? 'nocookie' : 'www';
  try{ if(playerApi && playerApi.destroy) playerApi.destroy(); }catch(e){}
  playerApi = null;
  if(wdTimer){ clearInterval(wdTimer); wdTimer = null; }
  /* (\u063220) \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0628\u0646\u0627\u0621 \u0628\u0646\u0641\u0633 \u063A\u0644\u0627\u0641 \u0633\u0643\u0627\u0644\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 \u2014 \u063A\u064A\u0631 \u0643\u062F\u0647 \u0627\u0644\u0631\u064A\u062A\u0631\u0627\u064A \u0628\u064A\u0631\u062C\u0639
     \u0628\u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0637\u0628\u064A\u0639\u064A \u0627\u0644\u0635\u063A\u064A\u0631 \u0648\u0642\u0627\u064A\u0645\u0629 \u2699 \u0628\u062A\u0642\u0641\u0644 \u0639\u0644\u0649 360 \u062A\u0627\u0646\u064A */
  var oldQ = document.getElementById('ytQWrap');
  if(oldQ && oldQ.parentNode) oldQ.parentNode.removeChild(oldQ);
  var old = document.getElementById('ytHost');
  if(old && old.parentNode) old.parentNode.removeChild(old);
  var crop = document.getElementById('ytCrop');
  var host = document.createElement('div');
  host.id = 'ytHost';
  host.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;background:#000';
  /* (2026-\u06352) \u0639\u0644\u0649 \u0627\u0644\u0622\u064A\u0641\u0648\u0646: \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0628\u0646\u0627\u0621 \u0645\u0646 \u063A\u064A\u0631 \u063A\u0644\u0627\u0641 \u0633\u0643\u0627\u0644\u0631 \u2014 \u0645\u0642\u0627\u0633 \u062D\u0642\u064A\u0642\u064A */
  if(IS_IOS){
    if(crop) crop.appendChild(host); else wrap.appendChild(host);
  } else {
    var rq = document.createElement('div');
    rq.id = 'ytQWrap';
    rq.style.cssText = 'position:absolute;top:50%;left:50%;background:#000;transform:translate(-50%,-50%) scale(var(--mgYtS,1));transform-origin:center center';
    rq.appendChild(host);
    if(crop) crop.appendChild(rq); else wrap.appendChild(rq);
  }
  showYtSurface();
  layoutWrap();
  pendingStart = true;
  try{ buildPlayer(); }catch(e){ showPlayError(msgForYtError(lastErrCode || 'auth')); }
}
/* ===== \u0645\u0631\u0627\u0642\u0628 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u2014 \u0639\u0644\u0627\u062C "\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0634 \u0628\u064A\u0641\u062A\u062D" =====
   \u0623\u0648\u0644 \u0623\u0645\u0631 playVideo() \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644 \u0645\u0645\u0643\u0646 \u064A\u062A\u0635\u0641\u0631 \u0645\u0646 \u0627\u0644\u0645\u062A\u0635\u0641\u062D. \u0628\u0646\u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0643\u0644
   700ms \u0628\u062A\u062F\u0631\u062C \u0642\u0648\u064A: playVideo \u2192 playVideo \u2192 loadVideoById (\u0636\u0631\u0628\u0629 \u0642\u0648\u064A\u0629 \u0628\u062A\u0642\u0641\u0644
   \u0627\u0644\u0645\u0634\u0643\u0644\u0629 \u0646\u0647\u0627\u0626\u064A\u064B\u0627) \u2192 playVideo \u2192 \u062A\u0634\u063A\u064A\u0644 \u0635\u0627\u0645\u062A (\u0645\u0633\u0645\u0648\u062D \u062F\u0627\u064A\u0645\u064B\u0627) + \u0632\u0631\u0627\u0631 \u062A\u0641\u0639\u064A\u0644 \u0635\u0648\u062A.
   \u0648\u0645\u0646\u0639 \u0627\u0644\u0646\u0642\u0631 \u0627\u0644\u0645\u0632\u062F\u0648\u062C: \u0628\u0639\u0636 \u0627\u0644\u0645\u062A\u0635\u0641\u062D\u0627\u062A \u0628\u062A\u0628\u0639\u062A touchend+click \u0645\u0639 \u0628\u0639\u0636.
   + \u0644\u0648 \u0627\u0644\u0637\u0627\u0644\u0628 \u062F\u0633 \u0642\u0628\u0644 \u0645\u0627 \u0627\u0644\u0640 API \u064A\u062C\u0647\u0632 \u2192 \u0627\u0644\u0637\u0644\u0628 \u0628\u064A\u062A\u0633\u062C\u0644 \u0648\u0628\u064A\u062A\u0646\u0641\u0630 \u0623\u0648\u0644 \u0645\u0627 \u064A\u062C\u0647\u0632. */
var wdTimer = null, muteFallback = false, lastTap = 0;
var pendingStart = false, pendingResume = 0, ytIdCached = '';
/* ===== (2026-\u0637) \u062A\u062D\u0645\u064A\u0644 API \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u0644\u0627 \u0627\u0633\u062A\u0633\u0644\u0627\u0645 + \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0636\u0645\u0648\u0646 =====
   \u0627\u0644\u0645\u0634\u0643\u0644\u0629 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0627\u0644\u0644\u064A \u0643\u0627\u0646\u062A \u0628\u062A\u0642\u0641\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u062E\u0627\u0644\u0635: \u0633\u0643\u0631\u064A\u0628\u062A \u064A\u0648\u062A\u064A\u0648\u0628 \u0644\u0648 \u0627\u062A\u0623\u062E\u0631
   \u0623\u0648 \u0641\u0634\u0644 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629\u060C \u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u064A\u0641\u0636\u0644 "\u0628\u064A\u062A\u062C\u0647\u0632" \u0644\u0644\u0623\u0628\u062F \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0631\u0633\u0627\u0644\u0629 \u0623\u0648 \u062D\u0644.
   \u0627\u0644\u062D\u0644 \u0645\u0646 \u0645\u0631\u062D\u0644\u062A\u064A\u0646:
   1) \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u062A\u062D\u0645\u064A\u0644 \u0645\u062A\u062C\u062F\u062F\u0629 \u0643\u0644 3 \u062B\u0648\u0627\u0646\u064A (\u0628\u0627\u0644\u062A\u0628\u062F\u064A\u0644 \u0628\u064A\u0646 \u0627\u0644\u0645\u0636\u064A\u0641\u064A\u0646 + \u0643\u0633\u0631 \u0627\u0644\u0643\u0627\u0634)
   2) \u0644\u0648 \u0627\u0644\u0637\u0627\u0644\u0628 \u062F\u0633 \u0648\u0627\u0644\u0645\u0634\u063A\u0644 \u0645\u0627\u062C\u0627\u0634 \u0641\u064A 6 \u062B\u0648\u0627\u0646\u064A \u2192 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0636\u0645\u0648\u0646:
      \u0645\u0634\u063A\u0644 \u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u0628\u0627\u0634\u0631 (embed) \u0628\u0646\u0641\u0633 \u0627\u0644\u062D\u0645\u0627\u064A\u0627\u062A (\u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0648\u0627\u0644\u062F\u0631\u0648\u0639 \u0641\u0648\u0642\u0647
      \u0648\u0643\u0644\u0647\u0627 pointer-events:none) \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0634\u062A\u063A\u0644 \u0639\u0644\u0649 \u0623\u064A \u062D\u0627\u0644 \u0645\u0647\u0645\u0627 \u062D\u0635\u0644 */
var apiTimer = null, apiTries = 0, apiSrcIdx = 0, apiScriptPending = false;
var playerBuilt = false, fallbackActive = false, fallbackTimer = null;
var API_HOSTS = ['https://www.youtube.com/iframe_api', 'https://www.youtube-nocookie.com/iframe_api'];
function apiReadyNow(){
  if(playerBuilt || playerApi) return;
  try{
    buildPlayer();
    playerBuilt = true;
    try{ if(apiTimer){ clearInterval(apiTimer); apiTimer = null; } }catch(e2){}
  }catch(e){ try{ showPlayError('\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u062A\u062C\u0647\u064A\u0632 \u0645\u0634\u063A\u0644 \u064A\u0648\u062A\u064A\u0648\u0628 \u2014 \u062F\u0648\u0633 \u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A'); }catch(e2){} }
}
function injectApi(bust){
  try{
    if(window.YT && window.YT.Player){ apiReadyNow(); return; }
    apiScriptPending = true;
    var s = document.createElement('script');
    s.src = API_HOSTS[apiSrcIdx % API_HOSTS.length] + (bust ? ('?r=' + Date.now()) : '');
    apiSrcIdx++;
    s.onload = function(){ apiScriptPending = false; if(window.YT && window.YT.Player) apiReadyNow(); };
    s.onerror = function(){ apiScriptPending = false; };
    document.head.appendChild(s);
  }catch(e){ apiScriptPending = false; }
}
function activateFallback(reason){
  if(fallbackActive) return;
  if(CFG.kind !== 'youtube'){ showPlayError('\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A'); return; }
  fallbackActive = true;
  wmOn();
  try{ if(apiTimer){ clearInterval(apiTimer); apiTimer = null; } }catch(e){}
  try{ if(wdTimer){ clearInterval(wdTimer); wdTimer = null; } }catch(e){}
  try{ if(fallbackTimer){ clearTimeout(fallbackTimer); fallbackTimer = null; } }catch(e){}
  var ytId = ytIdCached || deobfuscate(CFG.blob, CFG.key);
  if(!ytId){
    fallbackActive = false;
    showPlayError('\u0645\u0634 \u0642\u0627\u062F\u0631\u064A\u0646 \u0646\u0648\u0635\u0644 \u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0648\u062A\u064A\u0648\u0628 \u062F\u0644\u0648\u0642\u062A\u064A \u2014 \u0627\u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0646\u062A \u0648\u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A\u060C \u0648\u0644\u0648 \u062A\u0643\u0631\u0631\u062A \u0628\u0644\u063A \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u0649');
    return;
  }
  /* \u0634\u064A\u0644 \u0637\u0628\u0642\u0627\u062A \u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0623\u0635\u0644\u064A \u0628\u0633 \u2014 \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u062D\u0643\u0645 \u0628\u062A\u0627\u0639\u0646\u0627 (mgBar) \u0648\u0637\u0628\u0642\u0629 \u0627\u0644\u0646\u0642\u0631
     (tapLayer) \u0628\u064A\u0641\u0636\u0644\u0648\u0627 \u0634\u063A\u0627\u0644\u064A\u0646: \u0623\u0632\u0631\u0627\u0631 \u0627\u0644\u0634\u0631\u064A\u0637 \u0628\u062A\u062A\u062D\u0648\u0644 postMessage \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627
     \u0644\u0645\u0627 fallbackActive \u064A\u0628\u0642\u0649 true (\u0627\u0644\u0623\u0648\u0627\u0645\u0631 \u0646\u0641\u0633\u0647\u0627: \u062A\u0634\u063A\u064A\u0644/\u0625\u064A\u0642\u0627\u0641/\u0643\u062A\u0645) */
  var killIds = ['ytHost','ytQWrap','ytCrop','startOv','centerOv','endOv','ytCtrl','peBox','unmuteBtn','mgYtScaler'];
  for(var i=0;i<killIds.length;i++){ try{ var el = document.getElementById(killIds[i]); if(el && el.parentNode) el.parentNode.removeChild(el); }catch(e){} }
  /* (2026-\u0643) \u0646\u0645\u0633\u062D \u0645\u0631\u062C\u0639 \u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0642\u062F\u064A\u0645 \u2014 \u0645\u0646 \u063A\u064A\u0631 \u0643\u062F\u0647 \u0627\u0644\u062A\u0627\u064A\u0645\u0631 \u0628\u064A\u0641\u0636\u0644 \u064A\u0646\u0627\u062F\u064A \u0639\u0644\u0649
     \u0645\u0634\u063A\u0644 \u0627\u062A\u0634\u0627\u0644 \u0645\u0646 \u0627\u0644\u0640 DOM \u0648\u064A\u0639\u0645\u0651\u064A \u0627\u0644\u0643\u0648\u0646\u0633\u0648\u0644 \u0628\u062A\u062D\u0630\u064A\u0631\u0627\u062A \u0639\u0644\u0649 \u0627\u0644\u0641\u0627\u0636\u064A */
  playerApi = null;
  var startS = Math.max(0, Math.floor(Number(CFG.resume) || 0));
  if(pendingResume > 5) startS = Math.max(startS, Math.floor(pendingResume));
  var f = document.getElementById('ytPlain');
  if(!f){
    /* (\u063221) \u0645\u0642\u0627\u0633 \u0637\u0628\u064A\u0639\u064A 100% \u2014 \u0627\u0644\u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0644\u0627\u0632\u0645 \u062A\u0628\u0627\u0646 \u0628\u0645\u0642\u0627\u0633\u0647\u0627 \u0627\u0644\u062D\u0642\u064A\u0642\u064A
       (\u063220) \u0627\u0644\u0645\u0642\u0627\u0633 \u0627\u0644\u0641\u0639\u0644\u064A \u0628\u064A\u0643\u062A\u0628\u0647 mgYtFit px (\u0623\u0642\u0644 \u062D\u0627\u062C\u0629 1280\xD7720) \u0648\u0627\u0644\u0640 CSS
       \u0628\u064A\u0643\u0648\u0651\u0645\u0647 \u0628\u0640 scale \u2014 \u0641\u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0643\u0645\u0627\u0646 \u0628\u064A\u0627\u062E\u062F \u0627\u0644\u062C\u0648\u062F\u0627\u062A \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 */
    f = document.createElement('iframe');
    f.id = 'ytPlain';
    f.setAttribute('allow','autoplay; fullscreen; encrypted-media; picture-in-picture');
    f.setAttribute('allowfullscreen','');
    /* (2026-\u06352) \u0639\u0644\u0649 \u0627\u0644\u0622\u064A\u0641\u0648\u0646: \u0645\u0642\u0627\u0633 \u062D\u0642\u064A\u0642\u064A \u0645\u0646 \u063A\u064A\u0631 scale \u2014 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0647\u0648 \u0627\u0644\u0623\u0647\u0645
       \u0648\u0627\u0644\u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u062A\u0628\u0627\u0646 \u0628\u0645\u0642\u0627\u0633\u0647\u0627 \u0627\u0644\u0637\u0628\u064A\u0639\u064A */
    if(IS_IOS){
      f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#000';
    } else {
      f.style.cssText = 'position:absolute;top:50%;left:50%;border:0;background:#000;transform:translate(-50%,-50%) scale(var(--mgYtS,1));transform-origin:center center';
    }
    wrap.appendChild(f);
  }
  showYtSurface();
  /* (\u063221) \u0646\u0641\u0633 \u0645\u0648\u0627\u0635\u0641\u0627\u062A \u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0623\u0635\u0644\u064A: **controls=1 \u2014 \u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0623\u0635\u0644\u064A\u0629**
     (\u0642\u0627\u064A\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0632\u064A \u0645\u0627 \u0627\u0644\u0645\u0633\u062A\u0631 \u0637\u0644\u0628) + \u0643\u0627\u0628\u0634\u0646 \u0645\u0642\u0641\u0648\u0644 + \u0627\u0644\u062F\u0631\u0648\u0639 \u0648\u0627\u0644\u0628\u0644\u0648\u0643\u0627\u062A
     \u0627\u0644\u0634\u0641\u0627\u0641\u0629 \u0641\u0648\u0642\u0647. enablejsapi=1 \u2192 \u0623\u0648\u0627\u0645\u0631 \u0625\u0628\u0627\u062F\u0629 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0639\u0628\u0631 postMessage \u0643\u0644 3 \u062B\u0648\u0627\u0646\u064A */
  f.src = 'https://www.youtube.com/embed/' + ytId + '?autoplay=1&controls=1&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&cc_load_policy=0&cc_lang_pref=ar&hl=ar&enablejsapi=1&origin=' + encodeURIComponent(location.origin || 'https://localhost') + '&start=' + startS;
  layoutWrap();
  try{ if(plainCapTimer){ clearInterval(plainCapTimer); plainCapTimer = null; } }catch(e){}
  plainCapTimer = setInterval(killCaptionsPlain, 3000);
  setTimeout(killCaptionsPlain, 1200);
  /* \u0634\u0631\u064A\u0637\u0646\u0627 \u0628\u064A\u0641\u0636\u0644 \u0634\u063A\u0627\u0644 \u0641\u064A \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0645\u0628\u0627\u0634\u0631: \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u0642\u062F\u0645 \u0645\u062A\u062E\u0641\u064A (\u0645\u0641\u064A\u0634 API
     \u0644\u0644\u0645\u062F\u0629 \u0647\u0646\u0627) \u0648\u0623\u0632\u0631\u0627\u0631 \u0627\u0644\u062A\u0634\u063A\u064A\u0644/\u0627\u0644\u0643\u062A\u0645 \u0628\u062A\u0628\u0639\u062A postMessage \u2014 \u0627\u0644\u062D\u0627\u0644\u0629 \u0645\u062A\u062A\u0628\u0639\u0629
     \u0628\u0623\u0641\u0636\u0644 \u0645\u062C\u0647\u0648\u062F (autoplay=1 \u2192 \u0645\u0641\u062A\u0631\u0636\u0629 \u0634\u063A\u0627\u0644\u0629) */
  try{
    plainAssumedPlaying = true; plainAssumedMuted = false;
    var twp = document.getElementById('mgTrackWrap'); if(twp) twp.style.display = 'none';
    setPlayIcon(true); setMuteIcon(false);
  }catch(e){}
  /* (2026-\u06483) \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0634\u063A\u0627\u0644 \u2192 \u0634\u0631\u064A\u0637\u0646\u0627 \u064A\u062A\u062E\u0641\u064A \u0647\u0648 \u0643\u0645\u0627\u0646 \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A
     (\u0646\u0641\u0633 \u0633\u0644\u0648\u0643 \u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0623\u0633\u0627\u0633\u064A \u2014 \u0645\u0641\u064A\u0634 \u0634\u0631\u064A\u0637 \u0648\u0627\u0642\u0641 \u064A\u0634\u062A\u062A \u0627\u0644\u0637\u0627\u0644\u0628) */
  barScheduleHide();
  toast('\u062A\u0645\u0627\u0645 \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0634\u063A\u0651\u0627\u0644 \u062F\u0644\u0648\u0642\u062A\u064A \u25B6');
}
function scheduleFallbackIfStuck(){
  if(fallbackActive || fallbackTimer || CFG.kind !== 'youtube') return;
  fallbackTimer = setTimeout(function(){
    fallbackTimer = null;
    if(playerApi && playerApi.playVideo) return;
    activateFallback('stuck');
  }, 6000);
}
/* ===== (2026-\u06352) \u062D\u0627\u0631\u0633 \u0627\u0644\u0645\u0648\u062A \u0627\u0644\u0645\u0641\u0627\u062C\u0626 \u2014 \u0643\u0627\u0634\u0641 \u062E\u0637\u0623 153 \u0627\u0644\u0635\u0627\u0645\u062A \u0639\u0644\u0649 \u0627\u0644\u0622\u064A\u0641\u0648\u0646 =====
   \u064A\u0648\u062A\u064A\u0648\u0628 \u0623\u062D\u064A\u0627\u0646\u064B\u0627 \u0628\u064A\u0642\u0641\u0644 \u0627\u0644\u0645\u0634\u063A\u0644 \u0645\u0646 \u062C\u0648\u0647 **\u0645\u0646 \u063A\u064A\u0631 onError** \u2014 \u0628\u064A\u0631\u0633\u0645 \u0643\u0627\u0631\u062A\u0647
   \u0627\u0644\u062F\u0627\u062E\u0644\u064A\u0629 (\u062D\u062F\u062B \u062E\u0637\u0623 153 + \u0632\u0631\u0627\u0631 \u0627\u0644\u0630\u0647\u0627\u0628 \u0644\u0644\u064A\u0648\u062A\u064A\u0648\u0628) \u0639\u0644\u0649 \u0627\u0644\u0640 iframe. \u0627\u0644\u0625\u0634\u0627\u0631\u0629
   \u0627\u0644\u0645\u0648\u062B\u0648\u0642\u0629: \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0643\u0627\u0646 \u0634\u063A\u0627\u0644/\u0628\u064A\u062D\u0645\u0651\u0644 \u0648\u0641\u062C\u0623\u0629 \u0627\u0644\u062D\u0627\u0644\u0629 \u0631\u062C\u0639\u062A unstarted/cued \u0645\u0646
   \u063A\u064A\u0631 \u0623\u064A \u0623\u0645\u0631 \u0645\u0646\u0646\u0627 \u2192 \u062E\u0637\u0623 \u0642\u0627\u062A\u0644: \u0646\u062E\u0641\u064A \u0633\u0637\u062D \u064A\u0648\u062A\u064A\u0648\u0628 \u0641\u0648\u0631\u064B\u0627 + \u0646\u0639\u064A\u062F \u0627\u0644\u0628\u0646\u0627\u0621 \u0639\u0644\u0649
   nocookie\u060C \u0648\u0644\u0648 \u0641\u0634\u0644 \u2192 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0636\u0645\u0648\u0646 \u2014 \u0648\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0634\u062A\u063A\u0644 \u0645\u0647\u0645\u0627 \u062D\u0635\u0644 */
var prevTickState = -1;
var ytFatalLast = 0;
function ytFatalCheck(){
  if(fallbackActive || CFG.kind !== 'youtube') return;
  var st = ytState();
  if(st === 1 || st === 3 || st === 2 || st === 0){ prevTickState = st; return; }
  if((prevTickState === 1 || prevTickState === 3) && (st === -1 || st === 5) && Date.now() - ytFatalLast > 15000){
    ytFatalLast = Date.now();
    prevTickState = st;
    hideYtSurface();
    if(ytHostKind === 'www' && rebuildTries < 1){ rebuildThenPlay('nocookie'); return; }
    activateFallback('fatal-153');
    return;
  }
  prevTickState = st;
}
/* ===== \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0645\u0645\u0646\u0648\u0639 \u062E\u0627\u0644\u0635 (\u0627\u0644\u0642\u0631\u0627\u0631 \u0627\u0644\u0646\u0647\u0627\u0626\u064A \u0644\u0644\u0645\u0633\u062A\u0631 2026-\u0646) =====
   \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A: \xAB\u062A\u0634\u064A\u0644 \u0632\u0631\u0627\u0631 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0648\u062A\u0634\u064A\u0644 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0623\u0635\u0644\u0627\u064B \u2014 \u0627\u0639\u0645\u0644 \u0644\u0644\u0643\u0627\u0628\u0634\u0646
   \u0628\u0644\u0648\u0643.. \u0623\u0646\u0627 \u0645\u0634 \u0639\u0627\u064A\u0632 \u0623\u064A \u0643\u062A\u0627\u0628\u0629 \u062A\u0638\u0647\u0631 \u062A\u062D\u062A \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0639\u0634\u0627\u0646 \u0628\u062A\u0634\u062A\u062A \u0627\u0644\u0637\u0627\u0644\u0628\xBB.
   \u0627\u0644\u062A\u0646\u0641\u064A\u0630 \u0639\u0644\u0649 3 \u0637\u0628\u0642\u0627\u062A (\u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0634\u0631\u064A\u0637 \u0645\u0631\u0626\u064A \u2014 \u0627\u0644\u0645\u0633\u062A\u0631 \u0634\u0627\u0644 \u0627\u0644\u0628\u0644\u0648\u0631 \u0627\u0644\u0644\u064A \u062A\u062D\u062A):
   1) cc_load_policy=0 + hl=ar + cc_lang_pref=ar \u2192 \u0645\u0641\u064A\u0634 \u062A\u0631\u062C\u0645\u0629 \u0627\u0641\u062A\u0631\u0627\u0636\u064A\u064B\u0627
      \u062D\u062A\u0649 \u0644\u0648 \u062D\u0633\u0627\u0628 \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u062A\u0627\u0639 \u0627\u0644\u0645\u0634\u0627\u0647\u062F \u0641\u0627\u062A\u062D \xAB\u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u062F\u0627\u064A\u0645\u064B\u0627\xBB \u0645\u0646 \u0625\u0639\u062F\u0627\u062F\u0627\u062A\u0647
   2) killCaptions() \u0645\u0639 \u0643\u0644 \u062A\u063A\u064A\u064A\u0631 \u062D\u0627\u0644\u0629 + \u062F\u0648\u0631\u064A\u064B\u0627 \u0643\u0644 3 \u062B\u0648\u0627\u0646\u064A:
      \u062A\u062D\u0645\u064A\u0644-\u062B\u0645-\u0634\u064A\u0644 \u0645\u0648\u062F\u064A\u0648\u0644 \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u0628\u064A\u0642\u062A\u0644 \u062A\u0631\u062C\u0645\u0629 ASR \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A\u0629 \u0643\u0645\u0627\u0646
      (\u0627\u0644\u0644\u064A getOption \u0645\u0634 \u0628\u064A\u0634\u0648\u0641\u0647\u0627 \u0641\u0628\u064A\u0628\u0627\u0646 \u0643\u0623\u0646 \xAB\u0645\u0641\u064A\u0634 \u062A\u0631\u062C\u0645\u0629\xBB \u0648\u0647\u064A \u0638\u0627\u0647\u0631\u0629)
      + killCaptionsPlain() \u2014 \u0623\u0648\u0627\u0645\u0631 postMessage \u0644\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0628\u0627\u0634\u0631
   3) \u0645\u0641\u064A\u0634 \u0632\u0631\u0627\u0631 CC \u0641\u064A \u0623\u064A \u0648\u0627\u062C\u0647\u0629 \u0648\u0645\u0641\u064A\u0634 \u0632\u0631\u0627\u0631 C \u0641\u064A \u0627\u0644\u0643\u064A\u0628\u0648\u0631\u062F \u2014 \u0645\u0641\u064A\u0634 \u0623\u064A \u0637\u0631\u064A\u0642
      \u0644\u0641\u062A\u062D \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u0623\u0635\u0644\u064B\u0627 */
/* **(\u062A\u0635\u062D\u064A\u062D \u062C\u0630\u0631\u064A 2026-\u06486 \u2014 \u0633\u0628\u0628 \u0638\u0647\u0648\u0631 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0627\u062A\u062D\u062F\u062F)**: loadModule('captions')
   \u0643\u0627\u0646 \u0628\u064A\u062A\u0646\u0627\u062F\u0649 \u0647\u0646\u0627 \u0645\u0639 \u0643\u0644 \u0625\u0628\u0627\u062F\u0629 (\u0643\u0644 3 \u062B\u0648\u0627\u0646\u064A!) \u2014 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u0648\u062F\u064A\u0648\u0644 \u0646\u0641\u0633\u0647 \u0628\u064A\u062E\u0644\u0651\u064A
   \u064A\u0648\u062A\u064A\u0648\u0628 \u064A\u062C\u0647\u0632 \u0648\u064A\u0639\u0631\u0636 \u0627\u0644\u0645\u0633\u0627\u0631 \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A \u0644\u0644\u062A\u0631\u062C\u0645\u0629\u060C \u064A\u0639\u0646\u064A \xAB\u0627\u0644\u0639\u0644\u0627\u062C\xBB \u0643\u0627\u0646 \u0647\u0648 \u0627\u0644\u0633\u0628\u0628.
   \u0627\u0644\u0625\u0628\u0627\u062F\u0629 \u0627\u0644\u0635\u062D: \u062A\u0635\u0641\u064A\u0631 \u0627\u0644\u0645\u0633\u0627\u0631 \u0627\u0644\u0623\u0648\u0644 + \u062A\u0641\u0631\u064A\u063A \u0627\u0644\u0645\u0648\u062F\u064A\u0648\u0644 \u2014 \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u062A\u062D\u0645\u064A\u0644 \u062E\u0627\u0644\u0635 */
function killCaptions(){
  try{ playerApi.setOption && playerApi.setOption('captions','track',{}); }catch(e){}
  try{ playerApi.unloadModule && playerApi.unloadModule('captions'); }catch(e){}
}
/* \u0625\u0628\u0627\u062F\u0629 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0641\u064A **\u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0628\u0627\u0634\u0631** (iframe \u0639\u0627\u062F\u064A \u0628\u062F\u0648\u0646 API):
   \u0623\u0648\u0627\u0645\u0631 \u0648\u0627\u062C\u0647\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0644\u0644\u0648\u064A\u062C\u062A \u0639\u0628\u0631 postMessage \u2014 \u0634\u063A\u0627\u0644\u0629 \u0645\u0639 enablejsapi=1.
   \u0628\u062A\u062A\u0646\u0627\u062F\u0649 \u0643\u0644 3 \u062B\u0648\u0627\u0646\u064A \u2014 \u0644\u0648 \u062D\u062F \u0641\u062A\u062D \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0645\u0646 \u2699 \u0628\u062A\u0646\u0642\u0641\u0644 \u062A\u0627\u0646\u064A \u0641\u0648\u0631\u064B\u0627 \u062A\u0642\u0631\u064A\u0628\u064B\u0627 */
var plainCapTimer = null;
function killCaptionsPlain(){
  try{
    var fr = document.getElementById('ytPlain');
    if(!fr || !fr.contentWindow) return;
    fr.contentWindow.postMessage(JSON.stringify({event:'command', func:'setOption', args:['captions','track',{}]}), '*');
    fr.contentWindow.postMessage(JSON.stringify({event:'command', func:'unloadModule', args:['captions']}), '*');
  }catch(e){}
}
var lastCapCheck = 0;
var lastFloorCheck = 0;
function tapOk(){ var n = Date.now(); if(n - lastTap < 350) return false; lastTap = n; return true; }
function showUnmuteBtn(){
  var b = document.getElementById('unmuteBtn');
  if(!b){
    b = document.createElement('button');
    b.id = 'unmuteBtn'; b.type = 'button';
    b.style.cssText = 'position:absolute;top:38%;left:50%;transform:translateX(-50%);z-index:70;direction:rtl;' +
      'background:rgba(0,0,0,.8);border:1px solid rgba(255,255,255,.25);color:#fff;font-weight:700;' +
      'font-size:13px;font-family:system-ui,sans-serif;padding:10px 18px;border-radius:999px;cursor:pointer;box-shadow:0 6px 22px rgba(0,0,0,.55)';
    b.textContent = '\u{1F50A} \u0627\u0636\u063A\u0637 \u0644\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0635\u0648\u062A';
    b.addEventListener('click', function(e){ e.stopPropagation(); doUnmute(); });
    b.addEventListener('touchend', function(e){ e.preventDefault(); e.stopPropagation(); doUnmute(); });
    wrap.appendChild(b);
  }
  b.style.display = 'flex';
}
function doUnmute(){
  try{ if(playerApi){ playerApi.unMute(); playerApi.setVolume && playerApi.setVolume(100); } }catch(e){}
  muteFallback = false;
  var b = document.getElementById('unmuteBtn'); if(b) b.style.display = 'none';
}
function startWithWatchdog(){
  if(!playerApi || !playerApi.playVideo){
    /* \u0627\u0644\u0640 API \u0644\u0633\u0647 \u0628\u064A\u062A\u062D\u0645\u0644 \u2014 \u0633\u062C\u0644 \u0627\u0644\u0637\u0644\u0628 \u0648\u0647\u064A\u062A\u0634\u063A\u0644 \u0623\u0648\u0644 \u0645\u0627 \u064A\u062C\u0647\u0632 (\u0628\u062F\u0644 \u0645\u0627 \u0623\u0648\u0644 \u062F\u0648\u0633\u0629 \u062A\u0636\u064A\u0639)
       + (2026-\u0637) \u0646\u0636\u063A\u0637 \u0639\u0644\u0649 \u0627\u0644\u062A\u062D\u0645\u064A\u0644 \u0641\u0648\u0631\u064B\u0627\u060C \u0648\u0644\u0648 \u0628\u0639\u062F 6 \u062B\u0648\u0627\u0646\u064A \u0645\u0641\u064A\u0634 API \u2192 \u0627\u0644\u0648\u0636\u0639
       \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0636\u0645\u0648\u0646 \u2014 \u0645\u0645\u0646\u0648\u0639 \u0625\u0646 \u0627\u0644\u0637\u0627\u0644\u0628 \u064A\u0641\u0636\u0644 \u062F\u0627\u064A\u0633 \u0639\u0644\u0649 \u0637\u0648\u0644 \u0645\u0646 \u063A\u064A\u0631 \u0641\u064A\u062F\u064A\u0648 */
    pendingStart = true;
    toast('\u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u064A\u062A\u062C\u0647\u0632\u2026 \u062B\u0648\u0627\u0646\u064A \u0648\u0646\u0634\u063A\u0651\u0644\u0647');
    try{ injectApi(true); }catch(e){}
    scheduleFallbackIfStuck();
    return;
  }
  if(wdTimer){ clearInterval(wdTimer); wdTimer = null; }
  try{ playerApi.playVideo(); }catch(e){}
  var attempts = 0;
  wdTimer = setInterval(function(){
    var st = ytState();
    if(st === 1 || st === 3){ clearInterval(wdTimer); wdTimer = null; return; }
    attempts++;
    if(attempts === 3){
      /* \u0627\u0644\u0636\u0631\u0628\u0629 \u0627\u0644\u0642\u0648\u064A\u0629: loadVideoById \u0628\u064A\u062D\u0645\u0651\u0644 \u0627\u0644\u062A\u064A\u0627\u0631 \u0645\u0646 \u0627\u0644\u0623\u0648\u0644 \u0648\u0628\u064A\u0634\u062A\u063A\u0644 \u0641\u0648\u0631\u064B\u0627 \u2014
         \u0623\u0642\u0648\u0649 \u0628\u0643\u062A\u064A\u0631 \u0645\u0646 playVideo \u0641\u064A \u0627\u0644\u0645\u062A\u0635\u0641\u062D\u0627\u062A \u0627\u0644\u0639\u0646\u064A\u062F\u0629 */
      var cur = 0; try{ cur = playerApi.getCurrentTime() || 0; }catch(e){}
      try{ playerApi.loadVideoById(ytIdCached, Math.max(0, Math.floor(cur))); }catch(e){}
    } else if(attempts === 5){
      try{ playerApi.mute(); muteFallback = true; showUnmuteBtn(); playerApi.playVideo(); }catch(e){}
    } else if(attempts >= 7){
      /* \u0627\u0644\u0645\u0634\u063A\u0644 \u0644\u0633\u0647 \u0648\u0627\u0642\u0641 \u0628\u0639\u062F \u0643\u0644 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u2192 \u064A\u0648\u062A\u064A\u0648\u0628 \u063A\u0627\u0644\u0628\u064B\u0627 \u0631\u0627\u0641\u0636 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0623\u0635\u0644\u0627\u064B.
         (2026-\u0637) \u0645\u0645\u0646\u0648\u0639 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0645\u064A\u0651\u062A\u0629: \u0645\u062D\u0627\u0648\u0644\u0629 nocookie \u0623\u0648\u062A\u0648\u0645\u0627\u062A\u064A\u0643\u060C \u0648\u0644\u0648 \u0641\u0634\u0644\u062A
         \u2192 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0636\u0645\u0648\u0646 \u0645\u0628\u0627\u0634\u0631\u0629 \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0644\u0627\u0632\u0645 \u064A\u0634\u062A\u063A\u0644 */
      clearInterval(wdTimer); wdTimer = null;
      var ec = '';
      try{ ec = String((playerApi.getVideoData && playerApi.getVideoData().errorCode) || ''); }catch(e){}
      if(ec) lastErrCode = ec;
      if(ytHostKind === 'www' && rebuildTries < 1){ rebuildThenPlay('nocookie'); return; }
      activateFallback('yt-refused');
    } else { try{ playerApi.playVideo(); }catch(e){} }
  }, 700);
}
function ytState(){ try{ return playerApi && playerApi.getPlayerState ? playerApi.getPlayerState() : -1; }catch(e){ return -1; } }
/* \u062F\u0648\u0631\u0629 \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0627\u0644\u0643\u0628\u064A\u0631\u0629 (10 \u0638\u0627\u0647\u0631\u0629 / 20 \u0645\u062E\u0641\u064A\u0629) \u0628\u062A\u0634\u062A\u063A\u0644 \u0648\u0642\u062A \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0628\u0633 \u2014
   \u0639\u0646\u062F \u0627\u0644\u0625\u064A\u0642\u0627\u0641 \u0628\u062A\u062A\u0648\u0642\u0641 \u0645\u0624\u0642\u062A\u064B\u0627 \u0648\u0645\u062A\u0643\u0645\u0644\u0634 (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 2026-\u0644) */
function wmRun(onoff){ wmPlaying = !!onoff; try{ var w=document.getElementById('wmBig'); if(w) w.style.animationPlayState = onoff ? 'running' : 'paused'; }catch(e){} }
/* (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631) \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0628\u062A\u0638\u0647\u0631 \u0623\u0648\u0644 \u0645\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0634\u062A\u063A\u0644 \u2014 \u0648\u0628\u062A\u0641\u0636\u0644 \u0638\u0627\u0647\u0631\u0629 \u0628\u0639\u062F \u0643\u062F\u0647 */
function wmOn(){
  try{ var w=document.getElementById('wm'); if(w) w.classList.add('on'); }catch(e){}
  try{ var ts=document.getElementById('topShield'); if(ts) ts.classList.remove('preplay'); }catch(e){}
  try{ var bs=document.getElementById('botShield'); if(bs) bs.classList.remove('preplay'); }catch(e){}
}

/* ===== \u0625\u062E\u0641\u0627\u0621 \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u062D\u0643\u0645 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 (2026-\u06483 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A:
   \xAB\u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0644\u064A \u062A\u062D\u062A \u0639\u0627\u0648\u0632\u0647\u0627 \u062A\u062E\u062A\u0641\u064A \u0623\u0648\u0644 \u0645\u0627 \u0623\u0641\u062A\u062D \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0639\u0627\u062F\u064A\u060C \u0648\u0644\u0645\u0627 \u0623\u0648\u0642\u0641\u0647 \u062A\u0638\u0647\u0631\u060C
   \u0639\u0634\u0627\u0646 \u0628\u062A\u0641\u0636\u0644 \u0638\u0627\u0647\u0631\u0629 \u0637\u0648\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0648\u062F\u0647 \u0628\u064A\u0634\u062A\u062A \u0627\u0644\u0637\u0627\u0644\u0628\xBB):
   \u2022 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0627\u0634\u064A \u2192 \u0627\u0644\u0634\u0631\u064A\u0637 \u0628\u064A\u062E\u062A\u0641\u064A \u0628\u0639\u062F 2.6 \u062B\u0627\u0646\u064A\u0629 \u0645\u0646 \u0622\u062E\u0631 \u062D\u0631\u0643\u0629/\u062F\u0648\u0633\u0629
   \u2022 \u0623\u064A \u062D\u0631\u0643\u0629 \u0645\u0648\u0633/\u0644\u0645\u0633\u0629 \u2192 \u0628\u064A\u0631\u062C\u0639 \u0641\u0648\u0631\u064B\u0627 \u0648\u064A\u0639\u064A\u062F \u0627\u0644\u0639\u062F
   \u2022 \u0625\u064A\u0642\u0627\u0641 \u0645\u0624\u0642\u062A \u0623\u0648 \u0646\u0647\u0627\u064A\u0629 \u2192 \u0628\u064A\u0631\u062C\u0639 \u0648\u064A\u0641\u0636\u0644 \u0638\u0627\u0647\u0631
   \u2022 \u0642\u0627\u064A\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u2699 \u0628\u062A\u0642\u0641\u0644 \u0644\u0648 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u062E\u062A\u0641\u0649 + \u0645\u0624\u0634\u0631 \u0627\u0644\u0645\u0648\u0633 \u0628\u064A\u062A\u062E\u0641\u064A */
var barHideTimer = null;
function anyPlayingNow(){
  try{
    if(fallbackActive) return !!plainAssumedPlaying;
    if(fileApi) return !fileApi.paused && !fileApi.ended;
    var st = ytState();
    return st === 1 || st === 3;
  }catch(e){ return false; }
}
function setBarHidden(h){
  var b = document.getElementById('mgBar');
  if(b){
    if(h){ b.classList.add('hide'); } else { b.classList.remove('hide'); }
  }
  /* (\u063221) \u0632\u0631\u0627\u0631 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0628\u062A\u0627\u0639\u0646\u0627 \u0628\u064A\u062A\u062E\u0641\u064A/\u064A\u0638\u0647\u0631 \u0645\u0639 \u0627\u0644\u0643\u0646\u062A\u0631\u0648\u0644\u0632 (\u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0623\u0635\u0644\u064A) */
  var fb = document.getElementById('fsBtn');
  if(fb){
    if(h){ fb.classList.add('hide'); } else { fb.classList.remove('hide'); }
  }
  try{ document.body.style.cursor = h ? 'none' : ''; }catch(e){}
  if(h) closeQMenu();
}
function barStopHide(){
  try{ if(barHideTimer){ clearTimeout(barHideTimer); barHideTimer = null; } }catch(e){}
  setBarHidden(false);
}
function barScheduleHide(){
  try{ if(barHideTimer){ clearTimeout(barHideTimer); barHideTimer = null; } }catch(e){}
  if(!anyPlayingNow()){ setBarHidden(false); return; }
  barHideTimer = setTimeout(function(){
    barHideTimer = null;
    if(anyPlayingNow()) setBarHidden(true);
  }, 2600);
}
function barOnStateChange(){ if(anyPlayingNow()) barScheduleHide(); else barStopHide(); }
function barPoke(){ setBarHidden(false); barScheduleHide(); }
try{
  wrap.addEventListener('pointermove', barPoke);
  wrap.addEventListener('pointerdown', barPoke);
  wrap.addEventListener('touchstart', function(){ barPoke(); }, {passive:true});
}catch(e){}

/* ===== \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u062D\u0643\u0645 \u0628\u062A\u0627\u0639\u0646\u0627 (\u062A\u0645\u0644\u064A\u064A\u0646 2026-\u06482 \u2014 \u0628\u062F\u0644 \u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0645\u062D\u0630\u0648\u0641\u0629) =====
   \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A: \xAB\u0634\u0631\u064A\u0637 \u0627\u0644\u0644\u064A \u0628\u062C\u0631 \u0645\u0646\u0647 \u0648\u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062A\u0643\u0628\u064A\u0631 \u0648\u0627\u0644\u062A\u0635\u063A\u064A\u0631
   \u0648\u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u0628\u0633\u060C \u062D\u062A\u0649 \u0644\u0648 \u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u0645\u0634 \u0634\u063A\u0627\u0644\u0629\xBB.
   \u0627\u0644\u0642\u0631\u0627\u0631: controls=0 \u2192 \u0645\u0641\u064A\u0634 \u0623\u064A \u0648\u0627\u062C\u0647\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0623\u0635\u0644\u064B\u0627\u060C
   \u0648\u0634\u0631\u064A\u0637\u0646\u0627 3 \u0639\u0646\u0627\u0635\u0631 \u0628\u0633: \u2699 \u0627\u0644\u062C\u0648\u062F\u0629 + \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u0642\u062F\u0645 \u0628\u0627\u0644\u0633\u062D\u0628 + \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 (\u0643\u0628\u064A\u0631).
   \u0627\u0644\u062A\u0634\u063A\u064A\u0644/\u0627\u0644\u0625\u064A\u0642\u0627\u0641 \u0628\u062F\u0648\u0633\u0629 \u0639\u0644\u0649 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0646\u0641\u0633\u0647 (tapLayer) \u2014 \u0632\u064A \u0623\u064A \u0645\u0634\u063A\u0644 \u0639\u0627\u062F\u064A. */
var plainAssumedPlaying = true;   /* \u062D\u0627\u0644\u0629 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 (autoplay=1) */
var plainAssumedMuted = false;
var mgSeeking = false; try{ if(trackWrap) trackWrap.classList.remove('seeking'); }catch(err){}
function pmCmd(func, args){
  try{
    var fr = document.getElementById('ytPlain');
    if(fr && fr.contentWindow) fr.contentWindow.postMessage(JSON.stringify({event:'command', func:func, args:args||[]}), '*');
  }catch(e){}
}
function setPlayIcon(playing){
  var b = document.getElementById('mgPlay'); if(!b) return;
  b.innerHTML = playing
    ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>'
    : '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>';
  b.setAttribute('aria-label', playing ? '\u0625\u064A\u0642\u0627\u0641 \u0645\u0624\u0642\u062A' : '\u062A\u0634\u063A\u064A\u0644');
}
function setMuteIcon(muted){
  var b = document.getElementById('mgMute'); if(!b) return;
  b.innerHTML = muted
    ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
    : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  b.setAttribute('aria-label', muted ? '\u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0635\u0648\u062A' : '\u0643\u062A\u0645 \u0627\u0644\u0635\u0648\u062A');
}
function ytTogglePlay(){
  if(fallbackActive){
    plainAssumedPlaying = !plainAssumedPlaying;
    pmCmd(plainAssumedPlaying ? 'playVideo' : 'pauseVideo');
    setPlayIcon(plainAssumedPlaying);
    wmRun(plainAssumedPlaying);
    if(plainAssumedPlaying) wmOn();
    barOnStateChange();
    return;
  }
  try{
    if(ytState() === 1){ playerApi.pauseVideo(); wmRun(false); }
    else { playerApi.playVideo(); wmRun(true); wmOn(); }
    barOnStateChange();
  }catch(e){}
}
function ytToggleMute(){
  if(fallbackActive){
    plainAssumedMuted = !plainAssumedMuted;
    pmCmd(plainAssumedMuted ? 'mute' : 'unMute');
    setMuteIcon(plainAssumedMuted);
    return;
  }
  try{
    var m = false; try{ m = !!(playerApi.isMuted && playerApi.isMuted()); }catch(e){}
    if(m){ playerApi.unMute(); if(playerApi.setVolume) playerApi.setVolume(100); }
    else { playerApi.mute(); }
    setMuteIcon(!m);
  }catch(e){}
}
function mgUpdateProgress(){
  if(fallbackActive || mgSeeking) return;
  try{
    if(!playerApi || !playerApi.getDuration) return;
    var dur = playerApi.getDuration() || 0;
    if(!dur) return;
    var cur = playerApi.getCurrentTime() || 0;
    var fill = document.getElementById('mgFill');
    var buf = document.getElementById('mgBuf');
    var thmb = document.getElementById('mgThumb');
    if(fill) fill.style.width = Math.min(100, (cur / dur) * 100) + '%';
    if(thmb) thmb.style.left = Math.min(100, (cur / dur) * 100) + '%';
    if(buf){ var lf = 0; try{ lf = playerApi.getVideoLoadedFraction() || 0; }catch(e){} buf.style.width = (lf * 100) + '%'; }
    /* (2026-\u062F) \u0627\u0644\u0648\u0642\u062A \u0627\u0644\u062D\u0627\u0644\u064A / \u0627\u0644\u0645\u062F\u0629 \u0627\u0644\u0643\u0644\u064A\u0629 \u0641\u064A \u0627\u0644\u0634\u0631\u064A\u0637 \u2014 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644 \u0643\u0645\u0627\u0646 */
    var tl = document.getElementById('mgTime');
    if(tl) tl.textContent = fmtTime(cur) + ' / ' + fmtTime(dur);
  }catch(e){}
}
/* (MG-2) \u0639\u0644\u0627\u0645\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0641\u064A \u0627\u0644\u0634\u0631\u064A\u0637 \u2014 \u0644\u0648\u062C\u0648 + \u0643\u0644\u0645\u0629 YouTube \u0645\u0642\u0627\u0633 \u0645\u0631\u064A\u062D \u2014
   \u062F\u064A\u0643\u0648\u0631 \u0628\u0633 (pointer-events:none \u2014 \u0645\u0641\u064A\u0634 \u0644\u064A\u0646\u0643 \u062E\u0627\u0644\u0635\u060C \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0646 \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0633) */
function mgYtMarkEl(){
  var m = document.createElement('span'); m.id = 'mgYtMark'; m.setAttribute('aria-hidden','true');
  /* (MG-3) \u0627\u0644\u062D\u062C\u0645 \u0645\u0646 \u0627\u0644\u0643\u0648\u0646\u0641\u062C \u2014 \u0635\u063A\u064A\u0631/\u0645\u062A\u0648\u0633\u0637/\u0643\u0628\u064A\u0631 \u2014 \u0648\u0627\u0644\u0645\u0633\u062A\u0631 \u0637\u0644\u0628\u0647\u0627 \u0643\u0628\u064A\u0631\u0629 (\u0627\u0641\u062A\u0631\u0627\u0636\u064A \u0643\u0628\u064A\u0631) */
  var ysz = (PC.ytMark && PC.ytMark.size) || 'lg';
  var dims = ysz === 'sm' ? { w: 21, h: 15, lbl: 10 } : ysz === 'md' ? { w: 27, h: 19, lbl: 12 } : { w: 34, h: 24, lbl: 14 };
  if(PC.ytMark && PC.ytMark.on === false){ m.style.display = 'none'; return m; }
  try{ m.style.setProperty('--ytLbl', dims.lbl + 'px'); }catch(e){}
  m.innerHTML = '<svg width="' + dims.w + '" height="' + dims.h + '" viewBox="0 0 28 20"><rect x="0.5" y="0.5" width="27" height="19" rx="5" fill="#FF0000"/><rect x="0.5" y="0.5" width="27" height="19" rx="5" fill="none" stroke="rgba(255,255,255,.35)"/><path d="M11.5 5.8v8.4L19.2 10z" fill="#fff"/></svg>' +
    '<span class="lbl">YouTube</span>';
  return m;
}
function buildMgBar(){
  if(document.getElementById('mgBar')) return;
  var bar = document.createElement('div'); bar.id = 'mgBar';
  /* \u062A\u0645\u0644\u064A\u064A\u0646 2026-\u06482 (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A): \u0627\u0644\u0634\u0631\u064A\u0637 3 \u0639\u0646\u0627\u0635\u0631 \u0628\u0633 \u2014
     \u2699 \u0627\u0644\u062C\u0648\u062F\u0629 + \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u0642\u062F\u0645 + \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0643\u0628\u064A\u0631. \u0645\u0641\u064A\u0634 \u062A\u0634\u063A\u064A\u0644/\u0643\u062A\u0645/\u0628\u0631\u0627\u0646\u062F:
     \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0648\u0627\u0644\u0625\u064A\u0642\u0627\u0641 \u0628\u062F\u0648\u0633\u0629 \u0639\u0644\u0649 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0646\u0641\u0633\u0647 \u0632\u064A \u0623\u064A \u0645\u0634\u063A\u0644 \u0639\u0627\u062F\u064A */
  var gear = document.createElement('button'); gear.id = 'mgGear'; gear.type = 'button'; gear.className = 'mBtnWide';
  gear.setAttribute('aria-label','\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062C\u0648\u062F\u0629');
  gear.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>' +
    '<span id="mgQLabel">\u2026</span>';
  gear.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); ytCollectLevels(); var m = qMenuEl(); if(m) m.classList.toggle('open'); });
  var tw = document.createElement('div'); tw.id = 'mgTrackWrap';
  tw.innerHTML = '<div id="mgTrack"><div id="mgBuf"></div><div id="mgFill"></div><div id="mgThumb"></div></div>';
  /* (2026-\u062F) \u0648\u0642\u062A \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0641\u064A \u0627\u0644\u0634\u0631\u064A\u0637 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A: "\u0627\u0643\u062A\u0628 \u0644\u064A \u0648\u0642\u062A \u0627\u0644\u0641\u064A\u062F\u064A\u0648
     \u0641\u064A \u0627\u0644\u0634\u0631\u064A\u0637 \u0639\u0634\u0627\u0646 \u0627\u0644\u0646\u0627\u0633 \u062A\u0639\u0631\u0641 \u0627\u0644\u0648\u0642\u062A \u0648\u0644\u0645\u0627 \u064A\u062A\u062C\u0627\u0628 \u064A\u0639\u0631\u0641\u0648\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0642\u062F \u0625\u064A\u0647" */
  var time = document.createElement('span'); time.id = 'mgTime'; time.textContent = '0:00 / \u2026';
  var fsb = document.createElement('button'); fsb.type = 'button'; fsb.className = 'mBtn big';
  fsb.setAttribute('aria-label','\u062A\u0643\u0628\u064A\u0631 \u0648\u062A\u0635\u063A\u064A\u0631');
  fsb.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
  fsb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); toggleFs(); });
  bar.appendChild(gear); bar.appendChild(tw); bar.appendChild(time); bar.appendChild(fsb); bar.appendChild(mgYtMarkEl());
  wrap.appendChild(bar);
  applyPlayerChrome();
  /* \u0642\u0627\u064A\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 + \u0642\u0641\u0644\u0647\u0627 \u0628\u0623\u064A \u062F\u0648\u0633\u0629 \u0628\u0631\u0647 \u0627\u0644\u0642\u0627\u064A\u0645\u0629 \u0648\u0627\u0644\u0632\u0631\u0627\u0631 */
  var qm = document.createElement('div'); qm.id = 'mgQMenu'; wrap.appendChild(qm);
  document.addEventListener('click', function(e){
    var m = qMenuEl(); if(!m || !m.classList.contains('open')) return;
    var t = e.target;
    if(t && (t.id === 'mgGear' || t.id === 'mgQLabel' || (t.closest && t.closest('#mgQMenu')))) return;
    closeQMenu();
  });
  /* \u0627\u0644\u0633\u062D\u0628 \u0639\u0644\u0649 \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u0642\u062F\u0645 (\u0627\u0644\u0627\u062A\u062C\u0627\u0647 LTR \u062B\u0627\u0628\u062A \u0632\u064A \u0623\u064A \u0645\u0634\u063A\u0644 \u0641\u064A\u062F\u064A\u0648) */
  var trackWrap = document.getElementById('mgTrackWrap');
  var track = document.getElementById('mgTrack');
  function seekTo(clientX){
    if(fallbackActive || !playerApi || !playerApi.getDuration) return;
    try{
      var r = track.getBoundingClientRect();
      if(!r.width) return;
      var frac = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
      var dur = playerApi.getDuration() || 0;
      if(dur){
        playerApi.seekTo(frac * dur, true);
        var fl = document.getElementById('mgFill'); if(fl) fl.style.width = (frac * 100) + '%';
        var th3 = document.getElementById('mgThumb'); if(th3) th3.style.left = (frac * 100) + '%';
      }
    }catch(e){}
  }
  if(trackWrap && track){
    trackWrap.addEventListener('pointerdown', function(e){
      e.preventDefault(); mgSeeking = true; try{ trackWrap.classList.add('seeking'); }catch(err){}
      try{ if(e.target.setPointerCapture) e.target.setPointerCapture(e.pointerId); }catch(err){}
      seekTo(e.clientX);
    });
    trackWrap.addEventListener('pointermove', function(e){ if(mgSeeking) seekTo(e.clientX); });
    trackWrap.addEventListener('pointerup', function(){ mgSeeking = false; try{ if(trackWrap) trackWrap.classList.remove('seeking'); }catch(err){} });
    trackWrap.addEventListener('pointercancel', function(){ mgSeeking = false; try{ if(trackWrap) trackWrap.classList.remove('seeking'); }catch(err){} });
  }
}
/* ===== \u0623\u0631\u0636\u064A\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 480p (2026-\u06485 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A: \xAB\u062E\u0644\u064A \u0627\u0644\u062C\u0648\u062F\u0629
   \u0645\u0642\u0628\u0648\u0644\u0629 \u0644\u0640 480 \u062A\u0643\u0648\u0646 \u0647\u064A \u062F\u064A \u0627\u0644\u062C\u0648\u062F\u0629 \u0648\u0623\u0646\u0627 \u0623\u0642\u062F\u0631 \u0623\u063A\u064A\u0631\u0647\u0627 \u0648\u0627\u0644\u062A\u063A\u064A\u064A\u0631 \u064A\u0643\u0648\u0646 \u0628\u064A\u062D\u0635\u0644
   \u0628\u062C\u062F\xBB) \u2014 \u0646\u0638\u0627\u0645 \u0645\u0646 \u0637\u0628\u0642\u062A\u064A\u0646:
   1) \u0623\u0631\u0636\u064A\u0629 \u062F\u0627\u0626\u0645\u0629: setPlaybackQualityRange('large','highres') \u0639\u0646\u062F \u0643\u0644 \u062A\u0634\u063A\u064A\u0644
      \u0648\u0643\u0644 \u062A\u063A\u064A\u0631 \u062C\u0648\u062F\u0629 \u0648\u062F\u0648\u0631\u064A\u064B\u0627 \u2014 \u0623\u0642\u0631\u0628 \u0628\u0627\u0628 \u0633\u0628\u0647 \u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u0641\u062A\u0648\u062D \u0644\u0631\u0641\u0639 \u0623\u0642\u0644 \u062D\u062F \u0644\u0644\u062A\u064A\u0627\u0631
      (\u0644\u0648 \u0627\u0644\u0646\u062A \u064A\u0633\u0645\u062D \u0628\u0623\u0639\u0644\u0649 \u0645\u0646 480 \u064A\u0627\u062E\u062F \u0623\u0639\u0644\u0649 \u2014 \u0644\u0648 \u0645\u0634 \u064A\u0633\u0645\u062D \u0628\u0640 480 \u0646\u0641\u0633\u0647\u0627
      \u0628\u064A\u0631\u062C\u0639 \u0644\u0623\u0642\u0631\u0628 \u0645\u0633\u062A\u0648\u0649 \u0645\u0645\u0643\u0646 \u0641\u0648\u0642 360).
   2) \u062D\u0627\u0631\u0633 \u062F\u0648\u0631\u064A: \u0644\u0648 \u0627\u0644\u062A\u064A\u0627\u0631 \u0645\u0639 \u0643\u062F\u0647 \u0648\u0627\u0642\u0641 \u062A\u062D\u062A 480 (tiny/small/medium)
      \u2192 \u0625\u0639\u0627\u062F\u0629 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u062A\u064A\u0627\u0631 \u0645\u0646 \u0646\u0641\u0633 \u0627\u0644\u062B\u0627\u0646\u064A\u0629 \u0628\u0640 large \u2014 \u0645\u062D\u0627\u0648\u0644\u0629 \u0645\u062D\u062F\u0648\u062F\u0629
      (3 \u0645\u0631\u0627\u062A \u0628\u0641\u0627\u0635\u0644 12 \u062B\u0627\u0646\u064A\u0629) \u0639\u0634\u0627\u0646 \u0645\u064A\u0642\u0639\u062F\u0634 \u064A\u0639\u064A\u062F \u0627\u0644\u062A\u062D\u0645\u064A\u0644 \u0639\u0644\u0649 \u0637\u0648\u0644.
   \u0644\u0648 \u0627\u0644\u0637\u0627\u0644\u0628 \u0627\u062E\u062A\u0627\u0631 \u0645\u0633\u062A\u0648\u0649 \u0628\u0646\u0641\u0633\u0647 \u0645\u0646 \u0642\u0627\u064A\u0645\u0629 \u2699 \u2192 \u0645\u0641\u064A\u0634 \u0623\u0631\u0636\u064A\u0629\u060C \u0648\u0628\u062F\u0644\u0647\u0627
   ytVerifyQuality \u0628\u062A\u062A\u062D\u0642\u0642 \u0643\u0644 \u0634\u0648\u064A\u0629 \u0625\u0646 \u064A\u0648\u062A\u064A\u0648\u0628 \u062B\u0628\u062A \u0627\u0644\u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0628\u062C\u062F \u2014
   \u0644\u0648 \u0644\u0623 \u2192 \u0625\u0639\u0627\u062F\u0629 \u0637\u0644\u0628 (2 \u0645\u0631\u0629 \u0643\u062D\u062F \u0623\u0642\u0635\u0649) \u0648\u0628\u0639\u062F\u0647\u0627 \u0631\u0633\u0627\u0644\u0629 \u0635\u0627\u062F\u0642\u0629 \u0628\u0627\u0644\u0645\u0633\u062A\u0648\u0649
   \u0627\u0644\u0641\u0639\u0644\u064A. \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u064A\u0641\u0636\u0644 \u064A\u0642\u062F\u0631 \u064A\u062A\u062C\u0627\u0647\u0644 \u2014 \u0623\u0642\u0635\u0649 \u0627\u0644\u0640 API \u0628\u064A\u0633\u0645\u062D \u0628\u064A\u0647 \u0645\u0646 2023 */
/* (2026-\u06489) \u0648\u0642\u0641 \u0639\u0644\u0651\u0629 \xAB\u064A\u0642\u0641 \u0648\u064A\u0634\u062A\u063A\u0644\xBB \u0646\u0647\u0627\u0626\u064A\u064B\u0627: \u0625\u0639\u0627\u062F\u0629 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u062C\u0648\u062F\u0629 \u0643\u0627\u0646\u062A \u0628\u062A\u062A\u062C\u062F\u062F
   \u0628\u0644\u0627 \u062D\u062F\u0648\u062F (\u0627\u0644\u062A\u0635\u0641\u064A\u0631 \u0628\u0639\u062F \u0623\u064A \u0627\u0633\u062A\u0642\u0631\u0627\u0631) \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0643\u0627\u0646 \u0628\u064A\u0642\u0641 \u0648\u064A\u0634\u062A\u063A\u0644 \u0643\u0644 \u0634\u0648\u064A\u0629.
   \u062F\u0644\u0648\u0642\u062A\u064A: \u0645\u062D\u0627\u0648\u0644\u062A\u064A\u0646 \u0628\u0633 \u0641\u064A \u0639\u0645\u0631 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0643\u0644\u0647\u060C \u0641\u064A \u0623\u0648\u0644 90 \u062B\u0627\u0646\u064A\u0629 \u0628\u0633\u060C \u0648\u0628\u064A\u0646\u0647\u0645 25
   \u062B\u0627\u0646\u064A\u0629\u060C \u0648\u0628\u0639\u062F\u0647\u0627 \u0631\u0633\u0627\u0644\u0629 \u0635\u0627\u062F\u0642\u0629 \u0648\u0627\u062D\u062F\u0629 \u2014 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0633\u0644\u0633 \u0623\u0647\u0645 \u0645\u0646 \u0625\u0644\u062D\u0627\u062D 480p\u060C
   \u0648\u0627\u0644\u062A\u0644\u0645\u064A\u062D \u0642\u0628\u0644 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 (onReady) \u0647\u0648 \u0641\u0631\u0635\u0629 480p \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0642\u0637\u064A\u0639\u0629 */
var qFloorTries = 0, qFloorLast = 0, qFloorTold = false;
/* (2026-\u062F) \u062A\u0642\u0631\u064A\u0631 \u0645\u062F\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0644\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 (\u0628\u0627\u062F\u062C \u23F1 \u0639\u0644\u0649 \u0627\u0644\u0643\u0631\u0648\u062A) */
var durSent = false;
function ytApplyFloor(){
  if(fallbackActive || ytQWanted) return;
  /* (2026-\u062F) \u0627\u0644\u0623\u0631\u0636\u064A\u0629 \u0628\u0642\u062A 720p \u0628\u062F\u0644 480p \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A: "\u062B\u0628\u062A\u0647\u0627 \u0644\u064A \u062D\u062A\u0649 720" */
  try{ if(playerApi && playerApi.setPlaybackQualityRange) playerApi.setPlaybackQualityRange('hd720','highres'); }catch(e){}
}
function ytFloorGuard(){
  if(fallbackActive || ytQWanted || !playerApi || !ytIdCached) return;
  if(qFloorTries >= 2){
    if(!qFloorTold){ qFloorTold = true;
      var qf = '';
      try{ qf = String(playerApi.getPlaybackQuality() || ''); }catch(e){}
      if(qf === 'tiny' || qf === 'small' || qf === 'medium' || qf === 'large'){
        toast('\u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u062B\u0628\u0651\u062A \u062F\u0644\u0648\u0642\u062A\u064A \u0639\u0644\u0649 ' + ytQName(qf) + ' \u2014 \u0639\u0631\u0636 720p \u0645\u062D\u062A\u0627\u062C \u0633\u0631\u0639\u0629 \u0625\u0646\u062A\u0631\u0646\u062A \u0623\u0639\u0644\u0649\u060C \u0648\u0645\u0634 \u0647\u0646\u0642\u0637\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u062A\u0627\u0646\u064A'); }
    }
    return;
  }
  var cur = 0; try{ cur = playerApi.getCurrentTime()||0; }catch(e){}
  if(cur > 90) return; /* \u0645\u0645\u0646\u0648\u0639 \u0642\u0637\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0641\u064A \u0627\u0644\u0646\u0635 \u2014 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0641\u064A \u0627\u0644\u0628\u062F\u0627\u064A\u0629 \u0628\u0633 */
  var q = '';
  try{ q = String(playerApi.getPlaybackQuality() || ''); }catch(e){}
  if(q !== 'tiny' && q !== 'small' && q !== 'medium' && q !== 'large') return;
  var now = Date.now();
  if(now - qFloorLast < 25000) return;
  qFloorTries++; qFloorLast = now;
  try{
    playerApi.loadVideoById(ytIdCached, Math.max(0, Math.floor(cur)), 'hd720');
    try{ if(playerApi.setPlaybackQualityRange) playerApi.setPlaybackQualityRange('hd720','highres'); }catch(e){}
  }catch(e){}
}
/* ===== \u0645\u062A\u062D\u0642\u0642 \u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0637\u0627\u0644\u0628 (2026-\u06485 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631: \xAB\u0648\u0627\u0644\u062A\u063A\u064A\u064A\u0631 \u064A\u0643\u0648\u0646 \u0628\u064A\u062D\u0635\u0644
   \u0628\u062C\u062F \u0645\u0634 \u0632\u064A \u0643\u0644 \u0645\u0631\u0629 \u062A\u0642\u0648\u0644\u064A \u0627\u0634\u062A\u063A\u0644 \u0648\u0647\u0648 \u0645\u0628\u064A\u0634\u062A\u063A\u0644\u0634\xBB): \u0644\u0645\u0627 \u0627\u0644\u0637\u0627\u0644\u0628 \u064A\u062E\u062A\u0627\u0631 \u0645\u0633\u062A\u0648\u0649 \u0645\u0646
   \u2699 \u0628\u0646\u0628\u0639\u062A \u0627\u0644\u0637\u0644\u0628\u060C \u0648\u0628\u0639\u062F\u0647\u0627 \u0628\u0646\u062A\u062D\u0642\u0642 \u062F\u0648\u0631\u064A\u064B\u0627 \u0625\u0646 \u064A\u0648\u062A\u064A\u0648\u0628 \u062B\u0628\u062A \u0646\u0641\u0633 \u0627\u0644\u0645\u0633\u062A\u0648\u0649 \u0641\u0639\u0644\u064B\u0627.
   \u0644\u0648 \u062B\u0628\u062A \u063A\u064A\u0631\u0647 \u2192 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0637\u0644\u0628 \u0645\u0646 \u0646\u0641\u0633 \u0627\u0644\u062B\u0627\u0646\u064A\u0629 (2 \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0628\u0641\u0627\u0635\u0644 6 \u062B\u0648\u0627\u0646\u064A)\u060C
   \u0648\u0644\u0648 \u0627\u0633\u062A\u0645\u0631 \u2192 \u0631\u0633\u0627\u0644\u0629 \u0635\u0627\u062F\u0642\u0629 \u0628\u0627\u0644\u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u062D\u0642\u064A\u0642\u064A \u0627\u0644\u0644\u064A \u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u062B\u0628\u062A\u0647 */
/* 2026-\u064811 \u2014 \u0639\u0644\u0629 \u062A\u0639\u0644\u064A\u0642 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0627\u0644\u0623\u062E\u064A\u0631\u0629: \u0627\u0644\u062A\u0635\u0641\u064A\u0631 qVerifyTries=0 \u0628\u0639\u062F \u0627\u0644\u0631\u0633\u0627\u0644\u0629
   \u0643\u0627\u0646 \u0628\u064A\u062E\u0644\u0651\u064A \u0627\u0644\u062F\u0648\u0631\u0629 (\u062A\u062D\u0645\u064A\u062A\u064A\u0646 \u0643\u0644 18 \u062B\u0627\u0646\u064A\u0629 \u0644\u0644\u0623\u0628\u062F) \u062A\u062A\u0643\u0631\u0631 \u0645\u0646 \u063A\u064A\u0631 \u0646\u0647\u0627\u064A\u0629 \u0644\u0645\u0627
   \u064A\u0648\u062A\u064A\u0648\u0628 \u064A\u0631\u0641\u0636 \u0627\u0644\u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u2014 \u0628\u0642\u062A \u0631\u0633\u0627\u0644\u0629 \u0648\u0627\u062D\u062F\u0629 \u0628\u0639\u062F\u0647\u0627 \u0633\u0643\u0648\u062A \u062A\u0627\u0645\u060C
   \u0648\u0627\u0644\u0635\u0641\u064A\u0631 \u0628\u064A\u062A\u0635\u0641\u0651\u0631 \u0628\u0633 \u0644\u0648 \u064A\u0648\u062A\u064A\u0648\u0628 \u062B\u0628\u062A \u0627\u0644\u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0641\u0639\u0644\u064B\u0627 */
var qVerifyTries = 0, qVerifyLast = 0, qVerifyTold = false;
function ytVerifyQuality(){
  if(fallbackActive || !ytQWanted || !playerApi || !ytIdCached) return;
  var st = 0; try{ st = playerApi.getPlayerState ? playerApi.getPlayerState() : 0; }catch(e){}
  if(st !== 1 && st !== 3) return;
  var q = ytCurQuality();
  if(q === ytQWanted){ qVerifyTries = 0; qVerifyLast = 0; qVerifyTold = false; return; }
  if(qVerifyTold) return; /* \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0638\u0647\u0631\u062A = \u0645\u0641\u064A\u0634 \u0642\u0637\u0639 \u062A\u0627\u0646\u064A \u2014 \u0627\u0644\u0633\u0644\u0627\u0633\u0629 \u0623\u0647\u0645 */
  var now = Date.now();
  if(now - qVerifyLast < 6000) return;
  qVerifyTries++; qVerifyLast = now;
  if(qVerifyTries > 2){
    qVerifyTold = true;
    toast('\u064A\u0648\u062A\u064A\u0648\u0628 \u062B\u0627\u0628\u062A \u062F\u0644\u0648\u0642\u062A\u064A \u0639\u0644\u0649 ' + ytQName(q) + ' \u2014 \u0627\u0644\u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0645\u0634 \u062B\u0627\u0628\u062A \u0639\u0644\u0649 \u0633\u0631\u0639\u0629 \u0627\u0644\u0646\u062A \u0627\u0644\u062D\u0627\u0644\u064A\u0629');
    return;
  }
  try{
    var cur2 = 0; try{ cur2 = playerApi.getCurrentTime()||0; }catch(e){}
    playerApi.loadVideoById(ytIdCached, Math.max(0, Math.floor(cur2)), ytQWanted);
    try{ if(playerApi.setPlaybackQualityRange) playerApi.setPlaybackQualityRange(ytQWanted, ytQWanted); }catch(e){}
    try{ playerApi.playVideo(); }catch(e){}
  }catch(e){}
}
/* ===== \u2699 \u0642\u0627\u064A\u0645\u0629 \u062C\u0648\u062F\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 (2026-\u06482 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A: \xAB\u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629
   \u0628\u0633\u060C \u062D\u062A\u0649 \u0644\u0648 \u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u0645\u0634 \u0634\u063A\u0627\u0644\u0629\xBB): \u0628\u0646\u0639\u0631\u0636 \u0627\u0644\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0627\u0644\u0645\u062A\u0627\u062D\u0629
   \u0645\u0646 \u064A\u0648\u062A\u064A\u0648\u0628 + \u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u062D\u064A \u0645\u0646 getPlaybackQuality \u0639\u0644\u0649 \u0627\u0644\u0632\u0631\u0627\u0631\u060C \u0648\u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0637\u0627\u0644\u0628
   \u0628\u064A\u062A\u0637\u0644\u0628 \u0628\u0623\u0641\u0636\u0644 \u0645\u062C\u0647\u0648\u062F (loadVideoById + suggestedQuality + Range) \u2014 \u064A\u0648\u062A\u064A\u0648\u0628
   \u0628\u064A\u0648\u0632\u0651\u0639 \u0627\u0644\u0646\u0647\u0627\u0626\u064A \u062D\u0633\u0628 \u0633\u0631\u0639\u0629 \u0627\u0644\u0646\u062A \u0648\u0628\u064A\u0645\u0643\u0646 \u064A\u062A\u062C\u0627\u0647\u0644 \u0627\u0644\u0637\u0644\u0628\u060C \u0648\u0627\u0644\u0645\u0633\u062A\u0631 \u0645\u0648\u0627\u0641\u0642 \u0635\u0631\u0627\u062D\u0629.
   **\u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0645\u0636\u0645\u0648\u0646\u0629 \u0641\u0639\u0644\u064A\u064B\u0627 = \u0644\u064A\u0646\u0643 \u0645\u0628\u0627\u0634\u0631 (\u0645\u0634 \u064A\u0648\u062A\u064A\u0648\u0628)** \u2014 \u0633\u0627\u0639\u062A\u0647\u0627 \u0627\u0644\u0645\u0634\u063A\u0644
   \u0627\u0644\u0639\u0627\u062F\u064A \u0628\u064A\u0628\u062F\u0651\u0644 \u0627\u0644\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0628\u062C\u062F \u0639\u0628\u0631 HLS \u0623\u0648 \u0628\u064A\u0639\u0631\u0636 \u062C\u0648\u062F\u0629 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 */
var ytQLevels = [], ytQWanted = '';
var YT_Q_ORDER = {tiny:1,small:2,medium:3,large:4,hd720:5,hd1080:6,hd1440:7,hd2160:8,highres:9};
function ytQName(q){ return ({tiny:'144p',small:'240p',medium:'360p',large:'480p',hd720:'720p',hd1080:'1080p',hd1440:'1440p',hd2160:'4K',highres:'\u0623\u0639\u0644\u0649 \u062C\u0648\u062F\u0629'})[q] || '\u062A\u0644\u0642\u0627\u0626\u064A'; }
function ytCurQuality(){ try{ if(playerApi && playerApi.getPlaybackQuality) return String(playerApi.getPlaybackQuality()||''); }catch(e){} return ''; }
function ytUpdateQLabel(){
  var el = document.getElementById('mgQLabel'); if(!el) return;
  var cur = ytCurQuality();
  /* (2026-\u062F) \u0642\u0628\u0644 \u0645\u0627 \u064A\u0648\u062A\u064A\u0648\u0628 \u064A\u062D\u062F\u062F \u0627\u0644\u062A\u064A\u0627\u0631 \u0628\u0646\u0639\u0631\u0636 720p \u2014 \u062F\u064A \u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0645\u062B\u0628\u062A\u0629 */
  el.textContent = cur ? ytQName(cur) : '720p';
}
function ytCollectLevels(){
  if(!fallbackActive){
    try{
      if(playerApi && playerApi.getAvailableQualityLevels){
        var ls = playerApi.getAvailableQualityLevels() || [];
        var real = [];
        for(var i=0;i<ls.length;i++){ if(ls[i] && ls[i] !== 'auto' && real.indexOf(ls[i]) === -1) real.push(ls[i]); }
        if(real.length) ytQLevels = real;
      }
    }catch(e){}
  }
  ytRenderQMenu(); ytUpdateQLabel();
}
function ytRenderQMenu(){
  var m = qMenuEl(); if(!m) return;
  var cur = ytCurQuality();
  var html = '<div class="qHead">\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062C\u0648\u062F\u0629</div>';
  /* (2026-\u062F) \u0642\u0627\u064A\u0645\u0629 \u0645\u0646 \u063A\u064A\u0631 \u062A\u0644\u0642\u0627\u0626\u064A \u0648\u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0645\u0633\u062A\u0648\u0649 \u062A\u062D\u062A 720 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631
     \u0627\u0644\u062D\u0631\u0641\u064A: "\u062B\u0628\u062A\u0647\u0627 \u0644\u064A \u062D\u062A\u0649 720 \u2014 \u0627\u0644360 \u0648\u062D\u0634\u0629 \u062C\u062F\u0627" \u2014 \u0641\u0645\u0641\u064A\u0634 \u0637\u0631\u064A\u0642 \u0644\u0644\u062C\u0648\u062F\u0629
     \u0627\u0644\u0648\u0627\u0637\u064A\u0629 \u062E\u0627\u0644\u0635 \u0648\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0634 \u0628\u064A\u0646\u0632\u0644 \u062A\u062D\u062A 720 \u0639\u0644\u0649 \u0623\u064A \u062C\u0647\u0627\u0632 */
  var sorted = ytQLevels.slice().sort(function(a,b){ return (YT_Q_ORDER[b]||0) - (YT_Q_ORDER[a]||0); });
  var filtered = [];
  for(var f=0;f<sorted.length;f++){ if((YT_Q_ORDER[sorted[f]]||0) >= (YT_Q_ORDER.hd720||0)) filtered.push(sorted[f]); }
  for(var i=0;i<filtered.length;i++){
    var q = filtered[i];
    html += '<div class="qi' + (ytQWanted === q ? ' on' : '') + '" data-q="' + q + '"><span>' + ytQName(q) + '</span><span class="ck">' + (ytQWanted === q ? '\u2713' : '') + '</span></div>';
  }
  html += '<div class="qNote">\u0627\u0644\u062C\u0648\u062F\u0629 \u0645\u062B\u0628\u062A\u0629 \u0639\u0644\u0649 720p \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644 \u2014 \u0648\u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u064A\u0631\u0641\u0639\u0647\u0627 \u0623\u0639\u0644\u0649 \u0644\u0648 \u0627\u0644\u0646\u062A \u064A\u0633\u0645\u062D. \u0648\u0644\u0648 \u0627\u062E\u062A\u0631\u062A \u0645\u0633\u062A\u0648\u0649 \u0628\u0646\u0641\u0633\u0643 \u0647\u0646\u0637\u0644\u0628 \u0648\u0646\u062A\u062D\u0642\u0642 \u0625\u0646\u0647 \u062B\u0628\u062A \u0628\u062C\u062F</div>';
  /* (MG-3) \u0644\u0648 \u0623\u0639\u0644\u0649 \u062C\u0648\u062F\u0629 \u0641\u064A \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0646\u0641\u0633\u0647 \u0636\u0639\u064A\u0641\u0629 \u2014 \u062A\u0648\u0636\u064A\u062D \u0635\u0627\u062F\u0642 + \u0646\u0635\u064A\u062D\u0629 \u0645\u0639\u0627\u0644\u062C\u0629 HD */
  var topQ = sorted.length ? sorted[0] : '';
  if(topQ && (YT_Q_ORDER[topQ] || 0) <= (YT_Q_ORDER.large || 0)){
    html += '<div class="qNote" style="color:rgba(252,211,77,.95)">\u0623\u0639\u0644\u0649 \u062C\u0648\u062F\u0629 \u0645\u062A\u0627\u062D\u0629 \u0641\u064A \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u062F\u0647: ' + ytQName(topQ) + ' \u2014 \u062F\u064A \u062D\u062F\u0648\u062F \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0635\u0644\u064A \u0639\u0644\u0649 \u064A\u0648\u062A\u064A\u0648\u0628 \u0648\u0645\u0641\u064A\u0634 \u0645\u0634\u063A\u0644 \u064A\u0642\u062F\u0631 \u064A\u062E\u062A\u0631\u0639 \u0628\u0643\u0633\u0644\u0627\u062A \u0623\u0639\u0644\u0649. \u0648\u0644\u0648 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0644\u0633\u0647 \u0645\u0631\u0641\u0648\u0639 \u062D\u062F\u064A\u062B\u064B\u0627 \u0639\u0644\u0649 \u064A\u0648\u062A\u064A\u0648\u0628\u060C \u0645\u0639\u0627\u0644\u062C\u0629 HD \u0628\u062A\u0627\u062E\u062F \u0645\u0646 \u0646\u0635 \u0633\u0627\u0639\u0629 \u0644\u0633\u0627\u0639\u0627\u062A \u2014 \u0627\u0633\u062A\u0646\u0649 \u0634\u0648\u064A\u0629 \u0648\u0627\u0631\u062C\u0639 \u0627\u0641\u062A\u062D\u0647 \u062A\u0627\u0646\u064A</div>';
  }
  m.innerHTML = html;
  var items = m.getElementsByClassName('qi');
  for(var j=0;j<items.length;j++){
    (function(item){
      item.addEventListener('click', function(ev){
        ev.preventDefault(); ev.stopPropagation();
        ytSetQuality(String(item.getAttribute('data-q')||'auto'));
      });
    })(items[j]);
  }
}
function ytSetQuality(q){
  ytQWanted = (q === 'auto') ? '' : q;
  qVerifyTries = 0; qVerifyLast = 0;
  try{
    if(playerApi && playerApi.loadVideoById && ytIdCached){
      var cur = 0; try{ cur = playerApi.getCurrentTime()||0; }catch(e){}
      playerApi.loadVideoById(ytIdCached, Math.max(0, Math.floor(cur)), ytQWanted || 'default');
      try{ if(playerApi.setPlaybackQualityRange) playerApi.setPlaybackQualityRange(ytQWanted || 'auto', ytQWanted || 'auto'); }catch(e){}
      try{ playerApi.playVideo(); }catch(e){}
      toast('\u062A\u0645 \u0637\u0644\u0628 \u062C\u0648\u062F\u0629 ' + (ytQWanted ? ytQName(ytQWanted) : '\u062A\u0644\u0642\u0627\u0626\u064A') + ' \u2014 \u0648\u0628\u0646\u0645\u062A\u0623\u0643\u062F \u0625\u0646\u0647\u0627 \u062B\u0628\u062A\u062A \u0628\u062C\u062F');
    } else {
      toast('\u0627\u0644\u062C\u0648\u062F\u0629 \u062A\u0644\u0642\u0627\u0626\u064A\u0629 \u0641\u064A \u0627\u0644\u0648\u0636\u0639 \u062F\u0647');
    }
  }catch(e){}
  closeQMenu();
  ytRenderQMenu(); ytUpdateQLabel();
}

function mountYouTube(){
  var ytId = deobfuscate(CFG.blob, CFG.key);
  if(!ytId){ wrap.innerHTML = '<p style="color:#fca5a5;font-family:sans-serif;padding:24px;direction:rtl">\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648</p>'; return; }
  /* (\u063221) \u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0623\u0635\u0644\u064A \u0646\u0641\u0633\u0647 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A: \xAB\u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u062A\u0627\u0639 \u064A\u0648\u062A\u064A\u0648\u0628 \u0647\u0648 \u0647\u0648
     \u0639\u0634\u0627\u0646 \u0623\u0642\u062F\u0631 \u0623\u062A\u062D\u0643\u0645 \u0641\u064A \u0627\u0644\u062C\u0648\u062F\u0627\u062A.. \u0628\u0633 \u0639\u0644\u0627\u0645\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0644\u064A \u0628\u064A\u062F\u062E\u0644 \u0644\u0644\u0642\u0646\u0627\u0629 \u0648\u0639\u0644\u0627\u0645\u0629
     \u0627\u0633\u0645 \u0627\u0644\u0642\u0646\u0627\u0629 \u0645\u0627 \u064A\u0643\u0648\u0646\u0648\u0634 \u0634\u063A\u0627\u0644\u064A\u0646 \u2014 \u0634\u0641\u062A\u0647\u0627 \u0641\u064A \u0645\u0646\u0635\u0627\u062A \u0643\u062A\u064A\u0631\xBB.
     \u0627\u0644\u062A\u0646\u0641\u064A\u0630:
     \u2022 controls=1 \u2192 \u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u062C\u0648\u0647 \u0627\u0644\u0640 iframe (\u0642\u0627\u064A\u0645\u0629 \u2699 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629
       \u0628\u062A\u063A\u064A\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 \u0628\u062C\u062F 360p\u21921080p + \u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u062D\u0628 + \u0627\u0644\u0633\u0631\u0639\u0629) \u2014 **\u0645\u0641\u064A\u0634 \u0633\u0643\u064A\u0644\u0631
       \u0648\u0645\u0641\u064A\u0634 \u0634\u0631\u064A\u0637 \u0645\u0646 \u0639\u0646\u062F\u0646\u0627** \u0639\u0634\u0627\u0646 \u0627\u0644\u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u062A\u0628\u0627\u0646 \u0628\u0645\u0642\u0627\u0633\u0647\u0627 \u0627\u0644\u0637\u0628\u064A\u0639\u064A.
     \u2022 \u0627\u0644\u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0644\u0645\u0645\u0646\u0648\u0639\u0629 **\u0645\u064A\u062A\u0629** \u0645\u0634 \u0645\u062A\u0634\u0627\u0644\u0629: natTopBlock + ytLogoBlock
       (\u0634\u0641\u0627\u0641\u0629 pointer-events:auto) + \u0627\u0644\u062F\u0631\u0639 \u0627\u0644\u0639\u0644\u0648\u064A \u0627\u0644\u0645\u0631\u0626\u064A.
     \u2022 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0632\u0631\u0627\u0631\u0646\u0627 (fs:0) \u0639\u0634\u0627\u0646 \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0648\u0627\u0644\u062F\u0631\u0648\u0639 \u062A\u0641\u0636\u0644 \u0638\u0627\u0647\u0631\u0629 \u0641\u064A \u0627\u0644\u0645\u0644\u0621. */
  /* (\u063220) \u063A\u0644\u0627\u0641 \u0633\u0643\u0627\u0644\u0631 \u0627\u0644\u062C\u0648\u062F\u0629: new YT.Player \u0628\u064A\u0633\u062A\u0628\u062F\u0644 \u0627\u0644\u062F\u064A\u0641 \u0627\u0644\u0644\u064A \u0628\u064A\u0628\u0646\u064A \u0639\u0644\u064A\u0647
     \u0628\u0627\u0644\u0640 iframe \u0628\u062A\u0627\u0639\u0647 (\u0628\u064A\u0645\u0633\u0643 \u0627\u0644\u0640 id \u0648\u0627\u0644\u0633\u062A\u0627\u064A\u0644 \u0628\u064A\u0641\u0636\u0644) \u2014 \u0641\u0627\u0644\u062D\u0644 \u063A\u0644\u0627\u0641 \u062E\u0627\u0631\u062C\u064A
     **\u0628\u064A\u0641\u0636\u0644 \u0645\u0648\u062C\u0648\u062F** \u0647\u0648 \u0627\u0644\u0644\u064A \u0628\u064A\u062A\u0643\u0648\u0651\u0645 \u0628\u0627\u0644\u0640 scale\u060C \u0648\u0627\u0644\u0645\u0634\u063A\u0644 \u062C\u0648\u0627\u0647 100%\xD7100% */
  var host = document.createElement('div');
  host.id = 'ytHost';
  host.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;background:#000';
  /* (2026-\u06352 \u2014 \u0627\u0644\u0622\u064A\u0641\u0648\u0646): \u0645\u0646 \u063A\u064A\u0631 \u063A\u0644\u0627\u0641 \u0627\u0644\u0633\u0643\u0627\u0644\u0631 \u0639\u0644\u0649 iOS \u2014 \u0645\u0634\u063A\u0644 \u0628\u0645\u0642\u0627\u0633 \u0627\u0644\u0635\u0646\u062F\u0648\u0642
     \u0627\u0644\u062D\u0642\u064A\u0642\u064A 100% \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A transform (\u0632\u064A \u0623\u064A \u0645\u0648\u0642\u0639 \u0639\u0627\u062F\u064A). \u062F\u0647 \u0628\u064A\u0634\u064A\u0644 \u0645\u0646 \u0645\u0633\u0628\u0628\u0627\u062A
     \u062E\u0637\u0623 153 \u0639\u0644\u0649 iOS \u0648\u0628\u064A\u062E\u0644\u064A \u0627\u0644\u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0628\u0645\u0642\u0627\u0633\u0647\u0627 \u0627\u0644\u0637\u0628\u064A\u0639\u064A */
  if(IS_IOS){
    wrap.appendChild(host);
  } else {
    var qWrap = document.createElement('div');
    qWrap.id = 'ytQWrap';
    qWrap.style.cssText = 'position:absolute;top:50%;left:50%;background:#000;transform:translate(-50%,-50%) scale(var(--mgYtS,1));transform-origin:center center';
    qWrap.appendChild(host);
    wrap.appendChild(qWrap);
  }
  /* (\u063220) \u0627\u0644\u0645\u0642\u0627\u0633 \u0641\u0648\u0631\u064B\u0627 \u0642\u0628\u0644 \u0628\u0646\u0627\u0621 \u0627\u0644\u0645\u0634\u063A\u0644 \u0639\u0634\u0627\u0646 \u0627\u0644\u0640 viewport \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u064A\u0648\u0644\u062F HD */
  layoutWrap();
  ensureYtCovers();
  // \u0634\u0627\u0634\u0629 \u0627\u0644\u0628\u062F\u0627\u064A\u0629 \u2014 **\u0635\u0648\u0631\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0645\u0646 \u064A\u0648\u062A\u064A\u0648\u0628** (\u0628\u062A\u063A\u0637\u064A \u0623\u064A \u0639\u0646\u0648\u0627\u0646/
  // \u0628\u0631anding \u0628\u062A\u0627\u0639 \u064A\u0648\u062A\u064A\u0648\u0628 \u0644\u062D\u0638\u0629 \u0627\u0644\u062A\u062D\u0645\u064A\u0644) + \u062F\u0648\u0633\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 = \u0625\u0630\u0646 \u062A\u0634\u063A\u064A\u0644 \u0628\u0627\u0644\u0635\u0648\u062A
  var startOv = document.createElement('div');
  startOv.id='startOv';
  startOv.innerHTML = '<img src="https://i.ytimg.com/vi/' + ytId + '/maxresdefault.jpg" ' +
    'onerror="this.onerror=null;this.src=\\'https://i.ytimg.com/vi/' + ytId + '/hqdefault.jpg\\';" ' +
    'alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;' +
    'filter:brightness(.34) saturate(.92);pointer-events:none">' +
    '<div class="big" style="position:relative"><svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></div><p style="position:relative">\u0627\u0636\u063A\u0637 \u0644\u0644\u0645\u0634\u0627\u0647\u062F\u0629</p>' +
    /* (2026-\u062F) \u0634\u064A\u0628 \u0645\u062F\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0639\u0644\u0649 \u0634\u0627\u0634\u0629 \u0627\u0644\u0628\u062F\u0627\u064A\u0629 \u2014 "\u0644\u0645\u0627 \u064A\u062A\u062C\u0627\u0628 \u064A\u0639\u0631\u0641\u0648\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0642\u062F \u0625\u064A\u0647" */
    '<div id="mgDurChip" style="position:relative;display:none;align-items:center;gap:6px;background:rgba(0,0,0,.7);border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:5px 12px;color:#fff;font-weight:800;font-size:12.5px;font-family:system-ui,sans-serif;direction:ltr"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg><span id="mgDurT"></span></div>';
  startOv.addEventListener('click', function(){ if(!tapOk()) return; startWithWatchdog(); });
  startOv.addEventListener('touchend', function(e){ e.preventDefault(); if(!tapOk()) return; startWithWatchdog(); });
  wrap.appendChild(startOv);
  /* \u0632\u0631\u0627\u0631 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0628\u062A\u0627\u0639\u0646\u0627 \u2014 \u0627\u0644\u0645\u0644\u0621 \u0627\u0644\u0623\u0635\u0644\u064A \u0645\u0642\u0641\u0648\u0644 (fs:0) \u0639\u0634\u0627\u0646 \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643
     \u062A\u0641\u0636\u0644 \u0638\u0627\u0647\u0631\u0629\u060C \u0648\u0632\u0631\u0627\u0631\u0646\u0627 \u0628\u064A\u0643\u0628\u0651\u0631 \u0627\u0644\u0635\u0641\u062D\u0629 \u0643\u0644\u0647\u0627 (\u0648\u0627\u0644\u0623\u0628 \u0647\u0648 \u0627\u0644\u0644\u064A \u064A\u0646\u0641\u0630\u0647 \u062C\u0648\u0647 \u0627\u0644\u0645\u0646\u0635\u0629) */
  var fsb = document.createElement('button');
  fsb.id = 'fsBtn'; fsb.type = 'button';
  fsb.setAttribute('aria-label','\u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629');
  fsb.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
  fsb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); toggleFs(); });
  fsb.addEventListener('touchend', function(e){ e.preventDefault(); e.stopPropagation(); toggleFs(); });
  wrap.appendChild(fsb);
  // \u0634\u0627\u0634\u0629 \u0627\u0644\u0646\u0647\u0627\u064A\u0629 (\u0628\u062A\u063A\u0637\u064A \u0634\u0627\u0634\u0629 \u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0628\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0648\u0627\u0644\u0627\u0642\u062A\u0631\u0627\u062D\u0627\u062A)
  var endOv = document.createElement('div'); endOv.id='endOv';
  endOv.innerHTML = '<p>\u{1F389} \u062E\u0644\u0635\u062A \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u2014 \u0628\u0631\u0627\u0641\u0648 \u0639\u0644\u064A\u0643!</p><button type="button" id="replayBtn">\u0634\u0648\u0641\u0647 \u062A\u0627\u0646\u064A \u21BA</button>';
  wrap.appendChild(endOv);
  document.getElementById('replayBtn').addEventListener('click', function(e){ e.stopPropagation(); try{ playerApi.seekTo(0,true); playerApi.playVideo(); }catch(err){} });
  /* (2026-\u0637) \u062A\u062D\u0645\u064A\u0644 API \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u0644\u0627 \u0627\u0633\u062A\u0633\u0644\u0627\u0645: \u0627\u0644\u0643\u0648\u0644\u0628\u0627\u0643 \u0628\u064A\u062A\u062D\u062F\u062F \u0642\u0628\u0644 \u062D\u0642\u0646 \u0627\u0644\u0633\u0643\u0631\u064A\u0628\u062A
     (\u0642\u0641\u0644 \u0633\u0628\u0627\u0642 \u0627\u0644\u062A\u062D\u0645\u064A\u0644)\u060C \u0648\u0627\u0644\u062A\u062D\u0645\u064A\u0644 \u0628\u064A\u062A\u062C\u062F\u062F \u0643\u0644 3 \u062B\u0648\u0627\u0646\u064A \u0628\u0627\u0644\u062A\u0628\u062F\u064A\u0644 \u0628\u064A\u0646 \u0627\u0644\u0645\u0636\u064A\u0641\u064A\u0646
     (www \u2194 nocookie) \u0645\u0639 \u0643\u0633\u0631 \u0627\u0644\u0643\u0627\u0634 \u2014 \u0645\u0641\u064A\u0634 "\u0628\u064A\u062A\u062C\u0647\u0632 \u0644\u0644\u0623\u0628\u062F" \u062E\u0627\u0644\u0635: \u0625\u0645\u0627 API \u064A\u062C\u0647\u0632
     \u0623\u0648 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0636\u0645\u0648\u0646 (iframe \u0645\u0628\u0627\u0634\u0631 \u0628\u0646\u0641\u0633 \u0627\u0644\u0645\u0648\u0627\u0635\u0641\u0627\u062A) \u064A\u0634\u062A\u063A\u0644 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 */
  ytIdCached = ytId;
  window.onYouTubeIframeAPIReady = apiReadyNow;
  if(window.YT && window.YT.Player){ apiReadyNow(); }
  injectApi(false);
  if(apiTimer){ clearInterval(apiTimer); }
  apiTries = 0;
  apiTimer = setInterval(function(){
    if(playerApi || fallbackActive){ if(apiTimer){ clearInterval(apiTimer); apiTimer = null; } return; }
    apiTries++;
    injectApi((apiTries % 2) === 0);
    if(apiTries === 4){
      var so = document.getElementById('startOv');
      if(so){
        var pm = so.getElementsByTagName('p')[0];
        if(pm) pm.textContent = '\u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0637\u064A\u0621 \u2014 \u062F\u0648\u0633 \u062A\u0627\u0646\u064A \u0648\u0647\u064A\u0634\u062A\u063A\u0644 \u062E\u0644\u0627\u0644 \u0644\u062D\u0638\u0627\u062A';
      }
    }
  }, 3000);
}

function buildPlayer(){
  var ytId = ytIdCached;
  var popts = {
    videoId: ytId,
    width: '100%',
    height: '100%',
    /* (\u063221) **controls:1 \u2014 \u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0646\u0641\u0633\u0647\u0627** (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A:
       \xAB\u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u062A\u0627\u0639 \u064A\u0648\u062A\u064A\u0648\u0628 \u0647\u0648 \u0647\u0648 \u0639\u0634\u0627\u0646 \u0623\u0642\u062F\u0631 \u0623\u062A\u062D\u0643\u0645 \u0641\u064A \u0627\u0644\u062C\u0648\u062F\u0627\u062A\xBB) \u2014 \u0642\u0627\u064A\u0645\u0629 \u2699
       \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0628\u062A\u063A\u064A\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 \u0628\u062C\u062F (360p\u21921080p) + \u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u062D\u0628 + \u0627\u0644\u0633\u0631\u0639\u0629.
       fs:0 \u2192 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0628\u0632\u0627\u0631\u064A\u0631\u0646\u0627 \u0639\u0634\u0627\u0646 \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u062A\u0641\u0636\u0644 \u0638\u0627\u0647\u0631\u0629\u060C
       \u0648\u0627\u0644\u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0644\u0645\u0645\u0646\u0648\u0639\u0629 (\u0627\u0644\u0644\u0648\u062C\u0648/\u0627\u0644\u0642\u0646\u0627\u0629) \u0645\u064A\u062A\u0629 \u0628\u0627\u0644\u0628\u0644\u0648\u0643\u0627\u062A \u0627\u0644\u0634\u0641\u0627\u0641\u0629 */
    playerVars: { autoplay:1, controls:1, rel:0, modestbranding:1, playsinline:1, iv_load_policy:3, cc_load_policy:0, cc_lang_pref:'ar', hl:'ar', fs:0, enablejsapi:1, origin: location.origin },
    events: {
      onReady: function(ev){
        /* \u062A\u0643\u0645\u0644\u0629 \u0627\u0644\u0645\u0634\u0627\u0647\u062F\u0629 \u0628\u0646\u0623\u062C\u0644\u0647\u0627 \u0644\u0623\u0648\u0644 \u0644\u062D\u0638\u0629 \u062A\u0634\u063A\u064A\u0644 \u0641\u0639\u0644\u064A\u0629 \u2014 \u0623\u0639\u0644\u0649 \u0623\u0645\u0627\u0646 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644
           (\u0627\u0644\u0640 seek \u0642\u0628\u0644 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0643\u0627\u0646 \u0628\u0639\u0644\u0651\u0642 \u0627\u0644\u0645\u0634\u063A\u0644 \u0641\u064A \u062D\u0627\u0644\u0629 cued \u0639\u0644\u0649 \u0628\u0639\u0636 \u0627\u0644\u0623\u062C\u0647\u0632\u0629) */
        try{ if(Number(CFG.resume) > 5) pendingResume = Number(CFG.resume); }catch(e){}
        killCaptions();
        /* (2026-\u06331) \u062F\u0641\u0639\u0629 \u0645\u0643\u062B\u0641\u0629 \u0644\u0625\u0628\u0627\u062F\u0629 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0628\u0639\u062F \u0627\u0644\u062C\u0627\u0647\u0632\u064A\u0629 \u2014 \xAB\u062A\u0645\u0646\u0639\u0647 \u0645\u0646\u0639\u0627\u064B \u0628\u0627\u062A\u0627\u064B\xBB:
           0.4/1.2/2.5/4 \u062B\u0648\u0627\u0646\u064A \u2014 \u0644\u0648 \u064A\u0648\u062A\u064A\u0648\u0628 \u062C\u0647\u0632 \u0645\u0648\u062F\u064A\u0648\u0644 \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u0645\u062A\u0623\u062E\u0631 \u0628\u064A\u062A\u0625\u0628\u0627\u062F \u0641\u0648\u0631\u064B\u0627
           + \u0627\u0644\u0625\u0628\u0627\u062F\u0629 \u0627\u0644\u062F\u0648\u0631\u064A\u0629 \u0643\u0644 3 \u062B\u0648\u0627\u0646\u064A \u0634\u063A\u0627\u0644\u0629 \u0632\u064A \u0645\u0627 \u0647\u064A */
        try{
          [400, 1200, 2500, 4000, 6000, 8000].forEach(function(ms){ setTimeout(killCaptions, ms); });
        }catch(e){}
        /* (\u063221) \u0627\u0644\u062C\u0648\u062F\u0629 \u0643\u0644\u0647\u0627 \u0644\u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0623\u0635\u0644\u064A \u2014 \u0645\u0641\u064A\u0634 \u062A\u0644\u0645\u064A\u062D \u0648\u0644\u0627 \u0623\u0631\u0636\u064A\u0629 \u0648\u0644\u0627 \u0642\u0641\u0644:
           \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A \xAB\u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u062A\u0627\u0639 \u064A\u0648\u062A\u064A\u0648\u0628 \u0647\u0648 \u0647\u0648\xBB */
        try{ setMuteIcon(!!(playerApi.isMuted && playerApi.isMuted())); }catch(e){}
        if(pendingStart){ pendingStart = false; startWithWatchdog(); }
        layoutWrap();
      },
      onStateChange: function(ev){
        try{
          if(ev.data === YT.PlayerState.PLAYING){
            /* \u0623\u0648\u0644 \u062A\u0634\u063A\u064A\u0644 \u2192 \u0643\u0645\u0651\u0644 \u0645\u0646 \u0622\u062E\u0631 \u0646\u0642\u0637\u0629 \u0648\u0635\u0644\u0647\u0627 \u0627\u0644\u0637\u0627\u0644\u0628.
               \u0623\u0645\u0627\u0646: \u0644\u0648 \u0627\u0644\u0646\u0642\u0637\u0629 \u0627\u0644\u0645\u062D\u0641\u0648\u0638\u0629 \u0642\u0631\u0628\u062A \u0645\u0646 \u0627\u0644\u0646\u0647\u0627\u064A\u0629 (\u062D\u062A\u0649 999999 \u0628\u062A\u0627\u0639\u062A "\u062E\u0644\u0635") \u2192 \u0646\u0628\u062F\u0623 \u0645\u0646 \u0627\u0644\u0623\u0648\u0644
               \u0639\u0634\u0627\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u064A\u0641\u0636\u0644\u0634 \u0628\u064A\u062F\u0648\u0631 \u0641\u064A \u062D\u0644\u0642\u0629 \u0627\u0644\u0646\u0647\u0627\u064A\u0629 */
            if(pendingResume > 5){
              var rd = 0; try{ rd = playerApi.getDuration() || 0; }catch(e){}
              var posR = pendingResume;
              if(rd && posR >= rd - 5) posR = 0;
              if(posR > 0){ try{ playerApi.seekTo(posR, true); }catch(e){} }
              pendingResume = 0;
            }
            /* \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0645\u0645\u0646\u0648\u0639 \u062E\u0627\u0644\u0635 \u2014 \u0625\u0628\u0627\u062F\u0629 \u0641\u0648\u0631\u064A\u0629 \u0645\u0639 \u0643\u0644 \u062A\u0634\u063A\u064A\u0644 (\u0642\u0631\u0627\u0631 2026-\u0646) */
            killCaptions();
            /* (\u063221) \u0627\u0644\u062C\u0648\u062F\u0629 \u0643\u0644\u0647\u0627 \u0644\u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0623\u0635\u0644\u064A \u2014 \u0645\u0641\u064A\u0634 \u0623\u0631\u0636\u064A\u0629 \u0648\u0644\u0627 \u0642\u0641\u0644 */
            /* \u062F\u0648\u0631\u0629 \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0627\u0644\u0643\u0628\u064A\u0631\u0629 \u0628\u062A\u0634\u062A\u063A\u0644 \u0645\u0639 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 */
            wmRun(true); wmOn();
            setPlayIcon(true);
            /* (2026-\u06483) \u0627\u0644\u0634\u0631\u064A\u0637 \u064A\u062E\u062A\u0641\u064A \u0644\u0648\u062D\u062F\u0647 \u0623\u0648\u0644 \u0645\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0645\u0634\u064A */
            barScheduleHide();
            var so=document.getElementById('startOv'); if(so) so.style.display='none';
            var eo=document.getElementById('endOv'); if(eo) eo.style.display='none';
          } else if(ev.data === YT.PlayerState.PAUSED){
            wmRun(false);
            killCaptions();
            setPlayIcon(false);
            /* (2026-\u06483) \u0627\u0644\u0625\u064A\u0642\u0627\u0641 \u2192 \u0627\u0644\u0634\u0631\u064A\u0637 \u064A\u0631\u062C\u0639 \u064A\u0638\u0647\u0631 \u0641\u0648\u0631\u064B\u0627 */
            barStopHide();
          } else if(ev.data === YT.PlayerState.ENDED){
            wmRun(false);
            setPlayIcon(false);
            barStopHide();
            var eo2=document.getElementById('endOv'); if(eo2) eo2.style.display='flex';
            /* \u0631\u062C\u0648\u0639 \u0644\u0644\u0628\u062F\u0627\u064A\u0629 + \u0648\u0642\u0648\u0641 \u2192 \u0634\u0627\u0634\u0629 \u0627\u0642\u062A\u0631\u0627\u062D\u0627\u062A \u064A\u0648\u062A\u064A\u0648\u0628 \u0639\u0645\u0631\u0647\u0627 \u0645\u0627 \u0628\u062A\u062A\u0631\u0633\u0645 */
            try{ playerApi.seekTo(0,true); playerApi.pauseVideo(); }catch(e){}
            reportEnded();
          }
        }catch(e){}
      },
      onApiChange: function(){
        /* \u0623\u0648\u0644 \u0645\u0627 \u0645\u0648\u062F\u064A\u0648\u0644 \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u064A\u062A\u062C\u0647\u0632 \u2192 \u0628\u064A\u062A\u0625\u0628\u0627\u062F \u0641\u0648\u0631\u064B\u0627 (\u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0645\u0645\u0646\u0648\u0639 \u062E\u0627\u0644\u0635) */
        killCaptions();
      },
      onError: function(ev){
        /* \u064A\u0648\u062A\u064A\u0648\u0628 \u0631\u0641\u0636 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0646\u0641\u0633\u0647 \u2014 \u0645\u0645\u0646\u0648\u0639 \u0627\u0644\u0635\u0645\u062A: \u0633\u0628\u0628 \u0648\u0627\u0636\u062D \u0641\u0648\u0631\u064B\u0627.
           100 = \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0627\u062A\u0645\u0633\u062D/\u062E\u0627\u0635. 2 = \u062A\u0639\u0631\u064A\u0641 \u063A\u0644\u0637 \u2192 \u0631\u0633\u0627\u0644\u0629 \u0641\u0648\u0631\u064A\u0629 (\u0625\u0639\u0627\u062F\u0629 \u0645\u0634 \u0647\u062A\u0646\u0641\u0639).
           101/150/5/auth/153 = \u0645\u0646\u0639 \u062A\u0636\u0645\u064A\u0646 \u0623\u0648 \u0631\u0641\u0636 \u0634\u0628\u0643\u0629 (\u062D\u0645\u0627\u064A\u0629 \u0636\u062F \u0627\u0644\u0628\u0648\u062A\u0627\u062A \u0628\u062A\u0631\u062C\u0639 150
           \u0628\u0631\u0636\u0647) \u2192 \u0645\u062D\u0627\u0648\u0644\u0629 \u0623\u0648\u062A\u0648\u0645\u0627\u062A\u064A\u0643 \u0648\u0627\u062D\u062F\u0629 \u0639\u0644\u0649 youtube-nocookie\u060C \u0648\u0628\u0639\u062F\u0647\u0627
           **\u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0636\u0645\u0648\u0646 (\u0645\u0634\u063A\u0644 \u0645\u0628\u0627\u0634\u0631 embed)** \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u064A\u0634\u062A\u063A\u0644 \u0639\u0644\u0649 \u0623\u064A \u062D\u0627\u0644
           \u0628\u062F\u0644 \u0634\u0627\u0634\u0629 \u0627\u0644\u062E\u0637\u0623 \u0627\u0644\u0645\u064A\u0651\u062A\u0629 (2026-\u0637)
           (2026-\u06352) \u0623\u0648\u0644 \u062D\u0627\u062C\u0629: \u0633\u0637\u062D \u064A\u0648\u062A\u064A\u0648\u0628 \u064A\u062E\u062A\u0641\u064A \u2014 \u0643\u0627\u0631\u062A 153 \u0648\u0632\u0631\u0627\u0631 \u0627\u0644\u0630\u0647\u0627\u0628
           \u0644\u0644\u064A\u0648\u062A\u064A\u0648\u0628 \u0645\u062E\u0635\u0647\u0645\u0634 \u064A\u0628\u0627\u0646\u0648\u0627 \u0648\u0644\u0627 \u064A\u062F\u0648\u0633 \u0639\u0644\u064A\u0647\u0645 \u062D\u062F */
        hideYtSurface();
        var code = '';
        try{ code = String((ev && ev.data) || ''); }catch(e){}
        lastErrCode = code;
        if(wdTimer){ clearInterval(wdTimer); wdTimer = null; }
        if(code === '100' || code === '2'){ showPlayError(msgForYtError(code)); return; }
        if(ytHostKind === 'www' && rebuildTries < 1){ rebuildThenPlay('nocookie'); return; }
        activateFallback('on-error-' + (code || 'auth'));
      }
    }
  };
  /* \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0627\u0644\u062B\u0627\u0646\u064A\u0629 \u0628\u062A\u062A\u0645 \u0639\u0644\u0649 youtube-nocookie.com \u2014 \u0645\u0636\u064A\u0641 \u062A\u0627\u0646\u064A \u0628\u064A\u062A\u062C\u0627\u0648\u0632 \u0628\u0639\u0636
     \u062D\u0627\u0644\u0627\u062A \u0627\u0644\u0631\u0641\u0636 (\u062E\u0637\u0623 153/auth) \u0628\u0646\u0641\u0633 \u0627\u0644\u0640 API \u0628\u0627\u0644\u0638\u0628\u0637 */
  if(ytHostKind === 'nocookie') popts.host = 'https://www.youtube-nocookie.com';
  playerApi = new YT.Player('ytHost', popts);
  /* \u0645\u0624\u0642\u062A \u0627\u0644\u062A\u0642\u062F\u0645/\u0627\u0644\u062C\u0648\u062F\u0629 \u2014 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 \u0628\u0633 \u062D\u062A\u0649 \u0644\u0648 \u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u062A\u0628\u0646\u0649 \u0645\u0646 \u062C\u062F\u064A\u062F */
  if(!tickStarted){
    tickStarted = true;
    setInterval(function(){
    try{
      if(playerApi && playerApi.getCurrentTime){
        var cur = playerApi.getCurrentTime() || 0, dur = playerApi.getDuration() || 0;
        reportProgress(cur, dur);
        mgUpdateProgress();
        /* (2026-\u062F) \u0645\u062F\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648: \u0628\u062A\u0638\u0647\u0631 \u0639\u0644\u0649 \u0634\u0627\u0634\u0629 \u0627\u0644\u0628\u062F\u0627\u064A\u0629 + \u062A\u062A\u0628\u0639\u062A \u0644\u0644\u0633\u064A\u0631\u0641\u0631 \u0645\u0631\u0629
           \u0648\u0627\u062D\u062F\u0629 \u0639\u0634\u0627\u0646 \u0628\u0627\u062F\u062C \u23F1 \u064A\u0638\u0647\u0631 \u0639\u0644\u0649 \u0643\u0631\u0648\u062A \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 */
        if(dur > 0){
          var dch = document.getElementById('mgDurChip');
          if(dch && dch.style.display !== 'flex'){ dch.style.display = 'flex'; var dt = document.getElementById('mgDurT'); if(dt) dt.textContent = fmtTime(dur); }
          if(!durSent && CFG.videoId && String(CFG.videoId).indexOf('gal_') !== 0){
            durSent = true;
            try{ fetch('/api/video-duration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ videoId: CFG.videoId, durationSec: Math.round(dur) }) }).catch(function(){}); }catch(e){}
          }
        }
        /* (\u063221) \u0627\u0644\u062C\u0648\u062F\u0629 \u0643\u0644\u0647\u0627 \u0644\u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0623\u0635\u0644\u064A \u2014 \u0645\u0641\u064A\u0634 \u0623\u0631\u0636\u064A\u0629 \u0648\u0644\u0627 \u062D\u0627\u0631\u0633 \u0648\u0644\u0627 \u0645\u062A\u062D\u0642\u0642 */
        /* (2026-\u06352) \u062D\u0627\u0631\u0633 \u0627\u0644\u0645\u0648\u062A \u0627\u0644\u0645\u0641\u0627\u062C\u0626 \u2014 \u0643\u0627\u0634\u0641 \u062E\u0637\u0623 153 \u0627\u0644\u0635\u0627\u0645\u062A \u0639\u0644\u0649 \u0627\u0644\u0622\u064A\u0641\u0648\u0646 */
        ytFatalCheck();
        /* \u062D\u0627\u0631\u0633 \u0627\u0644\u0646\u0647\u0627\u064A\u0629: \u0644\u0648 \u0634\u0627\u0634\u0629 \u0627\u0644\u0627\u0642\u062A\u0631\u0627\u062D\u0627\u062A \u0647\u062A\u0638\u0647\u0631 (ENDED \u0645\u0627\u062A\u0641\u0648\u062A\u0634) \u2192 \u063A\u0637\u0651\u064A \u0641\u0648\u0631\u064B\u0627 */
        if(ytState()===0){
          var eo3=document.getElementById('endOv');
          if(eo3 && eo3.style.display!=='flex'){ eo3.style.display='flex'; try{ playerApi.seekTo(0,true); playerApi.pauseVideo(); }catch(e){} reportEnded(); }
        }
        /* \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0645\u0645\u0646\u0648\u0639 \u062E\u0627\u0644\u0635 \u2014 \u0625\u0628\u0627\u062F\u0629 \u062F\u0648\u0631\u064A\u0629 \u0643\u0644 3 \u062B\u0648\u0627\u0646\u064A (\u0628\u062A\u0642\u062A\u0644 \u062A\u0631\u062C\u0645\u0629 ASR \u0643\u0645\u0627\u0646):
           \u062D\u062A\u0649 \u0644\u0648 \u064A\u0648\u062A\u064A\u0648\u0628 \u062D\u0627\u0648\u0644 \u064A\u0637\u0644\u0651\u0639 \u0623\u064A \u0633\u0637\u0631\u060C \u0628\u064A\u062A\u0634\u0627\u0644 \u0641\u0648\u0631\u064B\u0627 \u2014 \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0634\u0631\u064A\u0637
           \u0628\u0644\u0648\u0631 \u0645\u0631\u0626\u064A (\u0627\u062A\u0634\u0627\u0644 \u0628\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u2014 \u0643\u0627\u0646 \u0628\u064A\u063A\u0637\u064A \u0632\u0631\u0627\u0631 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u2699) */
        var capNow = Math.floor(Date.now() / 3000);
        if(capNow !== lastCapCheck){
          lastCapCheck = capNow;
          killCaptions();
        }
      }
    }catch(e){}
    }, 1000);
  }
}

/* ============================================================
   \u0645\u0634\u063A\u0651\u0644 \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u2014 **\u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0639\u0627\u062F\u064A** (\u0642\u0631\u0627\u0631 \u0627\u0644\u0645\u0633\u062A\u0631 2026-\u0648)
   \xAB\u063A\u064A\u0631\u0644\u064A \u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u062A\u0627\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A.. \u062E\u0644\u064A\u0647 \u0645\u0634\u063A\u0644 \u0639\u0627\u062F\u064A \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u064A\u0648\u062A\u064A\u0648\u0628
   \u0648\u0644\u0627 \u0623\u064A \u062D\u0627\u062C\u0629 \u062A\u0628\u0642\u0649 \u0645\u0646 \u064A\u0648\u062A\u064A\u0648\u0628.. \u064A\u0643\u0648\u0646 \u0641\u064A\u0647 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0628\u062A\u0627\u0639\u062A \u0627\u0644\u062C\u0648\u062F\u0629..
   \u062A\u0639\u0631\u0641 \u062D\u0627\u062C\u0627\u062A \u062A\u0643\u0648\u0646 \u0634\u0627\u064A\u0641\u0647\u0627\xBB
   ============================================================
   \u2022 \u0634\u0631\u064A\u0637 \u062A\u062D\u0643\u0645 \u0639\u0627\u062F\u064A \u0643\u0627\u0645\u0644 \u0645\u0646 \u0639\u0646\u062F\u0646\u0627: \u062A\u0634\u063A\u064A\u0644/\u0625\u064A\u0642\u0627\u0641 + \u0634\u0631\u064A\u0637 \u062A\u0642\u062F\u0645 \u0628\u0627\u0644\u0633\u062D\u0628
     + **\u0627\u0644\u0648\u0642\u062A (\u0627\u0644\u062D\u0627\u0644\u064A / \u0627\u0644\u0645\u062F\u0629)** + \u0643\u062A\u0645 + **\u2699 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062C\u0648\u062F\u0629** +
     \u0645\u0644\u0621 \u0634\u0627\u0634\u0629 + Mr Sherif ElSayed \u2014 \u0646\u0641\u0633 \u0634\u0643\u0644 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0645\u0639\u062A\u0645\u062F
   \u2022 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062C\u0648\u062F\u0629 \u0634\u063A\u0627\u0644\u0629 \u0628\u062C\u062F:
     - \u0628\u062B HLS (.m3u8) \u2192 \u0642\u0627\u064A\u0645\u0629 \u062D\u0642\u064A\u0642\u064A\u0629 \u0645\u0646 \u0645\u0644\u0641 \u0627\u0644\u0628\u062B (\u062A\u0644\u0642\u0627\u0626\u064A + 1080p/720p/480p\u2026)
       \u0648\u0627\u0644\u062A\u0628\u062F\u064A\u0644 \u0641\u0648\u0631\u064A \u0645\u0646 \u063A\u064A\u0631 \u0625\u0639\u0627\u062F\u0629 \u062A\u062D\u0645\u064A\u0644 (hls.js)
     - \u0645\u0644\u0641 MP4 \u0645\u0628\u0627\u0634\u0631 \u2192 \u0628\u064A\u062A\u0634\u063A\u0651\u0644 \u0628\u062C\u0648\u062F\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u062B\u0627\u0628\u062A\u0629 \u0648\u0627\u0644\u0642\u0627\u064A\u0645\u0629 \u062A\u0639\u0631\u0636\u0647\u0627
       \u2014 \u062F\u0647 \u0627\u0644\u062D\u0644 \u0627\u0644\u062C\u0630\u0631\u064A \u0644\u0645\u0634\u0643\u0644\u0629 \xAB\u0645\u062E\u062A\u0627\u0631 1080 \u0648\u0628\u064A\u062B\u0628\u062A \u0639\u0644\u0649 360\xBB:
       \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0635\u0644\u064A 1080 \u0628\u064A\u0641\u0636\u0644 1080 \u2014 \u0645\u0641\u064A\u0634 \u062D\u062F \u0628\u064A\u0642\u0644\u0644\u0647 \u062E\u0627\u0644\u0635
   \u2022 \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0645\u0645\u0646\u0648\u0639 \u0632\u064A \u0645\u0627 \u0647\u0648: \u0625\u062A\u0644\u0627\u0641 \u0623\u064A tracks \u0645\u062F\u0645\u062C\u0629 + \u0645\u0641\u064A\u0634 \u0632\u0631\u0627\u0631 CC \u0623\u0635\u0644\u064B\u0627
   \u2022 \u0643\u0644 \u0627\u0644\u062D\u0645\u0627\u064A\u0627\u062A \u0634\u063A\u0627\u0644\u0629: \u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 + \u062F\u0631\u0648\u0639 + \u0645\u0646\u0639 \u0643\u0644\u064A\u0643 \u064A\u0645\u064A\u0646/\u0645\u0641\u0627\u062A\u064A\u062D + \u062A\u0630\u0627\u0643\u0631 */
var fileApi = null, hlsApi = null, hlsLevels = [], hlsAuto = true, hlsCurIdx = -1;
var fileQualityLabel = '';
/* (\u064835) \u062C\u0648\u062F\u0627\u062A Cloudinary \u2014 \u0644\u064A\u0646\u0643\u0627\u062A Cloudinary \u0628\u064A\u0627\u062E\u062F\u0648\u0627 \u0642\u0627\u064A\u0645\u0629 \u062C\u0648\u062F\u0627\u062A \u062D\u0642\u064A\u0642\u064A\u0629:
   \u0628\u0646\u0628\u062F\u0651\u0644 transformations \u0627\u0644\u0631\u0627\u0628\u0637 (c_scale,h_X,q_auto) \u0648\u0633\u064A\u0631\u0641\u0631\u0647\u0645 \u0628\u064A\u0642\u0644\u0644 \u0627\u0644\u062C\u0648\u062F\u0629
   \u0641\u0639\u0644\u064A\u064B\u0627 \u2014 1080 \u062A\u0628\u0642\u0649 720/480/360 \u0645\u0646 \u063A\u064A\u0631 \u0645\u0627 \u0646\u0644\u0645\u0633 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0635\u0644\u064A */
var cloudBase = '', cloudLevels = [], cloudCur = -1;
/* (2026-\u06353) \u062C\u0648\u062F\u0627\u062A archive.org \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u2014 \u062C\u0627\u064A\u0647 \u0645\u0646 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0645\u0646 metadata \u0627\u0644\u0639\u0646\u0635\u0631.
   \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A = \u0623\u0639\u0644\u0649 \u062C\u0648\u062F\u0629 (\u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0628\u064A\u062D\u0637 fileUrl = \u0623\u0639\u0644\u0649 \u0646\u0633\u062E\u0629) \u2014 \u0648\u0627\u0644\u0645\u0633\u062A\u0631 \u064A\u0628\u062F\u0651\u0644 \u0628\u0631\u0627\u062D\u062A\u0647 */
var archLevels = (CFG.archive && CFG.archive.length) ? CFG.archive : [];
var archCur = 0;
function fmtTime(s){
  s = Math.max(0, Math.floor(Number(s) || 0));
  var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  var ss = (x < 10 ? '0' : '') + x;
  return h ? (h + ':' + (m < 10 ? '0' : '') + m + ':' + ss) : (m + ':' + ss);
}
function hLabel(h){
  h = Number(h) || 0;
  var names = {2160:'4K', 1440:'1440p', 1080:'1080p', 720:'720p', 480:'480p', 360:'360p', 240:'240p', 144:'144p'};
  return names[h] || (h ? (h + 'p') : '\u0623\u0635\u0644\u064A\u0629');
}
/* (\u064835) \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0644\u064A\u0646\u0643 Cloudinary \u0627\u0644\u0646\u0636\u064A\u0641 \u2014 \u0628\u0646\u0644\u0627\u0642\u064A \u0646\u0633\u062E\u0629 v123 \u0645\u0646 \u0627\u0644\u0622\u062E\u0631
   \u0648\u0646\u0627\u062E\u062F \u0643\u0644 \u0627\u0644\u0644\u064A \u0628\u0639\u062F\u0647\u0627 (\u0627\u0644\u0641\u0648\u0644\u062F\u0631\u0627\u062A + \u0627\u0633\u0645 \u0627\u0644\u0645\u0644\u0641) \u0648\u0628\u0646\u0634\u064A\u0644 \u0623\u064A transformations \u0642\u062F\u064A\u0645\u0629 */
function cloudVariants(src){
  try{
    var idx = src.indexOf('/video/upload/');
    if(idx < 0) return 0;
    var head = src.slice(0, idx + 14);
    var tail = src.slice(idx + 14);
    var parts = tail.split('/');
    var vi = -1;
    for(var i = parts.length - 1; i >= 0; i--){
      if(/^v[0-9]+$/.test(parts[i])){ vi = i; break; }
    }
    cloudBase = (vi >= 0) ? (head + parts.slice(vi).join('/')) : (head + tail);
    return 1;
  }catch(e){ return 0 }
}
function cloudUrlFor(h){
  if(!cloudBase) return '';
  /* (\u062A\u0635\u0644\u064A\u0628) -1 \u0623\u0648 0 = \u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u2014 \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A transformations
     (\u0645\u0646 \u063A\u064A\u0631 \u0627\u0644\u0634\u0631\u0637 \u062F\u0647 \u0643\u0627\u0646 -1 \u0628\u064A\u062A\u0628\u0646\u064A \u0644\u064A\u0646\u0643 \u0628\u0627\u064A\u0638 c_scale,h_-1) */
  if(!h || h < 0) return cloudBase;
  return cloudBase.replace('/video/upload/', '/video/upload/c_scale,h_' + h + ',q_auto/');
}
/* (\u064835) \u062A\u0628\u062F\u064A\u0644 \u0627\u0644\u062C\u0648\u062F\u0629 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0645\u0643\u0627\u0646 \u2014 \u0646\u0641\u0633 \u0627\u0644\u062B\u0627\u0646\u064A\u0629 \u0648\u0646\u0641\u0633 \u062D\u0627\u0644\u0629 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 */
function switchCloudQuality(h){
  try{
    var v = fileApi; if(!v || !cloudBase) return;
    var cur = v.currentTime, wasPlaying = !v.paused;
    cloudCur = h;
    v.src = cloudUrlFor(h);
    v.load();
    var once = function(){
      try{ v.removeEventListener('loadedmetadata', once); }catch(e2){}
      try{ if(cur > 0 && v.duration && cur < v.duration - 1) v.currentTime = cur; }catch(e2){}
      if(wasPlaying){ try{ var pp = v.play(); if(pp && pp.catch) pp.catch(function(){}); }catch(e2){} }
    };
    v.addEventListener('loadedmetadata', once);
    updateQLabel(); renderQMenu();
  }catch(e){}
}
/* (2026-\u06353) \u062A\u0628\u062F\u064A\u0644 \u062C\u0648\u062F\u0629 archive.org \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0645\u0643\u0627\u0646 \u2014 \u0646\u0641\u0633 \u0627\u0644\u062B\u0627\u0646\u064A\u0629 \u0648\u0646\u0641\u0633 \u062D\u0627\u0644\u0629 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 */
function switchArchiveQuality(i){
  try{
    var v = fileApi; if(!v || !archLevels[i] || !archLevels[i].url) return;
    var cur = v.currentTime, wasPlaying = !v.paused;
    archCur = i;
    fileQualityLabel = '';
    v.src = archLevels[i].url;
    v.load();
    var once = function(){
      try{ v.removeEventListener('loadedmetadata', once); }catch(e2){}
      try{ if(cur > 0 && v.duration && cur < v.duration - 1) v.currentTime = cur; }catch(e2){}
      if(wasPlaying){ try{ var pp = v.play(); if(pp && pp.catch) pp.catch(function(){}); }catch(e2){} }
    };
    v.addEventListener('loadedmetadata', once);
    updateQLabel(); renderQMenu();
  }catch(e){}
}
/*Z19F-START*/
/* ===== (\u063219) \u0634\u0628\u0643\u0629 \u0623\u0645\u0627\u0646 archive.org \u0645\u0646 \u062C\u0647\u0627\u0632 \u0627\u0644\u0637\u0627\u0644\u0628 \u0646\u0641\u0633\u0647 =====
   \u0644\u0648 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0645\u0627 \u0642\u062F\u0631\u0634 \u064A\u062C\u064A\u0628 \u0645\u064A\u062A\u0627\u062F\u0627\u062A\u0627 \u0627\u0644\u0639\u0646\u0635\u0631 (\u0634\u0628\u0643\u0629/\u062A\u0627\u064A\u0645 \u0622\u0648\u062A)\u060C \u0627\u0644\u0645\u062A\u0635\u0641\u062D \u0628\u064A\u062C\u064A\u0628\u0647\u0627
   \u0628\u0646\u0641\u0633\u0647 \u0645\u0646 archive.org (\u0645\u0634 \u0645\u062D\u062C\u0648\u0628\u0629 \u0645\u0646 \u0627\u0644\u0623\u062C\u0647\u0632\u0629) \u0648\u064A\u0628\u0646\u064A \u0642\u0627\u064A\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0627\u062A \u2014
   \u0648\u0644\u0648 \u0644\u0633\u0647 \u0641\u064A \u0623\u0648\u0644 \u0627\u0644\u062F\u0631\u0633 \u0628\u064A\u0628\u062F\u0651\u0644 \u0641\u0648\u0631\u064B\u0627 \u0644\u0623\u0639\u0644\u0649 \u062C\u0648\u062F\u0629 \u0645\u0646 \u0646\u0641\u0633 \u0627\u0644\u062F\u0631\u0633 \u0628\u0646\u0641\u0633 \u0627\u0644\u062B\u0627\u0646\u064A\u0629.
   \u0627\u0644\u0641\u0646\u0643\u0634\u0646\u0632 \u062F\u064A \u0646\u0642\u064A\u0629 (\u0645\u0646 \u063A\u064A\u0631 DOM) \u0639\u0634\u0627\u0646 \u062A\u062A\u0627\u062E\u062A\u0628\u0631 \u0645\u0646 \u0627\u0644\u0643\u0648\u062F \u0627\u0644\u0645\u062A\u0634\u062D\u0646 \u0646\u0641\u0633\u0647 */
function archIdOf(u){
  var s = String(u || '');
  var m = s.match(/archive\\.org\\/(?:download|details|embed|metadata)\\/([^\\/\\?#]+)/i) || s.match(/archive\\.org\\/(?:\\d+\\/)?items\\/([^\\/\\?#]+)/i);
  return m ? decodeURIComponent(m[1]) : '';
}
function archFileName(u){
  try{ var s = String(u || '').split('?')[0].split('#')[0]; var p = s.split('/'); return decodeURIComponent(p[p.length - 1] || ''); }catch(e){ return ''; }
}
function archBaseName(u){
  try{ var s = archFileName(u).replace(/\\.(mp4|m4v|mkv|webm|mov|ogv)$/i, ''); return s.replace(/_(512kb|h\\.264|hd|hq|ia|mp4|smart|thumb)$/i, '').toLowerCase(); }catch(e){ return ''; }
}
function archBuildLevels(id, j){
  try{
    var files = (j && j.files) || [], vids = [];
    for(var i = 0; i < files.length; i++){
      var f = files[i] || {}, nm = String(f.name || '');
      if(!/\\.(mp4|m4v|mkv|webm|mov|ogv)$/i.test(nm)) continue;
      if(/(_thumbs|\\.ia\\.|_source\\.)/i.test(nm)) continue;
      if(f.source === 'original' && /\\.(avi|mpg|mpeg)$/i.test(nm)) continue;
      vids.push({ h: parseInt(String(f.height || ''), 10) || 0, name: nm, size: parseInt(String(f.size || ''), 10) || 0, src: String(f.source || '') });
    }
    if(!vids.length) return null;
    function origTop(v){ return (v.src === 'original' && /\\.(mp4|m4v|mkv|webm|mov|ogv)$/i.test(v.name)) ? 1 : 0; }
    vids.sort(function(a, b){
      var ao = origTop(a), bo = origTop(b);
      if(ao !== bo) return bo - ao;
      if(a.h !== b.h) return b.h - a.h;
      return b.size - a.size;
    });
    var out = [], seen = {};
    for(var i2 = 0; i2 < vids.length; i2++){
      var key = vids[i2].src === 'original' ? ('orig:' + vids[i2].name) : String(vids[i2].h);
      if(seen[key]) continue;
      seen[key] = true;
      var fp = vids[i2].name.split('/').map(encodeURIComponent).join('/');
      out.push({ h: vids[i2].h, url: 'https://archive.org/download/' + encodeURIComponent(id) + '/' + fp });
    }
    if(out.length < 2) return null;
    return out;
  }catch(e){ return null; }
}
var archTried = false;
function archClientFallback(){
  try{
    if(archTried || archLevels.length || CFG.kind !== 'file') return;
    var id = archIdOf(String(CFG.fileUrl || ''));
    if(!id) return;
    archTried = true;
    fetch('https://archive.org/metadata/' + encodeURIComponent(id), { cache: 'no-store' })
      .then(function(r){ return r.ok ? r.json() : null })
      .then(function(j){
        try{
          var lv = archBuildLevels(id, j);
          if(!lv || !lv.length) return;
          archLevels = lv;
          var curName = archFileName(String(CFG.fileUrl || ''));
          var matched = -1;
          for(var z = 0; z < lv.length; z++){ if(archFileName(lv[z].url) === curName){ matched = z; break; } }
          if(matched < 0){
            var cb = archBaseName(String(CFG.fileUrl || ''));
            if(cb){ for(var z2 = 0; z2 < lv.length; z2++){ if(archBaseName(lv[z2].url) === cb){ matched = z2; break; } } }
          }
          archCur = matched >= 0 ? matched : 0;
          var v = fileApi;
          /* \u0644\u0633\u0647 \u0641\u064A \u0623\u0648\u0644 \u0627\u0644\u062F\u0631\u0633 (\u0623\u0648 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u062D\u0627\u0644\u064A \u0628\u0627\u064A\u0638) \u0648\u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0645\u0634 \u0623\u0639\u0644\u0649
             \u062C\u0648\u062F\u0629 \u0645\u0646 \u0646\u0641\u0633 \u0627\u0644\u062F\u0631\u0633 \u2192 \u0646\u0628\u062F\u0651\u0644 \u0641\u0648\u0631\u064B\u0627 \u0628\u0646\u0641\u0633 \u0627\u0644\u062B\u0627\u0646\u064A\u0629 (\u0627\u0644\u0625\u0646\u0642\u0627\u0630 \u0641\u064A \u0623\u064A \u0648\u0642\u062A
             \u0644\u0648 \u0627\u0644\u0645\u0644\u0641 \u0628\u0627\u0638 \u2014 \u0648\u0627\u0644\u062A\u0631\u0642\u064A\u0629 \u0627\u0644\u0633\u0644\u0633\u0629 \u0641\u064A \u0623\u0648\u0644 \u0627\u0644\u062F\u0631\u0633 \u0645\u0646 \u063A\u064A\u0631 \u0642\u0637\u064A\u0639\u0629) */
          if(v && (v.currentTime < 5 || v.error) && archCur !== 0 && archBaseName(lv[0].url) === archBaseName(lv[archCur].url)){
            var cur = v.currentTime, wasPlaying = !v.paused;
            archCur = 0;
            v.src = lv[0].url; v.load();
            var once = function(){
              try{ v.removeEventListener('loadedmetadata', once); }catch(e2){}
              try{ if(cur > 0 && v.duration && cur < v.duration - 1) v.currentTime = cur; }catch(e2){}
              if(wasPlaying){ try{ var pp = v.play(); if(pp && pp.catch) pp.catch(function(){}); }catch(e2){} }
            };
            v.addEventListener('loadedmetadata', once);
          }
          fileQualityLabel = '';
          renderQMenu(); updateQLabel();
        }catch(e){}
      })
      .catch(function(){});
  }catch(e){}
}
/*Z19F-END*/
/* \u0631\u0633\u0627\u064A\u0644 \u0623\u062E\u0637\u0627\u0621 \u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0639\u0627\u062F\u064A \u2014 \u0634\u0627\u0634\u0629 \u0648\u0627\u0636\u062D\u0629 + \u0632\u0631\u0627\u0631 \u0625\u0639\u0627\u062F\u0629 */
function fileError(msg){
  var ov = document.getElementById('fileErrOv');
  if(!ov){
    ov = document.createElement('div'); ov.id = 'fileErrOv';
    ov.style.cssText = 'position:absolute;inset:0;z-index:85;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(2,2,8,.92)';
    ov.innerHTML = '<p style="color:#fff;font-size:13.5px;font-weight:700;max-width:82%;text-align:center;line-height:1.95;margin:0;direction:rtl"></p>' +
      '<button type="button" style="padding:10px 22px;border-radius:10px;border:0;background:#fff;color:#111;font-weight:800;font-size:13px;cursor:pointer;font-family:system-ui,sans-serif">\u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A \u21BB</button>';
    ov.getElementsByTagName('button')[0].addEventListener('click', function(){ try{ location.reload(); }catch(e){} });
    wrap.appendChild(ov);
  }
  ov.style.display = 'flex';
  try{ ov.getElementsByTagName('p')[0].textContent = msg; }catch(e){}
}
/* ===== \u0642\u0627\u064A\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u2699 (\u0638\u0627\u0647\u0631\u0629 \u0648\u0634\u063A\u0627\u0644\u0629 \u2014 \u0627\u0644\u0637\u0644\u0628 \u0627\u0644\u0623\u0633\u0627\u0633\u064A \u0644\u0644\u0645\u0633\u062A\u0631) ===== */
function qMenuEl(){ return document.getElementById('mgQMenu'); }
function closeQMenu(){ var m = qMenuEl(); if(m) m.classList.remove('open'); }
function updateQLabel(){
  var el = document.getElementById('mgQLabel'); if(!el) return;
  if(hlsLevels.length){
    if(hlsAuto){
      var hh = (hlsCurIdx >= 0 && hlsLevels[hlsCurIdx]) ? hlsLevels[hlsCurIdx].h : 0;
      el.textContent = hh ? ('\u062A\u0644\u0642\u0627\u0626\u064A \u2022 ' + hLabel(hh)) : '\u062A\u0644\u0642\u0627\u0626\u064A';
    } else {
      el.textContent = hLabel((hlsLevels[hlsCurIdx] || {}).h);
    }
  } else if(archLevels.length){
    /* (2026-\u06353) archive.org \u2014 \u0627\u0644\u0644\u064A\u0628\u0644 \u0645\u0646 \u0627\u0644\u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0645\u062E\u062A\u0627\u0631 */
    var ah = (archLevels[archCur] || {}).h || 0;
    el.textContent = hLabel(ah);
  } else if(CFG.cloudinary && cloudBase){
    el.textContent = (cloudCur === -1) ? (fileQualityLabel || '\u0623\u0635\u0644\u064A\u0629') : hLabel(cloudCur);
  } else {
    el.textContent = fileQualityLabel || '\u0623\u0635\u0644\u064A\u0629';
  }
}
function renderQMenu(){
  var m = qMenuEl(); if(!m) return;
  var html = '<div class="qHead">\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062C\u0648\u062F\u0629</div>';
  if(hlsLevels.length){
    /* (2026-\u062F) \u0645\u0646 \u063A\u064A\u0631 \u062A\u0644\u0642\u0627\u0626\u064A \u0648\u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0645\u0633\u062A\u0648\u0649 \u062A\u062D\u062A 720 \u2014 \u0646\u0641\u0633 \u0633\u064A\u0627\u0633\u0629 \u064A\u0648\u062A\u064A\u0648\u0628
       (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631: "\u062B\u0628\u062A\u0647\u0627 \u062D\u062A\u0649 720 \u2014 \u0627\u0644360 \u0648\u062D\u0634\u0629 \u062C\u062F\u0627") */
    var sorted = hlsLevels.map(function(l, i){ return { h: l.h, i: i }; }).sort(function(a, b){ return (b.h || 0) - (a.h || 0); });
    var hd = [];
    for(var s2 = 0; s2 < sorted.length; s2++){ if((sorted[s2].h || 0) >= 720) hd.push(sorted[s2]); }
    if(!hd.length) hd = sorted; /* \u0627\u0644\u0628\u062B \u0646\u0641\u0633\u0647 \u0643\u0644\u0647 \u0623\u0642\u0644 \u0645\u0646 720 \u2192 \u0646\u0639\u0631\u0636 \u0627\u0644\u0645\u062A\u0627\u062D \u0628\u0635\u062F\u0642 */
    for(var i = 0; i < hd.length; i++){
      var L = hd[i];
      html += '<div class="qi' + (!hlsAuto && hlsCurIdx === L.i ? ' on' : '') + '" data-lv="' + L.i + '"><span>' + hLabel(L.h) + '</span><span class="ck">' + ((!hlsAuto && hlsCurIdx === L.i) ? '\u2713' : '') + '</span></div>';
    }
  } else if(archLevels.length){
    /* (2026-\u06353) \u062C\u0648\u062F\u0627\u062A archive.org \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u2014 \u0627\u0644\u0623\u0639\u0644\u0649 \u0645\u062E\u062A\u0627\u0631\u0629 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 \u0648\u0627\u0644\u0628\u0627\u0642\u064A \u0628\u0631\u0627\u062D\u062A\u0643 */
    for(var ai = 0; ai < archLevels.length; ai++){
      var AL = archLevels[ai];
      html += '<div class="qi' + (archCur === ai ? ' on' : '') + '" data-aq="' + ai + '"><span>' + esc(hLabel(AL.h || 0)) + '</span><span class="ck">' + (archCur === ai ? '\u2713' : '') + '</span></div>';
    }
    html += '<div class="qNote">\u062F\u064A \u0646\u0633\u062E archive.org \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0644\u0644\u0641\u064A\u062F\u064A\u0648 \u062F\u0647 \u2014 \u0628\u064A\u0641\u062A\u062D \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 \u0628\u0623\u0639\u0644\u0649 \u062C\u0648\u062F\u0629 \u0645\u062A\u0627\u062D\u0629</div>';
  } else if(CFG.cloudinary && cloudBase){
    /* (\u064835) \u062C\u0648\u062F\u0627\u062A Cloudinary \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u2014 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 + \u062A\u0635\u063A\u064A\u0631 \u0644\u062D\u062F \u0645\u0627 */
    html += '<div class="qi' + (cloudCur === -1 ? ' on' : '') + '" data-cq="-1"><span>' + esc(fileQualityLabel || '\u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629') + '</span><span class="ck">' + (cloudCur === -1 ? '\u2713' : '') + '</span></div>';
    for(var k = cloudLevels.length - 1; k >= 0; k--){
      var H = cloudLevels[k];
      html += '<div class="qi' + (cloudCur === H ? ' on' : '') + '" data-cq="' + H + '"><span>' + hLabel(H) + '</span><span class="ck">' + (cloudCur === H ? '\u2713' : '') + '</span></div>';
    }
  } else {
    html += '<div class="qi on"><span>' + esc(fileQualityLabel || '\u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629') + '</span><span class="ck">\u2713</span></div>';
    html += '<div class="qNote">\u0627\u0644\u0645\u0644\u0641 \u0628\u064A\u062A\u0634\u063A\u0651\u0644 \u0628\u062C\u0648\u062F\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629</div>';
  }
  m.innerHTML = html;
  var items = m.getElementsByClassName('qi');
  for(var j = 0; j < items.length; j++){
    (function(item){
      item.addEventListener('click', function(ev){
        ev.preventDefault(); ev.stopPropagation();
        /* (2026-\u06353) \u062C\u0648\u062F\u0627\u062A archive.org */
        var aq = item.getAttribute('data-aq');
        if(aq !== null){ switchArchiveQuality(parseInt(aq, 10)); closeQMenu(); return; }
        /* (\u064835) \u062C\u0648\u062F\u0627\u062A Cloudinary */
        var cq = item.getAttribute('data-cq');
        if(cq !== null){ switchCloudQuality(parseInt(cq, 10)); closeQMenu(); return; }
        var lv = parseInt(item.getAttribute('data-lv'), 10);
        if(hlsApi && hlsLevels.length && !isNaN(lv)){
          hlsAuto = (lv === -1);
          try{ hlsApi.currentLevel = lv; }catch(e){}
          if(!hlsAuto) hlsCurIdx = lv;
          renderQMenu(); updateQLabel();
        }
        closeQMenu();
      });
    })(items[j]);
  }
}
/* ===== \u0628\u062B HLS (.m3u8) \u2014 \u0645\u0633\u062A\u0648\u064A\u0627\u062A \u062C\u0648\u062F\u0629 \u062D\u0642\u064A\u0642\u064A\u0629 \u0645\u0646 \u0645\u0644\u0641 \u0627\u0644\u0628\u062B ===== */
function setupHls(url){
  function nativeHls(){ try{ return !!(fileApi && fileApi.canPlayType && fileApi.canPlayType('application/vnd.apple.mpegurl')); }catch(e){ return false; } }
  function boot(){
    var Hls = window.Hls;
    if(!Hls || !Hls.isSupported || !Hls.isSupported()){
      if(nativeHls()){ fileApi.src = url; return; }
      fileError('\u0627\u0644\u0645\u062A\u0635\u0641\u062D \u062F\u0647 \u0645\u0634 \u0628\u064A\u062F\u0639\u0645 \u0628\u062B HLS \u2014 \u062C\u0631\u0628 \u0643\u0631\u0648\u0645 \u0623\u0648 \u0628\u0644\u063A \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u0649');
      return;
    }
    try{
      var hls = new Hls({ enableWorker: true });
      hlsApi = hls;
      hls.loadSource(url);
      hls.attachMedia(fileApi);
      hls.on(Hls.Events.MANIFEST_PARSED, function(ev, data){
        try{
          var ls = (data && data.levels) || [];
          hlsLevels = [];
          for(var i = 0; i < ls.length; i++){ hlsLevels.push({ h: ls[i].height || 0 }); }
          hlsAuto = true; hlsCurIdx = -1;
          renderQMenu(); updateQLabel();
        }catch(e){}
      });
      hls.on(Hls.Events.LEVEL_SWITCHED, function(ev, data){
        try{
          if(data && typeof data.level === 'number'){
            hlsCurIdx = data.level; updateQLabel();
            var mm = qMenuEl(); if(mm && mm.classList.contains('open')) renderQMenu();
          }
        }catch(e){}
      });
      hls.on(Hls.Events.ERROR, function(ev, data){
        try{
          if(data && data.fatal){
            if(data.type === Hls.ErrorTypes.NETWORK_ERROR){ hls.startLoad(); }
            else if(data.type === Hls.ErrorTypes.MEDIA_ERROR){ hls.recoverMediaError(); }
            else { fileError('\u0645\u0635\u062F\u0631 \u0627\u0644\u0628\u062B \u0645\u0634 \u0645\u062A\u0627\u062D \u062F\u0644\u0648\u0642\u062A\u064A \u2014 \u0627\u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0646\u062A \u0648\u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A\u060C \u0648\u0644\u0648 \u062A\u0643\u0631\u0631\u062A \u0628\u0644\u063A \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u0649'); }
          }
        }catch(e){}
      });
    }catch(e){ fileError('\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0628\u062B \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A'); }
  }
  if(window.Hls){ boot(); return; }
  var s = document.createElement('script');
  s.src = '/hls.min.js';
  s.onload = function(){ boot(); };
  s.onerror = function(){
    if(nativeHls()){ fileApi.src = url; return; }
    fileError('\u0645\u0634 \u0642\u0627\u062F\u0631\u064A\u0646 \u0646\u062D\u0645\u0651\u0644 \u0645\u0634\u063A\u0644 \u0627\u0644\u0628\u062B \u2014 \u0627\u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0646\u062A \u0648\u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A');
  };
  document.head.appendChild(s);
}
/* ===== \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u062A\u0642\u062F\u0645 + \u0627\u0644\u0648\u0642\u062A \u0641\u064A \u0634\u0631\u064A\u0637 \u0627\u0644\u0645\u0644\u0641\u0627\u062A ===== */
function fileUpdateProgress(){
  var v = fileApi; if(!v) return;
  var d = v.duration || 0;
  var fl = document.getElementById('mgFill'), bf = document.getElementById('mgBuf'), tl = document.getElementById('mgTime');
  var thmb2 = document.getElementById('mgThumb');
  if(fl && d) fl.style.width = Math.min(100, (v.currentTime / d) * 100) + '%';
  if(thmb2 && d) thmb2.style.left = Math.min(100, (v.currentTime / d) * 100) + '%';
  if(bf && d){ try{ var b = v.buffered; var end = b.length ? b.end(b.length - 1) : 0; bf.style.width = Math.min(100, (end / d) * 100) + '%'; }catch(e){} }
  if(tl) tl.textContent = fmtTime(v.currentTime) + ' / ' + (d ? fmtTime(d) : '\u2026');
}
/* ===== \u0628\u0646\u0627\u0621 \u0634\u0631\u064A\u0637 \u0627\u0644\u062A\u062D\u0643\u0645 \u0627\u0644\u0639\u0627\u062F\u064A (\u0646\u0641\u0633 \u0634\u0643\u0644 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0645\u0639\u062A\u0645\u062F) ===== */
function buildFileBar(){
  if(document.getElementById('mgBar')) return;
  var bar = document.createElement('div'); bar.id = 'mgBar';
  var v = fileApi;
  var play = document.createElement('button'); play.id = 'mgPlay'; play.type = 'button'; play.className = 'mBtn';
  play.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); try{ if(v.paused){ v.play(); } else { v.pause(); } }catch(err){} });
  var tw = document.createElement('div'); tw.id = 'mgTrackWrap';
  tw.innerHTML = '<div id="mgTrack"><div id="mgBuf"></div><div id="mgFill"></div><div id="mgThumb"></div></div>';
  var fSeeking = false;
  function fSeekTo(clientX){
    try{
      var tr = document.getElementById('mgTrack'); if(!tr) return;
      var r = tr.getBoundingClientRect(); if(!r.width) return;
      var d = v.duration || 0; if(!d) return;
      var frac = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
      v.currentTime = frac * d;
      var fl = document.getElementById('mgFill'); if(fl) fl.style.width = (frac * 100) + '%';
    }catch(e){}
  }
  tw.addEventListener('pointerdown', function(e){ e.preventDefault(); fSeeking = true; try{ tw.classList.add('seeking'); }catch(err){} try{ if(e.target.setPointerCapture) e.target.setPointerCapture(e.pointerId); }catch(err){} fSeekTo(e.clientX); });
  tw.addEventListener('pointermove', function(e){ if(fSeeking) fSeekTo(e.clientX); });
  tw.addEventListener('pointerup', function(){ fSeeking = false; try{ tw.classList.remove('seeking'); }catch(err){} });
  tw.addEventListener('pointercancel', function(){ fSeeking = false; try{ tw.classList.remove('seeking'); }catch(err){} });
  var time = document.createElement('span'); time.id = 'mgTime'; time.textContent = '0:00 / \u2026';
  var mute = document.createElement('button'); mute.id = 'mgMute'; mute.type = 'button'; mute.className = 'mBtn';
  mute.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); try{ v.muted = !v.muted; setMuteIcon(v.muted); }catch(err){} });
  /* \u2699 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062C\u0648\u062F\u0629 \u2014 \u0638\u0627\u0647\u0631\u0629 \u0648\u0634\u063A\u0627\u0644\u0629 (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u0627\u0644\u062D\u0631\u0641\u064A) */
  var gear = document.createElement('button'); gear.id = 'mgGear'; gear.type = 'button'; gear.className = 'mBtnWide';
  gear.setAttribute('aria-label', '\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062C\u0648\u062F\u0629');
  gear.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>' +
    '<span id="mgQLabel">\u2026</span>';
  gear.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); var m = qMenuEl(); if(m) m.classList.toggle('open'); });
  var fsb = document.createElement('button'); fsb.type = 'button'; fsb.className = 'mBtn';
  fsb.setAttribute('aria-label','\u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629');
  fsb.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
  fsb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); toggleFs(); });
  var brand = document.createElement('span'); brand.id = 'mgBrand'; brand.textContent = 'Mr Sherif ElSayed';
  bar.appendChild(play); bar.appendChild(tw); bar.appendChild(time); bar.appendChild(mute); bar.appendChild(gear); bar.appendChild(fsb); bar.appendChild(brand); bar.appendChild(mgYtMarkEl());
  wrap.appendChild(bar);
  applyPlayerChrome();
  /* \u0642\u0627\u064A\u0645\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 (\u0628\u062A\u062A\u0645\u0644\u064A \u0644\u0645\u0627 \u0627\u0644\u0645\u0635\u062F\u0631 \u064A\u062C\u0647\u0632) */
  var qm = document.createElement('div'); qm.id = 'mgQMenu'; wrap.appendChild(qm);
  /* \u0642\u0641\u0644 \u0627\u0644\u0642\u0627\u064A\u0645\u0629 \u0628\u0623\u064A \u062F\u0648\u0633\u0629 \u0628\u0631\u0647 \u0627\u0644\u0642\u0627\u064A\u0645\u0629 \u0648\u0627\u0644\u0632\u0631\u0627\u0631 */
  document.addEventListener('click', function(e){
    var m = qMenuEl(); if(!m || !m.classList.contains('open')) return;
    var t = e.target;
    if(t && (t.id === 'mgGear' || t.id === 'mgQLabel' || (t.closest && t.closest('#mgQMenu')))) return;
    closeQMenu();
  });
  setPlayIcon(false); setMuteIcon(false);
  /* \u0645\u0644\u062D\u0648\u0638\u0629: \u0645\u0641\u064A\u0634 \u063A\u0637\u0627\u0621 \u0643\u0627\u0628\u0634\u0646 \u0647\u0646\u0627 \u2014 \u0645\u0634\u063A\u0644 \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0645\u0641\u064A\u0647\u0648\u0634 \u062A\u0631\u062C\u0645\u0627\u062A \u0623\u0635\u0644\u064B\u0627
     (killTracks \u0628\u062A\u062F\u0645\u0631 \u0623\u064A tracks) \u0641\u0645\u0641\u064A\u0634 \u062D\u0627\u062C\u0629 \u0645\u062D\u062A\u0627\u062C\u0629 \u062A\u062A\u063A\u0637\u0649\u060C \u0648\u0627\u0644\u0641\u064A\u062F\u064A\u0648
     \u064A\u0628\u0627\u0646 \u0643\u0627\u0645\u0644 100% \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0634\u0631\u064A\u0637 \u0623\u0633\u0648\u062F \u0632\u064A\u0627\u062F\u0629 */
}
function onFileMeta(){
  try{
    var v = fileApi; if(!v) return;
    if(!fileQualityLabel && !archLevels.length){ fileQualityLabel = hLabel(v.videoHeight); }
    /* (\u064835) \u0628\u0646\u0627\u0621 \u062C\u0648\u062F\u0627\u062A Cloudinary \u0645\u0646 \u0645\u0642\u0627\u0633 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0627\u0644\u0623\u0635\u0644\u064A \u2014 \u0627\u0644\u0623\u0635\u063A\u0631 \u0628\u0633 (\u0645\u0641\u064A\u0634 \u062A\u0643\u0628\u064A\u0631)
       (2026-\u062F) \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0645\u0633\u062A\u0648\u0649 \u062A\u062D\u062A 720 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631: \u0627\u0644360 \u0648\u062D\u0634\u0629 */
    if(CFG.cloudinary && cloudBase && !cloudLevels.length){
      var oh = Number(v.videoHeight) || 0;
      var caps = [2160, 1440, 1080, 720];
      for(var ci = 0; ci < caps.length; ci++){ if(oh && caps[ci] < oh) cloudLevels.push(caps[ci]); }
    }
    /* (2026-\u062F) \u062A\u0642\u0631\u064A\u0631 \u0645\u062F\u0629 \u0627\u0644\u0645\u0644\u0641 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 \u2014 \u0628\u0627\u062F\u062C \u23F1 \u0639\u0644\u0649 \u0627\u0644\u0643\u0631\u0648\u062A */
    if(!durSent && CFG.videoId && String(CFG.videoId).indexOf('gal_') !== 0 && v.duration && isFinite(v.duration)){
      durSent = true;
      try{ fetch('/api/video-duration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ videoId: CFG.videoId, durationSec: Math.round(v.duration) }) }).catch(function(){}); }catch(e){}
    }
    renderQMenu(); updateQLabel(); fileUpdateProgress();
  }catch(e){}
}
function mountFile(){
  var v = document.createElement('video');
  v.id = 'fileVid'; v.playsInline = true;
  v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline','');
  v.removeAttribute('controls');
  v.setAttribute('disablePictureInPicture','');
  v.setAttribute('disableRemotePlayback','');
  v.preload = 'metadata';
  /* \u0627\u0644\u0643\u0627\u0628\u0634\u0646 \u0645\u0645\u0646\u0648\u0639 \u062E\u0627\u0644\u0635 (\u0642\u0631\u0627\u0631 \u0627\u0644\u0645\u0633\u062A\u0631 2026-\u0646): \u0625\u062A\u0644\u0627\u0641 \u0623\u064A \u062A\u0631\u062C\u0645\u0627\u062A \u0645\u062F\u0645\u062C\u0629
     + \u0645\u0645\u0646\u0648\u0639 \u0625\u0636\u0627\u0641\u0629 \u062A\u0631\u062C\u0645\u0627\u062A \u062C\u062F\u064A\u062F\u0629 + \u0645\u0641\u064A\u0634 \u0632\u0631\u0627\u0631 CC \u0623\u0635\u0644\u064B\u0627 \u0648\u0645\u0641\u064A\u0634 \u0623\u064A \u0637\u0631\u064A\u0642 \u0644\u064A\u0647\u0627 */
  function killTracks(){
    try{ var tt = v.textTracks; for(var i=0;i<tt.length;i++){ tt[i].mode = 'disabled'; } }catch(e){}
    try{ var trs = v.getElementsByTagName('track'); while(trs.length){ trs[0].parentNode.removeChild(trs[0]); } }catch(e){}
  }
  v.addEventListener('loadedmetadata', killTracks);
  try{ if(v.textTracks && v.textTracks.addEventListener) v.textTracks.addEventListener('addtrack', killTracks); }catch(e){}
  /* (\u064835) \u0631\u0633\u0627\u0644\u0629 \u0648\u0627\u0636\u062D\u0629 \u0644\u0648 \u0627\u0644\u0644\u064A\u0646\u0643 \u0641\u0634\u0644 \u2014 \u0628\u062F\u0644 \u0634\u0627\u0634\u0629 \u0633\u0648\u062F\u0629 \u0635\u0627\u0645\u062A\u0629 */
  v.addEventListener('error', function(){
    if(hlsApi) return;
    fileError('\u0645\u0642\u062F\u0631\u0646\u0627\u0634 \u0646\u0634\u063A\u0651\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0646 \u0627\u0644\u0644\u064A\u0646\u0643 \u062F\u0647 \u2014 \u0627\u0644\u0644\u064A\u0646\u0643 \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 \u0641\u064A\u062F\u064A\u0648 \u0645\u0628\u0627\u0634\u0631 \u0634\u063A\u0627\u0644. \u0644\u0648 \u0627\u0644\u0645\u0634\u0643\u0644\u0629 \u0645\u0633\u062A\u0645\u0631\u0629 \u0628\u0644\u063A \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0641\u064A \u0642\u0633\u0645 \u0627\u0644\u0634\u0643\u0627\u0648\u0649');
  });
  if(CFG.resume > 5) v.addEventListener('loadedmetadata', function(){ try{ if(v.duration && CFG.resume < v.duration - 5) v.currentTime = CFG.resume; }catch(e){} });
  v.addEventListener('loadedmetadata', onFileMeta);
  v.addEventListener('timeupdate', function(){
    lastCur = v.currentTime;
    if(Math.floor(v.currentTime) % 5 === 0 && v.currentTime > 0) reportProgress(v.currentTime, v.duration || 0);
  });
  v.addEventListener('timeupdate', fileUpdateProgress);
  v.addEventListener('progress', fileUpdateProgress);
  v.addEventListener('durationchange', fileUpdateProgress);
  /* \u062F\u0648\u0631\u0629 \u0627\u0644\u0648\u0648\u062A\u0631\u0645\u0627\u0631\u0643 \u0627\u0644\u0643\u0628\u064A\u0631\u0629 (10 \u0638\u0627\u0647\u0631\u0629 / 20 \u0645\u062E\u0641\u064A\u0629) \u0628\u062A\u062A\u0628\u0639 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 */
  v.addEventListener('play', function(){ wmRun(true); wmOn(); setPlayIcon(true); barScheduleHide(); });
  v.addEventListener('pause', function(){ wmRun(false); setPlayIcon(false); barStopHide(); });
  v.addEventListener('ended', function(){
    wmRun(false); setPlayIcon(false);
    barStopHide();
    /* \u0631\u062C\u0648\u0639 \u0644\u0644\u0628\u062F\u0627\u064A\u0629 \u0648\u0648\u0642\u0648\u0641 \u2014 \u0634\u0643\u0644 \u0646\u0636\u064A\u0641 \u0645\u0646 \u063A\u064A\u0631 \u0634\u0627\u0634\u0629 \u0627\u0642\u062A\u0631\u0627\u062D\u0627\u062A */
    try{ v.currentTime = 0; v.pause(); }catch(e){}
    reportEnded();
  });
  wrap.appendChild(v);
  fileApi = v;
  /* \u0637\u0628\u0642\u0629 \u0627\u0644\u0646\u0642\u0631 \u2014 \u062F\u0648\u0633\u0629 \u0639\u0644\u0649 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 = \u062A\u0634\u063A\u064A\u0644/\u0625\u064A\u0642\u0627\u0641 (\u0633\u0644\u0648\u0643 \u0627\u0644\u0645\u0634\u063A\u0644 \u0627\u0644\u0639\u0627\u062F\u064A) */
    var tap = document.createElement('div'); tap.id = 'tapLayer';
  tap.addEventListener('click', function(){ if(!tapOk()) return; try{ if(v.paused){ v.play(); } else { v.pause(); } }catch(e){} });
  wrap.appendChild(tap);
  /* (2026-\u064A1) \u0634\u0627\u0634\u0629 \u0628\u062F\u0627\u064A\u0629 \u0627\u0644\u0645\u0644\u0641\u0627\u062A \xAB\u0627\u0636\u063A\u0637 \u0644\u0644\u0645\u0634\u0627\u0647\u062F\u0629\xBB \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631: \u0646\u0627\u0633 \u0643\u062A\u064A\u0631 \u0645\u0634
     \u0639\u0627\u0631\u0641\u0629 \u062A\u0634\u063A\u0651\u0644 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0644\u0623\u0646\u0647 \u0628\u064A\u0641\u062A\u062D \u0639\u0644\u0649 \u0634\u0627\u0634\u0629 \u0633\u0648\u062F\u0629 \u0648\u0632\u0631\u0627\u0631 \u0627\u0644\u062A\u0634\u063A\u064A\u0644 \u0635\u063A\u064A\u0631 \u0641\u064A \u0627\u0644\u0634\u0631\u064A\u0637.
     \u062F\u0644\u0648\u0642\u062A\u064A: \u0634\u0627\u0634\u0629 \u0628\u062F\u0627\u064A\u0629 \u0648\u0627\u0636\u062D\u0629 \u0632\u064A \u064A\u0648\u062A\u064A\u0648\u0628 \u0628\u0627\u0644\u0638\u0628\u0637 \u2014 \u0632\u0631\u0627\u0631 \u062A\u0634\u063A\u064A\u0644 \u0643\u0628\u064A\u0631 + \u0645\u062F\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 */
  var fStart = document.createElement('div');
  fStart.id = 'fileStartOv';
  fStart.style.cssText = 'position:absolute;inset:0;z-index:80;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(2,2,8,.96);cursor:pointer';
  fStart.innerHTML = '<div style="width:80px;height:80px;border-radius:50%;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center;color:#fff"><svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></div>' +
    '<p style="color:#fff;font-size:14.5px;font-weight:800;margin:0;font-family:system-ui,sans-serif">\u0627\u0636\u063A\u0637 \u0644\u0644\u0645\u0634\u0627\u0647\u062F\u0629</p>' +
    '<div id="mgFDur" style="display:none;align-items:center;gap:6px;background:rgba(0,0,0,.7);border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:5px 12px;color:#fff;font-weight:800;font-size:12.5px;font-family:system-ui,sans-serif;direction:ltr"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg><span id="mgFDurT"></span></div>';
  var fStartGone = false;
  function fStartKill(){ if(fStartGone) return; fStartGone = true; try{ if(fStart.parentNode) fStart.parentNode.removeChild(fStart); }catch(e){} }
  function fStartGo(){ try{ fStartKill(); var pp = v.play(); if(pp && pp.catch) pp.catch(function(){}); }catch(e){} }
  fStart.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if(!tapOk()) return; fStartGo(); });
  fStart.addEventListener('touchend', function(e){ e.preventDefault(); e.stopPropagation(); if(!tapOk()) return; fStartGo(); });
  wrap.appendChild(fStart);
  /* \u0645\u062F\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u062A\u0638\u0647\u0631 \u0639\u0644\u0649 \u0634\u0627\u0634\u0629 \u0627\u0644\u0628\u062F\u0627\u064A\u0629 \u0623\u0648\u0644 \u0645\u0627 \u0627\u0644\u0645\u064A\u062A\u0627\u062F\u0627\u062A\u0627 \u062A\u062C\u0647\u0632 (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 2026-\u062F) */
  v.addEventListener('loadedmetadata', function(){
    try{ var dchF = document.getElementById('mgFDur'); if(dchF && v.duration && isFinite(v.duration) && v.duration > 0){ dchF.style.display = 'flex'; var dtF = document.getElementById('mgFDurT'); if(dtF) dtF.textContent = fmtTime(v.duration); } }catch(e){}
  });
  /* \u0644\u0648 \u0627\u0634\u062A\u063A\u0644 \u0644\u0648\u062D\u062F\u0647 (\u062A\u0643\u0645\u0644\u0629 \u0645\u0646 \u062D\u064A\u062B \u0648\u0642\u0641\u062A) \u0623\u0648 \u062D\u0635\u0644 \u062E\u0637\u0623 \u2192 \u0627\u0644\u0634\u0627\u0634\u0629 \u062A\u062E\u062A\u0641\u064A \u0641\u0648\u0631\u064B\u0627 */
  v.addEventListener('play', function(){ fStartKill(); });
  v.addEventListener('error', function(){ fStartKill(); });
  buildFileBar();
  /* \u0627\u0644\u0645\u0635\u062F\u0631: \u0628\u062B HLS \u0644\u0647 \u0642\u0627\u064A\u0645\u0629 \u062C\u0648\u062F\u0627\u062A \u062D\u0642\u064A\u0642\u064A\u0629 \u2014 Cloudinary \u0644\u064A\u0647 \u062C\u0648\u062F\u0627\u062A \u062D\u0642\u064A\u0642\u064A\u0629 \u0645\u0646 \u0627\u0644\u0631\u0627\u0628\u0637 \u2014 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0628\u062C\u0648\u062F\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 */
  var src = String(CFG.fileUrl || '');
  /* (2026-\u06353 + \u063219) archive.org: \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0627\u062E\u062A\u0627\u0631 \u0623\u0639\u0644\u0649 \u0646\u0633\u062E\u0629 \u0645\u0646 \u0646\u0641\u0633 \u0627\u0644\u062F\u0631\u0633 \u2014
     \u0648\u0645\u062D\u062F\u062F \u0645\u0643\u0627\u0646 \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0641\u064A \u0627\u0644\u0642\u0627\u064A\u0645\u0629 \u0639\u0634\u0627\u0646 \u0639\u0644\u0627\u0645\u0629 \u2713 \u0648\u0627\u0644\u0644\u064A\u0628\u0644 \u064A\u0628\u0642\u0648\u0627 \u0635\u062D\u064A\u062D\u064A\u0646 */
  if(archLevels.length && archLevels[0] && archLevels[0].url){
    var curNmA = archFileName(src), matchedA = -1;
    for(var ziA = 0; ziA < archLevels.length; ziA++){ if(archFileName(archLevels[ziA].url) === curNmA){ matchedA = ziA; break; } }
    if(matchedA >= 0){ archCur = matchedA; }
    else { archCur = 0; src = archLevels[0].url; }
  }
  if(CFG.cloudinary) cloudVariants(src);
  if(/\\.m3u8(\\?|$)/i.test(src)) setupHls(src);
  else v.src = src;
}

/* ===== \u062A\u0634\u063A\u064A\u0644 ===== */
buildWm();
ensureTopShield();
ensureYtCovers();
ensureBotShield();
layoutWrap();
if(CFG.kind === 'youtube') mountYouTube(); else if(CFG.kind === 'file') mountFile();
/* (\u063219) \u0634\u0628\u0643\u0629 \u0623\u0645\u0627\u0646 archive.org: \u0644\u0648 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0645\u0627 \u062C\u0627\u0628\u0634 \u0627\u0644\u0642\u0627\u064A\u0645\u0629\u060C \u0627\u0644\u0645\u062A\u0635\u0641\u062D \u0628\u064A\u062C\u064A\u0628\u0647\u0627 \u0645\u0646 \u062C\u0647\u0627\u0632 \u0627\u0644\u0637\u0627\u0644\u0628 */
if(CFG.kind === 'file') archClientFallback();

/* \u0632\u0631\u0627\u0631 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0644\u0644\u0645\u0644\u0641\u0627\u062A (\u0644\u064A\u0648\u062A\u064A\u0648\u0628 \u0627\u0644\u0632\u0631\u0627\u0631 \u062C\u0648\u0647 \u0627\u0644\u0643\u0646\u062A\u0631\u0648\u0644\u0632 \u0628\u062A\u0627\u0639\u062A\u0647) */
if(CFG.kind === 'file'){
  /* mounted \u062C\u0648\u0647 mountFile */
}
/* (\u064A\u0648\u062A\u064A\u0648\u0628: \u0627\u0644\u0646\u0642\u0631 \u0627\u0644\u0645\u0641\u0631\u062F \u0639\u0644\u0649 tapLayer = \u062A\u0634\u063A\u064A\u0644/\u0625\u064A\u0642\u0627\u0641\u060C \u0648\u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629 \u0645\u0646 \u0632\u0631\u0627\u0631
   \u0634\u0631\u064A\u0637\u0646\u0627 \u2014 \u0627\u0644\u062F\u0628\u0644 \u0643\u0644\u064A\u0643 \u0627\u062A\u0634\u0627\u0644 \u0639\u0634\u0627\u0646 \u0645\u0627\u064A\u062A\u0636\u0627\u0631\u0628\u0634 \u0645\u0639 \u0627\u0644\u0646\u0642\u0631 \u0627\u0644\u0645\u0641\u0631\u062F) */
<\/script>
</body>
</html>`;
