// @ts-nocheck
export function pickModelIdx(examId, studentId, n) {
  var s = String(examId) + "|" + String(studentId);
  var h = 5381;
  for (var i = 0; i < s.length; i++) h = (h << 5) + h + s.charCodeAt(i) >>> 0;
  return n > 0 ? h % n : 0;
}
export function parseQuestions(rawQ) {
  try {
    var raw = typeof rawQ === "string" ? JSON.parse(rawQ) : rawQ;
    if (Array.isArray(raw)) return raw;
  } catch (e) {
  }
  return [];
}
export function examHasModels(exam) {
  try {
    var models = exam && exam.models ? typeof exam.models === "string" ? JSON.parse(exam.models) : exam.models : [];
    return Array.isArray(models) && models.length > 0;
  } catch (e) {
    return false;
  }
}
export function resolveQuestionsForStudent(exam, studentId, examId) {
  var base = parseQuestions(exam && exam.questions);
  try {
    var models = exam && exam.models ? typeof exam.models === "string" ? JSON.parse(exam.models) : exam.models : [];
    if (!Array.isArray(models) || models.length === 0) return base;
    var idx = -1;
    if (exam.modelMode === "fixed" && exam.fixedModel) {
      for (var f = 0; f < models.length; f++) {
        if (models[f] && models[f].name === exam.fixedModel) {
          idx = f;
          break;
        }
      }
      if (idx < 0) idx = 0;
    } else {
      idx = pickModelIdx(examId, studentId, models.length);
    }
    var m = models[idx];
    if (!m) return base;
    var mq = m.questions ? typeof m.questions === "string" ? parseQuestions(m.questions) : m.questions : null;
    if (Array.isArray(mq) && mq.length > 0) return mq;
  } catch (e) {
  }
  return base;
}
export function splitForDisplay(questions, mcqOut, writingOut) {
  ;
  (Array.isArray(questions) ? questions : []).forEach(function(q, idx) {
    var isWriting = q.type === "writing" || q.type === "essay";
    if (!isWriting && Array.isArray(q.options)) {
      var allNA = q.options.length > 0 && q.options.every(function(o) {
        return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
      });
      if (allNA) isWriting = true;
    }
    if (!isWriting && (!q.options || q.options.length === 0)) isWriting = true;
    if (isWriting) writingOut.push({ q, origIdx: idx });
    else mcqOut.push({ q, origIdx: idx });
  });
}
