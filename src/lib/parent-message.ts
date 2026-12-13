export const WA_TEACHER_NAME = "Mr. Sherif ElSayed";
export function normalizeWaPhone(raw) {
  let d = String(raw || "").replace(/[\s+\-()\u200e\u200f]/g, "");
  d = d.replace(/[٠-٩]/g, (x) => String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(x)));
  if (/^0\d{10}$/.test(d)) return "20" + d.slice(1);
  if (/^20\d{10}$/.test(d)) return d;
  if (/^\d{11,15}$/.test(d)) return d;
  return "";
}
export const DEFAULT_PARENT_TEMPLATE = [
  "\u0623\u0647\u0644\u0627\u064B \u062D\u0636\u0631\u062A\u0643\u0645 \u{1F339}",
  "\u0627\u0644\u0637\u0627\u0644\u0628/\u0629: {student}",
  "\u0625\u062D\u0646\u0627 \u0645\u0646 \u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F \u0628\u0646\u062A\u0627\u0628\u0639 \u0645\u0639\u0627\u0643\u0645 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629\u060C \u0648\u062F\u064A \u0622\u062E\u0631 \u062D\u0627\u0644\u0629 \u0644\u0644\u0645\u0633\u062A\u0648\u0649:",
  "",
  "\u{1F4D8} \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A:",
  "{exams}",
  "",
  "\u{1F4DD} \u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A:",
  "{homework}",
  "",
  "\u{1F3A5} \u0646\u0633\u0628\u0629 \u0645\u0634\u0627\u0647\u062F\u0629 \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A: {videos}",
  "",
  "{assessment}",
  "",
  "\u0648\u0644\u0648 \u062D\u0627\u0628\u0628 \u062A\u0634\u0648\u0641 \u062A\u0641\u0627\u0635\u064A\u0644 \u0625\u062C\u0627\u0628\u0627\u062A \u0627\u0628\u0646\u0643 \u0648\u0646\u0633\u0628\u0629 \u0645\u0634\u0627\u0647\u062F\u062A\u0647 \u0644\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629\u060C \u0627\u062F\u062E\u0644 \u0639\u0644\u0649 \u062D\u0633\u0627\u0628 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629.",
  WA_TEACHER_NAME
].join("\n");
export function fillParentTemplate(tpl, data) {
  return String(tpl || "").split("{student}").join(data.student).split("{exams}").join(data.exams).split("{homework}").join(data.homework).split("{videos}").join(data.videos).split("{assessment}").join(data.assessment);
}
function pct(score, max) {
  const s = Number(score) || 0;
  const m = Number(max) || 0;
  if (m <= 0) return 0;
  return Math.round(s / m * 100);
}
export function buildParentMsgData(studentName, report) {
  const allExams = Array.isArray(report && report.allExams) ? report.allExams : [];
  const hw = Array.isArray(report && report.homework) ? report.homework : [];
  const hwTotal = Number(report && report.homeworkTotal) || hw.length;
  const avgVideoPercent = Number(report && report.summary && report.summary.avgPercent) || 0;
  var examLines = [];
  if (allExams.length) {
    allExams.forEach(function(e) {
      if (e && e.score !== null && e.score !== void 0) {
        examLines.push("\u2022 \u062F\u062E\u0644 \u0627\u0645\u062A\u062D\u0627\u0646 " + String(e.title || "\u0627\u0645\u062A\u062D\u0627\u0646") + " \u0648\u062D\u0635\u0644 \u0639\u0644\u0649 " + (Number(e.score) || 0) + " \u0645\u0646 " + (Number(e.maxScore) || 0) + " \u2705");
      } else {
        examLines.push("\u2022 \u0627\u0645\u062A\u062D\u0627\u0646 " + String(e && e.title || "\u0627\u0645\u062A\u062D\u0627\u0646") + ": \u0644\u0633\u0647 \u0645\u0627 \u062F\u062E\u0644\u0647\u0648\u0634 \u2014 \u0644\u0627\u0632\u0645 \u064A\u062F\u062E\u0644\u0647 \u0641\u064A \u0623\u0642\u0631\u0628 \u0648\u0642\u062A \u26A0\uFE0F");
      }
    });
  } else {
    examLines.push("\u2022 \u0644\u0627 \u064A\u0648\u062C\u062F");
  }
  var homework;
  if (hw.length) {
    var lines = hw.map(function(h) {
      return "\u2022 " + String(h && h.title || "\u0648\u0627\u062C\u0628") + ": " + (Number(h && h.score) || 0) + " \u0645\u0646 " + (Number(h && h.maxScore) || 0);
    });
    var avgHwPct = Math.round(hw.reduce(function(s, h) {
      return s + pct(h && h.score, h && h.maxScore);
    }, 0) / hw.length);
    var delivered = "\u0633\u0644\u0645 " + hw.length + " \u0648\u0627\u062C\u0628" + (hwTotal > hw.length ? " \u0645\u0646 " + hwTotal : "");
    lines.push("\u2022 " + delivered + " \u2014 \u0645\u062A\u0648\u0633\u0637 \u062F\u0631\u062C\u0627\u062A\u0647 \u0641\u064A \u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A " + avgHwPct + "%");
    if (hwTotal > hw.length) {
      var missing = hwTotal - hw.length;
      var hwWord = missing === 1 ? "\u0648\u0627\u062C\u0628" : missing === 2 ? "\u0648\u0627\u062C\u0628\u064A\u0646" : "\u0648\u0627\u062C\u0628\u0627\u062A";
      lines.push("\u2022 \u0641\u064A\u0647 " + missing + " " + hwWord + " \u0644\u0633\u0647 \u0645\u0627 \u0633\u0644\u0645\u0647\u0648\u0634 \u2014 \u0644\u0627\u0632\u0645 \u064A\u0633\u0644\u0651\u0645 \u0641\u064A \u0623\u0642\u0631\u0628 \u0648\u0642\u062A");
    }
    homework = lines.join("\n");
  } else {
    homework = "\u2022 \u0644\u0633\u0647 \u0645\u0627 \u0633\u0644\u0645\u0634 \u0623\u064A \u0648\u0627\u062C\u0628 \u2014 \u0644\u0627\u0632\u0645 \u064A\u0633\u0644\u0651\u0645 \u0641\u064A \u0623\u0642\u0631\u0628 \u0648\u0642\u062A";
  }
  var videos = avgVideoPercent + "%";
  if (avgVideoPercent < 50) videos += " \u2014 \u0645\u062D\u062A\u0627\u062C \u064A\u0643\u0645\u0644 \u0628\u0627\u0642\u064A \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A";
  else videos += " \u2014 \u0628\u0631\u0627\u0641\u0648 \u0639\u0644\u064A\u0647\u060C \u0627\u0633\u062A\u0645\u0631";
  var pool = [];
  allExams.forEach(function(e) {
    if (e && e.score !== null && e.score !== void 0) pool.push(pct(e.score, e.maxScore));
  });
  hw.forEach(function(h) {
    pool.push(pct(h && h.score, h && h.maxScore));
  });
  var assessment;
  if (!pool.length) {
    assessment = "\u0627\u0644\u062A\u0642\u064A\u064A\u0645 \u0627\u0644\u0639\u0627\u0645: \u0644\u0633\u0647 \u0645\u0641\u064A\u0634 \u062F\u0631\u062C\u0627\u062A \u0643\u0641\u0627\u064A\u0629 \u0644\u0644\u062A\u0642\u064A\u064A\u0645 \u2014 \u0644\u0627\u0632\u0645 \u064A\u062F\u062E\u0644 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u0648\u064A\u0633\u0644\u0651\u0645 \u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A";
  } else {
    var avg = Math.round(pool.reduce(function(s, p) {
      return s + p;
    }, 0) / pool.length);
    assessment = avg >= 60 ? "\u0627\u0644\u062A\u0642\u064A\u064A\u0645 \u0627\u0644\u0639\u0627\u0645: \u0645\u0633\u062A\u0648\u0627\u0647 \u0643\u0648\u064A\u0633 \u0648\u0627\u0644\u062D\u0645\u062F \u0644\u0644\u0647 \u2014 \u0627\u0633\u062A\u0645\u0631 \u0639\u0644\u0649 \u0643\u062F\u0647 \u{1F44F}" : "\u0627\u0644\u062A\u0642\u064A\u064A\u0645 \u0627\u0644\u0639\u0627\u0645: \u0645\u062D\u062A\u0627\u062C \u064A\u062D\u0633\u0651\u0646 \u0645\u0633\u062A\u0648\u0627\u0647 \u{1F4AA}";
  }
  return {
    student: studentName || "",
    exams: examLines.join("\n"),
    homework,
    videos,
    assessment
  };
}
