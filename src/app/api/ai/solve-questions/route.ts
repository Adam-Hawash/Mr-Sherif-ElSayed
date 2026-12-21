// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { callGemini, hasGeminiKey } from "@/lib/gemini";
import { repairModelJson } from "@/lib/math-text";
import { ensureEnglishText, containsArabic } from "@/lib/english-only";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export const runtime = "nodejs";
export const maxDuration = 300;
var FILE_URL_RE = /\/api\/files\/([A-Za-z0-9_-]{4,80})/;
var MAX_QUESTIONS_PER_BATCH = 8;
var MAX_IMAGE_B64 = 5e6;
function extractFileId(url) {
  try {
    var m = FILE_URL_RE.exec(String(url || ""));
    return m ? m[1] : "";
  } catch (e) {
    return "";
  }
}
async function mediaToInlinePart(url) {
  try {
    var id = extractFileId(url);
    if (!id) return null;
    var media = await db.media.findUnique({ where: { id } });
    if (!media || !media.data) return null;
    var mime = String(media.fileType || "image/jpeg");
    if (mime.indexOf("image/") !== 0) return null;
    var b64 = String(media.data);
    if (!b64 || b64.length > MAX_IMAGE_B64) return null;
    return { inline_data: { mime_type: mime, data: b64 } };
  } catch (e) {
    return null;
  }
}
function questionBrief(q) {
  var isWriting = q.type === "writing" || q.type === "essay";
  var lines = [];
  lines.push("\u25A0 Question i=" + q.i + (isWriting ? " \u2014 type: WRITING (no choices)" : " \u2014 type: MCQ (has choices)"));
  lines.push("Text: " + (String(q.question || "").trim() || "(no text \u2014 the image IS the question)"));
  if (!isWriting) {
    var opts = Array.isArray(q.options) ? q.options : [];
    var figs = Array.isArray(q.optionFigureUrls) ? q.optionFigureUrls : [];
    if (opts.length > 0) {
      var parts = [];
      for (var oi = 0; oi < opts.length; oi++) {
        var t = String(opts[oi] == null ? "" : opts[oi]).trim();
        var hasImg = String(figs[oi] || "").trim() !== "";
        parts.push(String.fromCharCode(65 + oi) + ") " + (t || (hasImg ? "(picture option \u2014 look at image #" + (oi + 1) + ")" : "(no text)")));
      }
      lines.push("Choices: " + parts.join("  |  "));
    } else if (figs.length > 0) {
      lines.push("The choices are PICTURES/FIGURES in order A,B,C,D \u2014 look at each image and pick the figure that correctly answers the question");
    }
  }
  return lines.join("\n");
}
export async function POST(request) {
  /* (و149 التحصين) حد معدل — مسارات الـAI مكلفة (كوتا Gemini) ومن غير حد أي حد يقدر يستنزفها */
  var _rlBlocked = rateLimitRequest(request, { key: "ai:" + clientIp(request), limit: 20, message: "طلبات الـAI كتيرة — استنى دقيقة وجرّب تاني" });
  if (_rlBlocked) return _rlBlocked;

  try {
    if (!hasGeminiKey()) {
      return NextResponse.json({ error: "\u0645\u0641\u0627\u062A\u064A\u062D \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629 (GEMINI_API_KEYS)" }, { status: 500 });
    }
    var body = await request.json().catch(function() {
      return null;
    });
    var questions = body && Array.isArray(body.questions) ? body.questions : [];
    if (questions.length === 0) {
      return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0623\u0633\u0626\u0644\u0629 \u0627\u062A\u0628\u0639\u062A\u062A" }, { status: 400 });
    }
    if (questions.length > MAX_QUESTIONS_PER_BATCH) {
      questions = questions.slice(0, MAX_QUESTIONS_PER_BATCH);
    }
    var instr = [];
    instr.push("You are an expert math teacher solving exam and homework questions for students. Below is a batch of questions (some include images: the question figure and/or pictures of the answer choices).");
    instr.push("YOUR TASK \u2014 for EVERY question:");
    instr.push("1) Solve it with 100% correct math (accuracy is the top priority).");
    instr.push('2) Write in "modelAnswer" a SIMPLE, CLEAR, step-by-step solution IN ENGLISH \u2014 a few short lines: the solving steps then the final result. Example style: "Subtract 5 from both sides: 3x = 12 \u2192 x = 4. Final answer: x = 4".');
    instr.push("3) MCQ questions: set correct = the index of the right choice (0=A, 1=B, 2=C, 3=D).");
    instr.push("   \u2022 If the choices are PICTURES/figures: look at every option image with your own eyes and pick the figure that actually solves the question \u2014 that one becomes correct. NEVER guess randomly.");
    instr.push("4) WRITING questions (no choices): correct = -1 and write the complete simple solution in modelAnswer.");
    instr.push("modelAnswer WRITING RULES:");
    instr.push("\u2022 ENGLISH ONLY \u2014 never write ANY Arabic character anywhere in modelAnswer (or anywhere in the output).");
    instr.push("\u2022 MATH FORMAT (the platform renders it as real math): powers as x^2, EVERY fraction as \\frac{numerator}{denominator} (NEVER a/b), square root \u221A, cube root \u221B, multiplication \xD7, division \xF7, \u03C0, \u2264 \u2265 \u2260 \u2248 \u2220 \xB0. No $ signs, no other LaTeX, no markdown.");
    instr.push('\u2022 NEVER guess \u2014 if the question is incomplete or unreadable from the image, write in modelAnswer: "This question needs review".');
    instr.push("Return a JSON array ONLY \u2014 no text before or after it, exactly this shape:");
    instr.push('[{"i":0,"correct":2,"modelAnswer":"..."}]');
    instr.push("where i = the question number exactly as listed below (i=0 for the first). You MUST return one line for EVERY question in the list.");
    instr.push("===== QUESTIONS =====");
    var briefs = questions.map(function(q2, bi) {
      return questionBrief(Object.assign({}, q2, { i: typeof q2.i === "number" ? q2.i : bi }));
    });
    var parts = [{ text: instr.join("\n") + "\n" + briefs.join("\n\n") }];
    for (var qi = 0; qi < questions.length; qi++) {
      var q = questions[qi];
      var imgs = [];
      if (q.figureUrl) {
        var figPart = await mediaToInlinePart(q.figureUrl);
        if (figPart) imgs.push(figPart);
      }
      if (Array.isArray(q.optionFigureUrls)) {
        for (var fi = 0; fi < q.optionFigureUrls.length && fi < 4; fi++) {
          var ofPart = await mediaToInlinePart(q.optionFigureUrls[fi]);
          if (ofPart) imgs.push(ofPart);
        }
      }
      if (imgs.length > 0) {
        parts.push({ text: "(Images for question i=" + (typeof q.i === "number" ? q.i : qi) + ": the question figure first (if any), then the option pictures in order A,B,C,D (if any))" });
        for (var ii = 0; ii < imgs.length; ii++) parts.push(imgs[ii]);
      }
    }
    var result = await callGemini({
      parts,
      generationConfig: { temperature: 0.1, maxOutputTokens: 8192 },
      timeoutMs: 12e4
    });
    if (!result.ok || !result.text) {
      return NextResponse.json({ error: result.error || "\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0645\u0634 \u0631\u062F \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 502 });
    }
    var raw = String(result.text);
    var arrStart = raw.indexOf("[");
    var arrEnd = raw.lastIndexOf("]");
    if (arrStart === -1 || arrEnd === -1 || arrEnd <= arrStart) {
      return NextResponse.json({ error: "\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0631\u062F \u0628\u0634\u0643\u0644 \u063A\u064A\u0631 \u0645\u062A\u0648\u0642\u0639 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 502 });
    }
    var jsonSlice = repairModelJson(raw.slice(arrStart, arrEnd + 1));
    var solved = [];
    try {
      var parsed = JSON.parse(jsonSlice);
      if (Array.isArray(parsed)) solved = parsed;
    } catch (e1) {
      try {
        var parsed2 = JSON.parse(jsonSlice.replace(/,\s*([\]}])/g, "$1"));
        if (Array.isArray(parsed2)) solved = parsed2;
      } catch (e2) {
        return NextResponse.json({ error: "\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u0642\u0631\u0627 \u062D\u0644 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 502 });
      }
    }
    var clean = solved.map(function(s) {
      var out = { i: -1, correct: -1, modelAnswer: "" };
      if (s && typeof s === "object") {
        var idx = parseInt(String(s.i), 10);
        if (isFinite(idx)) out.i = idx;
        var c = parseInt(String(s.correct), 10);
        if (isFinite(c)) out.correct = c;
        var ma = String(s.modelAnswer || s.answer || s.solution || "").trim();
        if (ma) out.modelAnswer = ma.slice(0, 4e3);
      }
      return out;
    }).filter(function(s) {
      return s.i >= 0;
    });
    try {
      var arIdx = clean.map(function(s, ix) {
        return containsArabic(s.modelAnswer) ? ix : -1;
      }).filter(function(ix) {
        return ix >= 0;
      });
      if (arIdx.length > 0) {
        var translated = await Promise.all(clean.map(function(s) {
          return containsArabic(s.modelAnswer) ? ensureEnglishText(s.modelAnswer) : Promise.resolve(s.modelAnswer);
        }));
        translated.forEach(function(t, ix) {
          if (t) clean[ix].modelAnswer = t;
        });
      }
    } catch (eEn) {
    }
    return NextResponse.json({ success: true, solved: clean });
  } catch (error) {
    console.error("AI solve-questions error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u062D\u0644: " + (error && error.message || "Unknown") }, { status: 500 });
  }
}
