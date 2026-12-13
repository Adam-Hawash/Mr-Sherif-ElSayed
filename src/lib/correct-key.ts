export function normalizeKeyText(s) {
  var t = String(s == null ? "" : s);
  try {
    t = t.normalize("NFKC");
  } catch (eN) {
  }
  t = t.toLowerCase();
  t = t.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "");
  t = t.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "");
  t = t.replace(/[٠-٩]/g, function(d) {
    return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d));
  });
  t = t.replace(/[۰-۹]/g, function(d) {
    return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d));
  });
  t = t.replace(/[أإآٱ]/g, "\u0627").replace(/ى/g, "\u064A").replace(/ة/g, "\u0647").replace(/ؤ/g, "\u0648").replace(/ئ/g, "\u064A");
  t = t.replace(/[×·✕✖]/g, "*").replace(/÷/g, "/").replace(/[−–—―]/g, "-").replace(/٫/g, ".");
  t = t.replace(/\s+/g, "");
  t = t.replace(/[.,؛،;:!?]+$/g, "");
  return t;
}
export function normalizeCorrectKey(q, opts) {
  var correctIdx = -1;
  if (!q) return correctIdx;
  var options = Array.isArray(opts) ? opts : [];
  if (typeof q.correct === "number") correctIdx = q.correct;
  else if (typeof q.correct === "string") {
    var cTrim = q.correct.trim();
    if (/^[0-9]+$/.test(cTrim)) {
      var n = parseInt(cTrim, 10);
      if (n >= 0 && n < options.length) correctIdx = n;
      else if (options.length > 0) {
        var cn = normalizeKeyText(q.correct);
        for (var ni = 0; ni < options.length; ni++) {
          if (normalizeKeyText(options[ni]) === cn) {
            correctIdx = ni;
            break;
          }
        }
      }
    } else if (/^[A-Za-z]$/.test(cTrim)) correctIdx = cTrim.toUpperCase().charCodeAt(0) - 65;
    else if (options.length > 0) {
      var cn2 = normalizeKeyText(q.correct);
      for (var oi = 0; oi < options.length; oi++) {
        if (normalizeKeyText(options[oi]) === cn2) {
          correctIdx = oi;
          break;
        }
      }
    }
  }
  return correctIdx;
}
