// @ts-nocheck
export var GEMINI_MODELS = ["gemini-3.6-flash", "gemini-flash-latest"];
export var GEMINI_GRADING_MODELS = ["gemini-3.6-pro", "gemini-pro-latest"];
import { db } from "@/lib/db";
import { attemptInteractions, isAuthKey, isAuthKeyPathError } from "./gemini-interactions";
var aiCacheReady = false;
var aiCacheLoading = null;
function ensureAiCache() {
  if (aiCacheReady) return Promise.resolve();
  if (aiCacheLoading) return aiCacheLoading;
  aiCacheLoading = (async function() {
    try {
      await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS AiModelCache (key TEXT PRIMARY KEY, value TEXT)");
      aiCacheReady = true;
    } catch (e) {
    }
  })();
  return aiCacheLoading;
}
async function cacheGet(key) {
  try {
    await ensureAiCache();
    if (!aiCacheReady) return "";
    var rows = await db.$queryRawUnsafe("SELECT value FROM AiModelCache WHERE key = ? LIMIT 1", key);
    if (rows && rows.length > 0) return String(rows[0].value || "");
  } catch (e) {
  }
  return "";
}
async function cacheSet(key, value) {
  try {
    await ensureAiCache();
    if (!aiCacheReady) return;
    await db.$executeRawUnsafe("INSERT OR REPLACE INTO AiModelCache (key, value) VALUES (?, ?)", key, value);
  } catch (e) {
  }
}
var memWorkingModel = "";
var memModelsJson = [];
var memLoaded = false;
async function loadModelCache() {
  if (memLoaded) return;
  memLoaded = true;
  var wm = await cacheGet("working_model");
  if (wm) {
    memWorkingModel = wm;
  }
  var mj = await cacheGet("models_json");
  if (mj) {
    try {
      var arr = JSON.parse(mj);
      if (Array.isArray(arr)) {
        var clean = [];
        for (var i = 0; i < arr.length; i++) if (typeof arr[i] === "string" && arr[i]) clean.push(arr[i]);
        memModelsJson = clean;
      }
    } catch (e) {
    }
  }
}
async function warmModelCache() {
  try {
    await Promise.race([loadModelCache(), new Promise(function(r) {
      setTimeout(r, 1500);
    })]);
  } catch (e) {
  }
}
var GEMINI_BASE = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "");
const QUOTA_HINT = "\u0627\u0644\u062D\u0635\u0629 \u0627\u0644\u064A\u0648\u0645\u064A\u0629 \u0644\u0645\u0641\u062A\u0627\u062D Gemini \u062E\u0644\u0635\u062A (429). \u0627\u0644\u062D\u0644: \u0636\u064A\u0641 \u0645\u0641\u062A\u0627\u062D/\u0645\u0641\u0627\u062A\u064A\u062D \u062A\u0627\u0646\u064A\u0629 \u0641\u064A Vercel \u2192 Settings \u2192 Environment Variables \u0628\u0627\u0633\u0645 GEMINI_API_KEYS (\u0645\u0641\u0635\u0648\u0644\u0629 \u0628\u0641\u0648\u0627\u0635\u0644) \u0623\u0648 \u0641\u0639\u0651\u0644 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 \u0645\u0646 Google AI Studio.";
export function getGeminiApiKeys() {
  var keys = [];
  var multi = process.env.GEMINI_API_KEYS || "";
  var single = process.env.GEMINI_API_KEY || "";
  if (multi.trim()) {
    var parts = multi.split(/[,،;\n\r\t]+/);
    for (var i = 0; i < parts.length; i++) {
      var k = parts[i].replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
      if (k) keys.push(k);
    }
  }
  if (single.trim()) keys.push(single.replace(/[\u200B-\u200D\uFEFF]/g, "").trim());
  var seen = {};
  var unique = [];
  for (var j = 0; j < keys.length; j++) {
    if (!seen[keys[j]]) {
      seen[keys[j]] = true;
      unique.push(keys[j]);
    }
  }
  return unique;
}
export function hasGeminiKey() {
  return getGeminiApiKeys().length > 0;
}
var discoveredModels = [];
var discoveredAt = 0;
var discovering = null;
function rankScore(modelId) {
  var m = modelId.toLowerCase();
  if (m === "gemini-3.6-flash") return 100;
  if (m.indexOf("3.6") >= 0 && m.indexOf("flash") >= 0) return 95;
  if (m.indexOf("3.6") >= 0 && m.indexOf("lite") >= 0) return 92;
  if (m.indexOf("3.6") >= 0) return 90;
  if (m === "gemini-flash-latest") return 85;
  if (m === "gemini-flash-lite-latest") return 82;
  if (m === "gemini-pro-latest") return 80;
  if (m.indexOf("gemini-3") === 0 && m.indexOf("flash") >= 0) return 75;
  if (m.indexOf("gemini-3") === 0 && m.indexOf("lite") >= 0) return 72;
  if (m.indexOf("gemini-3") === 0) return 70;
  if (m.indexOf("2.5") >= 0 && m.indexOf("flash") >= 0 && m.indexOf("lite") < 0) return 65;
  if (m.indexOf("2.5") >= 0 && m.indexOf("flash") >= 0) return 62;
  if (m.indexOf("2.5") >= 0) return 60;
  if (m.indexOf("flash") >= 0) return 50;
  if (m.indexOf("pro") >= 0) return 40;
  return 10;
}
function rankModels(list) {
  return list.slice().sort(function(a, b) {
    var diff = rankScore(b) - rankScore(a);
    if (diff !== 0) return diff;
    return a.localeCompare(b, void 0, { numeric: true }) || a.length - b.length;
  });
}
async function discoverModels() {
  var keys = getGeminiApiKeys();
  if (keys.length === 0) return [];
  var now = Date.now();
  if (discoveredModels.length > 0 && now - discoveredAt < 10 * 60 * 1e3) return discoveredModels;
  if (discovering) return discovering;
  discovering = (async function() {
    var found = [];
    for (var i = 0; i < keys.length && found.length === 0; i++) {
      try {
        var controller = new AbortController();
        var to = setTimeout(function() {
          controller.abort();
        }, 8e3);
        var res = await fetch(GEMINI_BASE + "/v1beta/models?pageSize=200", {
          method: "GET",
          headers: { "x-goog-api-key": keys[i] },
          signal: controller.signal
        });
        clearTimeout(to);
        if (!res.ok) continue;
        var data = await res.json();
        var models = data && data.models || [];
        for (var mi = 0; mi < models.length; mi++) {
          var mm = models[mi];
          var name = (mm.name || "").replace(/^models\//, "");
          var methods = mm.supportedGenerationMethods || [];
          if (!name || name.indexOf("gemini") !== 0) continue;
          if (name.indexOf("embedding") >= 0 || name.indexOf("aqa") >= 0 || name.indexOf("imagen") >= 0 || name.indexOf("veo") >= 0 || name.indexOf("tts") >= 0 || name.indexOf("live") >= 0) continue;
          if (methods.indexOf("generateContent") < 0) continue;
          found.push(name);
        }
      } catch (e) {
      }
    }
    if (found.length > 0) {
      discoveredModels = rankModels(found);
      discoveredAt = Date.now();
      try {
        console.log("[Gemini] Available models for this key:", discoveredModels.slice(0, 8).join(", "));
      } catch (e) {
      }
      try {
        cacheSet("models_json", JSON.stringify(discoveredModels));
      } catch (e) {
      }
    }
    return discoveredModels;
  })();
  try {
    return await discovering;
  } finally {
    discovering = null;
  }
}
function getStaticChain() {
  var chain = [];
  if (memWorkingModel && chain.indexOf(memWorkingModel) < 0) chain.push(memWorkingModel);
  for (var i = 0; i < GEMINI_MODELS.length; i++) if (chain.indexOf(GEMINI_MODELS[i]) < 0) chain.push(GEMINI_MODELS[i]);
  for (var j = 0; j < discoveredModels.length; j++) if (chain.indexOf(discoveredModels[j]) < 0) chain.push(discoveredModels[j]);
  for (var k = 0; k < memModelsJson.length; k++) if (chain.indexOf(memModelsJson[k]) < 0) chain.push(memModelsJson[k]);
  return chain;
}
function rememberWorkingModel(model) {
  try {
    memWorkingModel = model;
    cacheSet("working_model", model);
  } catch (e) {
  }
}
function buildThinkingConfig(model, mode) {
  if (mode === "default") return null;
  var m = (model || "").toLowerCase();
  if (m.indexOf("gemini-3") === 0) {
    return { thinkingConfig: { thinkingLevel: "low" } };
  }
  if (m.indexOf("2.5") >= 0 && m.indexOf("flash") >= 0) {
    return mode === "off" ? { thinkingConfig: { thinkingBudget: 0 } } : { thinkingConfig: { thinkingBudget: 512 } };
  }
  return null;
}
function mergeConfig(base, extra) {
  if (!extra) return base;
  return Object.assign({}, base, extra);
}
function extractText(data) {
  var text = "";
  try {
    var parts = data.candidates[0].content.parts || [];
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].thought) continue;
      if (parts[i].text) text += parts[i].text;
    }
  } catch (e) {
  }
  return text.trim();
}
async function attempt(model, apiKey, parts, generationConfig, timeoutMs, thinkingMode) {
  if (isAuthKey(apiKey)) {
    return attemptInteractions(model, apiKey, parts, generationConfig, timeoutMs, thinkingMode);
  }
  var controller = new AbortController();
  var timeoutHandle = setTimeout(function() {
    controller.abort();
  }, timeoutMs);
  try {
    var modelUrl = GEMINI_BASE + "/v1beta/models/" + model + ":generateContent";
    var withThinking = mergeConfig(generationConfig, buildThinkingConfig(model, thinkingMode));
    var res = await fetch(modelUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: withThinking }),
      signal: controller.signal
    });
    if (res.ok) {
      var data = await res.json();
      var text = extractText(data);
      if (text) return { ok: true, text, model };
      var curTokens = generationConfig && generationConfig.maxOutputTokens || 8192;
      if (curTokens < 32768) {
        var biggerConfig = Object.assign({}, generationConfig, { maxOutputTokens: Math.min(32768, curTokens * 4) });
        var withThinking2 = mergeConfig(biggerConfig, buildThinkingConfig(model, thinkingMode));
        var controller2 = new AbortController();
        var timeoutHandle2 = setTimeout(function() {
          controller2.abort();
        }, timeoutMs);
        try {
          var res2 = await fetch(modelUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            body: JSON.stringify({ contents: [{ parts }], generationConfig: withThinking2 }),
            signal: controller2.signal
          });
          if (res2.ok) {
            var data2 = await res2.json();
            var text2 = extractText(data2);
            if (text2) return { ok: true, text: text2, model };
          }
        } catch (e) {
        } finally {
          clearTimeout(timeoutHandle2);
        }
      }
      return { ok: false, error: model + ": response had no text", status: 200 };
    }
    var errBody = "";
    try {
      errBody = await res.text();
    } catch (e) {
    }
    if (res.status === 400 && withThinking !== generationConfig) {
      var controller3 = new AbortController();
      var timeoutHandle3 = setTimeout(function() {
        controller3.abort();
      }, timeoutMs);
      try {
        var res3 = await fetch(modelUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({ contents: [{ parts }], generationConfig }),
          signal: controller3.signal
        });
        if (res3.ok) {
          var data3 = await res3.json();
          var text3 = extractText(data3);
          if (text3) return { ok: true, text: text3, model };
        }
      } catch (e) {
      } finally {
        clearTimeout(timeoutHandle3);
      }
    }
    if (isAuthKeyPathError(res.status, errBody) && !isAuthKey(apiKey)) {
      var inter = await attemptInteractions(model, apiKey, parts, generationConfig, timeoutMs, thinkingMode);
      if (inter.ok) return inter;
    }
    return { ok: false, error: model + ": " + res.status + " " + (errBody || "").substring(0, 300), status: res.status };
  } catch (e) {
    var msg = e && e.name === "AbortError" ? "timeout after " + timeoutMs + "ms" : e.message || "network error";
    return { ok: false, error: model + ": " + msg };
  } finally {
    clearTimeout(timeoutHandle);
  }
}
export async function callGemini(opts) {
  var keys = getGeminiApiKeys();
  if (keys.length === 0) {
    return { ok: false, error: "GEMINI_API_KEY not found \u2014 \u0623\u0636\u0641 \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0641\u064A Vercel Environment Variables \u0623\u0648 \u0645\u0644\u0641 .env.local" };
  }
  var generationConfig = opts.generationConfig || { temperature: 0.1, maxOutputTokens: 8192 };
  var timeoutMs = opts.timeoutMs || 3e4;
  var thinkingMode = opts.thinking || "default";
  var lastError = "";
  var sawQuota = false;
  var attemptIndex = 0;
  var budgetStart = Date.now();
  function budgetExceeded() {
    return !!opts.budgetMs && Date.now() - budgetStart > opts.budgetMs;
  }
  await warmModelCache();
  var discoveryPromise = discoverModels();
  var staticModels = opts.models && opts.models.length > 0 ? opts.models.slice() : getStaticChain();
  var tryModels = async function(models) {
    for (var pass = 0; pass < 2; pass++) {
      if (pass > 0) {
        if (!sawQuota) break;
        await new Promise(function(r) {
          setTimeout(r, 2500);
        });
      }
      for (var mi = 0; mi < models.length; mi++) {
        for (var ki = 0; ki < keys.length; ki++) {
          if (budgetExceeded()) return null;
          attemptIndex++;
          var t = timeoutMs;
          if (attemptIndex === 1 && opts.fastFailFirstMs) t = opts.fastFailFirstMs;
          var result = await attempt(models[mi], keys[ki], opts.parts, generationConfig, t, thinkingMode);
          if (result.ok) {
            rememberWorkingModel(models[mi]);
            return result;
          }
          lastError = result.error || "";
          if (result.status === 429) {
            sawQuota = true;
            await new Promise(function(r) {
              setTimeout(r, 400);
            });
          } else if (result.status === 404) {
            break;
          } else if (result.status === 401 || result.status === 403) {
            continue;
          }
        }
      }
    }
    return null;
  };
  var win = await tryModels(staticModels);
  if (win) return win;
  try {
    var fresh = await discoveryPromise;
    var extra = [];
    for (var fi = 0; fi < fresh.length; fi++) if (staticModels.indexOf(fresh[fi]) < 0) extra.push(fresh[fi]);
    if (extra.length > 0) {
      win = await tryModels(extra);
      if (win) return win;
    }
  } catch (e) {
  }
  if (sawQuota) {
    lastError = QUOTA_HINT + " [" + lastError + "]";
  }
  return { ok: false, error: lastError, status: sawQuota ? 429 : void 0 };
}
async function streamAttempt(model, apiKey, parts, generationConfig, timeoutMs, thinkingMode, onDelta) {
  var emitted = 0;
  if (isAuthKey(apiKey)) {
    return attemptInteractions(model, apiKey, parts, generationConfig, timeoutMs, thinkingMode);
  }
  var runStream = async function(cfg) {
    var controller = new AbortController();
    var timeoutHandle = setTimeout(function() {
      controller.abort();
    }, timeoutMs);
    try {
      var modelUrl = GEMINI_BASE + "/v1beta/models/" + model + ":streamGenerateContent?alt=sse";
      var res = await fetch(modelUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: cfg }),
        signal: controller.signal
      });
      if (!res.ok || !res.body) {
        var errBody = "";
        try {
          errBody = await res.text();
        } catch (e) {
        }
        return { ok: false, error: model + ": " + res.status + " " + (errBody || "").substring(0, 300), status: res.status };
      }
      var reader = res.body.getReader();
      var decoder = new TextDecoder();
      var buf = "";
      var full = "";
      while (true) {
        var chunk = await reader.read();
        if (chunk.done) break;
        buf += decoder.decode(chunk.value, { stream: true });
        var lines = buf.split("\n");
        buf = lines.pop() || "";
        for (var li = 0; li < lines.length; li++) {
          var line = lines[li].trim();
          if (!line || line.indexOf("data:") !== 0) continue;
          var payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            var j = JSON.parse(payload);
            var cps = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts || [];
            for (var pi = 0; pi < cps.length; pi++) {
              if (cps[pi].thought) continue;
              if (cps[pi].text) {
                full += cps[pi].text;
                emitted++;
                if (onDelta) onDelta(cps[pi].text);
              }
            }
          } catch (e) {
          }
        }
      }
      if (full.trim()) return { ok: true, text: full.trim(), model };
      return { ok: false, error: model + ": stream had no text", status: 200 };
    } catch (e) {
      if (emitted > 0) return { ok: true, text: full.trim(), model };
      var msg = e && e.name === "AbortError" ? "timeout after " + timeoutMs + "ms" : e && e.message || "network error";
      return { ok: false, error: model + ": " + msg };
    } finally {
      clearTimeout(timeoutHandle);
    }
  };
  var withThinking = mergeConfig(generationConfig, buildThinkingConfig(model, thinkingMode));
  var first = await runStream(withThinking);
  if (first.ok) return first;
  if (first.status === 400 && withThinking !== generationConfig) {
    var second = await runStream(generationConfig);
    if (second.ok) return second;
    return second;
  }
  if (first.status && isAuthKeyPathError(first.status, first.error || "") && emitted === 0) {
    var inter = await attemptInteractions(model, apiKey, parts, generationConfig, timeoutMs, thinkingMode);
    if (inter.ok) return inter;
  }
  return first;
}
export async function streamGemini(opts) {
  var keys = getGeminiApiKeys();
  if (keys.length === 0) {
    return { ok: false, error: "GEMINI_API_KEY not found \u2014 \u0623\u0636\u0641 \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0641\u064A Vercel Environment Variables \u0623\u0648 \u0645\u0644\u0641 .env.local" };
  }
  await warmModelCache();
  var generationConfig = opts.generationConfig || { temperature: 0.3, maxOutputTokens: 2048 };
  var timeoutMs = opts.timeoutMs || 3e4;
  var thinkingMode = opts.thinking || "low";
  var lastError = "";
  var sawQuota = false;
  var budgetStart = Date.now();
  function budgetExceeded() {
    return !!opts.budgetMs && Date.now() - budgetStart > opts.budgetMs;
  }
  var discoveryPromise = discoverModels();
  var staticModels = getStaticChain();
  var tryList = async function(models) {
    for (var mi = 0; mi < models.length; mi++) {
      for (var ki = 0; ki < keys.length; ki++) {
        if (budgetExceeded()) return null;
        var t = timeoutMs;
        if (mi === 0 && ki === 0 && opts.fastFailFirstMs) t = opts.fastFailFirstMs;
        var result = await streamAttempt(models[mi], keys[ki], opts.parts, generationConfig, t, thinkingMode, opts.onDelta);
        if (result.ok) {
          rememberWorkingModel(models[mi]);
          return result;
        }
        lastError = result.error || "";
        if (result.status === 429) {
          sawQuota = true;
          await new Promise(function(r) {
            setTimeout(r, 400);
          });
        } else if (result.status === 404) {
          break;
        } else if (result.status === 401 || result.status === 403) {
          continue;
        }
      }
    }
    return null;
  };
  var win = await tryList(staticModels);
  if (win) return win;
  try {
    var fresh = await discoveryPromise;
    var extra = [];
    for (var fi = 0; fi < fresh.length; fi++) if (staticModels.indexOf(fresh[fi]) < 0) extra.push(fresh[fi]);
    if (extra.length > 0) {
      win = await tryList(extra);
      if (win) return win;
    }
  } catch (e) {
  }
  if (sawQuota) lastError = QUOTA_HINT + " [" + lastError + "]";
  return { ok: false, error: lastError, status: sawQuota ? 429 : void 0 };
}
export async function callGeminiStream(opts) {
  return streamGemini(opts);
}
export function parseGeminiJson(text) {
  if (!text || !text.trim()) return null;
  var jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  try {
    return JSON.parse(jsonMatch[0]);
  } catch (e) {
    return null;
  }
}
