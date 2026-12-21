import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin, verifyVideoToken } from "@/lib/video-guard-server";
var FILE_PREFIX = "__file/";
var CHUNK_PREFIX = "__chunks/";
export async function DELETE(request, { params }) {
  try {
    var { id } = await params;
    const { searchParams } = new URL(request.url);
    const adminOk = await isAdmin(searchParams.get("adminId"));
    if (!adminOk) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 403 });
    }
    var rows = await db.$queryRawUnsafe(
      "SELECT filePath, length(data) AS L FROM Media WHERE id = ? LIMIT 1",
      id
    );
    var row = rows && rows[0];
    if (row && String(row.filePath || "").indexOf(FILE_PREFIX) === 0 && Number(row.L) === 0) {
      var uid = String(row.filePath).substring(FILE_PREFIX.length);
      if (uid) {
        await db.media.deleteMany({ where: { filePath: { startsWith: CHUNK_PREFIX + uid + "/" } } }).catch(function() {
        });
      }
    }
    var removed = await db.media.delete({ where: { id } }).catch(function(e) {
      return null;
    });
    if (!removed) {
      return NextResponse.json({ error: "\u0627\u0644\u0645\u0644\u0641 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, deleted: id });
  } catch (error) {
    console.error("File delete error:", error);
    return NextResponse.json({ error: "\u062D\u0630\u0641 \u0627\u0644\u0645\u0644\u0641 \u0641\u0634\u0644" }, { status: 500 });
  }
}
async function loadChunkedParts(uploadId) {
  try {
    var rows = await db.media.findMany({
      where: { filePath: { startsWith: CHUNK_PREFIX + uploadId + "/" } },
      select: { filePath: true, fileSize: true }
    });
    if (!rows || rows.length === 0) return null;
    var list = rows.map(function(r) {
      var fp = String(r.filePath || "");
      var tail = fp.substring(fp.lastIndexOf("/") + 1);
      var idx = parseInt(tail, 10);
      return { idx: isNaN(idx) ? -1 : idx, filePath: fp, size: Number(r.fileSize || 0) };
    });
    list.sort(function(a, b) {
      return a.idx - b.idx;
    });
    var parts = [];
    var off = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].size <= 0) continue;
      parts.push({ filePath: list[i].filePath, offset: off, size: list[i].size });
      off += list[i].size;
    }
    return { parts, totalBytes: off };
  } catch (e) {
    return null;
  }
}
export async function GET(request, { params }) {
  try {
    var { id } = await params;
    const { searchParams } = new URL(request.url);
    if (searchParams.get("meta") === "1") {
      const adminOkMeta = await isAdmin(searchParams.get("adminId"));
      if (!adminOkMeta) {
        return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 403 });
      }
      var metaRowsOnly = await db.$queryRawUnsafe(
        "SELECT id, filename, fileType, fileSize, category, createdAt FROM Media WHERE id = ? LIMIT 1",
        id
      );
      var metaOnly = metaRowsOnly && metaRowsOnly[0];
      if (!metaOnly) {
        return NextResponse.json({ error: "\u0627\u0644\u0645\u0644\u0641 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
      }
      return NextResponse.json({
        id: metaOnly.id,
        filename: metaOnly.filename || "",
        fileType: metaOnly.fileType || "",
        fileSize: Number(metaOnly.fileSize || 0),
        category: metaOnly.category || "",
        createdAt: metaOnly.createdAt || null
      });
    }
    var metaRows = await db.$queryRawUnsafe(
      "SELECT length(data) AS L, substr(data, length(data) - 3, 4) AS tail, fileType, filename, category, filePath, fileSize FROM Media WHERE id = ? LIMIT 1",
      id
    );
    var meta = metaRows && metaRows[0];
    if (!meta || Number(meta.L) === 0 && !(String(meta.filePath || "").indexOf(FILE_PREFIX) === 0 && Number(meta.fileSize) > 0)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    var isChunked = Number(meta.L) === 0;
    var chunked = null;
    if (isChunked) {
      var uid = String(meta.filePath).substring(FILE_PREFIX.length);
      chunked = await loadChunkedParts(uid);
      if (!chunked || chunked.parts.length === 0) {
        return NextResponse.json({ error: "File not found" }, { status: 404 });
      }
    }
    var dataLen = Number(meta.L);
    var tail64 = String(meta.tail || "");
    var padCount = 0;
    for (var pi = tail64.length - 1; pi >= 0 && tail64[pi] === "="; pi--) padCount++;
    var totalBytes = isChunked ? Number(meta.fileSize || 0) : Math.max(0, Math.floor(dataLen / 4) * 3 - padCount);
    var contentType = meta.fileType || "application/octet-stream";
    var fileName = meta.filename || "download";
    /* (و149 التحصين) النوع الفعلي المسموح — الـ Content-Type المخزّن كان
       بيتخزن زي ما العميل بعتّه، فمكن حد يرفع HTML/SVG/JS وييجي يفتح لينكه
       على دومين المنصة = ثغرة سرقة جلسة الأدمن. القاعدة: الأنواع المعروفة
       الآمنة (صور/فيديو/PDF/صوت/نص) بتتفتح inline عادي، وأي حاجة تانية
       بتتنزّل attachment بصيغة ثنائية عشوائية — ومستحيل تتنفّذ كصفحة. */
    var SAFE_INLINE = { "image/jpeg":1, "image/png":1, "image/webp":1, "image/gif":1, "video/mp4":1, "video/webm":1, "video/quicktime":1, "video/x-m4v":1, "application/pdf":1, "audio/mpeg":1, "audio/ogg":1, "text/plain":1 };
    var EXT_MAP = { mp4:"video/mp4", webm:"video/webm", mov:"video/quicktime", m4v:"video/x-m4v", jpg:"image/jpeg", jpeg:"image/jpeg", png:"image/png", webp:"image/webp", gif:"image/gif", pdf:"application/pdf", mp3:"audio/mpeg", ogg:"audio/ogg", txt:"text/plain", md:"text/plain", csv:"text/plain" };
    var rawType = String(contentType || "").toLowerCase().split(";")[0].trim();
    var ext = String(meta.filename || "").toLowerCase().split(".").pop() || "";
    var finalType = SAFE_INLINE[rawType] ? rawType : (EXT_MAP[ext] || "application/octet-stream");
    var forceDownload = finalType === "application/octet-stream";
    const wantDownload = searchParams.get("dl") === "1";
    const safeFileName = (fileName || "download").replace(/[\r\n"\\]/g, "_");
    const asciiFallback = safeFileName.replace(/[^\x20-\x7E]/g, "_") || "download";
    var disposition = ((wantDownload || forceDownload) ? "attachment" : "inline") + '; filename="' + asciiFallback + '"';
    if (safeFileName !== asciiFallback) {
      try {
        disposition += "; filename*=UTF-8''" + encodeURIComponent(safeFileName);
      } catch (e) {
      }
    }
    if (String(contentType).startsWith("video/") && meta.category !== "gallery") {
      const token = searchParams.get("token");
      const reqId = searchParams.get("req") || "";
      const adminId = searchParams.get("adminId") || "";
      const tokenOk = token ? await verifyVideoToken(token, id, reqId) : false;
      const adminOk = adminId ? await isAdmin(adminId) : false;
      var isPublicConfigVideo = false;
      try {
        var pubRows = await db.$queryRawUnsafe(
          "SELECT value FROM SiteConfig WHERE key IN ('intro_video_url', 'teacher_video_url')"
        );
        for (var ri = 0; ri < pubRows.length; ri++) {
          var pubVal = String(pubRows[ri].value || "");
          if (pubVal && pubVal.indexOf(id) !== -1) {
            isPublicConfigVideo = true;
            break;
          }
        }
      } catch (e) {
      }
      if (!tokenOk && !adminOk && !isPublicConfigVideo) {
        return NextResponse.json(
          { error: "\u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D \u2014 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0628\u064A\u062A\u0634\u063A\u0644 \u0645\u0646 \u062F\u0627\u062E\u0644 \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0633" },
          { status: 403 }
        );
      }
    }
    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      const m = rangeHeader.match(/bytes=(\d*)-(\d*)/);
      if (m) {
        var rStart = m[1] ? parseInt(m[1], 10) : 0;
        var rEndReq = m[2] ? parseInt(m[2], 10) : totalBytes - 1;
        if (isNaN(rStart) || rStart < 0) rStart = 0;
        if (isNaN(rEndReq) || rEndReq >= totalBytes) rEndReq = totalBytes - 1;
        if (rStart >= totalBytes || rStart > rEndReq) {
          return new NextResponse(null, {
            status: 416,
            headers: { "Content-Range": "bytes */" + totalBytes }
          });
        }
        var rEnd = Math.min(rEndReq, rStart + 4 * 1024 * 1024 - 1);
        var bytes;
        if (isChunked && chunked) {
          var chunksBytes = [];
          var produced = 0;
          for (var p = 0; p < chunked.parts.length; p++) {
            var pt = chunked.parts[p];
            var pStart = pt.offset;
            var pEnd = pt.offset + pt.size - 1;
            if (pEnd < rStart || pStart > rEnd) continue;
            var takeStart = Math.max(rStart, pStart);
            var takeEnd = Math.min(rEnd, pEnd);
            var pb64Start = Math.floor((takeStart - pStart) / 3) * 4;
            var pb64End = Math.ceil((takeEnd - pStart + 1) / 3) * 4;
            var partRows = await db.$queryRawUnsafe(
              "SELECT substr(data, ?, ?) AS part FROM Media WHERE filePath = ? LIMIT 1",
              pb64Start + 1,
              pb64End - pb64Start,
              pt.filePath
            );
            var part64 = partRows && partRows[0] ? String(partRows[0].part || "") : "";
            var decoded = atob(part64);
            var innerOffset = (takeStart - pStart) % 3;
            var takeLen = takeEnd - takeStart + 1;
            var seg = new Uint8Array(takeLen);
            for (var b = 0; b < takeLen; b++) seg[b] = decoded.charCodeAt(innerOffset + b);
            chunksBytes.push(seg);
            produced += takeLen;
            if (produced >= rEnd - rStart + 1) break;
          }
          var all = new Uint8Array(produced);
          var fill = 0;
          for (var c = 0; c < chunksBytes.length; c++) {
            all.set(chunksBytes[c], fill);
            fill += chunksBytes[c].length;
          }
          bytes = all;
          var lenC = produced;
          return new NextResponse(bytes, {
            status: 206,
            headers: {
              "Content-Type": finalType,
              "Content-Disposition": disposition,
              "Content-Range": "bytes " + rStart + "-" + (rStart + lenC - 1) + "/" + totalBytes,
              "Accept-Ranges": "bytes",
              "Content-Length": String(lenC),
              "Cache-Control": String(finalType).startsWith("video/") ? "private, no-store" : "public, max-age=31536000, immutable",
              "Content-Security-Policy": "sandbox",
              "X-Content-Type-Options": "nosniff"
            }
          });
        }
        var b64Start = Math.floor(rStart / 3) * 4;
        var b64End = Math.min(dataLen, Math.ceil((rEnd + 1) / 3) * 4);
        var partRows2 = await db.$queryRawUnsafe(
          "SELECT substr(data, ?, ?) AS part FROM Media WHERE id = ? LIMIT 1",
          b64Start + 1,
          b64End - b64Start,
          id
        );
        var part642 = partRows2 && partRows2[0] ? String(partRows2[0].part || "") : "";
        var decoded2 = atob(part642);
        var innerOffset2 = rStart % 3;
        var len = rEnd - rStart + 1;
        var bytes2 = new Uint8Array(len);
        for (var bi = 0; bi < len; bi++) bytes2[bi] = decoded2.charCodeAt(innerOffset2 + bi);
        return new NextResponse(bytes2, {
          status: 206,
          headers: {
            "Content-Type": finalType,
            "Content-Disposition": disposition,
            "Content-Range": "bytes " + rStart + "-" + rEnd + "/" + totalBytes,
            "Accept-Ranges": "bytes",
            "Content-Length": String(len),
            "Cache-Control": "private, no-store",
            "Content-Security-Policy": "sandbox",
            "X-Content-Type-Options": "nosniff"
          }
        });
      }
    }
    if (isChunked && chunked) {
      var bufs = [];
      var totalLen = 0;
      for (var fp = 0; fp < chunked.parts.length; fp++) {
        var fullPartRows = await db.$queryRawUnsafe(
          "SELECT data FROM Media WHERE filePath = ? LIMIT 1",
          chunked.parts[fp].filePath
        );
        var p64 = fullPartRows && fullPartRows[0] ? String(fullPartRows[0].data || "") : "";
        if (!p64) continue;
        var pBytes = atob(p64);
        var u8 = new Uint8Array(pBytes.length);
        for (var ub = 0; ub < pBytes.length; ub++) u8[ub] = pBytes.charCodeAt(ub);
        bufs.push(u8);
        totalLen += u8.length;
      }
      var full = new Uint8Array(totalLen);
      var off2 = 0;
      for (var fb = 0; fb < bufs.length; fb++) {
        full.set(bufs[fb], off2);
        off2 += bufs[fb].length;
      }
      return new NextResponse(full, {
        status: 200,
        headers: {
          "Content-Type": finalType,
          "Content-Disposition": disposition,
          "Content-Length": String(totalLen),
          "Accept-Ranges": "bytes",
          "Cache-Control": String(finalType).startsWith("video/") ? "private, no-store" : "public, max-age=31536000, immutable",
          "Content-Security-Policy": "sandbox",
          "X-Content-Type-Options": "nosniff"
        }
      });
    }
    var fullRows = await db.$queryRawUnsafe(
      "SELECT data FROM Media WHERE id = ? LIMIT 1",
      id
    );
    var full64 = fullRows && fullRows[0] ? String(fullRows[0].data || "") : "";
    if (!full64) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    var binaryStr = atob(full64);
    var bytes3 = new Uint8Array(binaryStr.length);
    for (var i = 0; i < binaryStr.length; i++) {
      bytes3[i] = binaryStr.charCodeAt(i);
    }
    return new NextResponse(bytes3, {
      status: 200,
      headers: {
        "Content-Type": finalType,
        "Content-Disposition": disposition,
        // الفيديو محمي فمفيش كاش عام عليه — الصور تنكاش عادي
        "Cache-Control": String(finalType).startsWith("video/") ? "private, no-store" : "public, max-age=31536000, immutable",
        "Accept-Ranges": "bytes",
        "Content-Security-Policy": "sandbox",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    console.error("File serve error:", error);
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
