import { db } from "@/lib/db";
import { splitMergedRegion } from "@/lib/figure-demerger";
import { snapCropFromPx } from "@/lib/figure-locator";
import {
  decodeImage,
  encodeJpeg,
  cropImage,
  resizeImage,
  regionPixels,
  renderPdfPage
} from "@/lib/image-engine";
function smartBbox(bbox) {
  if (!bbox || typeof bbox !== "object") return null;
  var g = function(v) {
    var n = Number(v);
    return isFinite(n) ? n : NaN;
  };
  var x = g(bbox.x), y = g(bbox.y), w = g(bbox.w), h = g(bbox.h);
  if ([x, y, w, h].some(function(n) {
    return isNaN(n);
  })) return null;
  var maxV = Math.max(x, y, w, h);
  if (maxV > 1.5) {
    x = x / 1e3;
    y = y / 1e3;
    w = w / 1e3;
    h = h / 1e3;
  }
  if ((w <= 0 || w > 1.5) && x >= 0 && x <= 1 && w > x) {
    var w2 = w / 1e3;
    if (w2 > 0 && w2 <= 1) {
      w = w2 - x;
    }
  }
  if ((h <= 0 || h > 1.5) && y >= 0 && y <= 1 && h > y) {
    var h2 = h / 1e3;
    if (h2 > 0 && h2 <= 1) {
      h = h2 - y;
    }
  }
  x = Math.min(1, Math.max(0, x));
  y = Math.min(1, Math.max(0, y));
  w = Math.min(1, Math.max(0, w));
  h = Math.min(1, Math.max(0, h));
  if (w <= 5e-3 || h <= 5e-3) return null;
  if (x + w > 1) w = Math.max(0.01, 1 - x);
  if (y + h > 1) h = Math.max(0.01, 1 - y);
  return { x, y, w, h };
}
function collectTargets(questions) {
  var targets = [];
  if (!Array.isArray(questions)) return targets;
  questions.forEach(function(q) {
    if (!q) return;
    if (q.figure && q.figure.bbox && !q.figure.url) targets.push({ q, kind: "q", oi: -1 });
    if (Array.isArray(q.optionFigures)) {
      q.optionFigures.forEach(function(of, oi) {
        if (of && of.bbox && !of.url) targets.push({ q, kind: "of", oi });
      });
    }
  });
  return targets;
}
async function saveFigure(buf) {
  var media = await db.media.create({
    data: {
      filename: "figure-" + Date.now() + ".jpg",
      filePath: "exam-figures/" + Date.now() + "_server-crop.jpg",
      fileType: "image/jpeg",
      fileSize: String(buf.length),
      data: buf.toString("base64"),
      category: "exam-figures"
    }
  });
  return "/api/files/" + media.id;
}
function toBuffer(src) {
  if (src.buffer) return src.buffer;
  return Buffer.from(src.base64 || "", "base64");
}
function refineByContent(img, sx, sy, sw, sh) {
  var fallback = { x: sx, y: sy, w: sw, h: sh };
  try {
    if (sw < 16 || sh < 16) return fallback;
    var W = img.w;
    var d = img.d;
    var rowHas = new Uint8Array(sh);
    var colHas = new Uint8Array(sw);
    var step = sw > 1e3 ? 2 : 1;
    for (var y = 0; y < sh; y++) {
      var base = (sy + y) * W * 4 + sx * 4;
      for (var x = 0; x < sw; x += step) {
        var i = base + x * 4;
        var lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (lum < 236) {
          rowHas[y] = 1;
          colHas[x] = 1;
        }
      }
    }
    var top = -1, bottom = -1, left = -1, right = -1;
    for (var y2 = 0; y2 < sh; y2++) if (rowHas[y2]) {
      if (top < 0) top = y2;
      bottom = y2;
    }
    for (var x2 = 0; x2 < sw; x2++) if (colHas[x2]) {
      if (left < 0) left = x2;
      right = x2;
    }
    if (top < 0 || left < 0 || bottom < top || right < left) return fallback;
    var mX = Math.max(10, Math.round(0.015 * sw));
    var mY = Math.max(10, Math.round(0.015 * sh));
    var rx = Math.max(sx, sx + left - mX);
    var ry = Math.max(sy, sy + top - mY);
    var rEx = Math.min(sx + sw, sx + right + 1 + mX);
    var rEy = Math.min(sy + sh, sy + bottom + 1 + mY);
    var rw = rEx - rx, rh = rEy - ry;
    if (rw < 8 || rh < 8) return fallback;
    return { x: rx, y: ry, w: rw, h: rh };
  } catch (eR) {
    return fallback;
  }
}
export async function cropFiguresServerSide(src, questions, opts) {
  var result = { cropped: 0, failed: 0, total: 0 };
  var cropsOut = [];
  var wantBuf = !!(opts && opts.withBuffers);
  try {
    var targets = collectTargets(questions);
    result.total = targets.length;
    if (targets.length === 0) return result;
    if (Array.isArray(src.pages) && src.pages.length > 0) {
      var imgByPage = {};
      for (var pi = 0; pi < src.pages.length; pi++) {
        var pg = src.pages[pi];
        if (!pg || typeof pg.n !== "number" || !pg.base64) continue;
        try {
          var pbuf = toBuffer({ base64: pg.base64 });
          if (!pbuf || pbuf.length === 0) continue;
          var pimg = await decodeImage(pbuf);
          imgByPage[pg.n] = pimg;
        } catch (eP) {
        }
      }
      var getFromPages = async function(pageNo) {
        return imgByPage[pageNo] || null;
      };
      for (var tpi = 0; tpi < targets.length; tpi++) {
        var okP = await cropOne(targets[tpi], getFromPages, wantBuf, cropsOut);
        if (okP) result.cropped++;
        else result.failed++;
      }
      if (wantBuf && cropsOut.length > 0) result.crops = cropsOut;
      return result;
    }
    var buf = toBuffer(src);
    if (!buf || buf.length === 0) {
      result.failed = targets.length;
      return result;
    }
    var mime = String(src.mime || "");
    var name = String(src.name || "");
    var isPdf = mime.indexOf("pdf") !== -1 || /\.pdf$/i.test(name);
    if (!isPdf) {
      var imgSingle = await decodeImage(buf);
      if (!imgSingle) {
        result.failed = targets.length;
        return result;
      }
      for (var ti = 0; ti < targets.length; ti++) {
        var ok = await cropOne(targets[ti], async function() {
          return imgSingle;
        }, wantBuf, cropsOut);
        if (ok) result.cropped++;
        else result.failed++;
      }
      if (wantBuf && cropsOut.length > 0) result.crops = cropsOut;
      return result;
    }
    var doc = null;
    var numPages = 0;
    try {
      var firstPage = await renderPdfPage(buf, 1, 2e3);
      if (!firstPage) {
        result.failed = targets.length;
        return result;
      }
      numPages = -1;
    } catch (eOpen) {
      result.failed = targets.length;
      return result;
    }
    try {
      var pageCache = {};
      var getPage = async function(pageNo) {
        if (pageCache[pageNo] !== void 0) return pageCache[pageNo];
        var n = pageNo;
        if (n < 1) n = 1;
        try {
          var img = await renderPdfPage(buf, n, 2e3);
          pageCache[pageNo] = img;
          return img;
        } catch (ePage) {
          pageCache[pageNo] = null;
          return null;
        }
      };
      for (var i = 0; i < targets.length; i++) {
        var ok2 = await cropOne(targets[i], getPage, wantBuf, cropsOut);
        if (ok2) result.cropped++;
        else result.failed++;
      }
      if (wantBuf && cropsOut.length > 0) result.crops = cropsOut;
    } finally {
    }
    return result;
  } catch (eAll) {
    result.failed = result.total - result.cropped;
    return result;
  }
}
async function cropOne(tgt, getPageCanvas, wantBuf, cropsOut) {
  try {
    var q = tgt.q;
    var fig = tgt.kind === "q" ? q.figure : q.optionFigures[tgt.oi] || null;
    var bbox = smartBbox(fig && fig.bbox);
    if (!bbox) return false;
    var page = parseInt(String(fig && fig.page || q.sourcePage || 1), 10) || 1;
    var pageImg = await getPageCanvas(page);
    if (!pageImg) return false;
    var padFrac = tgt.kind === "q" ? 0.025 : 0.012;
    var pW = pageImg.w, pH = pageImg.h;
    var sx = Math.max(0, Math.floor((bbox.x - padFrac) * pW));
    var sy = Math.max(0, Math.floor((bbox.y - padFrac) * pH));
    var ex = Math.min(pW, Math.ceil((bbox.x + bbox.w + padFrac) * pW));
    var ey = Math.min(pH, Math.ceil((bbox.y + bbox.h + padFrac) * pH));
    var sw = ex - sx, sh = ey - sy;
    if (sw < 8 || sh < 8) return false;
    var reg = refineByContent(pageImg, sx, sy, sw, sh);
    var regD = splitMergedRegion(function(gx, gy, gw, gh) {
      try {
        var r = regionPixels(pageImg, gx, gy, gw, gh);
        if (!r) return null;
        return { d: r.d, w: r.w, h: r.h };
      } catch (eG) {
        return null;
      }
    }, reg, { x0: bbox.x * pW, y0: bbox.y * pH, x1: (bbox.x + bbox.w) * pW, y1: (bbox.y + bbox.h) * pH });
    sx = regD.x;
    sy = regD.y;
    sw = regD.w;
    sh = regD.h;
    if (sw < 8 || sh < 8) return false;
    try {
      var longestA = Math.max(pageImg.w, pageImg.h) || 1;
      var scaleA = Math.min(1, 760 / longestA);
      var wA = Math.max(8, Math.round(pageImg.w * scaleA));
      var hA = Math.max(8, Math.round(pageImg.h * scaleA));
      var smallA = resizeImage(pageImg, wA, hA);
      var snapS = snapCropFromPx({ d: smallA.d, w: wA, h: hA }, bbox, { x: sx, y: sy, w: sw, h: sh });
      if (snapS) {
        sx = snapS.x;
        sy = snapS.y;
        sw = snapS.w;
        sh = snapS.h;
      }
    } catch (eInkS) {
    }
    var scale = Math.min(1, 1600 / Math.max(sw, sh));
    var outW = Math.max(8, Math.round(sw * scale));
    var outH = Math.max(8, Math.round(sh * scale));
    var cropped = cropImage(pageImg, sx, sy, sw, sh);
    if (!cropped) return false;
    var out = resizeImage(cropped, outW, outH);
    var outBuf = await encodeJpeg(out, 0.92);
    if (!outBuf || outBuf.length < 100) return false;
    var url = await saveFigure(outBuf);
    if (tgt.kind === "q") {
      q.figure = Object.assign({}, q.figure, { url });
      if (wantBuf && cropsOut) cropsOut.push({ q, buf: outBuf });
    } else {
      var ofs = Array.isArray(q.optionFigures) ? q.optionFigures : [];
      while (ofs.length <= tgt.oi) ofs.push(null);
      ofs[tgt.oi] = Object.assign({}, ofs[tgt.oi] || {}, { url, bbox: fig.bbox, page: fig.page || q.sourcePage || 1 });
      q.optionFigures = ofs;
    }
    return true;
  } catch (e1) {
    return false;
  }
}
