// @ts-nocheck
import ZAI from "z-ai-web-dev-sdk";
function withTimeout(p, ms, label) {
  return Promise.race([
    p,
    new Promise(function(_resolve, reject) {
      setTimeout(function() {
        reject(new Error(label + " timeout after " + ms + "ms"));
      }, ms);
    })
  ]);
}
var GRADER_SYSTEM = "You are an expert math teacher grading engine. Think through the math carefully step by step before deciding. Grade the MATHEMATICAL VALUE of the answer, never the literal wording: letter case (K = k), spaces, Arabic digits (\u0664\u0662 = 42), Arabic letter variants (\u0623 = \u0627, \u0629 = \u0647), units and notation forms (1/2 = 0.5 = 50% = \xBD) NEVER change the value. Follow the output format requested in the task EXACTLY (usually one JSON array or object \u2014 no markdown fences, no extra text).";
async function zaiCall(messages, timeoutMs, thinking) {
  try {
    var zai = await ZAI.create();
    var completion = await withTimeout(
      zai.chat.completions.create({
        messages,
        thinking: thinking ? { type: "enabled" } : { type: "disabled" }
      }),
      timeoutMs,
      "zai"
    );
    var text = completion && completion.choices && completion.choices[0] && completion.choices[0].message && completion.choices[0].message.content || "";
    text = String(text || "").trim();
    if (!text) return { ok: false, error: "zai: empty reply" };
    return { ok: true, text };
  } catch (e) {
    var msg = String(e && e.message || e || "zai error");
    return { ok: false, error: "zai: " + msg };
  }
}
export async function zaiGradeText(prompt, opts) {
  var timeoutMs = opts && opts.timeoutMs ? opts.timeoutMs : 9e4;
  var thinking = !(opts && opts.thinking === false);
  var msgs = [{ role: "assistant", content: opts && opts.system || GRADER_SYSTEM }];
  msgs.push({ role: "user", content: prompt });
  var lastErr = "";
  for (var attempt = 0; attempt < 2; attempt++) {
    var r = await zaiCall(msgs, timeoutMs, thinking);
    if (r.ok) return r;
    lastErr = r.error || "";
    if (attempt === 0) await new Promise(function(res) {
      setTimeout(res, 1200);
    });
  }
  return { ok: false, error: lastErr };
}
export async function zaiGradeVision(dataUrls, prompt, opts) {
  var timeoutMs = opts && opts.timeoutMs ? opts.timeoutMs : 6e4;
  var thinking = !(opts && opts.thinking === false);
  var content = [{ type: "text", text: prompt }];
  var count = 0;
  for (var i = 0; i < (dataUrls || []).length && count < 4; i++) {
    var src = String(dataUrls[i] || "");
    if (src.indexOf("data:image/") !== 0) continue;
    if (src.length > 7e6) continue;
    content.push({ type: "image_url", image_url: { url: src } });
    count++;
  }
  if (count === 0) return { ok: false, error: "zai vision: no valid images" };
  var msgs = [{ role: "assistant", content: opts && opts.system || GRADER_SYSTEM }];
  msgs.push({ role: "user", content });
  var lastErr = "";
  for (var attempt = 0; attempt < 2; attempt++) {
    var r = await zaiCall(msgs, timeoutMs, thinking);
    if (r.ok) return r;
    lastErr = r.error || "";
    if (attempt === 0) await new Promise(function(res) {
      setTimeout(res, 1500);
    });
  }
  return { ok: false, error: lastErr };
}
