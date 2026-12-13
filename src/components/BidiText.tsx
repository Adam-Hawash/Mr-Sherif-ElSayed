"use client";
import * as React from "react";
import FractionText, { hasMathMarkup } from "@/components/FractionText";
function segmentBidi(text) {
  var segs = [];
  var buf = "";
  var bufLtr = false;
  var flush = function() {
    if (buf !== "") segs.push({ ltr: bufLtr, t: buf });
    buf = "";
    bufLtr = false;
  };
  for (var i = 0; i < text.length; i++) {
    var ch = text[i];
    if (ch === "\n") {
      flush();
      segs.push({ ltr: false, t: "\n" });
      continue;
    }
    var isAlnum = /[A-Za-z0-9]/.test(ch);
    var isArabic = /[\u0600-\u06FF]/.test(ch);
    if (isArabic) {
      if (bufLtr) flush();
      buf += ch;
      continue;
    }
    if (isAlnum) {
      if (!bufLtr) {
        flush();
        bufLtr = true;
      }
      buf += ch;
      continue;
    }
    buf += ch;
  }
  flush();
  return segs;
}
export function BidiText({ text, className, style }) {
  var raw = String(text || "");
  if (!raw) return null;
  var segs = segmentBidi(raw);
  return <span dir="rtl" style={Object.assign({ textAlign: "right" }, style || {})} className={className}>
      {segs.map(function(s, i) {
    var rendered = hasMathMarkup(s.t) ? <FractionText text={s.t} /> : s.t;
    if (s.ltr) {
      return <bdi key={i} dir="ltr" style={{ unicodeBidi: "isolate" }}>
              {rendered}
            </bdi>;
    }
    return <React.Fragment key={i}>{rendered}</React.Fragment>;
  })}
    </span>;
}
export default BidiText;
