var GEMINI_BASE = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "");
export function isAuthKey(key) {
  return typeof key === "string" && key.indexOf("AQ.") === 0;
}
export function isAuthKeyPathError(status, errBody) {
  if (status === 401) return true;
  if (status === 400 && (errBody.indexOf("ACCESS_TOKEN_TYPE_UNSUPPORTED") >= 0 || errBody.indexOf("API key not valid") >= 0)) return true;
  return false;
}
function partsToInteractionBlocks(parts) {
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i] || {};
    if (p.text) out.push({ type: "text", text: String(p.text) });
    else if (p.inlineData || p.inline_data) {
      var il = p.inlineData || p.inline_data;
      out.push({ type: "image", mime_type: il.mimeType || il.mime_type || "image/png", data: il.data });
    }
  }
  if (out.length === 0) out.push({ type: "text", text: " " });
  return out;
}
function extractInteractionText(data) {
  var text = "";
  try {
    var steps = data.steps || [];
    for (var i = 0; i < steps.length; i++) {
      if (steps[i].type && steps[i].type !== "model_output") continue;
      var blocks = steps[i].content || [];
      for (var j = 0; j < blocks.length; j++) {
        if (blocks[j].type === "text" && blocks[j].text) text += blocks[j].text;
      }
    }
  } catch (e) {
  }
  return text.trim();
}
export async function attemptInteractions(model, apiKey, parts, generationConfig, timeoutMs, thinkingMode) {
  var controller = new AbortController();
  var timeoutHandle = setTimeout(function() {
    controller.abort();
  }, timeoutMs);
  try {
    var gc = {};
    if (generationConfig) {
      if (generationConfig.maxOutputTokens) gc.max_output_tokens = generationConfig.maxOutputTokens;
      if (generationConfig.temperature != null) gc.temperature = generationConfig.temperature;
    }
    if (thinkingMode === "low") gc.thinking_level = "low";
    else if (thinkingMode === "off") gc.thinking_level = "minimal";
    var body = {
      model,
      input: partsToInteractionBlocks(parts),
      generation_config: gc,
      store: false,
      stream: false
    };
    var res = await fetch(GEMINI_BASE + "/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    var errBody = "";
    if (!res.ok) {
      try {
        errBody = await res.text();
      } catch (e) {
      }
      return { ok: false, error: "interactions/" + model + ": " + res.status + " " + (errBody || "").substring(0, 250), status: res.status };
    }
    var data = await res.json();
    var text = extractInteractionText(data);
    if (text) return { ok: true, text, model };
    return { ok: false, error: "interactions/" + model + ": response had no text", status: 200 };
  } catch (e) {
    var msg = e && e.name === "AbortError" ? "timeout after " + timeoutMs + "ms" : e && e.message || "network error";
    return { ok: false, error: "interactions/" + model + ": " + msg };
  } finally {
    clearTimeout(timeoutHandle);
  }
}
