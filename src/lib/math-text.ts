var LATEX_KEEP_RE = /(\\(?:dfrac|tfrac|frac|cbrt|sqrt|times|div|text|left|right|beta|boxed|theta|therefore|thereis|binom|overline|underline|underbrace|vec|hat|widetilde|alpha|beta|gamma|delta|Delta|lambda|mu|rho|sigma|phi|omega|pi|pm|mp|le|ge|neq|nabla|notin|not|quad|approx|equiv|angle|circ|degree|cdot|infty|perp|parallel|triangle|sum|prod|int|lim))(?![a-zA-Z])/g;
export function cleanEscapeGarbage(input) {
  if (!input) return input;
  var s = String(input);
  var hasBackslash = s.indexOf("\\") !== -1;
  var hasMarker = s.indexOf("") !== -1;
  var hasFusedN = !hasBackslash && !hasMarker && (/([0-9a-zA-Z])n([a-hA-H][).:\-–])/.test(s) || /(\s)n([a-hA-H][).:\-–])/.test(s));
  if (!hasBackslash && !hasMarker && !hasFusedN) return input;
  s = s.replace(/\\u([0-9a-fA-F]{4})/g, function(_m, hex) {
    return String.fromCharCode(parseInt(hex, 16));
  });
  var kept = [];
  s = s.replace(LATEX_KEEP_RE, function(m) {
    kept.push(m);
    return "" + (kept.length - 1) + "";
  });
  s = s.replace(/\\r\\n/g, "\n");
  s = s.replace(/\\n/g, "\n");
  s = s.replace(/\\r/g, "\n");
  s = s.replace(/\\t/g, " ");
  s = s.replace(/\\([a-zA-Z])/g, "$1");
  var fusedN = s.match(/([0-9a-zA-Z])n([a-hA-H][).:\-–])/g);
  if (fusedN && fusedN.length >= 2) {
    s = s.replace(/([0-9a-zA-Z])n([a-hA-H][).:\-–])/g, "$1\n$2");
  }
  var fusedN2 = s.match(/\s?n([a-hA-H][).:\-–])/g);
  if (fusedN2 && fusedN2.length >= 2) {
    s = s.replace(/\s?n([a-hA-H][).:\-–])/g, "\n$1");
  }
  s = s.replace(/\\\\/g, "\n");
  s = s.replace(/\\([^\\])/g, "$1");
  s = s.replace(/\\+/g, "");
  s = s.replace(/\u0001(\d+)\u0001/g, function(_m, i) {
    return kept[Number(i)] || "";
  });
  s = s.replace(/\n{3,}/g, "\n\n");
  return s;
}
export function cleanTextDeep(node) {
  if (node == null) return { val: node, changed: false };
  if (typeof node === "string") {
    var cleaned = cleanEscapeGarbage(node);
    return { val: cleaned, changed: cleaned !== node };
  }
  if (Array.isArray(node)) {
    var arr = [];
    var ch = false;
    for (var i = 0; i < node.length; i++) {
      var r = cleanTextDeep(node[i]);
      arr.push(r.val);
      if (r.changed) ch = true;
    }
    return { val: arr, changed: ch };
  }
  if (typeof node === "object") {
    var out = {};
    var ch2 = false;
    for (var k in node) {
      if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
      var r2 = cleanTextDeep(node[k]);
      out[k] = r2.val;
      if (r2.changed) ch2 = true;
    }
    return { val: out, changed: ch2 };
  }
  return { val: node, changed: false };
}
export function repairCorruptMath(input) {
  if (!input) return input;
  var s = String(input);
  s = cleanEscapeGarbage(s);
  s = s.replace(/\uFFFD/g, "");
  s = s.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹])([0-9٠-٩]+)/g, function(_m, sup, digits) {
    var SUP_OF = {
      "0": "\u2070",
      "1": "\xB9",
      "2": "\xB2",
      "3": "\xB3",
      "4": "\u2074",
      "5": "\u2075",
      "6": "\u2076",
      "7": "\u2077",
      "8": "\u2078",
      "9": "\u2079",
      "\u0660": "\u2070",
      "\u0661": "\xB9",
      "\u0662": "\xB2",
      "\u0663": "\xB3",
      "\u0664": "\u2074",
      "\u0665": "\u2075",
      "\u0666": "\u2076",
      "\u0667": "\u2077",
      "\u0668": "\u2078",
      "\u0669": "\u2079"
    };
    var out = sup;
    for (var i = 0; i < digits.length; i++) out += SUP_OF[digits[i]] || digits[i];
    return out;
  });
  s = s.replace(/\f(?=[a-zA-Z])/g, "\\f");
  s = s.replace(/\f/g, "");
  s = s.replace(/\t(?=(?:imes|ext|heta|herefore|hereis|binom))([a-z]*)/g, "\\t$1");
  s = s.replace(/[\u0008](?=(?:eta|oxed|inom|ig))/g, "\\b");
  s = s.replace(/\r(?=(?:ho|ight|angle|m))/g, "\\r");
  s = s.replace(/\r/g, "\n");
  s = s.replace(/(^|[^\\a-zA-Z])rac(?=[\s{(])/g, "$1\\frac");
  for (var p = 0; p < 2; p++) {
    s = s.replace(/\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\^\s*\{([^{}]*)\}/g, "\\frac{$1}{$2}");
    s = s.replace(/\\(?:d|t)?frac\s*\(([^()]*)\)\s*\^\s*\{([^{}]*)\}/g, "\\frac{$1}{$2}");
  }
  var SUP_ATOM = "(\\{(?:[^{}]|\\{[^{}]*\\})*\\}|[A-Za-z0-9\\u0660-\\u0669\\u06F0-\\u06F9]+)";
  for (var q = 0; q < 3; q++) {
    var chainRe = new RegExp("\\^\\s*" + SUP_ATOM + "\\s*\\^\\s*" + SUP_ATOM, "g");
    s = s.replace(chainRe, function(_m, a, b) {
      return "^{" + a + "^{" + b + "}}";
    });
  }
  return s;
}
export function repairModelJson(raw) {
  var s = String(raw);
  if (s.indexOf("\\") === -1) return s;
  var out = "";
  var i = 0;
  var n = s.length;
  while (i < n) {
    var c = s.charAt(i);
    if (c !== "\\") {
      out += c;
      i += 1;
      continue;
    }
    var next = s.charAt(i + 1);
    if (next === void 0 || next === "") {
      out += "\\\\";
      i += 1;
      continue;
    }
    if (next === "\\") {
      out += "\\\\";
      i += 2;
      continue;
    }
    if (next === "u" && /^[0-9a-fA-F]{4}/.test(s.slice(i + 2))) {
      out += s.slice(i, i + 6);
      i += 6;
      continue;
    }
    var rest = s.slice(i + 2);
    var isLatexCollide = next === "f" && /^rac/.test(rest) || next === "t" && /^(?:imes|ext|heta|herefore|hereis|binom)/.test(rest) || next === "b" && /^(?:eta|oxed|inom)/.test(rest) || next === "r" && /^(?:ho|ight|angle|m)/.test(rest) || next === "n" && /^(?:eq|abla|otin|quad|parallel)/.test(rest);
    if (isLatexCollide) {
      out += "\\\\" + next;
      i += 2;
      continue;
    }
    if (/^["\\/bfnrt]/.test(next)) {
      out += "\\" + next;
      i += 2;
      continue;
    }
    if (/^[{}[\]$%&_^]/.test(next)) {
      out += "\\\\" + next;
      i += 2;
      continue;
    }
    out += "\\\\" + next;
    i += 2;
    continue;
  }
  return out;
}
export function normalizeLooseRoots(input) {
  if (!input) return input;
  var s = String(input);
  s = s.replace(/\\sqrt/g, "SRQ").replace(/\\cbrt/g, "CBQ");
  s = s.replace(/\bcbrt\s*\(([^()]{1,60})\)/gi, "\\sqrt[3]{$1}");
  s = s.replace(/\bsqrt\s*\(([^()]{1,60})\)/gi, "\\sqrt{$1}");
  s = s.replace(/√\s*\(([^()]{1,60})\)/g, "\\sqrt{$1}");
  s = s.replace(/√\s*([0-9٠-٩A-Za-z][0-9٠-٩A-Za-z.]*)/g, "\\sqrt{$1}");
  s = s.replace(/∛\s*\(([^()]{1,60})\)/g, "\\sqrt[3]{$1}");
  s = s.replace(/∛\s*([0-9٠-٩A-Za-z][0-9٠-٩A-Za-z.]*)/g, "\\sqrt[3]{$1}");
  s = s.replace(/\u0001SRQ/g, "\\sqrt").replace(/\u0001CBQ/g, "\\cbrt");
  return s;
}
