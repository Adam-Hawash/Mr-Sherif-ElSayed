import { callGemini, hasGeminiKey } from "@/lib/gemini";
import { repairModelJson } from "@/lib/math-text";
var ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
export function containsArabic(s) {
  if (typeof s !== "string") return false;
  return ARABIC_RE.test(s);
}
function pickTextFields(q) {
  if (!q || typeof q !== "object") return null;
  var out = null;
  if (containsArabic(q.question)) out = out || {}, out.question = String(q.question);
  if (Array.isArray(q.options) && q.options.some(function(o) {
    return containsArabic(o);
  })) {
    out = out || {};
    out.options = q.options.map(function(o) {
      return String(o == null ? "" : o);
    });
  }
  if (containsArabic(q.modelAnswer)) out = out || {}, out.modelAnswer = String(q.modelAnswer);
  if (Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.some(function(a) {
    return containsArabic(a);
  })) {
    out = out || {};
    out.acceptedAnswers = q.acceptedAnswers.map(function(a) {
      return String(a == null ? "" : a);
    });
  }
  return out;
}
function applyTranslated(q, tr) {
  if (!q || !tr || typeof tr !== "object") return q;
  var out = Object.assign({}, q);
  if (typeof tr.question === "string" && tr.question.trim() && !containsArabic(tr.question)) out.question = tr.question;
  if (Array.isArray(tr.options) && Array.isArray(out.options) && tr.options.length === out.options.length) {
    var ok = tr.options.every(function(o) {
      return typeof o === "string" && !containsArabic(o);
    });
    if (ok) out.options = tr.options;
  }
  if (typeof tr.modelAnswer === "string" && tr.modelAnswer.trim() && !containsArabic(tr.modelAnswer)) out.modelAnswer = tr.modelAnswer;
  if (Array.isArray(tr.acceptedAnswers) && Array.isArray(out.acceptedAnswers) && tr.acceptedAnswers.length === out.acceptedAnswers.length) {
    var okA = tr.acceptedAnswers.every(function(a) {
      return typeof a === "string" && !containsArabic(a);
    });
    if (okA) out.acceptedAnswers = tr.acceptedAnswers;
  }
  return out;
}
function parseLooseObject(text) {
  if (!text) return null;
  var t = String(text).replace(/```(?:json)?/gi, "");
  var start = t.indexOf("{");
  if (start === -1) return null;
  var raw = repairModelJson(t.substring(start));
  var end = raw.lastIndexOf("}");
  if (end !== -1) {
    try {
      var d = JSON.parse(raw.substring(0, end + 1));
      if (d && typeof d === "object") return d;
    } catch (e) {
    }
  }
  return null;
}
export async function ensureEnglishQuestions(questions) {
  try {
    if (!Array.isArray(questions) || questions.length === 0) return questions;
    if (!hasGeminiKey()) return questions;
    var payload = [];
    var touched = [];
    for (var i = 0; i < questions.length; i++) {
      var fields = pickTextFields(questions[i]);
      if (fields) {
        payload.push({ index: i, fields });
        touched.push(i);
      }
    }
    if (payload.length === 0) return questions;
    var capped = payload.slice(0, 120);
    var instr = [];
    instr.push("You are a precise English-only translator for a math platform.");
    instr.push("The JSON below contains question fields that were WRONGLY written in Arabic. Translate EVERY Arabic word into natural, correct ENGLISH \u2014 keep all math values, symbols, equations and numbers EXACTLY the same.");
    instr.push("RULES:");
    instr.push("- Output language: English ONLY. NEVER keep any Arabic character in any translated field.");
    instr.push("- Keep the math notation of the platform: powers as x^2, fractions as \\frac{numerator}{denominator}, roots \u221A, \xD7 \xF7 \u03C0 \u2264 \u2265 \u2260. Do NOT introduce $ or other LaTeX.");
    instr.push("- Keep field shapes identical: same keys, same array lengths, same order.");
    instr.push("- Translate the MATH CONTENT faithfully (do not solve, do not change numbers, do not add or remove steps).");
    instr.push("Return ONE valid JSON object \u2014 no text before or after, no markdown fences. Shape:");
    instr.push('{"translations":[{"index":0,"fields":{"question":"...","options":["..."],"modelAnswer":"...","acceptedAnswers":["..."]}}]}');
    instr.push("Here is the JSON:");
    var body = JSON.stringify(capped.map(function(p) {
      return { index: p.index, fields: p.fields };
    }));
    var result = await callGemini({
      parts: [{ text: instr.join("\n") + "\n" + body }],
      generationConfig: { temperature: 0, maxOutputTokens: 16384 },
      timeoutMs: 6e4
    });
    if (!result.ok || !result.text) return questions;
    var data = parseLooseObject(result.text);
    if (!data || !Array.isArray(data.translations)) return questions;
    var byIndex = {};
    data.translations.forEach(function(t) {
      if (t && typeof t.index === "number" && t.fields) byIndex[t.index] = t.fields;
    });
    if (Object.keys(byIndex).length === 0) return questions;
    return questions.map(function(q, i2) {
      if (!byIndex[i2]) return q;
      return applyTranslated(q, byIndex[i2]);
    });
  } catch (e) {
    console.error("[english-only] ensureEnglishQuestions failed (non-fatal):", e && e.message || e);
    return questions;
  }
}
export async function ensureEnglishText(text) {
  try {
    var t = String(text || "");
    if (!containsArabic(t)) return t;
    if (!hasGeminiKey()) return t;
    var instr = [];
    instr.push("Translate EVERY Arabic word in the text below into natural, correct ENGLISH. Keep all math values, symbols, equations, numbers and line structure EXACTLY the same. Output English ONLY \u2014 never keep any Arabic character. Return the translated text ONLY, no quotes, no explanations, no markdown.");
    var result = await callGemini({
      parts: [{ text: instr.join("\n") + "\n\n" + t }],
      generationConfig: { temperature: 0, maxOutputTokens: 4096 },
      timeoutMs: 45e3
    });
    if (result.ok && result.text && String(result.text).trim() && !containsArabic(result.text)) {
      return String(result.text).trim();
    }
    return t;
  } catch (e) {
    return String(text || "");
  }
}
