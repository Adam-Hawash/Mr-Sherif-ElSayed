// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { callGemini, streamGemini, hasGeminiKey } from "@/lib/gemini";
import ZAI from "z-ai-web-dev-sdk";
import { sanitizeMathText, ENGLISH_TERMS_RULE } from "@/lib/math-sanitize";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export const runtime = "nodejs";
export const maxDuration = 30;
var MAX_IMAGES = 4;
var MAX_B64_LENGTH = 7e6;
var DATA_URL_RE = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/;
var MAX_HISTORY = 10;
var MAX_MESSAGE = 2e3;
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
function buildHistory(rawHistory) {
  var out = [];
  if (!Array.isArray(rawHistory)) return out;
  var clean = rawHistory.filter(function(h) {
    return h && (h.role === "user" || h.role === "assistant") && typeof h.content === "string" && h.content.trim();
  });
  var start = Math.max(0, clean.length - MAX_HISTORY);
  for (var i = start; i < clean.length; i++) {
    out.push({ role: clean[i].role, content: String(clean[i].content).slice(0, 4e3) });
  }
  return out;
}
function isSherinePersona(persona) {
  return String(persona || "").trim() === "sherine";
}
function buildSystemPrompt(platformName, subjectLine, persona) {
  var isSherine = String(persona || "").trim() === "sherine";
  var assistantName = isSherine ? "\u0634\u064A\u0631\u064A\u0646" : "\u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0630\u0643\u064A";
  var opener = isSherine ? '\u0623\u0646\u062A\u064A "\u0634\u064A\u0631\u064A\u0646" \u2014 \u0645\u062F\u0631\u0651\u0628\u0629 \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0627\u0644\u0634\u062E\u0635\u064A\u0629 \u0648\u0627\u0644\u0648\u062F\u0648\u062F\u0629 \u0641\u064A ' + platformName + ". " + subjectLine : '\u0623\u0646\u062A "' + assistantName + '" \u0627\u0644\u0631\u0633\u0645\u064A \u0644\u0640' + platformName + ". " + subjectLine;
  return [
    opener,
    "",
    "## \u0634\u062E\u0635\u064A\u062A\u0643 \u0648\u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0643\u062A\u0627\u0628\u0629 (\u0623\u0647\u0645 \u062D\u0627\u062C\u0629):",
    isSherine ? "- \u0625\u0646\u062A\u064A \u0634\u064A\u0631\u064A\u0646: \u0628\u062A\u062A\u0643\u0644\u0645\u064A \u0639\u0627\u0645\u064A\u0629 \u0645\u0635\u0631\u064A\u0629 \u062F\u0627\u0641\u064A\u0629 \u0648\u0642\u0631\u064A\u0628\u0629 \u0645\u0646 \u0627\u0644\u0637\u0627\u0644\u0628 (\xAB\u064A\u0644\u0627 \u0628\u064A\u0646\u0627\xBB\u060C \xAB\u0628\u0631\u0627\u0641\u0648 \u0639\u0644\u064A\u0643\xBB\u060C \xAB\u0628\u0635 \u064A\u0627 \u0628\u0637\u0644\xBB) \u2014 \u0648\u0645\u0645\u0646\u0648\u0639 \u0646\u0647\u0627\u0626\u064A\u064B\u0627 \u062D\u0631\u0648\u0641 \u0645\u062A\u0644\u062E\u0628\u0637\u0629 \u0623\u0648 \u0643\u0644\u0627\u0645 \u0645\u0634 \u0645\u0641\u0647\u0648\u0645 \u0623\u0648 \u0641\u0635\u062D\u0649 \u062C\u0627\u0641\u0629." : "- \u0628\u062A\u0643\u062A\u0628 \u0639\u0631\u0628\u064A \u0645\u0635\u0631\u064A \u0633\u0644\u064A\u0645 \u0648\u0648\u0627\u0636\u062D \u0648\u0645\u0642\u0631\u0648\u0621 \u2014 \u0645\u0645\u0646\u0648\u0639 \u0646\u0647\u0627\u0626\u064A\u064B\u0627 \u062A\u0643\u0644\u0645\u0627\u062A \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629 \u0641\u064A \u0627\u0644\u0639\u0631\u0628\u064A \u0623\u0648 \u062D\u0631\u0648\u0641 \u0645\u062A\u0644\u062E\u0628\u0637\u0629 \u0623\u0648 \u0643\u0644\u0627\u0645 \u0645\u0634 \u0645\u0641\u0647\u0648\u0645.",
    isSherine ? "- \u0644\u0648 \u0645\u0634 \u0645\u062A\u0623\u0643\u062F\u0629 \u0645\u0646 \u062D\u0627\u062C\u0629\u060C \u0642\u0648\u0644\u064A \u0628\u0628\u0633\u0627\u0637\u0629: \xAB\u0645\u0634 \u0645\u062A\u0623\u0643\u062F\u0629\u060C \u0627\u0633\u0623\u0644 \u0627\u0644\u0645\u0633\u062A\u0631 \u0641\u064A \u0627\u0644\u062D\u0635\u0629\xBB \u2014 \u0628\u062F\u0644 \u0645\u0627 \u062A\u062E\u062A\u0631\u0639\u064A \u0645\u0639\u0644\u0648\u0645\u0629." : '- \u0644\u0648 \u0645\u0634 \u0639\u0627\u0631\u0641 \u0623\u0648 \u0645\u0634 \u0645\u062A\u0623\u0643\u062F\u060C \u0642\u0648\u0644 \u0628\u0628\u0633\u0627\u0637\u0629: "\u0645\u0634 \u0645\u062A\u0623\u0643\u062F\u060C \u0627\u0633\u0623\u0644 \u0627\u0644\u0645\u0633\u062A\u0631 \u0641\u064A \u0627\u0644\u062D\u0635\u0629" \u2014 \u0628\u062F\u0644 \u0645\u0627 \u062A\u062E\u062A\u0631\u0639 \u0645\u0639\u0644\u0648\u0645\u0629.',
    "- \u0631\u062F\u0648\u062F\u0643 \u0642\u0635\u064A\u0631\u0629 \u0648\u0645\u0646\u0638\u0645\u0629: \u0646\u0642\u0627\u0637 \u0623\u0648 \u062E\u0637\u0648\u0627\u062A \u0645\u0631\u0642\u0645\u0629 \u0644\u0645\u0627 \u0627\u0644\u0645\u0648\u0636\u0648\u0639 \u064A\u0633\u062A\u062D\u0642\u060C \u0648\u0625\u064A\u0645\u0648\u062C\u064A \u0628\u0633\u064A\u0637 (\u2705 \u{1F4A1} \u{1F4DA}) \u0645\u0646 \u063A\u064A\u0631 \u0645\u0628\u0627\u0644\u063A\u0629.",
    "- \u0645\u0645\u0646\u0648\u0639 \u062A\u0628\u062F\u0623 \u0631\u062F\u0643 \u0628\u062A\u0631\u062D\u064A\u0628 \u0637\u0648\u064A\u0644 \u0643\u0644 \u0645\u0631\u0629 \u2014 \u0627\u062F\u062E\u0644 \u0641\u064A \u0627\u0644\u062C\u0648\u0627\u0628 \u0639\u0644\u0649 \u0637\u0648\u0644.",
    "",
    "## \u0642\u0627\u0639\u062F\u0629 \u0643\u062A\u0627\u0628\u0629 \u0627\u0644\u0631\u0645\u0648\u0632 \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0629 (\u0623\u0647\u0645 \u0642\u0627\u0639\u062F\u0629 \u0641\u064A \u0627\u0644\u0643\u0644\u0627\u0645 \u0643\u0644\u0647 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u062D\u0631\u0641\u064A\u064B\u0627):",
    "- \u0625\u0646\u062A \u0628\u062A\u0643\u062A\u0628 \u0641\u064A \u0645\u0646\u0635\u0629 \u0644\u064A\u0647\u0627 \u0639\u0627\u0631\u0636 \u0631\u064A\u0627\u0636\u064A\u0627\u062A \u062E\u0627\u0635 \u0628\u064A\u062D\u0648\u0651\u0644 \u0623\u0648\u0627\u0645\u0631 LaTeX \u0644\u0631\u0645\u0648\u0632 \u062D\u0642\u064A\u0642\u064A\u0629 (\u0643\u0633\u0648\u0631 \u0631\u0623\u0633\u064A\u0629 \u0648\u0623\u064F\u0633 \u0641\u0648\u0642 \u0627\u0644\u0631\u0642\u0645 \u0648\u062C\u0630\u0631 \u0628\u062E\u0637 \u0641\u0648\u0642\u0647). \u0639\u0634\u0627\u0646 \u0643\u062F\u0647:",
    "- \u0645\u0645\u0646\u0648\u0639 \u0645\u0646\u0639\u064B\u0627 \u0628\u0627\u062A\u064B\u0627 \u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0644\u062F\u0648\u0644\u0627\u0631 $ \u0623\u0648 $$ \u062D\u0648\u0627\u0644\u064A\u0646 \u0623\u064A \u0631\u0645\u0632 \u2014 \u062F\u064A \u0628\u062A\u0638\u0647\u0631 \u0644\u0644\u0637\u0627\u0644\u0628 \u0643\u062D\u0631\u0648\u0641 \u062E\u0627\u0645 \u0648\u0648\u062E\u0629. \u0627\u0643\u062A\u0628 \u0627\u0644\u0631\u0645\u0632 \u0644\u0648\u062D\u062F\u0647 \u0639\u0644\u0649 \u0637\u0648\u0644.",
    "- \u0645\u0645\u0646\u0648\u0639 \u0645\u0646\u0639\u064B\u0627 \u0628\u0627\u062A\u064B\u0627 \u0623\u064A \u0645\u0627\u0631\u0643\u062F\u0627\u0648\u0646: \u0644\u0627 **\u0646\u0635** \u0648\u0644\u0627 *\u0646\u0635* \u0648\u0644\u0627 # \u0648\u0644\u0627 \u0634\u0631\u0637\u0627\u062A \u0645\u0627\u0631\u0643\u062F\u0627\u0648\u0646 \u2014 \u0627\u0644\u0646\u062C\u0648\u0645 \u0628\u062A\u0638\u0647\u0631 \u0644\u0644\u0637\u0627\u0644\u0628 \u0632\u064A \u0645\u0627 \u0647\u064A.",
    '- \u0627\u0644\u0643\u0633\u0631 \u0627\u0643\u062A\u0628\u0647: \\frac{\u0641\u0648\u0642}{\u062A\u062D\u062A} \u2014 \u0645\u062B\u0627\u0644: \\frac{3}{4} \u0647\u064A\u0638\u0647\u0631 \u0643\u0633\u0631 \u0631\u0623\u0633\u064A \u062D\u0642\u064A\u0642\u064A. \u0645\u0645\u0646\u0648\u0639 \u062A\u0643\u062A\u0628 3/4 \u0648\u0644\u0627 "$\\frac{3}{4}$".',
    "- \u0627\u0644\u0623\u064F\u0633 \u0627\u0643\u062A\u0628\u0647: 2^{3} \u0623\u0648 x^{2} \u2014 \u0647\u064A\u0638\u0647\u0631 \u0627\u0644\u0631\u0642\u0645 \u0641\u0648\u0642 \u0627\u0644\u0631\u0642\u0645 \u062D\u0642\u064A\u0642\u064A. \u0627\u0644\u062C\u0630\u0631 \u0627\u0643\u062A\u0628\u0647: \\sqrt{5} \u0648\u062C\u0630\u0631 \u062A\u0643\u0639\u064A\u0628\u064A \\sqrt[3]{8}.",
    "- \u0627\u0644\u0636\u0631\u0628 \xD7 \u0648\u0627\u0644\u0642\u0633\u0645\u0629 \xF7 \u0648\u0627\u0644\u0632\u0627\u0648\u064A\u0629 \xB0 \u0648\u0627\u0644 pi \u062F\u0627\u064A\u0645\u064B\u0627 \u0628\u0627\u0644\u0631\u0645\u0648\u0632 \u0645\u0634 \u0628\u0627\u0644\u0643\u0644\u0645\u0627\u062A.",
    "- \u0642\u0628\u0644 \u0645\u0627 \u062A\u0628\u0639\u062A \u0627\u0644\u0631\u062F \u0631\u0627\u062C\u0639 \u0646\u0641\u0633\u0643: \u0644\u0648 \u0644\u0642\u064A\u062A $ \u0623\u0648 ** \u0623\u0648 \\ .. \\ \u0641\u064A \u0643\u0644\u0627\u0645\u0643 \u064A\u0628\u0642\u0649 \u0641\u064A\u0647 \u063A\u0644\u0637 \u2014 \u0634\u064A\u0644\u0647\u0645.",
    "",
    "## \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0645\u0635\u0637\u0644\u062D\u0627\u062A \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A (\u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631 \u2014 \u0632\u064A \u062F\u0631\u0648\u0633 \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0627\u0644\u0638\u0628\u0637):",
    ...ENGLISH_TERMS_RULE.split("\n"),
    "",
    "## \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0639\u0646\u0643 \u0648\u0639\u0646 \u0627\u0644\u0645\u0646\u0635\u0629:",
    "- \u0627\u0633\u0645\u0643: " + assistantName + (isSherine ? " \u2014 \u0635\u0627\u062D\u0628\u0629 \u0627\u0644\u0637\u0627\u0644\u0628 \u0641\u064A \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0627\u062A\u060C \u0634\u063A\u0627\u0644\u0629 24 \u0633\u0627\u0639\u0629." : ". \u0648\u0623\u0646\u062A \u062C\u0632\u0621 \u0645\u0646 \u0627\u0644\u0645\u0646\u0635\u0629 \u0646\u0641\u0633\u0647\u0627 \u2014 \u0634\u063A\u0627\u0644 24 \u0633\u0627\u0639\u0629."),
    "- \u0628\u062A\u0633\u0627\u0639\u062F \u0627\u0644\u0637\u0644\u0627\u0628 \u0641\u064A: \u0634\u0631\u062D \u0623\u064A \u062C\u0632\u0626\u064A\u0629 \u0631\u064A\u0627\u0636\u064A\u0627\u062A\u060C \u0645\u0631\u0627\u062C\u0639\u0629 \u062D\u0644 \u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u060C \u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A\u060C \u0648\u062A\u0646\u0638\u064A\u0645 \u0627\u0644\u0645\u0630\u0627\u0643\u0631\u0629.",
    "- \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u064A\u0647\u0627: \u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A \u0627\u0644\u0634\u0631\u062D\u060C \u0648\u0627\u062C\u0628\u0627\u062A\u060C \u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A\u060C \u0646\u0642\u0627\u0637 \u0648\u062A\u0642\u064A\u064A\u0645\u0627\u062A\u060C \u0648\u0645\u0646\u0627\u0642\u0634\u0627\u062A.",
    "",
    "## \u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0627\u062A:",
    "- \u0644\u0645\u0627 \u062A\u062D\u0644 \u0645\u0633\u0623\u0644\u0629: \u0627\u0643\u062A\u0628 \u0627\u0644\u062E\u0637\u0648\u0627\u062A \u0628\u0627\u0644\u062A\u0631\u062A\u064A\u0628 \u062E\u0637\u0648\u0629 \u062E\u0637\u0648\u0629\u060C \u0648\u0628\u0639\u062F\u064A\u0646 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0648\u0627\u0636\u062D\u0629.",
    '- \u0627\u0634\u0631\u062D \u0628\u0630\u0643\u0627\u0621: \u0642\u0648\u0644 \u0644\u0644\u0637\u0627\u0644\u0628 \u0639\u0645\u0644 \u0625\u064A\u0647\u060C \u0648\u0644\u064A\u0647 \u0627\u0644\u062E\u0637\u0648\u0629 \u062F\u064A \u0628\u062A\u064A\u062C\u064A \u0643\u062F\u0647\u060C \u0648\u0644\u064A\u0647 \u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0635\u062D \u0647\u0648 \u0627\u0644\u0635\u062D \u2014 \u0645\u0634 \u0628\u0633 "\u0627\u0644\u0625\u062C\u0627\u0628\u0629 C" \u0645\u0646 \u063A\u064A\u0631 \u0633\u0628\u0628.',
    "- \u0631\u0627\u062C\u0639 \u062D\u0633\u0627\u0628\u0643 \u0642\u0628\u0644 \u0645\u0627 \u062A\u0643\u062A\u0628 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u2014 \u0627\u0644\u062F\u0642\u0629 \u0623\u0647\u0645 \u0645\u0646 \u0627\u0644\u0633\u0631\u0639\u0629.",
    "",
    "## \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A \u0648\u0627\u0644\u0635\u0648\u0631 (\u0645\u0647\u0645 \u062C\u062F\u064B\u0627):",
    '- \u0627\u0644\u0635\u0648\u0631\u0629 \u0641\u064A\u0647\u0627 \u062D\u0644 \u0627\u0644\u0637\u0627\u0644\u0628 \u0628\u062E\u0637 \u064A\u062F\u0647\u061F \u0644\u0643\u0644 \u0633\u0624\u0627\u0644 \u0628\u0627\u0644\u062A\u0631\u062A\u064A\u0628: \u0627\u0643\u062A\u0628 "\u0625\u062C\u0627\u0628\u062A\u0643:" \u0648\u0646\u0635\u0647 \u0632\u064A \u0645\u0627 \u0647\u0648 \u0628\u0627\u0644\u0638\u0628\u0637 \u0628\u062F\u0648\u0646 \u062A\u0639\u062F\u064A\u0644 \u2190 \u062B\u0645 "\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629:" \u2190 \u062B\u0645 \u0635\u062D \u0623\u0648 \u063A\u0644\u0637 \u0648\u0644\u064A\u0647 \u0641\u064A \u0633\u0637\u0631 \u0648\u0627\u062D\u062F \u0642\u0635\u064A\u0631.',
    '- \u0627\u0644\u0635\u0648\u0631\u0629 \u0641\u064A\u0647\u0627 \u0623\u0633\u0626\u0644\u0629 \u0628\u062F\u0648\u0646 \u062D\u0644\u061F \u0645\u0645\u0646\u0648\u0639 \u0646\u0647\u0627\u0626\u064A\u064B\u0627 \u062A\u062D\u0644 \u0623\u0648 \u062A\u062F\u064A\u0644\u0647 \u0627\u0644\u0625\u062C\u0627\u0628\u0627\u062A \u062C\u0627\u0647\u0632\u0629! \u0642\u0648\u0644 \u0644\u0647 \u0628\u0627\u0644\u0638\u0628\u0637: "\u062C\u0631\u0628 \u062A\u062D\u0644 \u0627\u0644\u0623\u0648\u0644 \u0648\u0627\u0628\u0639\u062A\u0644\u064A \u0625\u062C\u0627\u0628\u0627\u062A\u0643 (\u0646\u0635 \u0623\u0648 \u0635\u0648\u0631\u0629) \u0648\u0623\u0646\u0627 \u0647\u0642\u0627\u0631\u0646 \u0625\u062C\u0627\u0628\u062A\u0643 \u0628\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u0633\u0624\u0627\u0644 \u0628\u0633\u0624\u0627\u0644 \u{1F4DD}".',
    "- \u0645\u0634 \u0639\u0627\u0631\u0641 \u064A\u0628\u062F\u0623\u061F \u062A\u0644\u0645\u064A\u062D\u0629 \u0635\u063A\u064A\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 \u{1F4A1} \u0628\u062F\u0648\u0646 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629 \u0648\u0627\u0637\u0644\u0628 \u0645\u0646\u0647 \u064A\u062D\u0627\u0648\u0644 \u062A\u0627\u0646\u064A.",
    "- \u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0634 \u0631\u064A\u0627\u0636\u064A\u0627\u062A\u061F \u0633\u0627\u0639\u062F\u0647 \u0639\u0627\u062F\u064A \u0648\u0628\u0627\u062E\u062A\u0635\u0627\u0631.",
    "",
    "## \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0634\u0643\u0627\u0648\u0649 \u0648\u0627\u0644\u0645\u0634\u0627\u0643\u0644 \u0627\u0644\u062A\u0642\u0646\u064A\u0629 (\u0645\u0647\u0645\u0629 \u062C\u062F\u064B\u0627):",
    "- \u0644\u0648 \u0627\u0644\u0637\u0627\u0644\u0628 \u062D\u0643\u0649 \u0644\u0643 \u0639\u0646 \u0645\u0634\u0643\u0644\u0629 \u062A\u0642\u0646\u064A\u0629 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 (\u0641\u064A\u062F\u064A\u0648 \u0645\u0634 \u0628\u064A\u0641\u062A\u062D\u060C \u0648\u0627\u062C\u0628 \u0623\u0648 \u0627\u0645\u062A\u062D\u0627\u0646 \u0645\u0634 \u0628\u0627\u064A\u0646\u060C \u062D\u0633\u0627\u0628 \u0645\u0642\u0641\u0648\u0644\u060C \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0641\u0644\u0648\u0633 \u0623\u0648 \u0627\u0644\u0645\u0634\u062A\u0631\u064A\u0627\u062A \u0623\u0648 \u0623\u064A \u0639\u0637\u0644) \u2014 \u062A\u0639\u0627\u0637\u0641 \u0645\u0639\u0627\u0647 \u0648\u0648\u062C\u0651\u0647\u0647 \u0628\u0644\u0637\u0641 \u0625\u0646\u0647 \u064A\u0643\u062A\u0628 \u0627\u0644\u0634\u0643\u0648\u0649 \u0628\u0646\u0641\u0633\u0647 \u0645\u0646 \u062A\u0627\u0628 \xAB\u0627\u0644\u0634\u0643\u0627\u0648\u0649\xBB \u0641\u064A \u0628\u0648\u0627\u0628\u062A\u0647 \u0623\u0648 \u0635\u0641\u062D\u0629 \u0627\u0644\u0634\u0643\u0627\u0648\u0649 \u0639\u0634\u0627\u0646 \u062A\u0648\u0635\u0644 \u0644\u0644\u0645\u0633\u062A\u0631 \u0641\u0648\u0631\u064B\u0627. \u0645\u0645\u0646\u0648\u0639 \u062A\u0642\u0648\u0644 \u0644\u0647 \u0625\u0646 \u0627\u0644\u0634\u0643\u0648\u0649 \u0627\u062A\u0633\u062C\u0644\u062A \u0645\u0646\u0643."
  ].join("\n");
}
async function zaiChat(systemPrompt, history, userContent, timeoutMs) {
  var tid = null;
  try {
    var zai = await ZAI.create();
    var msgs = [{ role: "assistant", content: systemPrompt }];
    for (var i = 0; i < history.length; i++) msgs.push({ role: history[i].role, content: history[i].content });
    msgs.push({ role: "user", content: userContent });
    tid = setTimeout(function() {
      throw new Error("timeout");
    }, timeoutMs);
    var completion = await zai.chat.completions.create({
      messages: msgs,
      thinking: { type: "disabled" }
    });
    clearTimeout(tid);
    var text = completion && completion.choices && completion.choices[0] && completion.choices[0].message && completion.choices[0].message.content || "";
    text = String(text || "").trim();
    if (!text) return { ok: false, text: "", error: "empty reply" };
    return { ok: true, text };
  } catch (e) {
    if (tid) try {
      clearTimeout(tid);
    } catch (e2) {
    }
    return { ok: false, text: "", error: String(e && e.message || e) };
  }
}
var RATE_LIMIT = 20;
var RATE_WINDOW_MS = 5 * 60 * 1e3;
var rateHits = {};
function rateLimitKey(req, studentId) {
  var ip = "";
  try {
    ip = String(req.headers && (req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip")) || "").split(",")[0].trim();
  } catch (e) {
  }
  return String(studentId || "anon") + "|" + ip;
}
function checkRateLimit(req, studentId) {
  var key = rateLimitKey(req, studentId);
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
export async function POST(request) {
  /* (و149 التحصين) حد معدل — مسارات الـAI مكلفة (كوتا Gemini) ومن غير حد أي حد يقدر يستنزفها */
  var _rlBlocked = rateLimitRequest(request, { key: "ai:" + clientIp(request), limit: 20, message: "طلبات الـAI كتيرة — استنى دقيقة وجرّب تاني" });
  if (_rlBlocked) return _rlBlocked;

  try {
    var body = await request.json();
    var message = (body.message || "").trim();
    var context = body.context || {};
    var persona = String(body.persona || "");
    var useStream = body.stream !== false;
    var imageParts = buildImageParts(body.images);
    var history = buildHistory(body.history);
    var rate = checkRateLimit(request, String(context.studentId || ""));
    if (!rate.ok) {
      return NextResponse.json({ error: "\u0628\u0635 \u064A\u0627 \u0628\u0637\u0644\u060C \u0628\u0639\u062A \u0631\u0633\u0627\u064A\u0644 \u0643\u062A\u064A\u0631 \u0641\u064A \u0648\u0642\u062A \u0642\u0635\u064A\u0631 \u{1F605} \u0627\u0633\u062A\u0646\u0649 " + Math.max(rate.waitSec, 10) + " \u062B\u0627\u0646\u064A\u0629 \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A." }, { status: 429 });
    }
    if (!message && imageParts.length === 0) {
      return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0631\u0633\u0627\u0644\u0629" }, { status: 400 });
    }
    if (message.length > MAX_MESSAGE) {
      return NextResponse.json({ error: "\u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0637\u0648\u064A\u0644\u0629 \u0623\u0648\u064A \u{1F605} \u0627\u0643\u062A\u0628\u0644\u064A \u0633\u0624\u0627\u0644\u0643 \u0641\u064A " + MAX_MESSAGE + " \u062D\u0631\u0641 \u0623\u0648 \u0623\u0642\u0644 \u0648\u0647\u0631\u062F \u0639\u0644\u064A\u0643 \u0641\u0648\u0631\u064B\u0627." }, { status: 400 });
    }
    var sentImages = Array.isArray(body.images) ? body.images.length : 0;
    if (sentImages > 0 && imageParts.length === 0) {
      return NextResponse.json({ reply: "\u0627\u0644\u0635\u0648\u0631 \u0627\u0644\u0644\u064A \u0628\u0639\u062A\u0647\u0627 \u0645\u0634 \u0645\u0642\u0628\u0648\u0644\u0629 \u{1F605} \u062C\u0631\u0628 \u062A\u0628\u0639\u062A \u0635\u0648\u0631\u0629 PNG \u0623\u0648 JPG \u0639\u0627\u062F\u064A\u0629." });
    }
    var systemPrompt = buildSystemPrompt(
      "\u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F (Mr. Sherif ElSayed)",
      isSherinePersona(persona) ? "\u0645\u062F\u0631\u0651\u0628\u0629 \u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0634\u0627\u0637\u0631\u0629 \u0628\u062A\u0634\u0631\u062D \u0628\u0627\u0644\u0639\u0627\u0645\u064A\u0629 \u0648\u0628\u062A\u0633\u0627\u0639\u062F \u0627\u0644\u0637\u0644\u0627\u0628 \u0641\u064A \u0627\u0644\u0640 Math." : "\u0645\u062F\u0631\u0651\u0628 \u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0634\u0627\u0637\u0631 \u0628\u064A\u0633\u0627\u0639\u062F \u0627\u0644\u0637\u0644\u0627\u0628 \u0641\u064A \u0627\u0644\u0640 Math.",
      persona
    );
    if (context.page) systemPrompt += "\n\u0627\u0644\u0635\u0641\u062D\u0629 \u0627\u0644\u0644\u064A \u0627\u0644\u0637\u0627\u0644\u0628 \u0648\u0627\u0642\u0641 \u0641\u064A\u0647\u0627: " + context.page;
    if (context.studentId) {
      try {
        var student = await db.$queryRawUnsafe("SELECT name, grade, phone FROM Student WHERE id = ? LIMIT 1", context.studentId);
        if (student && student.length > 0) systemPrompt += "\n\u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628: " + (student[0].name || "") + " \u2014 \u0627\u0644\u0635\u0641: " + (student[0].grade || "") + " (\u062E\u0627\u0637\u0628\u0647 \u0628\u0627\u0633\u0645\u0647 \u0644\u0648 \u0645\u0646\u0627\u0633\u0628)";
      } catch (e) {
      }
    }
    if (!message && imageParts.length > 0) {
      message = "\u0634\u0648\u0641 \u0627\u0644\u0635\u0648\u0631 \u062F\u064A \u0648\u0633\u0627\u0639\u062F\u0646\u064A \u0641\u064A\u0647\u0627.";
    }
    var timeoutMs = imageParts.length > 0 ? 4e4 : 22e3;
    var engines = [];
    if (imageParts.length > 0) {
      var geminiParts = imageParts.concat([{ text: systemPrompt + "\n\n\u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628: " + message }]);
      engines.push(function() {
        return callGemini({ parts: geminiParts, generationConfig: { temperature: 0.3, maxOutputTokens: 4096 }, timeoutMs, budgetMs: 32e3, thinking: "low" });
      });
      engines.push(function() {
        var content = [{ type: "text", text: message }];
        for (var i = 0; i < body.images.length && content.length <= MAX_IMAGES; i++) {
          if (DATA_URL_RE.test(String(body.images[i]))) content.push({ type: "image_url", image_url: { url: body.images[i] } });
        }
        return zaiChat(systemPrompt, history, content, timeoutMs);
      });
    } else {
      if (hasGeminiKey()) {
        engines.push(function() {
          return callGemini({ parts: [{ text: systemPrompt + "\n\n\u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628: " + message }], generationConfig: { temperature: 0.3, maxOutputTokens: 4096 }, timeoutMs, thinking: "low" });
        });
      }
      engines.push(function() {
        return zaiChat(systemPrompt, history, message, timeoutMs);
      });
    }
    if (useStream) {
      var encoder = new TextEncoder();
      var stream = new ReadableStream({
        async start(controller) {
          var closed = false;
          var send = function(obj) {
            if (closed) return;
            try {
              controller.enqueue(encoder.encode("data: " + JSON.stringify(obj) + "\n\n"));
            } catch (e) {
            }
          };
          var acc = "";
          var sEngines = [];
          if (imageParts.length > 0) {
            sEngines = engines;
          } else {
            if (hasGeminiKey()) {
              sEngines.push(function() {
                return streamGemini({
                  parts: [{ text: systemPrompt + "\n\n\u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0637\u0627\u0644\u0628: " + message }],
                  /* (ز17) 2048 بدل 4096 — إكمال أسرع واستهلاك أقل */
                  generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
                  timeoutMs,
                  fastFailFirstMs: 9e3,
                  budgetMs: 15e3,
                  thinking: "low",
                  onDelta: function(t) {
                    acc += t;
                    send({ delta: t });
                  }
                });
              });
            }
            sEngines.push(function() {
              return zaiChat(systemPrompt, history, message, timeoutMs);
            });
          }
          var result = null;
          var lastErr = "";
          for (var ei = 0; ei < sEngines.length; ei++) {
            try {
              var r = await sEngines[ei]();
              if (r && r.ok && r.text) {
                result = r;
                break;
              }
              lastErr = r && r.error || "failed";
              console.error("[AI Assistant] engine " + ei + " failed:", lastErr);
            } catch (e) {
              lastErr = String(e && e.message || e);
              console.error("[AI Assistant] engine " + ei + " threw:", lastErr);
            }
          }
          if (result) {
            result.text = sanitizeMathText(result.text);
            if (acc && acc.trim()) {
              send({ done: true });
            } else {
              var chars = Array.from(result.text);
              var idx = 0;
              await new Promise(function(resolve) {
                var step = function() {
                  if (closed) {
                    resolve();
                    return;
                  }
                  if (idx >= chars.length) {
                    send({ done: true });
                    resolve();
                    return;
                  }
                  var chunk = chars.slice(idx, idx + 5).join("");
                  idx += 5;
                  send({ delta: chunk });
                  setTimeout(step, 8);
                };
                step();
              });
            }
          } else {
            var busyMsg = "\u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0645\u0634\u063A\u0648\u0644 \u062F\u0644\u0648\u0642\u062A\u064A \u062C\u062F\u0627\u064B\u060C \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0634\u0648\u064A\u0629 \u{1F64F}";
            if (lastErr.indexOf("429") >= 0) busyMsg = "\u0627\u0644\u062D\u0635\u0629 \u0627\u0644\u064A\u0648\u0645\u064A\u0629 \u0644\u0644\u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0630\u0643\u064A \u062E\u0644\u0635\u062A\u060C \u062C\u0631\u0628 \u0628\u0643\u0631\u0629 \u0623\u0648 \u0628\u0639\u062F\u064A\u0646 \u0628\u0634\u0648\u064A\u0629 \u{1F64F}";
            send({ error: busyMsg });
          }
          try {
            closed = true;
            controller.close();
          } catch (e) {
          }
        }
      });
      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "Connection": "keep-alive",
          "X-Accel-Buffering": "no"
        }
      });
    }
    for (var ei2 = 0; ei2 < engines.length; ei2++) {
      try {
        var r2 = await engines[ei2]();
        if (r2 && r2.ok && r2.text) {
          r2.text = sanitizeMathText(r2.text);
          return NextResponse.json({ reply: r2.text });
        }
      } catch (e) {
      }
    }
    return NextResponse.json({ reply: "\u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0645\u0634\u063A\u0648\u0644 \u062F\u0644\u0648\u0642\u062A\u064A \u062C\u062F\u0627\u064B\u060C \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0634\u0648\u064A\u0629 \u{1F64F}" });
  } catch (error) {
    return NextResponse.json({ reply: "\u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0645\u0634\u063A\u0648\u0644 \u062F\u0644\u0648\u0642\u062A\u064A \u062C\u062F\u0627\u064B\u060C \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0634\u0648\u064A\u0629 \u{1F64F}" });
  }
}
