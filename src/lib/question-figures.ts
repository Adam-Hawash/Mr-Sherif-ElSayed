import { openPdf, renderPageToJpeg } from "@/lib/pdf-pages";
import { chunkedUpload } from "@/lib/chunked-upload";
import { splitMergedRegion } from "@/lib/figure-demerger";
import { analysisPixelsDom, snapCropFromPx, splitRegionIntoPartsFromPx } from "@/lib/figure-locator";
export function hasVisualOptions(q) {
  if (!q || typeof q !== "object") return false;
  if (!Array.isArray(q.optionFigures)) return false;
  return q.optionFigures.some(function(of) {
    return of && typeof of === "object" && (of.url || of.bbox);
  });
}
export function isWritingQuestion(q) {
  if (!q || typeof q !== "object") return true;
  if (hasVisualOptions(q)) return false;
  if (Array.isArray(q.options) && q.options.length > 0) {
    var allNA = q.options.every(function(o) {
      return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
    });
    return allNA;
  }
  return true;
}
var OPT_FAMILIES = [
  {
    name: "latin",
    re: /(?:^|[\n\s(•\-–—])(([a-hA-H])\s*[).:\-–\]]\s*)/g,
    order: function(s) {
      return "abcdefgh".indexOf(String(s).toLowerCase());
    }
  },
  {
    name: "arabic",
    re: /(?:^|[\n\s(•\-–—])(([أ-ه])\s*[).:\-–]\s*)/g,
    order: function(s) {
      return "\u0623\u0628\u062C\u062F\u0647".indexOf(String(s));
    }
  },
  {
    name: "digit",
    re: /(?:^|[\n\s(•\-–—])(([1-6])\s*[).:\-–\]]\s*)/g,
    order: function(s) {
      return parseInt(String(s), 10) - 1;
    }
  }
];
function findOptionRun(text) {
  var best = null;
  for (var fi = 0; fi < OPT_FAMILIES.length; fi++) {
    var fam = OPT_FAMILIES[fi];
    fam.re.lastIndex = 0;
    var all = [];
    var m;
    while ((m = fam.re.exec(text)) !== null) {
      var full = m[1];
      var sym = m[2];
      var ord = fam.order(sym);
      if (ord < 0) continue;
      var idx = m.index + m[0].indexOf(full);
      all.push({ idx, len: full.length, sym, order: ord });
      if (m[0].length === 0) fam.re.lastIndex++;
    }
    if (all.length < 2) continue;
    all.sort(function(a, b) {
      return a.idx - b.idx;
    });
    var run = [];
    var bestRun = [];
    for (var i = 0; i < all.length; i++) {
      if (run.length === 0 || all[i].order === run[run.length - 1].order + 1) {
        run.push(all[i]);
        if (run.length > bestRun.length) bestRun = run.slice();
      } else if (all[i].order === run[run.length - 1].order) {
        continue;
      } else {
        run = [all[i]];
      }
    }
    if (bestRun.length >= 2) {
      var latW = fam.name === "latin" ? 1 : 0;
      var better = !best || bestRun.length > best.marks.length || bestRun.length === best.marks.length && fam.name === "latin" && best.family !== "latin";
      if (better) best = { family: fam.name, first: bestRun[0], marks: bestRun };
      void latW;
    }
  }
  return best;
}
export function splitEmbeddedOptions(q) {
  try {
    if (!q || typeof q !== "object") return q;
    var hasRealOpts = Array.isArray(q.options) && q.options.some(function(o) {
      return String(o == null ? "" : o).trim() !== "";
    });
    if (hasRealOpts) return q;
    if (hasVisualOptions(q)) return q;
    var text = String(q.question || q.q || "");
    if (text.length < 12) return q;
    var run = findOptionRun(text);
    if (!run || run.marks.length < 2) return q;
    var stem = text.substring(0, run.first.idx).trim();
    if (stem.length < 6) return q;
    var segs = [];
    for (var i = 0; i < run.marks.length; i++) {
      var start = run.marks[i].idx + run.marks[i].len;
      var end = i + 1 < run.marks.length ? run.marks[i + 1].idx : text.length;
      segs.push(text.substring(start, end).replace(/[\n\r]+/g, " ").trim());
    }
    if (segs.length > 8) segs = segs.slice(0, 8);
    var anySeg = segs.some(function(s) {
      return s !== "";
    });
    if (!anySeg && !q.figure) return q;
    var out = Object.assign({}, q);
    out.question = stem;
    out.options = segs;
    out.type = "mcq";
    var corr = typeof q.correct === "number" ? q.correct : parseInt(String(q.correct), 10) || -1;
    out.correct = corr >= 0 && corr < segs.length ? corr : -1;
    if (Array.isArray(q.optionFigures) && q.optionFigures.length > 0) {
      var ofs = q.optionFigures.slice(0, segs.length);
      while (ofs.length < segs.length) ofs.push(null);
      out.optionFigures = ofs;
    } else if (q.figure && q.figure.bbox) {
      out._figureSplitPending = segs.length;
    }
    return out;
  } catch (e) {
    return q;
  }
}
function sanitizeBbox(bbox) {
  if (!bbox || typeof bbox !== "object") return null;
  var gv = function(v) {
    var n = Number(v);
    return isFinite(n) ? n : NaN;
  };
  var x = gv(bbox.x), y = gv(bbox.y), w = gv(bbox.w), h = gv(bbox.h);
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
async function sourceToCanvas(src) {
  var canvas = document.createElement("canvas");
  if (src.kind === "bitmap") {
    canvas.width = src.bitmap.width;
    canvas.height = src.bitmap.height;
    var ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas \u063A\u064A\u0631 \u0645\u062F\u0639\u0645");
    ctx.drawImage(src.bitmap, 0, 0);
    return canvas;
  }
  var img = new Image();
  img.src = src.dataUrl;
  await new Promise(function(resolve, reject) {
    img.onload = function() {
      resolve();
    };
    img.onerror = function() {
      reject(new Error("\u0641\u0634\u0644 \u062A\u062D\u0645\u064A\u0644 \u0635\u0648\u0631\u0629 \u0627\u0644\u0635\u0641\u062D\u0629"));
    };
  });
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  var ctx2 = canvas.getContext("2d");
  if (!ctx2) throw new Error("canvas \u063A\u064A\u0631 \u0645\u062F\u0639\u0645");
  ctx2.drawImage(img, 0, 0);
  return canvas;
}
function refineByContentDom(canvas, sx, sy, sw, sh) {
  var fallback = { x: sx, y: sy, w: sw, h: sh };
  try {
    var ctx = canvas.getContext("2d");
    if (!ctx || sw < 16 || sh < 16) return fallback;
    var img = ctx.getImageData(sx, sy, sw, sh);
    var d = img.data;
    var rowHas = new Uint8Array(sh);
    var colHas = new Uint8Array(sw);
    var step = sw > 1e3 ? 2 : 1;
    for (var y = 0; y < sh; y++) {
      var base = y * sw * 4;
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
export async function ensureFigureUrls(questions, source, onProgress) {
  var targets = [];
  if (Array.isArray(questions)) {
    questions.forEach(function(q) {
      if (!q) return;
      if (q.figure && q.figure.bbox && !q.figure.url) targets.push({ q, kind: "q" });
      if (Array.isArray(q.optionFigures)) {
        q.optionFigures.forEach(function(of, oi) {
          if (of && of.bbox && !of.url) targets.push({ q, kind: "of", oi });
        });
      }
    });
  }
  var total = targets.length;
  if (total === 0) return;
  var pdfDoc = null;
  var imgBitmap = null;
  var fallbackFile = null;
  var fallbackDoc = null;
  try {
    if (source.doc) {
      pdfDoc = source.doc;
      if (source.file) fallbackFile = source.file;
    } else if (source.file) {
      var f = source.file;
      var isPdf = /\.(pdf)$/i.test(f.name || "") || f.type === "application/pdf";
      if (!isPdf) {
        try {
          var head5 = await f.slice(0, 5).text();
          if (String(head5).indexOf("%PDF-") === 0) isPdf = true;
        } catch (eH) {
        }
      }
      if (isPdf) {
        var opened = await openPdf(f);
        pdfDoc = opened.doc;
      } else {
        imgBitmap = await createImageBitmap(f);
      }
    }
  } catch (e) {
    if (onProgress) onProgress(0, total);
    return;
  }
  if (!pdfDoc && !imgBitmap) {
    if (onProgress) onProgress(0, total);
    return;
  }
  var pageCanvasCache = {};
  var pageInflight = {};
  var getPageCanvas = function(page) {
    if (pageCanvasCache[page]) return Promise.resolve(pageCanvasCache[page]);
    if (pageInflight[page]) return pageInflight[page];
    var p = (async function() {
      var canvas = null;
      if (pdfDoc) {
        try {
          var numPages = Number(pdfDoc.numPages) || 0;
          if (page >= 1 && (numPages <= 0 || page <= numPages)) {
            var dataUrl = await renderPageToJpeg(pdfDoc, page, 2e3, 0.9);
            canvas = await sourceToCanvas({ kind: "dataurl", dataUrl });
          }
        } catch (e) {
          canvas = null;
        }
        if (!canvas && fallbackFile && !fallbackDoc) {
          try {
            fallbackDoc = (await openPdf(fallbackFile)).doc;
          } catch (eFb) {
            fallbackDoc = null;
          }
        }
        if (!canvas && fallbackDoc) {
          try {
            var dataUrl2 = await renderPageToJpeg(fallbackDoc, page, 2e3, 0.9);
            canvas = await sourceToCanvas({ kind: "dataurl", dataUrl: dataUrl2 });
          } catch (eFb2) {
            canvas = null;
          }
        }
      }
      if (!canvas && imgBitmap && page === 1) {
        try {
          canvas = await sourceToCanvas({ kind: "bitmap", bitmap: imgBitmap });
        } catch (eB) {
          canvas = null;
        }
      }
      if (canvas) pageCanvasCache[page] = canvas;
      return canvas;
    })();
    pageInflight[page] = p;
    return p;
  };
  var done = 0;
  var processTarget = async function(i) {
    var tgt = targets[i];
    var q = tgt.q;
    try {
      var fig = tgt.kind === "q" ? q.figure : q.optionFigures[tgt.oi || 0] || null;
      var bbox = sanitizeBbox(fig && fig.bbox);
      if (!bbox) {
        return;
      }
      var page = parseInt(String(fig && fig.page || q.sourcePage || 1), 10) || 1;
      var pageCanvas = await getPageCanvas(page);
      if (!pageCanvas) {
        return;
      }
      if (tgt.kind === "q" && q._figureSplitPending >= 2 && q.figure && q.figure.bbox) {
        try {
          var wantParts = Math.min(8, q._figureSplitPending);
          var pxSp = analysisPixelsDom(pageCanvas, 1e3);
          var partsSp = pxSp ? splitRegionIntoPartsFromPx(pxSp, bbox, wantParts) : null;
          if (partsSp && partsSp.length === wantParts) {
            var ofsSp = [];
            for (var piSp = 0; piSp < partsSp.length; piSp++) {
              ofsSp.push({ page, bbox: partsSp[piSp] });
              targets.push({ q, kind: "of", oi: piSp });
            }
            q.optionFigures = ofsSp;
            q.figure = Object.assign({}, q.figure, { bbox: null });
            q._figureSplitPending = 0;
            return;
          }
        } catch (eSpl) {
        }
      }
      var padFrac = tgt.kind === "q" ? 0.025 : 0.012;
      var sx0 = Math.max(0, Math.floor((bbox.x - padFrac) * pageCanvas.width));
      var sy0 = Math.max(0, Math.floor((bbox.y - padFrac) * pageCanvas.height));
      var ex0 = Math.min(pageCanvas.width, Math.ceil((bbox.x + bbox.w + padFrac) * pageCanvas.width));
      var ey0 = Math.min(pageCanvas.height, Math.ceil((bbox.y + bbox.h + padFrac) * pageCanvas.height));
      var sw0 = ex0 - sx0, sh0 = ey0 - sy0;
      if (sw0 < 8 || sh0 < 8) {
        return;
      }
      var reg = refineByContentDom(pageCanvas, sx0, sy0, sw0, sh0);
      var pc53 = pageCanvas;
      var regD = splitMergedRegion(function(gx, gy, gw, gh) {
        try {
          var gctx = pc53.getContext("2d");
          if (!gctx) return null;
          var gimg = gctx.getImageData(gx, gy, gw, gh);
          return { d: gimg.data, w: gimg.width, h: gimg.height };
        } catch (eG) {
          return null;
        }
      }, reg, { x0: bbox.x * pc53.width, y0: bbox.y * pc53.height, x1: (bbox.x + bbox.w) * pc53.width, y1: (bbox.y + bbox.h) * pc53.height });
      var sw = regD.w, sh = regD.h, sx = regD.x, sy = regD.y;
      if (sw < 8 || sh < 8) {
        return;
      }
      try {
        var pxL = analysisPixelsDom(pageCanvas, 760);
        if (pxL) {
          var snapR = snapCropFromPx(pxL, bbox, { x: sx, y: sy, w: sw, h: sh });
          if (snapR) {
            sx = snapR.x;
            sy = snapR.y;
            sw = snapR.w;
            sh = snapR.h;
          }
        }
      } catch (eInk) {
      }
      var scale = Math.min(1, 1600 / Math.max(sw, sh));
      var outW = Math.max(8, Math.round(sw * scale));
      var outH = Math.max(8, Math.round(sh * scale));
      var out = document.createElement("canvas");
      out.width = outW;
      out.height = outH;
      var octx = out.getContext("2d");
      if (!octx) {
        return;
      }
      octx.fillStyle = "#ffffff";
      octx.fillRect(0, 0, outW, outH);
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = "high";
      octx.drawImage(pageCanvas, sx, sy, sw, sh, 0, 0, outW, outH);
      var blob = await new Promise(function(resolve) {
        out.toBlob(function(b) {
          resolve(b);
        }, "image/jpeg", 0.92);
      });
      if (!blob) {
        return;
      }
      var asFile = new File([blob], "figure_q" + (i + 1) + ".jpg", { type: "image/jpeg" });
      var up = await chunkedUpload(asFile, "exam-figures");
      if (up && up.filePath && /^\/api\/files\//.test(up.filePath)) {
        if (tgt.kind === "q") {
          q.figure.url = up.filePath;
        } else {
          var ofs = Array.isArray(q.optionFigures) ? q.optionFigures : [];
          while (ofs.length <= (tgt.oi || 0)) ofs.push(null);
          ofs[tgt.oi || 0] = Object.assign({}, ofs[tgt.oi || 0] || {}, { url: up.filePath, bbox: fig.bbox, page: fig.page });
          q.optionFigures = ofs;
        }
      }
    } catch (eFig) {
    }
  };
  var tgtIdx = 0;
  var cropWorker = async function() {
    while (tgtIdx < targets.length) {
      var my = tgtIdx++;
      await processTarget(my);
      done++;
      if (onProgress) onProgress(done, total);
    }
  };
  var workers = [];
  var conc = Math.min(3, targets.length);
  for (var w = 0; w < conc; w++) workers.push(cropWorker());
  await Promise.all(workers);
}
