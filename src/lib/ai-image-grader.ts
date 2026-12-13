// @ts-nocheck
import { db } from "@/lib/db";
import { callGemini as callGeminiCentral, GEMINI_MODELS, GEMINI_GRADING_MODELS } from "@/lib/gemini";
import { zaiGradeText, zaiGradeVision } from "./zai-grader";
import { repairModelJson, repairCorruptMath } from "@/lib/math-text";
import { sanitizeMathText, NOTATION_RULES, ENGLISH_TERMS_RULE } from "@/lib/math-sanitize";
async function callGrader(parts, timeoutMs) {
  var imgUrls = [];
  var promptText = "";
  for (var pi = 0; pi < parts.length; pi++) {
    if (parts[pi] && parts[pi].inlineData && parts[pi].inlineData.data) {
      imgUrls.push("data:" + (parts[pi].inlineData.mimeType || "image/jpeg") + ";base64," + parts[pi].inlineData.data);
    }
    if (parts[pi] && parts[pi].text) promptText += (promptText ? "\n\n" : "") + parts[pi].text;
  }
  var textOnly = imgUrls.length === 0;
  var lastErr = "";
  if (textOnly) {
    var zr = await zaiGradeText(promptText, { timeoutMs: timeoutMs || 6e4, thinking: true });
    if (zr.ok) return { ok: true, text: zr.text };
    lastErr = zr.error || "zai failed";
    console.error("[callGrader] ZAI engine failed:", lastErr);
  }
  var backoffs = [1500, 4e3];
  for (var attempt = 0; attempt < 3; attempt++) {
    var result = await callGeminiCentral({
      parts,
      models: GEMINI_GRADING_MODELS.concat(GEMINI_MODELS),
      /* 2026-و12 — توكنز أكتر + وقت أطول: صور الحل الكبيرة كانت بتقطع
         الـ JSON أو تطقطع التايم أوت فيرجع حكم غلط بدل تصحيح سليم */
      generationConfig: { temperature: 0.1, maxOutputTokens: 4096 },
      timeoutMs: timeoutMs || 35e3,
      thinking: "low"
    });
    if (result.ok) return { ok: true, text: result.text };
    lastErr = result.error || "unknown";
    if (attempt < 2) await new Promise(function(r) {
      setTimeout(r, backoffs[attempt]);
    });
  }
  if (!textOnly) {
    var zv = await zaiGradeVision(imgUrls, promptText, { timeoutMs: Math.max(timeoutMs || 35e3, 45e3), thinking: true });
    if (zv.ok) return { ok: true, text: zv.text };
    lastErr = lastErr + " | " + (zv.error || "zai vision failed");
  }
  return { ok: false, error: lastErr };
}
async function callVerifier(parts) {
  var promptText = "";
  for (var pi = 0; pi < parts.length; pi++) {
    if (parts[pi] && parts[pi].text) promptText += (promptText ? "\n" : "") + parts[pi].text;
  }
  var zr = await zaiGradeText(promptText, { timeoutMs: 25e3, thinking: true });
  if (zr.ok) return { ok: true, text: zr.text };
  var lastErr = zr.error || "";
  for (var attempt = 0; attempt < 2; attempt++) {
    var result = await callGeminiCentral({
      parts,
      generationConfig: { temperature: 0, maxOutputTokens: 1024 },
      timeoutMs: 2e4,
      thinking: "low"
    });
    if (result.ok) return { ok: true, text: result.text };
    lastErr = result.error || "unknown";
    if (attempt === 0) await new Promise(function(r) {
      setTimeout(r, 1500);
    });
  }
  return { ok: false, error: lastErr };
}
function parseAIJson(text) {
  if (!text || !text.trim()) return null;
  var jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  try {
    return JSON.parse(repairModelJson(jsonMatch[0]));
  } catch (e) {
    return null;
  }
}
export function normalizeFinalAnswer(s) {
  var out = String(s || "");
  try {
    out = out.normalize("NFKC");
  } catch (eN) {
  }
  out = out.toLowerCase();
  out = out.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "");
  out = out.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "");
  out = out.replace(/[٠-٩]/g, function(d) {
    return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d));
  });
  out = out.replace(/[۰-۹]/g, function(d) {
    return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d));
  });
  out = out.replace(/[أإآٱ]/g, "\u0627").replace(/ى/g, "\u064A").replace(/ة/g, "\u0647").replace(/ؤ/g, "\u0648").replace(/ئ/g, "\u064A");
  out = out.replace(/٫/g, ".");
  out = out.replace(/(\d)\s*[،,]\s*(\d)/g, "$1.$2");
  var supMap = { "\u2070": "0", "\xB9": "1", "\xB2": "2", "\xB3": "3", "\u2074": "4", "\u2075": "5", "\u2076": "6", "\u2077": "7", "\u2078": "8", "\u2079": "9" };
  out = out.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, function(m) {
    var r = "^";
    for (var i = 0; i < m.length; i++) r += supMap[m[i]] || "";
    return r;
  });
  for (var pass = 0; pass < 2; pass++) {
    out = out.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2");
  }
  out = out.replace(/[×·✕✖]/g, "*");
  out = out.replace(/÷/g, "/");
  out = out.replace(/[−–—―]/g, "-");
  out = out.replace(/[\s{}$]/g, "");
  out = out.replace(/\\left|\\right/g, "");
  out = out.replace(/\\/g, "");
  out = out.replace(/([a-z])\1{2,}/g, function(m, ch) {
    return ch + "^" + m.length;
  });
  out = out.replace(/[.,;:]+$/, "");
  return out;
}
function finalPart(s) {
  var parts = String(s || "").split("=");
  return (parts[parts.length - 1] || "").trim();
}
export function isBareVariable(s) {
  return /^[a-z]{1,2}$/.test(normalizeFinalAnswer(s));
}
function finalAnswerCandidatesSingle(text) {
  var t = String(text || "").toLowerCase();
  var parts = t.split(/[=:]/);
  var segs = [];
  for (var i = 0; i < parts.length; i++) {
    var s = (parts[i] || "").trim();
    if (s) segs.push(s);
  }
  var out = [];
  if (segs.length === 0) {
    var whole = t.trim();
    if (whole) out.push(whole);
    return out;
  }
  out.push(segs[segs.length - 1]);
  if (segs.length === 2) {
    var lastBare = isBareVariable(segs[1]);
    var firstBare = isBareVariable(segs[0]);
    if (lastBare !== firstBare) {
      if (!firstBare && out.indexOf(segs[0]) === -1) out.push(segs[0]);
      if (!lastBare && out.indexOf(segs[1]) === -1) out.push(segs[1]);
    }
  }
  return out;
}
export function finalAnswerCandidates(text) {
  var t = String(text || "").toLowerCase();
  var alternatives = t.split(/\s+(?:أو|او|or)\s+|\s*\|\s*/).map(function(x) {
    return x.trim();
  }).filter(Boolean);
  if (alternatives.length === 0) alternatives = [t];
  var out = [];
  alternatives.forEach(function(alt) {
    finalAnswerCandidatesSingle(alt).forEach(function(c) {
      if (c && out.indexOf(c) === -1) out.push(c);
    });
  });
  return out;
}
export function anyFinalEquivalent(studentText, modelText, acceptedAnswers) {
  var sCands = finalAnswerCandidates(studentText);
  var mCands = finalAnswerCandidates(modelText);
  var all = mCands.slice();
  (acceptedAnswers || []).forEach(function(a) {
    if (a && all.indexOf(a) === -1) all.push(a);
  });
  for (var i = 0; i < sCands.length; i++) {
    var sc = sCands[i];
    if (!sc) continue;
    for (var j = 0; j < all.length; j++) {
      var cc = all[j];
      if (!cc) continue;
      if (isBareVariable(sc) && isBareVariable(cc)) continue;
      if (exactEquivalent(sc, cc)) return true;
    }
  }
  return false;
}
export function modelFinalCandidates(modelAnswer, acceptedAnswers) {
  var out = [];
  var push = function(v) {
    var t = String(v || "").trim();
    if (t && out.indexOf(t) === -1) out.push(t);
  };
  var m = String(modelAnswer || "");
  finalAnswerCandidates(m).forEach(push);
  var boxedM = m.match(/\\boxed\{([^}]+)\}/g) || [];
  for (var bi = 0; bi < boxedM.length; bi++) push(boxedM[bi].replace(/^\\boxed\{/, "").replace(/\}$/, ""));
  var jpM = m.match(/【([^】]+)】/g) || [];
  for (var ji = 0; ji < jpM.length; ji++) push(jpM[ji].replace(/[【】]/g, ""));
  (acceptedAnswers || []).forEach(push);
  return out;
}
export async function verifyFinalAnswerEqual(params) {
  var cut = function(v) {
    return String(v || "").trim().substring(0, 80);
  };
  var sVals = (params.studentFinals || []).map(cut).filter(Boolean).slice(0, 3);
  var mVals = (params.modelFinals || []).map(cut).filter(Boolean).slice(0, 3);
  if (sVals.length === 0 || mVals.length === 0) return false;
  var prompt = "You are checking ONE thing only: are the student final value(s) and the correct final value(s) the SAME mathematical VALUE?\n\n";
  prompt += 'Compare ONLY the final numeric/algebraic values \u2014 variable names, sides of the equation, notation, order, units, LETTER CASE (K = k, ALL letters), SPACES ("K - 18" = "k-18") and ARABIC forms (\u0623 = \u0627, \u0629 = \u0647, tashkeel ignored) NEVER matter.\n';
  prompt += 'All of these are the SAME value: 2^5 = 32, 1/2 = 0.5 = \xBD = 50%, x^6y^4 = y^4x^6, "1/4 = x" === "x = 1/4", \u221A50 = 5\u221A2, 3:4 = 3/4, 3,5 = 3.5, \u0664\u0662 = 42.\n\n';
  if (params.question) {
    prompt += "Question (context only): " + String(params.question).substring(0, 300) + "\n";
  }
  prompt += "Student final value(s): " + sVals.join(" | ") + "\n";
  prompt += "Correct final value(s): " + mVals.join(" | ") + "\n\n";
  prompt += "Is ANY student value mathematically EQUAL to ANY correct value? Answer true only if a value truly matches; false if every student value is genuinely a different value.\n";
  prompt += 'Respond with ONLY this JSON \u2014 no other text:\n{"same": true}\nor\n{"same": false}\n';
  var result = await callVerifier([{ text: prompt }]);
  if (!result.ok || !result.text) return false;
  var parsed = parseAIJson(result.text);
  if (!parsed) return false;
  return parsed.same === true || parsed.verdict === true || parsed.equal === true;
}
function canonicalMonomial(s) {
  var t = normalizeFinalAnswer(s);
  if (!t || !/^[a-z0-9^*]+$/.test(t)) return "";
  var tokens = t.match(/[a-z](?:\^\d+)?|\d+(?:\^\d+)?/g);
  if (!tokens || tokens.length === 0) return "";
  tokens.sort();
  return tokens.join("*");
}
function tryNumeric(s) {
  var t = normalizeFinalAnswer(s);
  if (!t) return null;
  t = t.replace(/½/g, "(1/2)").replace(/¼/g, "(1/4)").replace(/¾/g, "(3/4)");
  t = t.replace(/⅓/g, "(1/3)").replace(/⅔/g, "(2/3)");
  t = t.replace(/%/g, "/100");
  t = t.replace(/√\s*\(?\s*([\d.]+)\s*\)?/g, "Math.sqrt($1)");
  t = t.replace(/π/g, "Math.PI");
  if (/^[\d.]+\s*:\s*[\d.]+$/.test(t.trim())) t = t.trim().replace(/:/, "/");
  t = t.replace(/\^/g, "**");
  if (!/\d/.test(t) && t.indexOf("Math.PI") === -1) return null;
  var check = t.replace(/Math\.sqrt/g, "").replace(/Math\.PI/g, "");
  if (!/^[\d+\-*/().\s]*$/.test(check)) return null;
  try {
    var v = Function('"use strict"; return (' + t + ")")();
    return typeof v === "number" && isFinite(v) ? v : null;
  } catch (e) {
    return null;
  }
}
export function exactEquivalent(a, b) {
  var na = normalizeFinalAnswer(a);
  var nb = normalizeFinalAnswer(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  var stripLabel = function(t) {
    return t.replace(/^[a-z]{1,4}[:=]/, "");
  };
  if (stripLabel(na) === stripLabel(nb)) return true;
  var ca = canonicalMonomial(a);
  var cb = canonicalMonomial(b);
  if (ca !== "" && cb !== "" && ca === cb) return true;
  var va = tryNumeric(a);
  var vb = tryNumeric(b);
  if (va !== null && vb !== null && Math.abs(va - vb) < 1e-9) return true;
  var stripPct = function(t) {
    return String(t || "").replace(/%/g, "");
  };
  var va2 = tryNumeric(stripPct(a));
  var vb2 = tryNumeric(stripPct(b));
  if (va2 !== null && vb2 !== null && Math.abs(va2 - vb2) < 1e-9) return true;
  return false;
}
function wordSimilarity(a, b) {
  var wa = String(a || "").toLowerCase().replace(/\s+/g, " ").split(" ").filter(function(w) {
    return w.length > 1;
  });
  var wb = String(b || "").toLowerCase().replace(/\s+/g, " ").split(" ").filter(function(w) {
    return w.length > 1;
  });
  if (wa.length === 0 || wb.length === 0) return 0;
  var setB = {};
  wb.forEach(function(w) {
    setB[w] = true;
  });
  var hit = 0;
  wa.forEach(function(w) {
    if (setB[w]) hit++;
  });
  return hit / Math.min(wa.length, wb.length);
}
function clampPoints(p, maxPoints) {
  var n = parseInt(String(p), 10);
  if (isNaN(n) || n < 0) n = 0;
  if (n > maxPoints) n = maxPoints;
  return n;
}
export async function gradeImageAnswer(params) {
  var rawMediaId = (params.mediaId || "").trim();
  var mediaId = rawMediaId;
  if (rawMediaId.indexOf("/") >= 0) {
    var lastSlash = rawMediaId.lastIndexOf("/");
    mediaId = rawMediaId.substring(lastSlash + 1).trim();
  }
  mediaId = mediaId.replace(/^["']|["']$/g, "");
  var question = params.question || "";
  var modelAnswer = params.modelAnswer || "";
  var acceptedAnswers = Array.isArray(params.acceptedAnswers) ? params.acceptedAnswers : [];
  var maxPoints = typeof params.maxPoints === "number" ? params.maxPoints : 5;
  var MANUAL = {
    extractedAnswer: "",
    isCorrect: false,
    awardedPoints: 0,
    maxPoints,
    feedback: "\u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u0630\u0643\u064A \u0645\u0634 \u0645\u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u062F\u064A \u2014 \u0647\u062A\u062A\u0631\u0627\u062C\u0639 \u0645\u0646 \u0627\u0644\u0623\u0633\u062A\u0627\u0630",
    needsGrading: true
  };
  if (!mediaId) {
    return Object.assign({}, MANUAL, { feedback: "mediaId required", error: "mediaId required" });
  }
  var media = null;
  try {
    media = await db.media.findUnique({ where: { id: mediaId } });
  } catch (e) {
    try {
      var rows = await db.$queryRawUnsafe("SELECT id, filename, fileType, data FROM Media WHERE id = ? LIMIT 1", mediaId);
      media = rows && rows.length > 0 ? rows[0] : null;
    } catch (e2) {
      media = null;
    }
  }
  if (!media || !media.data) {
    return Object.assign({}, MANUAL, { feedback: "\u0627\u0644\u0635\u0648\u0631\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629 \u2014 \u0647\u062A\u062A\u0631\u0627\u062C\u0639 \u0645\u0646 \u0627\u0644\u0623\u0633\u062A\u0627\u0630", error: "media not found" });
  }
  var mimeType = media.fileType || "image/jpeg";
  if (!mimeType.startsWith("image/")) {
    if (mimeType.includes("png") || (media.filename || "").endsWith(".png")) mimeType = "image/png";
    else if (mimeType.includes("webp") || (media.filename || "").endsWith(".webp")) mimeType = "image/webp";
    else mimeType = "image/jpeg";
  }
  var extraParts = [];
  var extraCount = 0;
  var extraIds = Array.isArray(params.allMediaIds) ? params.allMediaIds : [];
  for (var ei = 0; ei < extraIds.length && extraCount < 4; ei++) {
    var exId = String(extraIds[ei] || "").trim();
    if (!exId || exId === mediaId) continue;
    try {
      var exMedia = null;
      try {
        exMedia = await db.media.findUnique({ where: { id: exId } });
      } catch (exE) {
        try {
          var exRows = await db.$queryRawUnsafe("SELECT id, filename, fileType, data FROM Media WHERE id = ? LIMIT 1", exId);
          exMedia = exRows && exRows.length > 0 ? exRows[0] : null;
        } catch (exE2) {
          exMedia = null;
        }
      }
      if (exMedia && exMedia.data) {
        var exMime = exMedia.fileType || "image/jpeg";
        if (!exMime.startsWith("image/")) {
          if ((exMedia.filename || "").endsWith(".png")) exMime = "image/png";
          else if ((exMedia.filename || "").endsWith(".webp")) exMime = "image/webp";
          else exMime = "image/jpeg";
        }
        extraParts.push({ inlineData: { mimeType: exMime, data: exMedia.data } });
        extraCount++;
      }
    } catch (exErr) {
    }
  }
  var acceptedStr = acceptedAnswers.length > 0 ? "\nOther accepted final answers: " + acceptedAnswers.join(" | ") : "";
  var prompt = "You are an expert, STRICT math teacher grading one student submission.\n\n";
  prompt += "THE QUESTION the student answered:\n" + repairCorruptMath(question) + "\n\n";
  if (modelAnswer) {
    prompt += "MODEL SOLUTION:\n" + repairCorruptMath(modelAnswer) + "\n";
  }
  var typedPart = String(params.studentText || "").replace(/\[📷[^\]]*\]/g, "").trim();
  if (typedPart) {
    prompt += "TYPED PART (the student also wrote this part ON THE PLATFORM with the keyboard, e.g. table values):\n" + repairCorruptMath(typedPart) + "\n";
    prompt += "IMPORTANT: the final verdict must evaluate BOTH the typed part AND the drawing/photo TOGETHER as one submission \u2014 typed values matching the model earn their share, the drawn/graphed part earns the rest. Do NOT fail a correct typed table just because the drawing is approximate, and do NOT ignore the typed part because a photo exists.\n\n";
  }
  prompt += acceptedStr + "\n\n";
  prompt += "The student attached a PHOTO that is supposed to show THEIR OWN handwritten or typed solution to the question above.\n\n";
  if (extraCount > 0) {
    prompt += "IMPORTANT: the student attached " + (extraCount + 1) + " PHOTOS (pages) \u2014 ALL of them together are ONE solution to THIS question (the student photographed multiple pages of their notebook). You MUST read ALL the attached photos page by page before deciding: the final answer may be on the LAST page, and earlier pages contain the steps. Merge the pages mentally into ONE solution, then find the FINAL boxed/last-line answer across ALL pages (usually on the last page). Do NOT judge the answer from the first page only.\n\n";
  }
  prompt += "Follow these steps EXACTLY:\n";
  prompt += "STEP 1 \u2014 Look at the photo. Identify the STUDENT'S OWN work: handwriting/typing produced by the student (solution steps, calculations, a final answer).\n";
  prompt += "STEP 2 \u2014 IGNORE all pre-printed content: the question text itself, choice lists like (A) B) C) D)), headers, logos, other questions on the page. The student did not write those, and they are NOT their answer.\n";
  prompt += "STEP 3 \u2014 TOPIC CHECK (onTopic): does the photo actually contain the student's OWN solution attempt to THIS exact question? If it only shows the printed question, or a different question, or nothing at all \u2192 onTopic=false.\n";
  prompt += "STEP 4 \u2014 Find the student's FINAL ANSWER. Priority order:\n";
  prompt += "   (a) If ANY value is written inside a BOX / frame / \u0645\u0631\u0628\u0639 / circled / clearly boxed at the end \u2192 THAT is the final answer. Students are taught to box their final answer \u2014 the box is the answer, ALWAYS.\n";
  prompt += '   (b) If there is no box \u2192 the final answer is the LAST line they wrote (the value after the LAST "=").\n';
  prompt += "   CRITICAL: every intermediate step, every middle result, every scratched-out attempt is NOT the answer. Do NOT grade an intermediate value. Many students write wrong-looking middle steps and still end with the CORRECT boxed final answer \u2014 that is CORRECT, full marks. If you compare a middle step against the model answer instead of the boxed/last value, you FAIL.\n";
  prompt += '   Set answerSource = "boxed" if found in a box, "last-line" if from the last line, "unclear" if you truly cannot read any final value.\n';
  prompt += `STEP 5 \u2014 Compare the student's final answer VALUE with the model final answer and accepted answers. You are comparing MATHEMATICAL VALUES, not strings. LETTER CASE NEVER MATTERS for ALL letters (\u0648N6): "K - 18" and "k - 18" are THE SAME answer (capital = small). SPACES NEVER MATTER (\u0648N7): "K - 18" === "k-18" === "K  -  18". ARABIC FORMS NEVER MATTER (\u0648N7): "\u0645\u064F\u0633\u062A\u0637\u064A\u0644" === "\u0645\u0633\u062A\u0637\u064A\u0644", "\u0623\u0628" === "\u0627\u0628" === "\u0625\u0628" === "\u0622\u0628", "\u0645\u0631\u0628\u0639\u0647" === "\u0645\u0631\u0628\u0639\u0629". The model answer may list MULTIPLE acceptable final answers separated by "\u0623\u0648" / "\u0627\u0648" / "or" (like "x = 2 \u0623\u0648 x = 1/4") \u2014 the student's final answer is CORRECT if it matches ANY ONE of those alternatives. All of these are the SAME answer: 2^7 = 128, 1/2 = 0.5 = \xBD = 50%, n=6 = n = 6 = 6, x^4y^3 = y^3x^4, \u221A50 = 5\u221A2, 2^{n+2} = 2^n\xB74, 3:4 = 3/4, 3,5 = 3.5, \u0664\u0662 = 42. Units and labels NEVER matter (12 \u0633\u0645 = 12 cm = 12). "1/4 = x" and "x = 1/4" are the SAME answer \u2014 the variable name and its side/position NEVER matter; grade ONLY the final VALUE the student ended with (the LAST thing written). Simplify BOTH sides mentally before deciding.
`;
  prompt += "STEP 6 \u2014 A correct final answer with wrong/missing/unreadable steps is still CORRECT (full points). A genuinely DIFFERENT final value is WRONG even if the steps look nice. Never mark an answer wrong just because the handwriting is hard to read or the steps are messy \u2014 judge the final value.\n";
  prompt += 'STEP 6.5 \u2014 UNDERSTAND the solution like a human teacher (as if the student is explaining it to you), NEVER literal matching: a small SLIP in a MIDDLE step (sign slip like writing "-4x = 1" instead of "-4x = -1", a small arithmetic slip, a crossed-out attempt, a step the student self-corrected right after) does NOT make the work wrong when the student ENDED at the correct final answer. Students stumble mid-way and fix themselves \u2014 judge where they ENDED. Only the FINAL value decides correct/wrong.\n';
  prompt += "STEP 6.6 \u2014 READ HANDWRITING CAREFULLY (the worst failure is grading a CORRECT answer as wrong because you misread a digit): read every handwritten digit with FULL attention (4 vs 9, 1 vs 7, 5 vs 3, 0 vs 6, 2 vs 7). Re-read the final answer TWICE before deciding. If the final value you read equals the model value \u2192 it is CORRECT, full stop.\n";
  prompt += 'STEP 6.7 \u2014 CHAT-LIKE ANSWER UNDERSTANDING (2026-\u064839 \u2014 mandatory): the answer in the photo may be written like a CHAT MESSAGE: short, colloquial, incomplete, no formal math notation ("\u064A\u0639\u0646\u064A 8", "\u0627\u0644\u0646\u0627\u062A\u062C \u0662", "x \u062A\u0633\u0627\u0648\u064A 4", "\u0647\u0648 8 \u0635\u062D"). Judge the MEANING and the final VALUE, never the wording or format. If the wording differs from the model answer but the value/meaning is the same \u2192 CORRECT with full points; colloquial fillers (\u064A\u0639\u0646\u064A/\u0628\u0635/\u062A\u0642\u0631\u064A\u0628\u0627), missing punctuation or casual phrasing NEVER make a correct value wrong. If a phrase is ambiguous, pick the most plausible mathematical reading that matches the model answer before deciding wrong.\n';
  prompt += "STEP 6.8 \u2014 HAND-DRAWN GRAPHS / FIGURES (2026-\u064844 + \u064845 \u2014 mandatory, judged like a human teacher looking at a notebook): the student draws in a plain notebook WITHOUT grid lines or precise scaling, so the drawing is approximate BY NATURE. Grade the SHAPE and the MATHEMATICAL PROPERTY it demonstrates \u2014 NEVER exact coordinates:\n";
  prompt += '   \u2022 NEAREST-POINT TOLERANCE: a plotted POINT is CORRECT if it is the closest reasonable spot to the expected location and a teacher looking at the notebook would say "yes, that is the point" \u2014 even if it sits a noticeable distance away on paper. A point that is clearly ON the same curve/line/side/region as the expected one is CORRECT even if far in exact coordinates.\n';
  prompt += "   \u2022 SHAPE OVER COORDINATES: judge the curve FAMILY and its properties \u2014 correct direction of opening (up/down/left/right), monotonicity (increasing/decreasing where it should be), approximate intercepts crossing the axes near the right places, vertex/axis of symmetry roughly right, correct concavity. A wobbly, unscaled, slightly tilted curve with the RIGHT shape and RIGHT properties = FULL credit.\n";
  prompt += "   \u2022 A point placed far from the reference point but clearly on the same drawn curve or in the same required region is CORRECT.\n";
  prompt += "   \u2022 A triangle/shape is correct if it matches the required type and its labeled measurements are approximately honored.\n";
  prompt += "   \u2022 MISSING GRID SQUARES IS NEVER A PENALTY. Faint marks, uneven spacing, no ruler, slight tilt, points not exactly on printed positions \u2014 none of these make a correct drawing wrong.\n";
  prompt += "   \u2022 MARKED-POINTS IMAGES: if the image is the printed figure with the student\u2019s points MARKED on it (interactive editor), check each marked point against where it SHOULD be using the same nearest-point tolerance \u2014 being roughly in the right area counts as right.\n";
  prompt += "   \u2022 FINAL RULE: if the drawing clearly demonstrates the required mathematical property (right shape, right direction, right relationship), grade it CORRECT \u2014 full points \u2014 even if coordinates, labels, or scale are imprecise. Only fail the drawing when the shape/property is fundamentally wrong (opens the wrong way, wrong curve type, point/shape clearly in the wrong region).\n\n";
  prompt += "STEP 7 \u2014 ALWAYS give a definite verdict (isCorrect true or false). Only say onTopic=false when the photo truly contains NO student work at all.\n\n";
  prompt += "awardedPoints: an integer from 0 to " + maxPoints + ". HARD RULE \u2014 no partial credit: if isCorrect=true then awardedPoints MUST be exactly " + maxPoints + " (NEVER deduct for messy/hard-to-read/unfinished-looking steps when the final answer is right); if isCorrect=false then awardedPoints MUST be 0.\n\n";
  prompt += "FEEDBACK STYLE (2026-\u064824 + 2026-\u064830 \u2014 the teacher wants STRONG teacher-style notes like a real chat with the student): LANGUAGE IS MANDATORY \u2014 write the feedback in \u0639\u0627\u0645\u064A\u0629 \u0645\u0635\u0631\u064A\u0629 \u0628\u0633\u064A\u0637\u0629 (Egyptian COLLOQUIAL Arabic) \u2014 \u0645\u0645\u0646\u0648\u0639 \u0645\u0646\u0639\u064B\u0627 \u0628\u0627\u062A\u064B\u0627 \u0627\u0644\u0641\u0635\u062D\u0649 (\u0644\u0627 \xAB\u062D\u062F\u062B/\u062B\u0645/\u0642\u0645\u062A \u0628/\u062E\u0637\u0623 \u0641\u064A\xBB) \u2014 use \xAB\u0628\u0635\u060C \u062E\u0644\u064A \u0628\u0627\u0644\u0643\u060C \u0627\u0644\u0644\u064A \u062D\u0635\u0644 \u0625\u0646\u060C \u0637\u0628\u0651\u0642 \u062A\u0627\u0646\u064A\u060C \u0628\u0631\u0627\u0641\u0648\u060C \u0645\u0634\u060C \u0639\u0634\u0627\u0646\xBB talking DIRECTLY to the student (\u0627\u0633\u062A\u062E\u062F\u0645 \xAB\u0625\u0646\u062A\xBB) \u2014 2\u20133 short sentences. Correct \u2192 praise + say WHAT he did right (the method/rule + the final value): \xAB\u0628\u0631\u0627\u0641\u0648 \u0639\u0644\u064A\u0643! \u062A\u0628\u0633\u064A\u0637\u0643 \u0644\u0644\u0623\u0633\u0633 \u0635\u062D \u0648\u0648\u0635\u0644\u062A \u0644\u0644\u0646\u0627\u062A\u062C \u0628\u0627\u0644\u0638\u0628\u0637.\xBB Wrong \u2192 (1) WHERE exactly the mistake happened (which step/rule), (2) the correct approach, (3) the correct final answer: \xAB\u0628\u0635 \u064A\u0627 \u0628\u0637\u0644\u060C \u0627\u0644\u0644\u064A \u062D\u0635\u0644 \u0625\u0646\u0643 \u0641\u064A \u0627\u0644\u062E\u0637\u0648\u0629 \u0627\u0644\u062A\u0627\u0646\u064A\u0629 \u0636\u0631\u0628\u062A \u0627\u0644\u0623\u0633 \u063A\u0644\u0637 \u2014 \u0627\u0644\u0636\u0631\u0628 \u0628\u064A\u062C\u0645\u0651\u0639 \u0627\u0644\u0623\u0633\u0633 a^6 \xD7 a^2 = a^8 \u0645\u0634 a^4\u060C \u062E\u0644\u064A \u0628\u0627\u0644\u0643 \u0648\u0637\u0628\u0651\u0642 \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u062A\u0627\u0646\u064A \u0648\u0627\u0644\u0635\u062D a^4 b^6.\xBB NEVER generic (\u0645\u0645\u0646\u0648\u0639 \xAB\u0625\u062C\u0627\u0628\u0629 \u063A\u0644\u0637\xBB \u0644\u0648\u062D\u062F\u0647\u0627) \u0648NEVER \u0641\u0635\u062D\u0649. (\u064844) BIDI ORDER RULE \u2014 mandatory: \u0627\u0643\u062A\u0628 \u0643\u0644 \u0645\u0644\u0627\u062D\u0638\u0629 \u0643\u062C\u0645\u0644 \u0639\u0631\u0628\u064A\u0629 \u0645\u062A\u0635\u0644\u0629 \u0645\u0646 \u0627\u0644\u064A\u0645\u064A\u0646 \u0644\u0644\u0634\u0645\u0627\u0644\u060C \u0648\u0643\u0644 \u0645\u0642\u0637\u0639 \u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0623\u0648 \u0645\u0639\u0627\u062F\u0644\u0629 \u062D\u0637\u0647 \u0628\u064A\u0646 \u0642\u0648\u0633\u064A\u0646 ( ) \u0641\u064A \u0646\u0635 \u0627\u0644\u062C\u0645\u0644\u0629 (\u0645\u062B\u0627\u0644: \xAB\u0627\u0644\u0645\u062D\u0648\u0631 \u0647\u0648 (x = -1) \u0648\u0627\u0644\u0642\u064A\u0645\u0629 (f(-1) = 4)\xBB) \u2014 \u0645\u0645\u0646\u0648\u0639 \u062A\u0628\u062F\u0623 \u0627\u0644\u062C\u0645\u0644\u0629 \u0628\u0645\u0642\u0637\u0639 \u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0623\u0648 \u062A\u062E\u0644\u064A \u0627\u0644\u0645\u0639\u0627\u062F\u0644\u0629 \u062A\u0642\u0637\u0639 \u0627\u0644\u062C\u0645\u0644\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629.\n\nMATH NOTATION IN FEEDBACK (2026-\u064833 \u2014 mandatory, the platform renders these as real symbols for the student):\n" + NOTATION_RULES + "\n\nENGLISH MATH TERMS IN FEEDBACK (2026-\u064834 \u2014 mandatory, the teacher wants the platform lesson terms):\n" + ENGLISH_TERMS_RULE + "\n\n";
  prompt += "Respond with ONLY this JSON \u2014 no markdown, no extra text:\n";
  prompt += `{"onTopic": true, "extractedAnswer": "the student's own work, max 3 short lines", "finalAnswer": "only the final boxed/last value", "answerSource": "boxed", "isCorrect": true, "awardedPoints": ` + maxPoints + ', "confidence": "high", "feedback": "\u0645\u0644\u0627\u062D\u0638\u0629 \u0628\u0627\u0644\u0639\u0627\u0645\u064A\u0629 \u0627\u0644\u0645\u0635\u0631\u064A\u0629 \u0644\u0644\u0637\u0627\u0644\u0628: \u0644\u064A\u0647 \u0635\u062D \u0623\u0648 \u0644\u064A\u0647 \u063A\u0644\u0637 \u2014 \u0643\u0623\u0646\u0643 \u0628\u062A\u0643\u0644\u0645\u0647 \u0628\u062C\u062F (\u062C\u0645\u0644\u062A\u064A\u0646 \u0643\u062D\u062F \u0623\u0642\u0635\u0649)"}\n';
  var parts = [
    { text: prompt },
    { inlineData: { mimeType, data: media.data } }
  ];
  for (var epi = 0; epi < extraParts.length; epi++) parts.push(extraParts[epi]);
  var result = await callGrader(parts, 6e4);
  if (!result.ok) {
    console.error("[gradeImageAnswer] Gemini failed:", result.error);
    return Object.assign({}, MANUAL, { error: result.error });
  }
  var parsed = parseAIJson(result.text || "");
  if (!parsed) {
    console.error("[gradeImageAnswer] Failed to parse:", (result.text || "").substring(0, 200));
    return Object.assign({}, MANUAL, { error: "parse failed" });
  }
  var onTopic = parsed.onTopic !== false;
  var confidence = String(parsed.confidence || "high").toLowerCase();
  var extractedAnswer = String(parsed.extractedAnswer || "").trim();
  var finalAns = String(parsed.finalAnswer || parsed.final_answer || "").trim();
  if (!finalAns && extractedAnswer) {
    var fromExtract = finalPart(extractedAnswer);
    if (fromExtract) finalAns = fromExtract;
  }
  var isCorrect = parsed.isCorrect === true;
  var awardedPoints = clampPoints(parsed.awardedPoints, maxPoints);
  var feedback2 = sanitizeMathText(String(parsed.feedback || "").trim());
  var needsGrading = false;
  var truncHay = (feedback2 + " \n " + extractedAnswer).toLowerCase();
  var truncHint = /(?:الصورة|الصوره|الصور|photo|image|picture|screenshot)[^\n.]{0,40}(?:مقطوع|مقصوص|متقطع|ناقص|ناقصة|غير كامل|مش كامل|مش مكتمل|غير مكتمل|cut|cropped|truncat|incomplete|partial)|(?:cut off|cut-off|truncated|incomplete|cropped|partially)[^\n.]{0,30}(?:photo|image|picture)|only (?:the )?(?:top|first|upper|beginning|part of)[^\n.]{0,40}(?:photo|image|visible|shown|page)/i.test(truncHay);
  if (!isCorrect && truncHint) {
    var fairAttempt = maxPoints > 0 ? Math.max(1, Math.ceil(maxPoints / 2)) : 0;
    return {
      extractedAnswer,
      finalAnswer: finalAns,
      isCorrect: false,
      awardedPoints: fairAttempt,
      maxPoints,
      feedback: feedback2 ? feedback2 + " \u2014 \u0627\u0644\u0635\u0648\u0631\u0629 \u0648\u0635\u0644\u062A \u0646\u0627\u0642\u0635\u0629 (\u0631\u0641\u0639 \u0642\u062F\u064A\u0645) \u0641\u0627\u062A\u062D\u0633\u0628\u062A \u062F\u0631\u062C\u0629 \u0645\u062D\u0627\u0648\u0644\u0629 \u0639\u0627\u062F\u0644\u0629\u061B \u0639\u062F\u0651\u0644\u0647\u0627 \u064A\u062F\u0648\u064A\u064B\u0627 \u0645\u0646 \u0647\u0646\u0627 \u0644\u0648 \u062D\u0644 \u0627\u0644\u0637\u0627\u0644\u0628 \u0643\u0627\u0645\u0644 \u0648\u0635\u062D\u064A\u062D" : "\u0627\u0644\u0635\u0648\u0631\u0629 \u0648\u0635\u0644\u062A \u0646\u0627\u0642\u0635\u0629 (\u0631\u0641\u0639 \u0642\u062F\u064A\u0645 \u0642\u0628\u0644 \u0625\u0635\u0644\u0627\u062D \u0627\u0644\u0631\u0641\u0639) \u2014 \u0627\u062A\u062D\u0633\u0628\u062A \u0646\u0635 \u0627\u0644\u062F\u0631\u062C\u0629 \u0643\u0645\u062D\u0627\u0648\u0644\u0629 \u0639\u0627\u062F\u0644\u0629\u060C \u0639\u062F\u0651\u0644\u0647\u0627 \u064A\u062F\u0648\u064A\u064B\u0627 \u0645\u0646 \u0627\u0644\u0623\u062F\u0645\u0646 \u0644\u0648 \u0627\u0644\u062D\u0644 \u0643\u0627\u0645\u0644 \u0648\u0635\u062D\u064A\u062D",
      onTopic: true,
      confidence: "low",
      needsGrading: false
    };
  }
  if (!onTopic) {
    return {
      extractedAnswer,
      finalAnswer: finalAns,
      isCorrect: false,
      awardedPoints: 0,
      maxPoints,
      feedback: feedback2 || "\u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0641\u064A\u0647\u0627\u0634 \u062D\u0644 \u0648\u0627\u0636\u062D \u0644\u0644\u0633\u0624\u0627\u0644 \u062F\u0647 \u2014 \u0644\u0648 \u062F\u0647 \u062D\u0644 \u0627\u0644\u0637\u0627\u0644\u0628 \u0635\u062D\u0651\u062D\u0647 \u0645\u0646 \u0627\u0644\u0623\u062F\u0645\u0646",
      onTopic: false,
      confidence,
      needsGrading: false
    };
  }
  if (question && extractedAnswer && !finalAns && wordSimilarity(extractedAnswer, question) >= 0.8) {
    return {
      extractedAnswer,
      finalAnswer: finalAns,
      isCorrect: false,
      awardedPoints: 0,
      maxPoints,
      feedback: "\u0645\u0641\u064A\u0634 \u0625\u062C\u0627\u0628\u0629 \u0646\u0647\u0627\u0626\u064A\u0629 \u0648\u0627\u0636\u062D\u0629 \u0641\u064A \u0627\u0644\u0635\u0648\u0631\u0629 \u2014 \u0631\u0627\u062C\u0639\u0647\u0627 \u0645\u0646 \u0627\u0644\u0623\u062F\u0645\u0646 \u0644\u0648 \u0627\u0644\u0637\u0627\u0644\u0628 \u062D\u0635\u0644 \u062D\u0644",
      onTopic: true,
      confidence: "low",
      needsGrading: true
    };
  }
  if (!isCorrect && finalAns) {
    var candidates = [];
    if (modelAnswer) {
      var mCands3 = finalAnswerCandidates(modelAnswer);
      for (var m3 = 0; m3 < mCands3.length; m3++) candidates.push(mCands3[m3]);
      var boxedM = modelAnswer.match(/\\boxed\{([^}]+)\}/g) || [];
      for (var bi = 0; bi < boxedM.length; bi++) {
        var inner = boxedM[bi].replace(/^\\boxed\{/, "").replace(/\}$/, "");
        if (inner) candidates.push(inner);
      }
      var jpM = modelAnswer.match(/【([^】]+)】/g) || [];
      for (var ji = 0; ji < jpM.length; ji++) candidates.push(jpM[ji].replace(/[【】]/g, ""));
    }
    acceptedAnswers.forEach(function(a) {
      candidates.push(a);
    });
    var sCands3 = finalAnswerCandidates(finalAns);
    var flipped = false;
    for (var si = 0; si < sCands3.length && !flipped; si++) {
      var sc3 = sCands3[si];
      if (!sc3) continue;
      for (var ci = 0; ci < candidates.length; ci++) {
        var cc3 = candidates[ci];
        if (!cc3) continue;
        if (isBareVariable(sc3) && isBareVariable(cc3)) continue;
        if (exactEquivalent(sc3, cc3)) {
          isCorrect = true;
          awardedPoints = maxPoints;
          flipped = true;
          if (!feedback2 || feedback2.indexOf("\u063A\u0644\u0637") >= 0 || feedback2.indexOf("\u062E\u0637\u0623") >= 0 || feedback2.indexOf("\u062E\u0627\u0637\u0626\u0629") >= 0) {
            feedback2 = "\u0625\u062C\u0627\u0628\u0629 \u0635\u062D\u064A\u062D\u0629 \u2014 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 (\u0627\u0644\u0623\u062E\u064A\u0631\u0629) \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0644\u0635\u062D\u064A\u062D\u0629";
          }
          break;
        }
      }
    }
  }
  if (!isCorrect && finalAns && (modelAnswer || acceptedAnswers.length > 0)) {
    try {
      var mCandsV = modelFinalCandidates(modelAnswer, acceptedAnswers).slice(0, 3);
      if (mCandsV.length > 0) {
        var sameImg = await verifyFinalAnswerEqual({ studentFinals: [finalAns], modelFinals: mCandsV, question });
        if (sameImg) {
          isCorrect = true;
          awardedPoints = maxPoints;
          needsGrading = false;
          if (!feedback2 || feedback2.indexOf("\u063A\u0644\u0637") >= 0 || feedback2.indexOf("\u062E\u0637\u0623") >= 0 || feedback2.indexOf("\u062E\u0627\u0637\u0626\u0629") >= 0) {
            feedback2 = "\u0625\u062C\u0627\u0628\u0629 \u0635\u062D\u064A\u062D\u0629 \u2014 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 (" + finalAns + ") \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0644\u0635\u062D\u064A\u062D\u0629 (\u0627\u062A\u0623\u0643\u062F\u0646\u0627 \u0645\u0646\u0647\u0627 \u0645\u0631\u062A\u064A\u0646)";
          }
        }
      }
    } catch (verErr) {
      console.error("[gradeImageAnswer] verify error:", verErr);
    }
  }
  if (isCorrect) awardedPoints = maxPoints;
  if (!isCorrect) awardedPoints = 0;
  if (!isCorrect && (confidence === "low" || !finalAns)) {
    needsGrading = true;
    awardedPoints = 0;
    if (!feedback2) feedback2 = "\u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u0630\u0643\u064A \u0645\u0634 \u0645\u062A\u0623\u0643\u062F \u0625\u0646\u0647 \u0642\u0631\u064A \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0635\u062D \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629 \u2014 \u0631\u0627\u062C\u0639\u0647\u0627 \u0645\u0646 \u0647\u0646\u0627";
  }
  if (confidence === "low" && isCorrect && !feedback2) {
    feedback2 = "\u0625\u062C\u0627\u0628\u0629 \u0635\u062D\u064A\u062D\u0629 (\u0628\u062B\u0642\u0629 \u0645\u0646\u062E\u0641\u0636\u0629 \u2014 \u0631\u0627\u062C\u0639\u0647\u0627 \u0644\u0648 \u0634\u0643\u064A\u062A)";
  }
  var displayExtracted = extractedAnswer;
  if (finalAns && finalAns !== extractedAnswer) {
    displayExtracted = (extractedAnswer ? extractedAnswer + "\n" : "") + "\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629: " + finalAns;
  }
  return {
    extractedAnswer: displayExtracted,
    finalAnswer: finalAns,
    isCorrect,
    awardedPoints,
    maxPoints,
    feedback: feedback2 || (isCorrect ? "\u0625\u062C\u0627\u0628\u0629 \u0635\u062D\u064A\u062D\u0629" : "\u0625\u062C\u0627\u0628\u0629 \u0645\u062E\u062A\u0644\u0641\u0629 \u0639\u0646 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629"),
    onTopic: true,
    confidence,
    needsGrading
  };
}
export function extractImageMediaIds(answerText) {
  if (!answerText || typeof answerText !== "string") return [];
  var matches = answerText.match(/\[📷[^\]]*\]?/g) || [];
  var ids = [];
  matches.forEach(function(m) {
    var pathMatch = m.match(/\/api\/files\/(c[a-z0-9]{8,})/i);
    var mediaId = pathMatch ? pathMatch[1] : "";
    if (!mediaId) {
      var idMatch = m.match(/[:\s]\s*([^\]]+)/);
      var raw = idMatch && idMatch[1] ? idMatch[1].trim().replace(/^["']+|["']+$/g, "") : "";
      if (raw) {
        var cuid = raw.match(/c[a-z0-9]{14,}/i);
        if (cuid) mediaId = cuid[0];
        else {
          var lastSlash = raw.lastIndexOf("/");
          mediaId = (lastSlash >= 0 ? raw.substring(lastSlash + 1) : raw).trim();
          mediaId = mediaId.replace(/[^\w\-].*$/, "").trim();
        }
      }
    }
    if (mediaId && ids.indexOf(mediaId) === -1) ids.push(mediaId);
  });
  return ids;
}
export async function gradeTextAnswer(params) {
  var question = params.question || "";
  var studentAnswer = params.studentAnswer || "";
  var modelAnswer = params.modelAnswer || "";
  var acceptedAnswers = Array.isArray(params.acceptedAnswers) ? params.acceptedAnswers : [];
  var maxPoints = typeof params.maxPoints === "number" ? params.maxPoints : 5;
  if (!studentAnswer || !modelAnswer && !question) return null;
  var acceptedStr = acceptedAnswers.length > 0 ? "\nOther accepted final answers: " + acceptedAnswers.join(" | ") : "";
  var prompt = "You are an expert, FAIR math teacher who grades by MATHEMATICAL VALUE \u2014 never by literal wording. Grade the student's typed answer.\n\n";
  prompt += "THE QUESTION:\n" + repairCorruptMath(question) + "\n\n";
  prompt += "STUDENT ANSWER:\n" + repairCorruptMath(studentAnswer) + "\n\n";
  prompt += "MODEL SOLUTION:\n" + (modelAnswer ? repairCorruptMath(modelAnswer) : "(none - SOLVE the question yourself step by step, find the correct final answer, then grade the student answer against YOUR solution. Grade on the final answer AND the solution steps: correct final \u2192 full points, correct method with small slip \u2192 about half)") + "\n";
  prompt += acceptedStr + "\n\n";
  prompt += "CORE PRINCIPLE \u2014 the student answer is CORRECT (full points) whenever its FINAL value is mathematically EQUAL to the model final value, even if written differently:\n";
  prompt += '- The model answer may list MULTIPLE acceptable final answers separated by "\u0623\u0648" / "\u0627\u0648" / "or" (like "x = 2 \u0623\u0648 x = 1/4") \u2014 the student answer is CORRECT if it matches ANY ONE of those alternatives\n';
  prompt += "- Different order: y^4x^6 = x^6y^4\n";
  prompt += '- REVERSED equation forms are the SAME answer: "1/4 = x" === "x = 1/4" \u2014 the variable name and its side/position NEVER matter\n';
  prompt += '- LETTER CASE NEVER MATTERS for ALL letters (\u0648N6): "K - 18" === "k - 18", "X = 5" === "x = 5", "2K + 3" === "2k + 3" \u2014 capital and small letters are THE SAME value in math; a difference ONLY in letter case (K vs k) is NEVER a wrong answer\n';
  prompt += '- SPACES NEVER MATTER (\u0648N7): "K - 18" === "k-18" === "K  -  18" === "K- 18" \u2014 missing, extra or doubled spaces NEVER change the answer\n';
  prompt += '- ARABIC FORMS NEVER MATTER (\u0648N7): "\u0645\u064F\u0633\u062A\u0637\u064A\u0644" === "\u0645\u0633\u062A\u0637\u064A\u0644" (tashkeel ignored), "\u0623\u0628" === "\u0627\u0628" === "\u0625\u0628" === "\u0622\u0628" (hamza forms = alef), "\u0645\u0631\u0628\u0639\u0647" === "\u0645\u0631\u0628\u0639\u0629" \u2014 Arabic diacritics and letter variants NEVER change the answer\n';
  prompt += "- Different notation: a^7 = aaaaaaa (a multiplied 7 times), 2^10 = 1024, 1/2 = 0.5 = \xBD = 50%, x^(1/2) = \u221Ax, \u221A50 = 5\u221A2, 3:4 = 3/4, 3,5 = 3.5\n";
  prompt += "- Arabic digits \u0664\u0662 = 42; units and labels are IGNORED (12 \u0633\u0645 = 12 cm = 12, x = 5 = 5); with or without \xD7 * \xB7 spaces or steps\n";
  prompt += "- The final value may be CONTAINED in the model solution (model shows steps, student wrote only the final result) \u2192 still CORRECT\n";
  prompt += "Rules:\n";
  prompt += `1. Extract the student's FINAL answer (after the last "=" or the last result written).
`;
  prompt += "2. Compare ONLY final values with the model final answer / accepted answers \u2014 accept all equivalent forms above.\n";
  prompt += "3. A correct final answer with wrong/missing steps is CORRECT. A genuinely different final value is WRONG.\n";
  prompt += "3b. UNDERSTAND the answer like you are talking with the student \u2014 interpret what they MEANT mathematically (never literal string matching). A small slip in a MIDDLE step (sign slip, arithmetic slip, self-corrected step) does NOT make the work wrong when the FINAL value is correct \u2014 students stumble mid-way and fix themselves; judge where they ENDED.\n";
  prompt += '4. If the student answer does not actually address the question (e.g. it is just the question text, or unrelated) \u2192 isCorrect=false and confidence="low".\n';
  prompt += '5. Never guess. If unsure \u2192 confidence="low".\n';
  prompt += "6. READ CAREFULLY (worst failure = a correct answer graded wrong): re-read the student final answer TWICE \u2014 read every digit carefully (4 vs 9, 1 vs 7, 5 vs 3, 0 vs 6). If the final value you read equals the model value \u2192 CORRECT, full stop.\n";
  prompt += '6b. CHAT-LIKE ANSWER UNDERSTANDING (2026-\u064839 \u2014 mandatory): the student answer may be written like a CHAT MESSAGE: short, colloquial, incomplete, no formal math notation ("\u064A\u0639\u0646\u064A 8", "\u0627\u0644\u0646\u0627\u062A\u062C \u0662", "x \u062A\u0633\u0627\u0648\u064A 4", "\u0647\u0648 8 \u0635\u062D", "\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0631\u0627\u0628\u0639\u0629"). Judge the MEANING and the final VALUE, never the wording or format. If the wording differs from the model answer but the value/meaning is the same \u2192 CORRECT with full points; colloquial fillers (\u064A\u0639\u0646\u064A/\u0628\u0635/\u062A\u0642\u0631\u064A\u0628\u0627/\u064A\u0639\u0646\u064A \u0643\u062F\u0647), missing punctuation, spelling noise or casual phrasing NEVER make a correct value wrong. If a phrase is ambiguous, pick the most plausible mathematical reading that matches the model answer before deciding wrong.\n\n';
  prompt += "FEEDBACK STYLE (2026-\u064824 \u2014 STRONG teacher-style note like a real chat): Egyptian Arabic, talk to him directly (\u0627\u0646\u062A) \u2014 2\u20133 short sentences. Correct \u2192 praise + WHAT he did right (the rule/method + final value): \xAB\u0628\u0631\u0627\u0641\u0648 \u0639\u0644\u064A\u0643! \u0648\u0632\u0639\u062A \u0627\u0644\u0623\u0633 \u0635\u062D \u0648\u0648\u0635\u0644\u062A \u0644\u0640 a^4 b^6 \u2014 \u062F\u0647 \u0628\u0627\u0644\u0638\u0628\u0637 \u0627\u0644\u0645\u0637\u0644\u0648\u0628.\xBB Wrong \u2192 (1) WHERE the mistake happened (which step/rule), (2) the correct approach, (3) the correct final answer: \xAB\u0641\u064A \u0627\u0644\u062E\u0637\u0648\u0629 \u0627\u0644\u062A\u0627\u0646\u064A\u0629 \u0636\u0631\u0628\u062A \u0627\u0644\u0623\u0633 \u063A\u0644\u0637 \u2014 \u0627\u0644\u0636\u0631\u0628 \u0628\u064A\u062C\u0645\u0651\u0639 \u0627\u0644\u0623\u0633\u0633 a^6 \xD7 a^2 = a^8 \u0645\u0634 a^4\u060C \u0637\u0628\u0651\u0642 \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u062A\u0627\u0646\u064A \u0648\u0627\u0644\u0635\u062D a^4 b^6.\xBB NEVER generic.\n\nMATH NOTATION IN FEEDBACK (2026-\u064833 \u2014 mandatory, the platform renders these as real symbols for the student):\n" + NOTATION_RULES + "\n\nENGLISH MATH TERMS IN FEEDBACK (2026-\u064834 \u2014 mandatory, the teacher wants the platform lesson terms):\n" + ENGLISH_TERMS_RULE + "\n\n";
  prompt += "awardedPoints: integer 0 to " + maxPoints + ". HARD RULE \u2014 no partial credit: isCorrect=true \u21D2 awardedPoints exactly " + maxPoints + "; isCorrect=false \u21D2 0.\n\n";
  prompt += "Respond with ONLY this JSON \u2014 no markdown:\n";
  prompt += '{"isCorrect": true, "awardedPoints": ' + maxPoints + ', "confidence": "high", "feedback": "\u0645\u0644\u0627\u062D\u0638\u0629 \u0628\u0627\u0644\u0645\u0635\u0631\u064A \u0644\u0644\u0637\u0627\u0644\u0628: \u0644\u064A\u0647 \u0635\u062D \u0623\u0648 \u0644\u064A\u0647 \u063A\u0644\u0637 \u2014 \u0643\u0623\u0646\u0643 \u0628\u062A\u0643\u0644\u0645\u0647 \u0628\u062C\u062F (\u062C\u0645\u0644\u062A\u064A\u0646 \u0643\u062D\u062F \u0623\u0642\u0635\u0649)"}\n';
  var result = await callGrader([{ text: prompt }]);
  if (!result.ok || !result.text) return null;
  var parsed = parseAIJson(result.text);
  if (!parsed) return null;
  var isCorrect = parsed.isCorrect === true;
  var confidence = String(parsed.confidence || "high").toLowerCase();
  var awardedPoints = clampPoints(parsed.awardedPoints, maxPoints);
  if (!isCorrect) {
    var candidates = [];
    var mCands4 = finalAnswerCandidates(modelAnswer);
    for (var m4 = 0; m4 < mCands4.length; m4++) candidates.push(mCands4[m4]);
    var boxedM = modelAnswer.match(/\\boxed\{([^}]+)\}/g) || [];
    for (var bi = 0; bi < boxedM.length; bi++) candidates.push(boxedM[bi].replace(/^\\boxed\{/, "").replace(/\}$/, ""));
    var jpM = modelAnswer.match(/【([^】]+)】/g) || [];
    for (var ji = 0; ji < jpM.length; ji++) candidates.push(jpM[ji].replace(/[【】]/g, ""));
    acceptedAnswers.forEach(function(a) {
      candidates.push(a);
    });
    var sCands4 = finalAnswerCandidates(studentAnswer);
    for (var si2 = 0; si2 < sCands4.length && !isCorrect; si2++) {
      var sc4 = sCands4[si2];
      if (!sc4) continue;
      for (var ci2 = 0; ci2 < candidates.length; ci2++) {
        var cc4 = candidates[ci2];
        if (!cc4) continue;
        if (isBareVariable(sc4) && isBareVariable(cc4)) continue;
        if (exactEquivalent(sc4, cc4)) {
          isCorrect = true;
          break;
        }
      }
    }
  }
  if (!isCorrect && (modelAnswer || acceptedAnswers.length > 0)) {
    try {
      var sCandsV = finalAnswerCandidates(studentAnswer).slice(0, 3);
      if (sCandsV.length > 0) {
        var mCandsV = modelFinalCandidates(modelAnswer, acceptedAnswers).slice(0, 3);
        if (mCandsV.length > 0) {
          var sameTxt = await verifyFinalAnswerEqual({ studentFinals: sCandsV, modelFinals: mCandsV, question });
          if (sameTxt) {
            isCorrect = true;
            awardedPoints = maxPoints;
            confidence = "high";
            feedback = "\u0628\u0631\u0627\u0641\u0648 \u0639\u0644\u064A\u0643 \u2713 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 (" + sCandsV[0] + ") \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u2014 \u062A\u0645 \u0627\u0644\u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0642\u064A\u0645\u0629 \u0645\u0631\u062A\u064A\u0646";
          }
        }
      }
    } catch (verErr) {
      console.error("[gradeTextAnswer] verify error:", verErr);
    }
  }
  if (isCorrect && awardedPoints === 0) awardedPoints = maxPoints;
  if (!isCorrect) awardedPoints = 0;
  return {
    extractedAnswer: studentAnswer,
    isCorrect,
    awardedPoints,
    maxPoints,
    feedback: sanitizeMathText(String(parsed.feedback || "").trim()) || (isCorrect ? "\u0625\u062C\u0627\u0628\u0629 \u0635\u062D\u064A\u062D\u0629" : "\u0625\u062C\u0627\u0628\u0629 \u0645\u062E\u062A\u0644\u0641\u0629 \u0639\u0646 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629"),
    confidence,
    // غلط + ثقة واطية → مراجعة من الأستاذ بدل صفر ظالم
    needsGrading: !isCorrect && confidence === "low"
  };
}
