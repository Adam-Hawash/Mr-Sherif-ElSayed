function dbg(msg, err) {
  try {
    var p = globalThis.process;
    if (!p || !p.env || !p.env.FF_IMAGE_DEBUG) return;
    console.error("[image-engine] " + msg, err ? err && err.stack || err : "");
  } catch (e) {
  }
}
export function isJpegBytes(buf) {
  return buf.length > 3 && buf[0] === 255 && buf[1] === 216 && buf[2] === 255;
}
export function isPngBytes(buf) {
  return buf.length > 8 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71;
}
var jpegEncRef = null;
var jpegDecRef = null;
var pngEncRef = null;
var pngDecRef = null;
function isWorkerd() {
  try {
    return typeof navigator !== "undefined" && String(navigator.userAgent || "").indexOf("Cloudflare-Workers") !== -1;
  } catch (eN) {
    return false;
  }
}
function isNodeEnv() {
  try {
    if (isWorkerd()) return false;
    return typeof process !== "undefined" && !!(process.versions && process.versions.node);
  } catch (eN) {
    return false;
  }
}
function readNodeWasmBytes(relPkg) {
  try {
    var fsMod = null;
    var pathMod = null;
    try {
      fsMod = globalThis.process.getBuiltinModule("fs");
      pathMod = globalThis.process.getBuiltinModule("path");
    } catch (eB) {
    }
    if (!fsMod || !pathMod) return null;
    var candidates = [
      pathMod.resolve(process.cwd(), "node_modules", relPkg),
      pathMod.resolve(process.cwd(), "..", "node_modules", relPkg)
    ];
    for (var i = 0; i < candidates.length; i++) {
      try {
        if (!fsMod.existsSync(candidates[i])) continue;
        return new Uint8Array(fsMod.readFileSync(candidates[i]));
      } catch (eRead) {
      }
    }
    return null;
  } catch (eAll) {
    return null;
  }
}
async function ensureJpeg() {
  if (jpegEncRef && jpegDecRef) return;
  var encMod = await import("@jsquash/jpeg/encode.js");
  var decMod = await import("@jsquash/jpeg/decode.js");
  if (isNodeEnv()) {
    try {
      var encBytes = readNodeWasmBytes("@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm");
      var decBytes = readNodeWasmBytes("@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm");
      if (encBytes && encMod.init) await encMod.init(new WebAssembly.Module(encBytes));
      if (decBytes && decMod.init) await decMod.init(new WebAssembly.Module(decBytes));
    } catch (eInit) {
      dbg("jpeg node init failed", eInit);
    }
  } else {
    try {
      var specEnc = typeof __FF_SPEC_JPEG_ENC__ !== "undefined" ? __FF_SPEC_JPEG_ENC__ : "@jsquash/jpeg/codec/enc/mozjpeg_enc.cf.js";
      var encCf = await import(specEnc);
      if (encCf && encCf.init) await encCf.init();
      var specDec = typeof __FF_SPEC_JPEG_DEC__ !== "undefined" ? __FF_SPEC_JPEG_DEC__ : "@jsquash/jpeg/codec/dec/mozjpeg_dec.cf.js";
      var decCf = await import(specDec);
      if (decCf && decCf.init) await decCf.init();
      if (encCf && encCf.default) jpegEncRef = encCf.default;
      if (decCf && decCf.default) jpegDecRef = decCf.default;
    } catch (eInit2) {
      dbg("jpeg workerd cf init failed", eInit2);
    }
  }
  jpegEncRef = encMod.default || encMod;
  jpegDecRef = decMod.default || decMod;
}
async function ensurePng() {
  if (pngEncRef && pngDecRef) return;
  var encMod = await import("@jsquash/png/encode.js");
  var decMod = await import("@jsquash/png/decode.js");
  if (isNodeEnv()) {
    try {
      var bytes = readNodeWasmBytes("@jsquash/png/codec/pkg/squoosh_png_bg.wasm");
      if (bytes) {
        var wasmModule = new WebAssembly.Module(bytes);
        if (encMod.init) await encMod.init(wasmModule);
        if (decMod.init) await decMod.init(wasmModule);
      }
    } catch (eInit) {
      dbg("png node init failed", eInit);
    }
  } else {
    try {
      var specPng = typeof __FF_SPEC_PNG__ !== "undefined" ? __FF_SPEC_PNG__ : "@jsquash/png/codec/pkg/squoosh_png.cf.js";
      var pngCf = await import(specPng);
      if (pngCf && pngCf.init) await pngCf.init();
      if (pngCf && pngCf.default) pngEncRef = pngCf.default;
      if (pngCf && pngCf.encode) pngEncRef = pngCf.encode;
      if (pngCf && pngCf.decode) pngDecRef = pngCf.decode;
    } catch (eInit2) {
      dbg("png workerd cf init failed", eInit2);
    }
  }
  pngEncRef = encMod.default || encMod;
  pngDecRef = decMod.default || decMod;
}
function compositeOverWhite(img) {
  var d = img.d;
  for (var i = 0; i < d.length; i += 4) {
    var a = d[i + 3];
    if (a >= 255) continue;
    if (a <= 0) {
      d[i] = 255;
      d[i + 1] = 255;
      d[i + 2] = 255;
      d[i + 3] = 255;
      continue;
    }
    var af = a / 255;
    d[i] = Math.round(d[i] * af + 255 * (1 - af));
    d[i + 1] = Math.round(d[i + 1] * af + 255 * (1 - af));
    d[i + 2] = Math.round(d[i + 2] * af + 255 * (1 - af));
    d[i + 3] = 255;
  }
}
export async function decodeImage(buf) {
  try {
    if (!buf || buf.length < 16) return null;
    if (isJpegBytes(buf)) {
      await ensureJpeg();
      var jdata = await jpegDecRef(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
      var jimg = { w: jdata.width, h: jdata.height, d: jdata.data };
      compositeOverWhite(jimg);
      return jimg;
    }
    if (isPngBytes(buf)) {
      await ensurePng();
      var pdata = await pngDecRef(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
      var pimg = { w: pdata.width, h: pdata.height, d: pdata.data };
      compositeOverWhite(pimg);
      return pimg;
    }
    return null;
  } catch (eD) {
    dbg("decodeImage failed", eD);
    return null;
  }
}
export async function encodeJpeg(img, quality = 0.92) {
  try {
    await ensureJpeg();
    var out = await jpegEncRef(
      { data: img.d, width: img.w, height: img.h },
      { quality: Math.max(0.05, Math.min(1, quality)) }
    );
    if (!out || out.byteLength < 64) return null;
    return Buffer.from(out);
  } catch (eE) {
    dbg("encodeJpeg failed", eE);
    return null;
  }
}
export function regionPixels(img, x, y, w, h) {
  try {
    var sw = img.w;
    x = Math.max(0, Math.min(sw, Math.round(x)));
    y = Math.max(0, Math.min(img.h, Math.round(y)));
    w = Math.max(1, Math.min(sw - x, Math.round(w)));
    h = Math.max(1, Math.min(img.h - y, Math.round(h)));
    var out = new Uint8ClampedArray(w * h * 4);
    for (var row = 0; row < h; row++) {
      var srcBase = ((y + row) * sw + x) * 4;
      var dstBase = row * w * 4;
      for (var c = 0; c < w * 4; c++) out[dstBase + c] = img.d[srcBase + c];
    }
    return { d: out, w, h };
  } catch (eR) {
    return null;
  }
}
export function cropImage(img, sx, sy, sw, sh) {
  var r = regionPixels(img, sx, sy, sw, sh);
  if (!r) return null;
  return { w: r.w, h: r.h, d: r.d };
}
export function resizeImage(img, outW, outH) {
  var W = Math.max(1, Math.round(outW));
  var H = Math.max(1, Math.round(outH));
  if (W === img.w && H === img.h) return img;
  var src = img.d;
  var out = new Uint8ClampedArray(W * H * 4);
  var xRatio = img.w / W;
  var yRatio = img.h / H;
  for (var y = 0; y < H; y++) {
    var fy = y * yRatio;
    var y0 = Math.floor(fy);
    var y1 = Math.min(img.h - 1, y0 + 1);
    var wy = fy - y0;
    var row0 = y0 * img.w;
    var row1 = y1 * img.w;
    var dstRow = y * W * 4;
    for (var x = 0; x < W; x++) {
      var fx = x * xRatio;
      var x0 = Math.floor(fx);
      var x1 = Math.min(img.w - 1, x0 + 1);
      var wx = fx - x0;
      var i00 = (row0 + x0) * 4;
      var i01 = (row0 + x1) * 4;
      var i10 = (row1 + x0) * 4;
      var i11 = (row1 + x1) * 4;
      var di = dstRow + x * 4;
      for (var c = 0; c < 4; c++) {
        var top = src[i00 + c] * (1 - wx) + src[i01 + c] * wx;
        var bottom = src[i10 + c] * (1 - wx) + src[i11 + c] * wx;
        out[di + c] = Math.round(top * (1 - wy) + bottom * wy);
      }
    }
  }
  return { w: W, h: H, d: out };
}
var mupdfRef = null;
async function getMupdf() {
  if (mupdfRef) return mupdfRef;
  var mod;
  if (isNodeEnv()) {
    mod = await import("mupdf");
  } else {
    var CF_MUPDF_PATH = "mupdf/" + "dist/mupdf.cf.js";
    mod = await import(typeof __FF_SPEC_MUPDF_CF__ !== "undefined" ? __FF_SPEC_MUPDF_CF__ : CF_MUPDF_PATH);
  }
  mupdfRef = mod;
  return mod;
}
export async function renderPdfPage(buf, pageNo, targetLongest = 2e3) {
  try {
    var mupdf = await getMupdf();
    var doc = mupdf.Document.openDocument(new Uint8Array(buf), "application/pdf");
    try {
      var numPages = Number(typeof doc.countPages === "function" ? doc.countPages() : doc.countPages || 1) || 1;
      var n = pageNo;
      if (n < 1) n = 1;
      if (numPages > 0 && n > numPages) n = numPages;
      var page = doc.loadPage(n - 1);
      var bounds = page.getBounds();
      var w0 = Math.abs(Number(bounds[2]) - Number(bounds[0])) || 595;
      var h0 = Math.abs(Number(bounds[3]) - Number(bounds[1])) || 842;
      var longest = Math.max(w0, h0) || 1600;
      var scale = Math.min(4, targetLongest / longest);
      var pixmap = page.toPixmap(mupdf.Matrix.scale(scale, scale), mupdf.ColorSpace.DeviceRGB, false);
      try {
        var W = pixmap.getWidth();
        var H = pixmap.getHeight();
        if (!W || !H) return null;
        var stride = Number(pixmap.getStride()) || W * 3;
        var comps = Number(pixmap.getNumberOfComponents()) || 3;
        var src = pixmap.getPixels();
        var out = new Uint8ClampedArray(W * H * 4);
        var rgba = comps === 4;
        for (var y = 0; y < H; y++) {
          var rowBase = y * stride;
          var dstRow = y * W * 4;
          for (var x = 0; x < W; x++) {
            var si = rowBase + x * comps;
            var di = dstRow + x * 4;
            out[di] = src[si];
            out[di + 1] = src[si + 1];
            out[di + 2] = src[si + 2];
            out[di + 3] = rgba ? src[si + 3] : 255;
          }
        }
        var img = { w: W, h: H, d: out };
        compositeOverWhite(img);
        return img;
      } finally {
        try {
          pixmap.destroy();
        } catch (eP) {
        }
      }
    } finally {
      try {
        doc.destroy();
      } catch (eD) {
      }
    }
  } catch (eRender) {
    dbg("renderPdfPage failed", eRender);
    return null;
  }
}
export async function renderPdfPageToJpeg(buf, pageNo, targetLongest = 2e3, quality = 0.9) {
  var img = await renderPdfPage(buf, pageNo, targetLongest);
  if (!img) return null;
  return encodeJpeg(img, quality);
}
