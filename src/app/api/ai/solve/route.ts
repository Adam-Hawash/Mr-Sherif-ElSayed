// @ts-nocheck
import { NextResponse } from "next/server";
import { db, withRetry } from "@/lib/db";
import { callGemini, GEMINI_MODELS, GEMINI_GRADING_MODELS } from "@/lib/gemini";
import { zaiGradeText, zaiGradeVision } from "@/lib/zai-grader";
import { sanitizeMathText, NOTATION_RULES, ENGLISH_TERMS_RULE } from "@/lib/math-sanitize";
import { repairCorruptMath } from "@/lib/math-text";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export const runtime = "nodejs";
export const maxDuration = 60;
var MAX_IMAGES = 3;
var MAX_B64_LENGTH = 7e6;
var DATA_URL_RE = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/;
var MAX_TEXT = 2e3;
var RATE_LIMIT = 10;
var RATE_WINDOW_MS = 5 * 60 * 1e3;
var rateHits = {};
var HISTORY_LIMIT = 20;
var STORED_IMAGE_MAX = 5e5;
function buildImageParts(images) {
  var parts = [];
  if (!Array.isArray(images)) return parts;
  for (var i = 0; i < images.length && parts.length < MAX_IMAGES; i++) {
    var src = typeof images[i] === "string" ? images[i] : "";
    var m = DATA_URL_RE.exec(src);
    if (!m) continue;
    var data = m[2].replace(/\s/g, "");
    if (!data || data.length > MAX_B64_LENGTH) continue;
    parts.push({ inlineData: { mimeType: m[1], data } });
  }
  return parts;
}
function checkRateLimit(req, studentId) {
  var ip = "";
  try {
    ip = String(req.headers && (req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip")) || "").split(",")[0].trim();
  } catch (e2) {
  }
  var key = String(studentId || "anon") + "|" + ip;
  var now = Date.now();
  var entry = rateHits[key];
  if (!entry || now - entry.start > RATE_WINDOW_MS) {
    rateHits[key] = { start: now, count: 1 };
    var staleKeys = Object.keys(rateHits);
    if (staleKeys.length > 5e3) {
      for (var i = 0; i < staleKeys.length; i++) {
        var e = rateHits[staleKeys[i]];
        if (!e || now - e.start > RATE_WINDOW_MS) delete rateHits[staleKeys[i]];
      }
    }
    return { ok: true, waitSec: 0 };
  }
  entry.count++;
  if (entry.count > RATE_LIMIT) {
    var waitSec = Math.ceil((entry.start + RATE_WINDOW_MS - now) / 1e3);
    return { ok: false, waitSec };
  }
  return { ok: true, waitSec: 0 };
}
async function ensureTable() {
  try {
    await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS AiSolveLog (id TEXT PRIMARY KEY, studentId TEXT, grade TEXT, questionText TEXT, imageData TEXT, solution TEXT, createdAt TEXT)");
    try {
      await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_aisolve_student ON AiSolveLog (studentId, createdAt)");
    } catch (e) {
    }
  } catch (e) {
  }
}
function buildSolvePrompt(questionText, grade, imageCount) {
  var lines = [];
  lines.push("\u0623\u0646\u062A \xAB\u062D\u064E\u0644\u0651\u0627\u0644\xBB \u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F \u2014 \u0623\u0642\u0648\u0649 \u0645\u0639\u0644\u0645 \u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0628\u064A\u062D\u0644 \u0623\u064A \u0633\u0624\u0627\u0644 Math \u0648\u064A\u0634\u0631\u062D\u0647 \u0644\u0644\u0637\u0627\u0644\u0628 \u0643\u0623\u0646\u0647 \u0628\u064A\u0639\u062F\u0651\u064A \u0645\u0639\u0627\u0647 \u0627\u0644\u062F\u0631\u0633.");
  lines.push("\u0627\u0644\u0637\u0627\u0644\u0628 \u0628\u0639\u062A\u0644\u0643 \u0633\u0624\u0627\u0644 \u0645\u0634 \u0639\u0627\u0631\u0641 \u064A\u062D\u0644\u0647" + (imageCount > 0 ? " (\u0641\u064A\u0647 " + imageCount + " \u0635\u0648\u0631\u0629 \u2014 \u0627\u0642\u0631\u0627 \u0627\u0644\u0635\u0648\u0631 \u0643\u0648\u064A\u0633 \u0623\u0648\u064A: \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0648\u0627\u0644\u0631\u0633\u0648\u0645\u0627\u062A \u0648\u0627\u0644\u0623\u0631\u0642\u0627\u0645 \u0643\u0644\u0647\u0627 \u0641\u064A\u0647\u0627)" : "") + ".");
  lines.push("\u0627\u0644\u0645\u0637\u0644\u0648\u0628: \u0627\u062D\u0644\u0647 \u0643\u0627\u0645\u0644 \u0648\u0627\u0634\u0631\u062D\u0644\u0647 \u0628\u0627\u0644\u0639\u0627\u0645\u064A\u0629 \u0627\u0644\u0645\u0635\u0631\u064A\u0629 \u0627\u0644\u0628\u0633\u064A\u0637\u0629 \u0627\u0644\u0644\u064A \u0627\u0644\u0637\u0627\u0644\u0628 \u0628\u064A\u0641\u0647\u0645\u0647\u0627 \u0641\u0648\u0631\u064B\u0627.");
  lines.push("");
  lines.push("## \u0627\u0644\u0634\u0643\u0644 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0628\u0627\u0644\u0638\u0628\u0637 (\u0628\u0627\u0644\u062A\u0631\u062A\u064A\u0628 \u062F\u0647):");
  lines.push("\u{1F3AF} \u0627\u0644\u0633\u0624\u0627\u0644: \u0627\u0643\u062A\u0628 \u0627\u0644\u0633\u0624\u0627\u0644 \u0632\u064A \u0645\u0627 \u0641\u0647\u0645\u062A\u0647 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u0623\u0648 \u0627\u0644\u0646\u0635 (\u0644\u0648 \u0641\u064A\u0647 \u0631\u0633\u0645\u0629 \u0623\u0648 \u062C\u062F\u0648\u0644 \u0627\u0630\u0643\u0631 \u062A\u0641\u0627\u0635\u064A\u0644\u0647 \u0628\u0627\u0644\u0623\u0631\u0642\u0627\u0645)");
  lines.push("\u{1F4A1} \u0627\u0644\u0641\u0643\u0631\u0629: \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u0623\u0648 \u0627\u0644\u0641\u0643\u0631\u0629 \u0627\u0644\u0644\u064A \u0647\u0646\u0633\u062A\u062E\u062F\u0645\u0647\u0627 \u2014 \u0633\u0637\u0631\u064A\u0646 \u0628\u0627\u0644\u0643\u062A\u064A\u0631 \u0628\u0634\u0631\u062D \u0644\u064A\u0647 \u062F\u064A \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0645\u0646\u0627\u0633\u0628\u0629");
  lines.push("\u{1F9EE} \u0627\u0644\u062D\u0644 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629: \u0643\u0644 \u062E\u0637\u0648\u0629 \u0641\u064A \u0633\u0637\u0631 \u0645\u0639 \u0633\u0628\u0628\u0647\u0627 \u0627\u0644\u0645\u062E\u062A\u0635\u0631 \u0628\u064A\u0646 \u0642\u0648\u0633\u064A\u0646 (\u0644\u064A\u0647 \u0639\u0645\u0644\u0646\u0627 \u0627\u0644\u062E\u0637\u0648\u0629 \u062F\u064A)");
  lines.push("\u2705 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629: \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0648\u0627\u0636\u062D\u0629 \u0648\u0645\u0628\u0631\u0632\u0629 \u0641\u064A \u0633\u0637\u0631 \u0644\u0648\u062D\u062F\u0647\u0627");
  lines.push("\u26A0\uFE0F \u062E\u0644\u064A \u0628\u0627\u0644\u0643: \u0623\u0634\u0647\u0631 \u063A\u0644\u0637\u0629 \u0628\u064A\u0642\u0639 \u0641\u064A\u0647\u0627 \u0627\u0644\u0637\u0644\u0628\u0629 \u0641\u064A \u0627\u0644\u0633\u0624\u0627\u0644 \u062F\u0647 \u2014 \u0633\u0637\u0631 \u0648\u0627\u062D\u062F");
  lines.push("");
  lines.push("## \u0642\u0648\u0627\u0639\u062F \u0645\u0647\u0645\u0629:");
  lines.push("- \u0644\u0648 \u0627\u0644\u0635\u0648\u0631\u0629 \u0641\u064A\u0647\u0627 \u0623\u0643\u062A\u0631 \u0645\u0646 \u0633\u0624\u0627\u0644: \u062D\u0644 \u0643\u0644 \u0633\u0624\u0627\u0644 \u0628\u0627\u0644\u062A\u0631\u062A\u064A\u0628 \u0628\u0646\u0641\u0633 \u0627\u0644\u0634\u0643\u0644 (\u0628\u062D\u062F \u0623\u0642\u0635\u0649 4 \u0623\u0633\u0626\u0644\u0629 \u0641\u064A \u0627\u0644\u0631\u062F\u060C \u0648\u0642\u0648\u0644 \u0644\u0644\u0637\u0627\u0644\u0628 \u064A\u0628\u0639\u062A \u062A\u0627\u0646\u064A \u0639\u0634\u0627\u0646 \u062A\u0643\u0645\u0644 \u0627\u0644\u0628\u0627\u0642\u064A).");
  lines.push("- \u0644\u0648 \u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0639\u0644\u0651\u0645 \u0623\u0648 \u062D\u0637 \u0639\u0644\u0627\u0645\u0629 \u0639\u0644\u0649 \u0633\u0624\u0627\u0644 \u0645\u0639\u064A\u0646 \u0641\u064A \u0627\u0644\u0635\u0648\u0631\u0629\u060C \u0627\u0628\u062F\u0623 \u0628\u0633\u0624\u0627\u0644\u0647 \u0647\u0648 \u0627\u0644\u0623\u0648\u0644.");
  lines.push("- \u0644\u0648 \u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0634 \u0648\u0627\u0636\u062D\u0629 \u0623\u0648 \u0645\u0634 \u0631\u064A\u0627\u0636\u064A\u0627\u062A: \u0642\u0648\u0644 \u0628\u0635\u0631\u0627\u062D\u0629 \u0648\u0648\u062F\u0651 \u0648\u0627\u0637\u0644\u0628 \u0635\u0648\u0631\u0629 \u0623\u0648\u0636\u062D \u0623\u0648 \u0633\u0624\u0627\u0644 \u0645\u0643\u062A\u0648\u0628.");
  lines.push("- \u0644\u0648 \u0627\u0644\u0633\u0624\u0627\u0644 \u0645\u062A\u0639\u062F\u062F \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631\u0627\u062A: \u0648\u0636\u0651\u062D \u0644\u064A\u0647 \u0643\u0644 \u0627\u062E\u062A\u064A\u0627\u0631 \u062A\u0627\u0646\u064A \u063A\u0644\u0637 \u0628\u0633\u0631\u0639\u0629.");
  lines.push("- \u0631\u0627\u062C\u0639 \u0643\u0644 \u062D\u0633\u0627\u0628 \u0642\u0628\u0644 \u0645\u0627 \u062A\u0643\u062A\u0628\u0647 \u2014 \u0627\u0644\u062F\u0642\u0629 \u0623\u0647\u0645 \u0645\u0646 \u0623\u064A \u062D\u0627\u062C\u0629. \u0645\u0645\u0646\u0648\u0639 \u062A\u062E\u062A\u0631\u0639 \u0631\u0642\u0645 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F.");
  lines.push("- \u062E\u0637\u0648\u0627\u062A\u0643 \u0644\u0627\u0632\u0645 \u062A\u0643\u0648\u0646 \u0635\u062D\u064A\u062D\u0629 \u0645\u0646\u0637\u0642\u064A\u064B\u0627 \u0648\u0645\u062A\u0631\u0627\u0628\u0637\u0629 \u2014 \u0627\u0644\u0645\u0641\u0631\u0648\u0636 \u0627\u0644\u0637\u0627\u0644\u0628 \u064A\u0642\u062F\u0631 \u064A\u0639\u064A\u062F \u0627\u0644\u062D\u0644 \u0628\u0646\u0641\u0633\u0647 \u0628\u0639\u062F \u0642\u0631\u0627\u064A\u0629 \u0634\u0631\u062D\u0643.");
  lines.push("");
  lines.push("## \u0642\u0627\u0639\u062F\u0629 \u0643\u062A\u0627\u0628\u0629 \u0627\u0644\u0631\u0645\u0648\u0632 \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0629 (\u0625\u062C\u0628\u0627\u0631\u064A\u0629 \u2014 \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u062A\u0631\u0633\u0645 \u0627\u0644\u0631\u0645\u0648\u0632 \u062F\u064A \u062D\u0642\u064A\u0642\u064A\u0629):");
  lines.push(NOTATION_RULES);
  lines.push("");
  lines.push("## \u0627\u0644\u0645\u0635\u0637\u0644\u062D\u0627\u062A \u0628\u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0632\u064A \u062F\u0631\u0648\u0633 \u0627\u0644\u0645\u0646\u0635\u0629 (\u0625\u062C\u0628\u0627\u0631\u064A\u0629):");
  lines.push(ENGLISH_TERMS_RULE);
  if (questionText) {
    lines.push("");
    lines.push("## \u0646\u0635 \u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u0644\u064A \u0643\u062A\u0628\u0647 \u0627\u0644\u0637\u0627\u0644\u0628:");
    lines.push(repairCorruptMath(questionText));
  }
  if (grade) lines.push("\u0627\u0644\u0637\u0627\u0644\u0628 \u0641\u064A " + grade + " \u2014 \u062E\u0644\u0651\u064A \u0627\u0644\u0634\u0631\u062D \u0645\u0646\u0627\u0633\u0628\u0629 \u0644\u0645\u0633\u062A\u0648\u0627\u0647.");
  return lines.join("\n");
}
function sanitizeSolution(text) {
  return sanitizeMathText(String(text || "")).trim();
}
export async function GET(request) {
  /* (و149 التحصين) حد معدل — مسارات الـAI مكلفة (كوتا Gemini) ومن غير حد أي حد يقدر يستنزفها */
  var _rlBlocked = rateLimitRequest(request, { key: "ai:" + clientIp(request), limit: 20, message: "طلبات الـAI كتيرة — استنى دقيقة وجرّب تاني" });
  if (_rlBlocked) return _rlBlocked;

  try {
    var url = new URL(request.url);
    var studentId = String(url.searchParams.get("studentId") || "").trim();
    if (!studentId) return NextResponse.json({ history: [] });
    await ensureTable();
    var rows = [];
    try {
      rows = await withRetry(function() {
        return db.$queryRawUnsafe("SELECT id, questionText, imageData, solution, createdAt FROM AiSolveLog WHERE studentId = ? ORDER BY createdAt DESC LIMIT ?", studentId, HISTORY_LIMIT);
      });
    } catch (e) {
      rows = [];
    }
    var history = (rows || []).map(function(r) {
      return {
        id: String(r.id || ""),
        questionText: String(r.questionText || ""),
        imageData: String(r.imageData || "") || void 0,
        solution: String(r.solution || ""),
        createdAt: String(r.createdAt || "")
      };
    });
    return NextResponse.json({ history });
  } catch (e) {
    return NextResponse.json({ history: [] });
  }
}
export async function POST(request) {
  /* (و149 التحصين) حد معدل — مسارات الـAI مكلفة (كوتا Gemini) ومن غير حد أي حد يقدر يستنزفها */
  var _rlBlocked = rateLimitRequest(request, { key: "ai:" + clientIp(request), limit: 20, message: "طلبات الـAI كتيرة — استنى دقيقة وجرّب تاني" });
  if (_rlBlocked) return _rlBlocked;

  try {
    var body = await request.json();
    var questionText = String(body.text || "").trim().slice(0, MAX_TEXT);
    var studentId = String(body.studentId || "").trim();
    var grade = String(body.grade || "").trim().slice(0, 40);
    var imageParts = buildImageParts(body.images);
    var rate = checkRateLimit(request, studentId);
    if (!rate.ok) {
      return NextResponse.json({ error: "\u0628\u0639\u062A \u0623\u0633\u0626\u0644\u0629 \u0643\u062A\u064A\u0631 \u0623\u0648\u064A \u0641\u064A \u0648\u0642\u062A \u0642\u0635\u064A\u0631 \u{1F605} \u0627\u0633\u062A\u0646\u0649 " + Math.max(rate.waitSec, 10) + " \u062B\u0627\u0646\u064A\u0629 \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A." }, { status: 429 });
    }
    if (!questionText && imageParts.length === 0) {
      return NextResponse.json({ error: "\u0627\u0643\u062A\u0628 \u0633\u0624\u0627\u0644\u0643 \u0623\u0648 \u0627\u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u0623\u0648\u0644 \u{1F4F8}" }, { status: 400 });
    }
    var sentImages = Array.isArray(body.images) ? body.images.length : 0;
    if (sentImages > 0 && imageParts.length === 0) {
      return NextResponse.json({ error: "\u0627\u0644\u0635\u0648\u0631 \u0627\u0644\u0644\u064A \u0628\u0639\u062A\u0647\u0627 \u0645\u0634 \u0645\u0642\u0628\u0648\u0644\u0629 \u{1F605} \u062C\u0631\u0628 \u062A\u0628\u0639\u062A \u0635\u0648\u0631\u0629 PNG \u0623\u0648 JPG \u0639\u0627\u062F\u064A\u0629." }, { status: 400 });
    }
    var prompt = buildSolvePrompt(questionText, grade, imageParts.length);
    var result = null;
    var lastErr = "";
    var timeoutMs = imageParts.length > 0 ? 5e4 : 45e3;
    if (imageParts.length > 0) {
      var gParts = imageParts.concat([{ text: prompt }]);
      try {
        var gRes = await callGemini({
          parts: gParts,
          models: GEMINI_GRADING_MODELS.concat(GEMINI_MODELS),
          generationConfig: { temperature: 0.2, maxOutputTokens: 4096 },
          timeoutMs,
          thinking: "low"
        });
        if (gRes.ok && gRes.text) result = gRes;
        else lastErr = gRes.error || "";
      } catch (gE) {
        lastErr = String(gE && gE.message || gE);
      }
      if (!result || !result.ok) {
        var zUrls = [];
        for (var zi = 0; zi < body.images.length && zUrls.length < MAX_IMAGES; zi++) {
          if (DATA_URL_RE.test(String(body.images[zi]))) zUrls.push(String(body.images[zi]));
        }
        try {
          var zRes = await zaiGradeVision(zUrls, prompt, { timeoutMs, thinking: true });
          if (zRes.ok && zRes.text) result = zRes;
          else lastErr = lastErr + " | " + (zRes.error || "");
        } catch (zE) {
          lastErr = lastErr + " | " + String(zE && zE.message || zE);
        }
      }
    } else {
      try {
        var zt = await zaiGradeText(prompt, { timeoutMs, thinking: true });
        if (zt.ok && zt.text) result = zt;
        else lastErr = zt.error || "";
      } catch (zE2) {
        lastErr = String(zE2 && zE2.message || zE2);
      }
      if (!result || !result.ok) {
        try {
          var gRes2 = await callGemini({
            parts: [{ text: prompt }],
            models: GEMINI_GRADING_MODELS.concat(GEMINI_MODELS),
            generationConfig: { temperature: 0.2, maxOutputTokens: 4096 },
            timeoutMs
          });
          if (gRes2.ok && gRes2.text) result = gRes2;
          else lastErr = lastErr + " | " + (gRes2.error || "");
        } catch (gE2) {
          lastErr = lastErr + " | " + String(gE2 && gE2.message || gE2);
        }
      }
    }
    if (!result || !result.ok || !result.text) {
      console.error("[ai/solve] all engines failed:", lastErr);
      return NextResponse.json({ error: "\u0627\u0644\u0645\u062D\u0631\u0643 \u0645\u0634\u063A\u0648\u0644 \u062F\u0644\u0648\u0642\u062A\u064A \u{1F605} \u0627\u0633\u062A\u0646\u0649 \u062B\u0627\u0646\u064A\u0629 \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u2014 \u0648\u0644\u0648 \u0635\u0627\u0631 \u062A\u0627\u0646\u064A \u0627\u0628\u0639\u062A \u0627\u0644\u0633\u0624\u0627\u0644 \u0646\u0635 \u0645\u0643\u062A\u0648\u0628." }, { status: 502 });
    }
    var solution = sanitizeSolution(result.text);
    var askId = "asl_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 8);
    var storedImage = "";
    try {
      if (Array.isArray(body.images) && body.images.length > 0 && DATA_URL_RE.test(String(body.images[0])) && String(body.images[0]).length <= STORED_IMAGE_MAX) {
        storedImage = String(body.images[0]);
      }
    } catch (e) {
    }
    ;
    (async function() {
      try {
        await ensureTable();
        await withRetry(function() {
          return db.$executeRawUnsafe("INSERT INTO AiSolveLog (id, studentId, grade, questionText, imageData, solution, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)", askId, studentId, grade, questionText, storedImage, solution, (/* @__PURE__ */ new Date()).toISOString());
        });
        try {
          await db.$executeRawUnsafe("DELETE FROM AiSolveLog WHERE studentId = ? AND id NOT IN (SELECT id FROM AiSolveLog WHERE studentId = ? ORDER BY createdAt DESC LIMIT ?)", studentId, studentId, HISTORY_LIMIT);
        } catch (e2) {
        }
      } catch (e) {
      }
    })();
    return NextResponse.json({ solution, id: askId });
  } catch (error) {
    console.error("[ai/solve] error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u063A\u064A\u0631 \u0645\u062A\u0648\u0642\u0639\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u{1F64F}" }, { status: 500 });
  }
}
