// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { cropFiguresServerSide } from "@/lib/server-figures";
import { isAdmin } from "@/lib/video-guard-server";
export const runtime = "nodejs";
export const maxDuration = 300;
const BATCH_LIMIT = 40;
function countMissing(qs) {
  var n = 0;
  if (!Array.isArray(qs)) return 0;
  for (var i = 0; i < qs.length; i++) {
    var q = qs[i];
    if (!q) continue;
    if (q.figure && q.figure.bbox && !q.figure.url) n++;
    if (Array.isArray(q.optionFigures)) {
      for (var j = 0; j < q.optionFigures.length; j++) {
        var ofg = q.optionFigures[j];
        if (ofg && ofg.bbox && !ofg.url) n++;
      }
    }
  }
  return n;
}
function hasAnyFigure(qs) {
  if (!Array.isArray(qs)) return false;
  for (var i = 0; i < qs.length; i++) {
    var q = qs[i];
    if (!q) continue;
    if (q.figure || Array.isArray(q.optionFigures) && q.optionFigures.length > 0) return true;
  }
  return false;
}
async function loadSource(path) {
  var p = String(path || "").trim();
  if (!p) return null;
  try {
    var m = p.match(/\/api\/files\/([\w-]+)/);
    if (m) {
      var media = await db.media.findUnique({ where: { id: m[1] } });
      if (!media || !media.data) return null;
      var buf = Buffer.from(media.data, "base64");
      if (!buf || buf.length === 0) return null;
      var mime = String(media.fileType || "");
      var fname = String(media.filename || "source");
      if (!mime) {
        if (/\.pdf$/i.test(fname)) mime = "application/pdf";
        else if (/\.png$/i.test(fname)) mime = "image/png";
        else if (/\.webp$/i.test(fname)) mime = "image/webp";
        else mime = "image/jpeg";
      }
      return { buffer: buf, mime, name: fname };
    }
    if (/^https?:\/\//i.test(p)) {
      var res = await fetch(p);
      if (!res.ok) return null;
      var ab = await res.arrayBuffer();
      var ct = res.headers.get("content-type") || "";
      var buf2 = Buffer.from(new Uint8Array(ab));
      return { buffer: buf2, mime: ct || (/\.pdf$/i.test(p) ? "application/pdf" : "image/jpeg"), name: p.split("?")[0].split("/").pop() || "source" };
    }
  } catch (e) {
    return null;
  }
  return null;
}
async function fixQuestionSet(questions, sourcePath) {
  var missing = countMissing(questions);
  if (missing === 0) return { cropped: 0, failed: 0, total: 0, srcOk: true };
  var src = await loadSource(sourcePath);
  if (!src) return { cropped: 0, failed: missing, total: missing, srcOk: false };
  var res = await cropFiguresServerSide({ buffer: src.buffer, mime: src.mime, name: src.name }, questions);
  return { cropped: res.cropped, failed: res.failed, total: res.total, srcOk: true };
}
export async function POST(request) {
  try {
    var body = {};
    try {
      body = await request.json();
    } catch (e2) {
    }
    var adminId = String(body.adminId || "");
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A" }, { status: 403 });
    }
    var singleKind = String(body.kind || "");
    var singleId = String(body.id || "");
    var details = [];
    var scanned = 0;
    var withMissing = 0;
    var fixed = 0;
    var croppedTotal = 0;
    var failedTotal = 0;
    if (singleKind === "exam" || singleKind === "homework") {
      if (singleKind === "exam") {
        var ex = await db.exam.findUnique({ where: { id: singleId } });
        if (!ex) return NextResponse.json({ error: "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
        scanned = 1;
        var qs1 = [];
        try {
          qs1 = JSON.parse(ex.questions || "[]");
        } catch (e2) {
          qs1 = [];
        }
        if (Array.isArray(qs1) && countMissing(qs1) > 0) {
          withMissing++;
          var r1 = await fixQuestionSet(qs1, ex.filePath);
          croppedTotal += r1.cropped;
          failedTotal += r1.failed;
          if (r1.cropped > 0) {
            var qs1Ref = qs1;
            await safeWrite(function() {
              return db.exam.update({ where: { id: ex.id }, data: { questions: JSON.stringify(qs1Ref) } });
            });
            fixed++;
          }
          details.push({ kind: "exam", id: ex.id, title: ex.title, cropped: r1.cropped, failed: r1.failed, srcOk: r1.srcOk });
        }
      } else {
        var hw = await db.homework.findUnique({ where: { id: singleId } });
        if (!hw) return NextResponse.json({ error: "\u0627\u0644\u0648\u0627\u062C\u0628 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
        scanned = 1;
        var qs2 = [];
        try {
          qs2 = JSON.parse(hw.questions || "[]");
        } catch (e2) {
          qs2 = [];
        }
        if (Array.isArray(qs2) && countMissing(qs2) > 0) {
          withMissing++;
          var r2 = await fixQuestionSet(qs2, hw.filePath);
          croppedTotal += r2.cropped;
          failedTotal += r2.failed;
          if (r2.cropped > 0) {
            var qs2Ref = qs2;
            await safeWrite(function() {
              return db.homework.update({ where: { id: hw.id }, data: { questions: JSON.stringify(qs2Ref) } });
            });
            fixed++;
          }
          details.push({ kind: "homework", id: hw.id, title: hw.title, cropped: r2.cropped, failed: r2.failed, srcOk: r2.srcOk });
        }
      }
      return NextResponse.json({ scanned, withMissing, fixed, cropped: croppedTotal, failed: failedTotal, remaining: Math.max(0, failedTotal), details });
    }
    var homeworks = await db.homework.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
    for (var i = 0; i < homeworks.length && scanned < BATCH_LIMIT; i++) {
      var h = homeworks[i];
      var hqs = [];
      try {
        hqs = JSON.parse(h.questions || "[]");
      } catch (e2) {
        hqs = [];
      }
      if (!Array.isArray(hqs) || !hasAnyFigure(hqs)) continue;
      scanned++;
      var hMissing = countMissing(hqs);
      if (hMissing === 0) continue;
      withMissing++;
      var rh = await fixQuestionSet(hqs, h.filePath);
      croppedTotal += rh.cropped;
      failedTotal += rh.failed;
      if (rh.cropped > 0) {
        var hqsRef = hqs;
        var hRef = h;
        await safeWrite(function() {
          return db.homework.update({ where: { id: hRef.id }, data: { questions: JSON.stringify(hqsRef) } });
        });
        fixed++;
      }
      details.push({ kind: "homework", id: h.id, title: h.title, cropped: rh.cropped, failed: rh.failed, srcOk: rh.srcOk });
    }
    if (scanned < BATCH_LIMIT) {
      var exams = await db.exam.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
      for (var ei = 0; ei < exams.length && scanned < BATCH_LIMIT; ei++) {
        var e = exams[ei];
        var touched = false;
        var eCropped = 0, eFailed = 0;
        var mainQs = [];
        var mainMissing = 0;
        try {
          mainQs = JSON.parse(e.questions || "[]");
        } catch (er) {
          mainQs = [];
        }
        if (Array.isArray(mainQs) && hasAnyFigure(mainQs)) {
          scanned++;
          mainMissing = countMissing(mainQs);
          if (mainMissing > 0) {
            var rm = await fixQuestionSet(mainQs, e.filePath);
            eCropped += rm.cropped;
            eFailed += rm.failed;
            if (rm.cropped > 0) touched = true;
          }
        }
        var models = [];
        var modelsChanged = false;
        try {
          models = JSON.parse(e.models || "[]");
        } catch (em) {
          models = [];
        }
        if (Array.isArray(models)) {
          for (var mi = 0; mi < models.length; mi++) {
            var mdl = models[mi];
            if (!mdl || !Array.isArray(mdl.questions) || !hasAnyFigure(mdl.questions)) continue;
            if (mainMissing === 0) scanned++;
            var mMissing = countMissing(mdl.questions);
            if (mMissing === 0) continue;
            var rmm = await fixQuestionSet(mdl.questions, mdl.filePath || e.filePath);
            eCropped += rmm.cropped;
            eFailed += rmm.failed;
            if (rmm.cropped > 0) {
              modelsChanged = true;
              touched = true;
            }
          }
        }
        if (eCropped > 0 || eFailed > 0) {
          withMissing++;
          croppedTotal += eCropped;
          failedTotal += eFailed;
        }
        if (touched) {
          var updateData = {};
          var mainQsRef = mainQs;
          var modelsRef = models;
          var eRef = e;
          if (Array.isArray(mainQsRef) && mainMissing > 0) updateData.questions = JSON.stringify(mainQsRef);
          if (modelsChanged) updateData.models = JSON.stringify(modelsRef);
          if (Object.keys(updateData).length > 0) {
            await safeWrite(function() {
              return db.exam.update({ where: { id: eRef.id }, data: updateData });
            });
            fixed++;
          }
        }
        if (eCropped > 0 || eFailed > 0) {
          details.push({ kind: "exam", id: e.id, title: e.title, cropped: eCropped, failed: eFailed, models: Array.isArray(models) ? models.length : 0 });
        }
      }
    }
    console.log("[Backfill Figures]", JSON.stringify({ scanned, withMissing, fixed, cropped: croppedTotal, failed: failedTotal }));
    return NextResponse.json({ scanned, withMissing, fixed, cropped: croppedTotal, failed: failedTotal, remaining: Math.max(0, failedTotal), details });
  } catch (error) {
    console.error("Backfill figures error:", error);
    return NextResponse.json({ error: "Error: " + (error.message || String(error)) }, { status: 500 });
  }
}
