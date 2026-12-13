// @ts-nocheck
import { NextResponse } from "next/server";
import { getGeminiApiKeys, callGemini, GEMINI_MODELS } from "@/lib/gemini";
import ZAI from "z-ai-web-dev-sdk";
export const runtime = "nodejs";
export const maxDuration = 60;
function maskKey(k) {
  if (!k || k.length < 10) return "***";
  return k.slice(0, 6) + "\u2026" + k.slice(-2) + " (" + k.length + " \u062D\u0631\u0641)";
}
async function listGoogleModels(key) {
  try {
    var controller = new AbortController();
    var to = setTimeout(function() {
      controller.abort();
    }, 1e4);
    var res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
      headers: { "x-goog-api-key": key },
      signal: controller.signal
    });
    clearTimeout(to);
    if (!res.ok) {
      var body = "";
      try {
        body = (await res.text()).substring(0, 200);
      } catch (e) {
      }
      return { ok: false, error: "ListModels " + res.status + " " + body };
    }
    var data = await res.json();
    var out = [];
    var models = data && data.models || [];
    for (var i = 0; i < models.length; i++) {
      var name = (models[i].name || "").replace(/^models\//, "");
      var methods = models[i].supportedGenerationMethods || [];
      if (name.indexOf("gemini") !== 0) continue;
      if (name.indexOf("embedding") >= 0 || name.indexOf("aqa") >= 0 || name.indexOf("imagen") >= 0 || name.indexOf("veo") >= 0 || name.indexOf("tts") >= 0) continue;
      if (methods.indexOf("generateContent") < 0) continue;
      out.push(name);
    }
    return { ok: true, models: out };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}
export async function GET() {
  var t0 = Date.now();
  var keys = getGeminiApiKeys();
  var result = {
    time: (/* @__PURE__ */ new Date()).toISOString(),
    staticChain: GEMINI_MODELS,
    gemini: {
      hasKeys: keys.length > 0,
      keyCount: keys.length,
      keysMasked: keys.map(maskKey),
      googleModels: [],
      listModelsError: "",
      liveTest: { ok: false, model: "", ms: 0, error: "" }
    },
    zai: { ok: false, ms: 0, error: "" }
  };
  if (keys.length > 0) {
    var lm = await listGoogleModels(keys[0]);
    if (lm.ok) result.gemini.googleModels = (lm.models || []).slice(0, 25);
    else result.gemini.listModelsError = lm.error || "";
    var t1 = Date.now();
    var live = await callGemini({
      parts: [{ text: "\u0642\u0644 \u0643\u0644\u0645\u0629: \u062A\u0645\u0627\u0645" }],
      generationConfig: { temperature: 0, maxOutputTokens: 512 },
      timeoutMs: 25e3,
      thinking: "low"
    });
    result.gemini.liveTest = {
      ok: !!live.ok,
      model: live.model || "",
      ms: Date.now() - t1,
      error: live.ok ? "" : String(live.error || "").substring(0, 400)
    };
  }
  var t2 = Date.now();
  try {
    var zai = await ZAI.create();
    var c = await zai.chat.completions.create({
      messages: [{ role: "user", content: "\u0642\u0644 \u0643\u0644\u0645\u0629: \u062A\u0645\u0627\u0645" }],
      thinking: { type: "disabled" }
    });
    var txt = String(c && c.choices && c.choices[0] && c.choices[0].message && c.choices[0].message.content || "").trim();
    result.zai.ok = !!txt;
    result.zai.ms = Date.now() - t2;
    if (!txt) result.zai.error = "empty reply";
  } catch (e) {
    result.zai.ms = Date.now() - t2;
    result.zai.error = String(e && e.message || e).substring(0, 300);
  }
  result.totalMs = Date.now() - t0;
  result.summary = result.gemini.liveTest.ok ? "Gemini \u0634\u063A\u0627\u0644 (" + result.gemini.liveTest.model + " \u0641\u064A " + result.gemini.liveTest.ms + "ms)" : result.zai.ok ? "Gemini \u0641\u0627\u0634\u0644 \u2014 ZAI \u0628\u063A\u0637\u064A (\u0627\u0644\u0633\u0628\u0628: " + (result.gemini.liveTest.error || result.gemini.listModelsError || "\u0645\u0641\u064A\u0634 \u0645\u0641\u0627\u062A\u064A\u062D") + ")" : "\u0627\u0644\u0627\u062A\u0646\u064A\u0646 \u0641\u0627\u0634\u0644\u064A\u0646 \u2014 \u062F\u0647 \u0633\u0628\u0628 \xAB\u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0645\u0634\u063A\u0648\u0644\xBB";
  return NextResponse.json(result);
}
