function parseJsonArrayLoose(text) {
  if (!text || !text.trim()) return null;
  var t = String(text).trim();
  t = t.replace(/```(?:json)?/gi, "");
  var start = t.indexOf("[");
  if (start === -1) return null;
  var raw = t.substring(start);
  var end = raw.lastIndexOf("]");
  if (end !== -1) {
    try {
      var parsed = JSON.parse(raw.substring(0, end + 1));
      if (Array.isArray(parsed)) return parsed;
    } catch (e1) {
    }
  }
  var opens = 0, inStr = false, esc = false, lastObj = -1;
  for (var i = 0; i < raw.length; i++) {
    var ch = raw[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (ch === "\\") {
      esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      continue;
    }
    if (inStr) continue;
    if (ch === "{") lastObj = i;
    if (ch === "{" || ch === "[") opens++;
    else if (ch === "}" || ch === "]") opens--;
  }
  if (lastObj > 0 && opens > 0) {
    var repaired = raw;
    if (!inStr && lastObj > 0 && repaired.charAt(repaired.length - 1) === ",") repaired = repaired.substring(0, repaired.length - 1);
    for (var b = 0; b < opens; b++) repaired += "]";
    try {
      var fixed = JSON.parse(repaired);
      if (Array.isArray(fixed)) return fixed;
    } catch (e2) {
    }
  }
  return null;
}
function buildZoomPrompt() {
  var lines = [];
  lines.push("You are verifying numbers in math questions against their ACTUAL figure images, cropped at FULL RESOLUTION from a printed textbook.");
  lines.push("For EACH figure image below (labeled FIGURE k), you get its question text (and its MCQ options).");
  lines.push("");
  lines.push("DO, for every figure:");
  lines.push('1. TRANSCRIBE: look at the image very carefully and list EVERY number, letter label and unit that is ACTUALLY VISIBLE written inside the drawing (dimension labels like "3 cm" or "\u0663 \u0633\u0645", axis values, angle marks, side lengths). Read digit by digit. NEVER invent a number that is not visible. NEVER calculate or solve anything. If nothing numeric is visible, return an empty "visible" array.');
  lines.push("2. COMPARE: check every number in the question text and options against the labels actually visible in the figure.");
  lines.push('3. CORRECT: if a number in the text or options CONTRADICTS what is actually visible in the figure, fix ONLY that number \u2014 keep every other word identical. If everything matches, return the text unchanged with "changed": false.');
  lines.push("The figure image is the GROUND TRUTH \u2014 it is exactly what the student sees in the printed book.");
  lines.push("");
  lines.push("OUTPUT: ONE single valid JSON array \u2014 no text before or after, no markdown fences. One object per figure, same order as given:");
  lines.push('[{"i":0,"visible":["3 cm","2 cm"],"text":"<corrected question text \u2014 same as input if no fix needed>","options":["<corrected options or same as input>"],"changed":false}]');
  lines.push('RULES: never rewrite the wording; never translate; never solve; keep math formatting (\\frac{}{}, ^, \u221A, \xD7, \xF7) exactly as given; numbers inside "text"/"options" use Latin digits (0-9); "visible" items are short strings exactly as printed in the figure.');
  return lines.join("\n");
}
export async function syncFigureNumbers(items, callParts, opts) {
  var res = { checked: 0, fixed: 0 };
  var CHUNK = Math.max(1, opts && opts.chunkSize || 8);
  var clean = [];
  for (var i = 0; i < (items || []).length; i++) {
    var it = items[i];
    if (it && it.q && it.buf && it.buf.length > 200) clean.push(it);
  }
  for (var c = 0; c < clean.length; c += CHUNK) {
    var chunk = clean.slice(c, c + CHUNK);
    var parts = [{ text: buildZoomPrompt() }];
    for (var k = 0; k < chunk.length; k++) {
      var q = chunk[k].q;
      parts.push({ text: "FIGURE " + k + " \u2014 QUESTION TEXT: " + (String(q.question || "").trim() || "(picture-only question \u2014 no text)") });
      if (Array.isArray(q.options) && q.options.length > 0) {
        parts.push({ text: "FIGURE " + k + " \u2014 OPTIONS: " + JSON.stringify(q.options) });
      }
      parts.push({ inlineData: { mimeType: "image/jpeg", data: chunk[k].buf.toString("base64") } });
    }
    try {
      var r = await callParts(parts);
      res.checked += chunk.length;
      if (!r.ok || !r.text) continue;
      var arr = parseJsonArrayLoose(r.text);
      if (!arr || arr.length === 0) continue;
      for (var a = 0; a < arr.length; a++) {
        var item = arr[a];
        if (!item || typeof item !== "object") continue;
        var idx = typeof item.i === "number" && isFinite(item.i) ? item.i : a;
        if (idx < 0 || idx >= chunk.length) continue;
        var target = chunk[idx].q;
        if (!target) continue;
        var visible = [];
        if (Array.isArray(item.visible)) {
          for (var v = 0; v < item.visible.length; v++) {
            var vv = item.visible[v];
            if (vv === null || vv === void 0) continue;
            var sv = String(vv).trim();
            if (sv) visible.push(sv);
          }
        }
        if (target.figure && typeof target.figure === "object") {
          if (visible.length > 0) target.figure.labels = visible.join(" \u060C ");
          target.figure.numChecked = true;
        }
        if (item.changed === true && typeof item.text === "string" && item.text.trim().length > 0) {
          target.question = item.text.trim();
          if (Array.isArray(item.options) && Array.isArray(target.options) && item.options.length === target.options.length) {
            var newOpts = [];
            for (var o = 0; o < item.options.length; o++) newOpts.push(String(item.options[o] === null || item.options[o] === void 0 ? "" : item.options[o]));
            target.options = newOpts;
          }
          res.fixed++;
          try {
            console.log("[FigureZoom] fixed numbers for question:", String(target.question || "").substring(0, 80));
          } catch (eL) {
          }
        }
      }
    } catch (eChunk) {
    }
  }
  return res;
}
