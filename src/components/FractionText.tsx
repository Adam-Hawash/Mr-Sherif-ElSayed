"use client";
import * as React from "react";
import { repairCorruptMath, normalizeLooseRoots } from "@/lib/math-text";
function extractMarkerUrl(marker) {
  var m = marker.match(/\/api\/files\/[a-z0-9]+/i);
  if (m) return m[0];
  var m2 = marker.match(/(https?:\/\/[^\s\]]+)/i);
  if (m2) return m2[1];
  var m3 = marker.match(/[\w\-.]+\.(?:png|jpe?g|webp|gif)/i);
  if (m3) return "/api/uploads/" + m3[0];
  return "";
}
function splitImageMarkers(src) {
  var parts = [];
  var re = /\[📷[^\]]*\]?/g;
  var last = 0;
  var m;
  while ((m = re.exec(src)) !== null) {
    if (m.index > last) parts.push({ txt: src.slice(last, m.index) });
    var url = extractMarkerUrl(m[0]);
    if (url) parts.push({ img: url });
    else parts.push({ txt: m[0] });
    last = m.index + m[0].length;
  }
  if (last < src.length) parts.push({ txt: src.slice(last) });
  if (parts.length === 0) parts.push({ txt: src });
  return parts;
}
function MarkerImage({ url }) {
  var [failed, setFailed] = React.useState(false);
  if (failed) {
    return null;
  }
  return <a href={url} target="_blank" rel="noopener noreferrer" title="فتح الصورة بحجم كامل" className="inline-block align-middle mx-1">
      {
    /* eslint-disable-next-line @next/next/no-img-element */
  }
      <img
    src={url}
    alt="صورة مرفقة"
    loading="lazy"
    className="inline-block max-w-[260px] max-h-[200px] w-auto h-auto rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow"
    onError={function() {
      setFailed(true);
    }}
  />
    </a>;
}
var OLD_STACKED_RE = /(\d+(?:\.\d+)?)\s*\n\s*─+\s*\n\s*(\d+(?:\.\d+)?)/g;
function convertSlashFractions(src) {
  var re = /(\d{1,4})\s*\/\s*(\d{1,4})/g;
  var out = "";
  var last = 0;
  var m;
  while ((m = re.exec(src)) !== null) {
    var before = m.index > 0 ? src[m.index - 1] : "";
    var afterIdx = m.index + m[0].length;
    var after = afterIdx < src.length ? src[afterIdx] : "";
    if (/[\d\/.:]/.test(before) || /[\d\/]/.test(after)) continue;
    out += src.slice(last, m.index) + "\\frac{" + m[1] + "}{" + m[2] + "}";
    last = afterIdx;
  }
  out += src.slice(last);
  return out;
}
var MATH_FUNCS = /^(?:sin|cos|tan|cot|sec|csc|log|ln|lg|lim|exp|max|min|gcd|lcm|HCF|LCM|Mod|mod)$/i;
function isMathSymbol(c) {
  if (c === void 0 || c === "") return false;
  if (/[0-9]/.test(c)) return true;
  if (/[\u0660-\u0669\u06F0-\u06F9]/.test(c)) return true;
  if (`+-*/=()[]{}^_.|~<>?!,:;'"`.indexOf(c) > -1) return true;
  if ("\xD7\xF7\xB7\xB1\u221A\u03C0\xB0\u221E\u2220\u2206\u03B8\u2264\u2265\u2260\u2248\u2208\u2209\u2282\u2286\u222A\u2229\u2192\u2190\u2194\u2191\u2193".indexOf(c) > -1) return true;
  if ("\u2070\xB9\xB2\xB3\u2074\u2075\u2076\u2077\u2078\u2079\u207B\u207F\u2071\xBD\u2153\xBC\xBE".indexOf(c) > -1) return true;
  return false;
}
function isLatinLetter(c) {
  return /[a-zA-Z]/.test(c);
}
function isArabicChar(c) {
  return /[\u0600-\u06FF\u0750-\u077F]/.test(c);
}
function readGroupAt(src, idx) {
  if (src[idx] !== "{") return -1;
  var depth = 0;
  for (var j = idx; j < src.length; j++) {
    var ch = src[j];
    if (ch === "\\") {
      j++;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return j + 1;
    }
  }
  return src.length;
}
function readParenAt(src, idx) {
  if (src[idx] !== "(") return -1;
  var depth = 0;
  for (var j = idx; j < src.length; j++) {
    var ch = src[j];
    if (ch === "\\") {
      j++;
      continue;
    }
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth === 0) return j + 1;
    }
  }
  return src.length;
}
function readArgAt(src, idx) {
  if (idx >= src.length) return -1;
  if (src[idx] === "{") return readGroupAt(src, idx);
  if (src[idx] === "(") return readParenAt(src, idx);
  var m = /^[\d\u0660-\u0669\u06F0-\u06F9]+(?:\.[\d\u0660-\u0669\u06F0-\u06F9]+)?/.exec(src.slice(idx));
  if (m) return idx + m[0].length;
  if (src[idx] === "-" || src[idx] === "+") {
    var m2 = /^[\d\u0660-\u0669\u06F0-\u06F9]+(?:\.[\d\u0660-\u0669\u06F0-\u06F9]+)?/.exec(src.slice(idx + 1));
    if (m2) return idx + 1 + m2[0].length;
    return idx + 1;
  }
  return idx + 1;
}
function readCommandAt(src, idx) {
  var m = /^[a-zA-Z]+/.exec(src.slice(idx + 1));
  if (!m) {
    return idx + 2 <= src.length ? idx + 2 : src.length;
  }
  var i = idx + 1 + m[0].length;
  if (m[0] === "sqrt" && src[i] === "[") {
    var close = src.indexOf("]", i + 1);
    if (close > -1) i = close + 1;
  }
  var guard = 0;
  while (src[i] === "{" && guard < 4) {
    var end = readGroupAt(src, i);
    if (end <= i) break;
    i = end;
    guard++;
  }
  return i;
}
function absorbMathTail(src, i) {
  var n = src.length;
  while (i < n) {
    var j = i;
    while (j < n && src[j] === " ") j++;
    if (j >= n) return i;
    var c = src[j];
    if (c === "\n" || c === "$") return i;
    if (isArabicChar(c) && !/[\u0660-\u0669\u06F0-\u06F9]/.test(c)) return i;
    if (c === "\\") {
      var isCmd = /^[a-zA-Z]+/.test(src.slice(j + 1));
      if (!isCmd) {
        i = j + 2;
        continue;
      }
      i = readCommandAt(src, j);
      continue;
    }
    if (isMathSymbol(c)) {
      i = j + 1;
      continue;
    }
    if (isLatinLetter(c)) {
      var wm = /^[a-zA-Z]+/.exec(src.slice(j));
      var word = wm ? wm[0] : c;
      if (MATH_FUNCS.test(word)) {
        i = j + word.length;
        continue;
      }
      if (word.length <= 2) {
        i = j + word.length;
        continue;
      }
      return i;
    }
    return i;
  }
  return i;
}
function isMathishContent(s) {
  var stripped = s.replace(/\\[a-zA-Z]+/g, " ");
  if (/[\u0600-\u06FF\u0750-\u077F]/.test(stripped)) return false;
  if (/[a-zA-Z]{3,}/.test(stripped)) return false;
  return true;
}
function matchParenBack(src, idx) {
  var depth = 0;
  for (var k = idx; k >= 0; k--) {
    if (src[k] === ")") depth++;
    else if (src[k] === "(") {
      depth--;
      if (depth === 0) return k;
    }
  }
  return -1;
}
var SUP_MAP = {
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
  "+": "\u207A",
  "-": "\u207B",
  "n": "\u207F",
  "i": "\u2071",
  "(": "",
  ")": ""
};
function toSuperscript(s) {
  var out = "";
  for (var k = 0; k < s.length; k++) {
    var ch = SUP_MAP[s[k]];
    if (ch === void 0) return null;
    out += ch;
  }
  return out;
}
function trimTrailingOps(v) {
  var m = /[+\-*/=×÷·±<>≤≥≠≈\^_]+[\s]*$/.exec(v);
  if (m && m.index > 0) return { v: v.slice(0, m.index), cut: v.slice(m.index) };
  return { v, cut: "" };
}
function segmentMath(src) {
  var segs = [];
  var textBuf = "";
  var i = 0;
  var n = src.length;
  var flushText = function() {
    if (textBuf) {
      segs.push({ t: "text", v: textBuf });
      textBuf = "";
    }
  };
  while (i < n) {
    var c = src[i];
    if (c === "$" && src[i + 1] === "$") {
      var close2 = src.indexOf("$$", i + 2);
      if (close2 > -1) {
        flushText();
        segs.push({ t: "math", v: src.slice(i + 2, close2) });
        i = close2 + 2;
        continue;
      }
    }
    if (c === "$") {
      var lineEnd = src.indexOf("\n", i + 1);
      var close1 = src.indexOf("$", i + 1);
      if (close1 > -1 && (lineEnd === -1 || close1 < lineEnd) && close1 > i + 1) {
        flushText();
        segs.push({ t: "math", v: src.slice(i + 1, close1) });
        i = close1 + 1;
        continue;
      }
    }
    if (c === "\\" && (src[i + 1] === "(" || src[i + 1] === "[")) {
      var closer = src[i + 1] === "(" ? "\\)" : "\\]";
      var closeIdx = src.indexOf(closer, i + 2);
      if (closeIdx > -1) {
        flushText();
        segs.push({ t: "math", v: src.slice(i + 2, closeIdx) });
        i = closeIdx + 2;
        continue;
      }
    }
    if (c === "\\" && /^[a-zA-Z]/.test(src.slice(i + 1))) {
      var endCmd = readCommandAt(src, i);
      var endRun = absorbMathTail(src, endCmd);
      var runStart = i;
      if (src[runStart - 1] === "(") {
        var op = runStart - 1;
        var d2 = 0;
        var ok2 = -1;
        for (var k2 = op; k2 < endRun && k2 < n; k2++) {
          if (src[k2] === "(") d2++;
          else if (src[k2] === ")") {
            d2--;
            if (d2 === 0) {
              ok2 = k2;
              break;
            }
          }
        }
        if (ok2 >= runStart && ok2 < endRun && isMathishContent(src.slice(op + 1, ok2))) {
          var stolen = i - op;
          if (stolen > 0 && textBuf.length >= stolen) {
            textBuf = textBuf.slice(0, textBuf.length - stolen);
          }
          runStart = op;
        }
      }
      var cmdV = src.slice(runStart, endRun);
      var cmdT = trimTrailingOps(cmdV);
      flushText();
      if (cmdT.cut) {
        segs.push({ t: "math", v: cmdT.v });
        textBuf = cmdT.cut;
        flushText();
      } else {
        segs.push({ t: "math", v: cmdV });
      }
      i = endRun;
      continue;
    }
    if (c === "^" || c === "_") {
      var start = i;
      var prev = i - 1;
      if (prev >= 0 && src[prev] === "}") {
        var depth = 0;
        var k = prev;
        while (k >= 0) {
          if (src[k] === "}") depth++;
          else if (src[k] === "{") {
            depth--;
            if (depth === 0) break;
          }
          k--;
        }
        if (k >= 0) start = k;
      } else if (prev >= 0 && src[prev] === ")") {
        var depth2 = 0;
        var k2 = prev;
        while (k2 >= 0) {
          if (src[k2] === ")") depth2++;
          else if (src[k2] === "(") {
            depth2--;
            if (depth2 === 0) break;
          }
          k2--;
        }
        if (k2 >= 0) start = k2;
      } else if (prev >= 0 && /[0-9.]/.test(src[prev])) {
        var km = /(?:[0-9]+(?:\.[0-9]+)?)$/.exec(src.slice(0, i));
        if (km) start = i - km[0].length;
      } else if (prev >= 0 && (isLatinLetter(src[prev]) || "\xD7\xF7\xB7\xB1\u221A\u03C0\xB0\u221E".indexOf(src[prev]) > -1)) {
        start = prev;
      }
      var argStart = i + 1;
      while (argStart < n && src[argStart] === " ") argStart++;
      var argEnd = argStart < n ? readArgAt(src, argStart) : -1;
      var prevIsBase = start < i;
      if (argEnd > argStart && !prevIsBase) {
        var argSrc = src.slice(argStart, argEnd);
        var prevCh = i > 0 ? src[i - 1] : "";
        var isArabicBase = !!prevCh && (isArabicChar(prevCh) || /[\u0660-\u0669\u06F0-\u06F9]/.test(prevCh));
        if (!isArabicBase) {
          var back = i - 1;
          while (back >= 0 && src[back] === " ") back--;
          var bch = back >= 0 ? src[back] : "";
          if (bch && (isArabicChar(bch) || /[\u0660-\u0669\u06F0-\u06F9]/.test(bch) || /[0-9]/.test(bch) || isLatinLetter(bch))) {
            prevCh = bch;
            var popLen = i - back;
            var popped = textBuf.slice(textBuf.length - popLen);
            textBuf = textBuf.slice(0, textBuf.length - popLen);
            flushText();
            segs.push({ t: "math", v: prevCh + c + "{" + argSrc + "}" });
            textBuf = popped.replace(/[^ ]/g, "");
            i = argEnd;
            continue;
          }
        }
        if (isArabicBase) {
          var runStartA = i - 1;
          var popLenA = 1;
          if (i >= 2 && src[i - 2] === "(" && textBuf.charAt(textBuf.length - 2) === "(") {
            runStartA = i - 2;
            popLenA = 2;
          }
          var runEndA = absorbMathTail(src, argEnd);
          textBuf = textBuf.slice(0, textBuf.length - popLenA);
          flushText();
          var mvA = src.slice(runStartA, runEndA);
          var tA = trimTrailingOps(mvA);
          if (tA.cut) {
            segs.push({ t: "math", v: tA.v });
            textBuf = tA.cut;
            flushText();
          } else {
            segs.push({ t: "math", v: mvA });
          }
          i = runEndA;
          continue;
        }
        if (argSrc[0] !== "(" && argSrc[0] !== "{") {
          var sup = toSuperscript(argSrc);
          textBuf += sup !== null ? sup : argSrc;
          i = argEnd;
          continue;
        }
        flushText();
        var bracedInner = argSrc[0] === "{" || argSrc[0] === "(" ? argSrc.slice(1, -1) : argSrc;
        segs.push({ t: "math", v: c + "{" + bracedInner + "}" });
        i = argEnd;
        continue;
      }
      if (argEnd > i && prevIsBase) {
        var runEnd = absorbMathTail(src, argEnd);
        if (src[start - 1] === "(") {
          var op3 = start - 1;
          var d3 = 0;
          var ok3 = -1;
          for (var k3 = op3; k3 < runEnd && k3 < n; k3++) {
            if (src[k3] === "(") d3++;
            else if (src[k3] === ")") {
              d3--;
              if (d3 === 0) {
                ok3 = k3;
                break;
              }
            }
          }
          if (ok3 >= argEnd && ok3 < runEnd && isMathishContent(src.slice(op3 + 1, ok3))) {
            start = op3;
          }
        }
        var alreadyInBuf = i - start;
        if (alreadyInBuf > 0 && textBuf.length >= alreadyInBuf) {
          textBuf = textBuf.slice(0, textBuf.length - alreadyInBuf);
        }
        flushText();
        var mv = src.slice(start, runEnd);
        var trimmed = trimTrailingOps(mv);
        if (trimmed.cut) {
          segs.push({ t: "math", v: trimmed.v });
          textBuf = trimmed.cut;
          flushText();
        } else {
          segs.push({ t: "math", v: mv });
        }
        i = runEnd;
        continue;
      }
      if (argStart >= n || argEnd <= argStart) {
        i += 1;
        continue;
      }
    }
    textBuf += c;
    i += 1;
  }
  flushText();
  return segs;
}
function readGroupContent(src, idx) {
  if (idx >= src.length) return ["", idx];
  var opener = src[idx];
  if (opener !== "{" && opener !== "(") {
    var mNum = /^[+\-]?[\d\u0660-\u0669\u06F0-\u06F9]+(?:\.[\d\u0660-\u0669\u06F0-\u06F9]+)?/.exec(src.slice(idx));
    if (mNum) return [mNum[0], idx + mNum[0].length];
    var mLet = /^[a-zA-Z]+/.exec(src.slice(idx));
    if (mLet) return [mLet[0], idx + mLet[0].length];
    return [src[idx], idx + 1];
  }
  var closer = opener === "{" ? "}" : ")";
  var depth = 0;
  for (var j = idx; j < src.length; j++) {
    var ch = src[j];
    if (ch === "\\") {
      j++;
      continue;
    }
    if (ch === opener) depth++;
    else if (ch === closer) {
      depth--;
      if (depth === 0) return [src.slice(idx + 1, j), j + 1];
    }
  }
  return [src.slice(idx + 1), src.length];
}
var CMD_MAP = {
  times: "\xD7",
  cdot: "\xB7",
  div: "\xF7",
  pm: "\xB1",
  mp: "\u2213",
  pi: "\u03C0",
  theta: "\u03B8",
  alpha: "\u03B1",
  beta: "\u03B2",
  gamma: "\u03B3",
  delta: "\u0394",
  omega: "\u03C9",
  le: "\u2264",
  leq: "\u2264",
  ge: "\u2265",
  geq: "\u2265",
  ne: "\u2260",
  neq: "\u2260",
  equiv: "\u2261",
  approx: "\u2248",
  sim: "~",
  propto: "\u221D",
  infty: "\u221E",
  degree: "\xB0",
  circ: "\xB0",
  angle: "\u2220",
  triangle: "\u25B3",
  perp: "\u27C2",
  parallel: "\u2225",
  in: "\u2208",
  notin: "\u2209",
  subset: "\u2282",
  subseteq: "\u2286",
  cup: "\u222A",
  cap: "\u2229",
  to: "\u2192",
  rightarrow: "\u2192",
  Rightarrow: "\u21D2",
  leftarrow: "\u2190",
  leftrightarrow: "\u2194",
  ldots: "\u2026",
  dots: "\u2026",
  cdots: "\u22EF",
  prime: "\u2032",
  quad: "\u2003",
  qquad: "\u2003\u2003",
  ",": "\u2009",
  ";": "\u2009",
  "!": "",
  "%": "%",
  ampersand: "&",
  dollar: "$",
  underscore: "_",
  brace: "{}"
};
function nextKey(ctx) {
  ctx.k += 1;
  return "m" + ctx.k;
}
function renderMathTokens(src, ctx) {
  var out = [];
  var i = 0;
  var n = src.length;
  while (i < n) {
    var c = src[i];
    if (c === "\\") {
      var m = /^[a-zA-Z]+/.exec(src.slice(i + 1));
      if (!m) {
        if (i + 1 < n && src[i + 1] !== "") out.push(<React.Fragment key={nextKey(ctx)}>{src[i + 1]}</React.Fragment>);
        i += 2;
        continue;
      }
      var cmd = m[0];
      i += 1 + cmd.length;
      if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac") {
        var numRes = readGroupContent(src, i);
        var denRes = readGroupContent(src, numRes[1]);
        i = denRes[1];
        out.push(
          <span key={nextKey(ctx)} className="mfrac" dir="ltr">
            <span className="mnum">{renderMathTokens(numRes[0], ctx)}</span>
            <span className="mden">{renderMathTokens(denRes[0], ctx)}</span>
          </span>
        );
        continue;
      }
      if (cmd === "sqrt") {
        var rootIdx = "";
        if (src[i] === "[") {
          var closeB = src.indexOf("]", i + 1);
          if (closeB > -1) {
            rootIdx = src.slice(i + 1, closeB);
            i = closeB + 1;
          }
        }
        var bodyRes = readGroupContent(src, i);
        i = bodyRes[1];
        out.push(
          <span key={nextKey(ctx)} className="msqrt" dir="ltr">
            <span className="mradical" aria-hidden="true">
              <svg className="mradsvg" viewBox="0 0 12 100" preserveAspectRatio="none" focusable="false" aria-hidden="true">
                <path d="M1 56 L3.4 87 L11.6 1.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
            </span>
            {rootIdx ? <span className="mrootidx">{renderMathTokens(rootIdx, ctx)}</span> : null}
            <span className="mradicand">{renderMathTokens(bodyRes[0], ctx)}</span>
          </span>
        );
        continue;
      }
      if (cmd === "text" || cmd === "mathrm" || cmd === "operatorname") {
        var txtRes = readGroupContent(src, i);
        i = txtRes[1];
        out.push(<React.Fragment key={nextKey(ctx)}>{txtRes[0]}</React.Fragment>);
        continue;
      }
      if (cmd === "left" || cmd === "right" || cmd === "displaystyle" || cmd === "limits") {
        continue;
      }
      if (cmd === "overline" || cmd === "bar") {
        var obRes = readGroupContent(src, i);
        i = obRes[1];
        out.push(
          <span key={nextKey(ctx)} className="moverline" dir="ltr">{renderMathTokens(obRes[0], ctx)}</span>
        );
        continue;
      }
      if (CMD_MAP[cmd] !== void 0) {
        var sym = CMD_MAP[cmd];
        if (sym !== "") out.push(<React.Fragment key={nextKey(ctx)}>{sym}</React.Fragment>);
        continue;
      }
      out.push(<React.Fragment key={nextKey(ctx)}>{cmd}</React.Fragment>);
      continue;
    }
    if (c === "^" || c === "_") {
      var argRes = readGroupContent(src, i + 1);
      if (argRes[1] === i + 1) {
        out.push(<React.Fragment key={nextKey(ctx)}>{c}</React.Fragment>);
        i += 1;
        continue;
      }
      i = argRes[1];
      var script = c === "^" ? <sup className="msup">{renderMathTokens(argRes[0], ctx)}</sup> : <sub className="msub">{renderMathTokens(argRes[0], ctx)}</sub>;
      if (out.length > 0) {
        var base = out.pop();
        out.push(
          <span key={nextKey(ctx)} className="matom" dir="ltr">{base}{script}</span>
        );
      } else {
        out.push(<span key={nextKey(ctx)} className="matom" dir="ltr">{script}</span>);
      }
      continue;
    }
    if (c === "{" || c === "}") {
      i += 1;
      continue;
    }
    out.push(<React.Fragment key={nextKey(ctx)}>{c}</React.Fragment>);
    i += 1;
  }
  return out;
}
function MathSpan({ tex }) {
  var ctx = { k: 0 };
  var nodes = renderMathTokens(tex, ctx);
  return <span
    dir="ltr"
    className="mathx inline-block align-middle mx-0.5"
    style={{ unicodeBidi: "isolate" }}
  >
      {nodes}
    </span>;
}
export function FractionText({ text, className }) {
  if (!text) return null;
  var raw = String(text);
  raw = repairCorruptMath(raw);
  raw = normalizeLooseRoots(raw);
  var segments = splitImageMarkers(raw);
  return <span className={"whitespace-pre-wrap " + (className || "")}>
      {segments.map(function(seg, si) {
    if (seg.img) return <MarkerImage key={"i" + si} url={seg.img} />;
    var segRaw = seg.txt || "";
    segRaw = segRaw.replace(OLD_STACKED_RE, "\\frac{$1}{$2}");
    segRaw = convertSlashFractions(segRaw);
    var segs = segmentMath(segRaw);
    return <React.Fragment key={"t" + si}>
            {segs.map(function(s2, mi) {
      if (s2.t === "math") return <MathSpan key={mi} tex={s2.v} />;
      return <React.Fragment key={mi}>{s2.v}</React.Fragment>;
    })}
          </React.Fragment>;
  })}
    </span>;
}
export function hasMathMarkup(s) {
  if (!s) return false;
  return /[\\^_$─]|@IMG\d+@/.test(String(s));
}
export default FractionText;
