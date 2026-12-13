// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cropFiguresServerSide } from "@/lib/server-figures";
import { syncFigureNumbers } from "@/lib/figure-zoom";
import { callGemini, hasGeminiKey } from "@/lib/gemini";
export const runtime = "nodejs";
export const maxDuration = 120;
function countMissing(qs) {
  var n = 0;
  if (!Array.isArray(qs)) return 0;
  qs.forEach(function(q) {
    if (!q) return;
    if (q.figure && q.figure.bbox && !q.figure.url) n++;
    if (Array.isArray(q.optionFigures)) q.optionFigures.forEach(function(of) {
      if (of && of.bbox && !of.url) n++;
    });
  });
  return n;
}
export async function POST(request) {
  try {
    var contentType = request.headers.get("content-type") || "";
    var questions = [];
    var cropSrc = null;
    if (contentType.indexOf("multipart/form-data") !== -1) {
      var fd = await request.formData();
      var qRaw = fd.get("questions");
      try {
        var parsed = JSON.parse(String(qRaw || "[]"));
        questions = Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        questions = [];
      }
      var file = fd.get("file");
      if (file && file.size > 0) {
        var ab = await file.arrayBuffer();
        var buf = Buffer.from(new Uint8Array(ab));
        var fname = String(file.name || "source");
        var ftype = String(file.type || "");
        var isPdf = ftype.indexOf("pdf") !== -1 || /\.pdf$/i.test(fname);
        cropSrc = { buffer: buf, name: fname, mime: isPdf ? "application/pdf" : ftype || "image/jpeg" };
      }
    } else {
      var body = await request.json().catch(function() {
        return null;
      });
      if (!body || !Array.isArray(body.questions)) {
        return NextResponse.json({ error: "questions \u0645\u0637\u0644\u0648\u0628\u0629" }, { status: 400 });
      }
      questions = body.questions;
      if (Array.isArray(body.pages) && body.pages.length > 0) {
        var pagesArr = [];
        for (var gi = 0; gi < body.pages.length && pagesArr.length < 40; gi++) {
          var gp = body.pages[gi];
          var gn = parseInt(String(gp && gp.n), 10);
          var gImg = String(gp && (gp.base64 || gp.image) || "").replace(/^data:[^;]+;base64,/, "");
          if (isFinite(gn) && gn > 0 && gImg.length > 512) pagesArr.push({ n: gn, base64: gImg });
        }
        if (pagesArr.length === 0) {
          return NextResponse.json({ error: "\u0627\u0644\u0635\u0641\u062D\u0627\u062A \u0627\u0644\u0645\u0631\u0633\u0644\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629" }, { status: 400 });
        }
        cropSrc = { pages: pagesArr };
      } else {
        var mid = String(body.sourceMediaId || "");
        if (!mid) return NextResponse.json({ error: "sourceMediaId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
        var media = await db.media.findUnique({ where: { id: mid } });
        if (!media || !media.data) {
          return NextResponse.json({ error: "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0635\u0644\u064A \u0645\u0634 \u0645\u062A\u062E\u0632\u0646 \u2014 \u0627\u0633\u062A\u062E\u0631\u062C \u062A\u0627\u0646\u064A \u0623\u0648 \u0627\u0631\u0641\u0639 \u0627\u0644\u0645\u0644\u0641" }, { status: 404 });
        }
        var isPdfM = (media.fileType || "").indexOf("pdf") !== -1 || /\.pdf$/i.test(media.filename || "");
        cropSrc = { base64: media.data, name: media.filename || "source", mime: isPdfM ? "application/pdf" : media.fileType || "image/jpeg" };
      }
    }
    if (questions.length === 0) return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0623\u0633\u0626\u0644\u0629" }, { status: 400 });
    if (!cropSrc) return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0645\u0644\u0641 \u0645\u0635\u062F\u0631" }, { status: 400 });
    var before = countMissing(questions);
    if (before === 0) {
      return NextResponse.json({ success: true, questions, figuresCrop: { cropped: 0, failed: 0, total: 0 }, message: "\u0643\u0644 \u0627\u0644\u0631\u0633\u0645\u0627\u062A \u0638\u0627\u0647\u0631\u0629 \u0628\u0627\u0644\u0641\u0639\u0644" });
    }
    var routeStartC = Date.now();
    var cropRes = await cropFiguresServerSide(cropSrc, questions, { withBuffers: true });
    var figuresFixedC = 0;
    if (cropRes.crops && cropRes.crops.length > 0 && hasGeminiKey() && Date.now() - routeStartC < 55e3) {
      try {
        var callPartsC = async function(parts) {
          var rC = await callGemini({ parts, generationConfig: { temperature: 0.1, maxOutputTokens: 8192 }, timeoutMs: 6e4 });
          if (rC.ok) return { ok: true, text: rC.text };
          return { ok: false, error: rC.error || "unknown" };
        };
        var zoomC = await syncFigureNumbers(cropRes.crops, callPartsC);
        figuresFixedC = zoomRes.fixed;
      } catch (eZoomC) {
      }
    }
    var after = countMissing(questions);
    console.log("[Crop Figures] before=" + before + " crop=" + JSON.stringify({ cropped: cropRes.cropped, failed: cropRes.failed, total: cropRes.total }) + " after=" + after + " numFixed=" + figuresFixedC);
    return NextResponse.json({ success: true, questions, figuresCrop: { cropped: cropRes.cropped, failed: cropRes.failed, total: cropRes.total }, stillMissing: after, figuresFixed: figuresFixedC });
  } catch (error) {
    console.error("crop-figures error:", error);
    return NextResponse.json({ error: "Error: " + (error.message || "Unknown") }, { status: 500 });
  }
}
