// @ts-nocheck
import { repairModelJson, cleanTextDeep } from "@/lib/math-text";
function sanitizeParsed(obj) {
  try {
    var r = cleanTextDeep(obj);
    return r.val;
  } catch (e) {
    return obj;
  }
}
function collectCandidates(text) {
  var out = [];
  var push = function(s) {
    if (s && s.trim() && out.indexOf(s) === -1) out.push(s);
  };
  var t = String(text || "");
  var greedy = t.match(/\{[\s\S]*\}/);
  if (greedy) push(greedy[0]);
  var fences = t.match(/```(?:json)?\s*([\s\S]*?)```/gi) || [];
  for (var i = 0; i < fences.length; i++) {
    var inner = fences[i].replace(/```(?:json)?/gi, "").trim();
    push(inner);
    var m2 = inner.match(/\{[\s\S]*\}/);
    if (m2) push(m2[0]);
  }
  var first = t.indexOf("{");
  if (first >= 0) push(t.substring(first));
  return out;
}
function escapeControlChars(s) {
  var out = "";
  var inStr = false;
  var esc = false;
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    if (esc) {
      out += ch;
      esc = false;
      continue;
    }
    if (inStr && ch === "\\") {
      out += ch;
      esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      out += ch;
      continue;
    }
    if (inStr) {
      var code = s.charCodeAt(i);
      if (code === 10) {
        out += "\\n";
        continue;
      }
      if (code === 13) {
        out += "\\r";
        continue;
      }
      if (code === 9) {
        out += "\\t";
        continue;
      }
      if (code < 32) {
        out += "\\u" + ("000" + code.toString(16)).slice(-4);
        continue;
      }
    }
    out += ch;
  }
  return out;
}
function fixUnquotedKeys(s) {
  return s.replace(/([\[{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*"\s*:/g, '$1"$2":').replace(/([\[{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":');
}
function missingClosers(s) {
  var stack = [];
  var inStr = false;
  var esc = false;
  for (var j = 0; j < s.length; j++) {
    var ch = s.charAt(j);
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === "{") stack.push("}");
      else if (ch === "[") stack.push("]");
      else if (ch === "}" || ch === "]") {
        if (stack.length) stack.pop();
      }
    }
  }
  var closers = "";
  if (inStr || esc) closers += '"';
  while (stack.length) closers += stack.pop();
  return { closers, inStr, esc };
}
function repairTruncation(s) {
  var variants = [];
  var a = missingClosers(s);
  if (a.closers) variants.push(s + a.closers);
  var inStr = false;
  var esc = false;
  var boundaries = [];
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === "," || ch === "{" || ch === "[") boundaries.push(i);
    }
  }
  var tried = 0;
  for (var b = boundaries.length - 1; b >= 0 && tried < 40; b--) {
    var cut = boundaries[b];
    var head = s.substring(0, cut);
    var headTrim = head.replace(/,\s*$/, "");
    var mc = missingClosers(headTrim);
    if (mc.closers.length > 0 && mc.closers.length <= 10) {
      variants.push(headTrim + mc.closers);
      tried++;
    }
  }
  return variants;
}
function fixSingleQuotes(s) {
  var out = "";
  var inStr = false;
  var esc = false;
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    if (esc) {
      out += ch;
      esc = false;
      continue;
    }
    if (ch === "\\") {
      out += ch;
      esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      out += ch;
      continue;
    }
    if (ch === "'" && !inStr) {
      out += '"';
      continue;
    }
    out += ch;
  }
  return out;
}
function tryParse(s) {
  try {
    return JSON.parse(s);
  } catch (e) {
    return null;
  }
}
export function parseAIJsonRobust(text) {
  if (!text || !String(text).trim()) return null;
  var candidates = collectCandidates(String(text));
  for (var ci = 0; ci < candidates.length; ci++) {
    var cand = candidates[ci];
    var r = tryParse(cand);
    if (r !== null) return sanitizeParsed(r);
    var repaired = repairModelJson(cand);
    r = tryParse(repaired);
    if (r !== null) return sanitizeParsed(r);
    var ctrl = escapeControlChars(cand);
    r = tryParse(ctrl);
    if (r !== null) return sanitizeParsed(r);
    r = tryParse(repairModelJson(ctrl));
    if (r !== null) return sanitizeParsed(r);
    for (var i = repaired.length - 1, tries = 0; i > 0 && tries < 200; i--) {
      if (repaired.charAt(i) === "}") {
        tries++;
        r = tryParse(repaired.substring(0, i + 1));
        if (r !== null) return sanitizeParsed(r);
      }
    }
    var keyed = fixUnquotedKeys(repaired);
    r = tryParse(keyed);
    if (r !== null) return sanitizeParsed(r);
    var bases = [repaired, ctrl, keyed];
    for (var bi = 0; bi < bases.length; bi++) {
      var vs = repairTruncation(bases[bi]);
      for (var vi = 0; vi < vs.length; vi++) {
        r = tryParse(vs[vi]);
        if (r !== null) return sanitizeParsed(r);
      }
    }
    var sq = fixSingleQuotes(keyed);
    r = tryParse(sq);
    if (r !== null) return sanitizeParsed(r);
    var vs2 = repairTruncation(sq);
    for (var vi2 = 0; vi2 < vs2.length; vi2++) {
      r = tryParse(vs2[vi2]);
      if (r !== null) return sanitizeParsed(r);
    }
  }
  return null;
}
export function extractFirstJson(text) {
  if (!text || !String(text).trim()) return null;
  var candidates = collectCandidates(String(text));
  var fallbackRaw = candidates.length > 0 ? candidates[0] : "";
  var parsed = parseAIJsonRobust(text);
  if (parsed !== null) return [parsed, fallbackRaw];
  return null;
}
export function parseAIJsonArrayRobust(text) {
  if (!text || !String(text).trim()) return null;
  var t = String(text).trim().replace(/```(?:json)?/gi, "");
  var out = [];
  var push = function(s) {
    if (s && s.trim() && out.indexOf(s) === -1) out.push(s);
  };
  var start = t.indexOf("[");
  if (start >= 0) push(t.substring(start));
  var greedy = t.match(/\[[\s\S]*\]/);
  if (greedy) push(greedy[0]);
  for (var ci = 0; ci < out.length; ci++) {
    var cand = out[ci];
    var r = tryParse(cand);
    if (Array.isArray(r)) return sanitizeParsed(r);
    var repaired = repairModelJson(cand);
    r = tryParse(repaired);
    if (Array.isArray(r)) return sanitizeParsed(r);
    var ctrl = escapeControlChars(cand);
    r = tryParse(ctrl);
    if (Array.isArray(r)) return sanitizeParsed(r);
    r = tryParse(repairModelJson(ctrl));
    if (Array.isArray(r)) return sanitizeParsed(r);
    for (var i = repaired.length - 1, tries = 0; i > 0 && tries < 200; i--) {
      if (repaired.charAt(i) === "]") {
        tries++;
        r = tryParse(repaired.substring(0, i + 1));
        if (Array.isArray(r)) return sanitizeParsed(r);
      }
    }
    var keyed = fixUnquotedKeys(repaired);
    r = tryParse(keyed);
    if (Array.isArray(r)) return sanitizeParsed(r);
    var bases = [repaired, ctrl, keyed];
    for (var bi = 0; bi < bases.length; bi++) {
      var vs = repairTruncation(bases[bi]);
      for (var vi = 0; vi < vs.length; vi++) {
        r = tryParse(vs[vi]);
        if (Array.isArray(r)) return sanitizeParsed(r);
      }
    }
    var sq = fixSingleQuotes(keyed);
    r = tryParse(sq);
    if (Array.isArray(r)) return sanitizeParsed(r);
  }
  return null;
}
