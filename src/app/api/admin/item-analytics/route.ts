import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
import { resolveQuestionsForStudent } from "@/lib/exam-models";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
function parseJson(v) {
  try {
    return typeof v === "string" ? JSON.parse(v) : v;
  } catch (e) {
    return null;
  }
}
function lookupAnswer(ans, idx) {
  try {
    if (Array.isArray(ans)) return ans[idx];
    if (ans !== null && typeof ans === "object") {
      return ans[idx] !== void 0 ? ans[idx] : ans[String(idx)];
    }
  } catch (e) {
  }
  return void 0;
}
function qText(q) {
  return String(q && (q.question || q.q) || "").slice(0, 400);
}
function isWritingQuestion(q) {
  if (!q) return true;
  if (q.type === "writing" || q.type === "essay") return true;
  var opts = Array.isArray(q.options) ? q.options : [];
  if (opts.length === 0) return true;
  var allNA = opts.every(function(o) {
    return !o || o === "N/A" || o === "\u0644\u0627 \u064A\u0648\u062C\u062F" || String(o).trim() === "";
  });
  return allNA;
}
export async function GET(request) {
  try {
    var sp = new URL(request.url).searchParams;
    var admin = await isAdmin(sp.get("adminId"));
    if (!admin) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    var type = String(sp.get("type") || "");
    var id = String(sp.get("id") || "");
    if (!type || !id) {
      var exams = [];
      var homeworks = [];
      try {
        exams = await db.exam.findMany({
          orderBy: { createdAt: "desc" },
          select: { id: true, title: true, grade: true, createdAt: true }
        });
      } catch (e) {
      }
      try {
        homeworks = await db.homework.findMany({
          orderBy: { createdAt: "desc" },
          select: { id: true, title: true, grade: true, createdAt: true }
        });
      } catch (e) {
      }
      var examCounts = {};
      var hwCounts = {};
      try {
        var g1 = await db.$queryRawUnsafe("SELECT examId, COUNT(*) AS c FROM ExamResult GROUP BY examId");
        for (var i1 = 0; i1 < g1.length; i1++) examCounts[String(g1[i1].examId)] = Number(g1[i1].c) || 0;
      } catch (e) {
      }
      try {
        var g2 = await db.$queryRawUnsafe("SELECT homeworkId, COUNT(*) AS c FROM HomeworkResult GROUP BY homeworkId");
        for (var i2 = 0; i2 < g2.length; i2++) hwCounts[String(g2[i2].homeworkId)] = Number(g2[i2].c) || 0;
      } catch (e) {
      }
      return NextResponse.json({
        exams: exams.map(function(e) {
          return { id: e.id, title: e.title, grade: e.grade, createdAt: e.createdAt, submissions: examCounts[e.id] || 0 };
        }),
        homeworks: homeworks.map(function(h) {
          return { id: h.id, title: h.title, grade: h.grade, createdAt: h.createdAt, submissions: hwCounts[h.id] || 0 };
        })
      });
    }
    var studentRows = [];
    try {
      studentRows = await db.student.findMany({ select: { id: true, name: true, phone: true } });
    } catch (e) {
    }
    var studentMap = {};
    for (var si = 0; si < studentRows.length; si++) {
      studentMap[studentRows[si].id] = { name: studentRows[si].name, phone: studentRows[si].phone };
    }
    var baseQuestions = [];
    var itemMeta = { id, type, title: "", grade: "", submissions: 0, createdAt: null };
    if (type === "exam") {
      let ensureStat = function(idx, q3) {
        if (!stats[idx]) {
          var writing = isWritingQuestion(q3);
          var opts = writing ? [] : Array.isArray(q3.options) ? q3.options.map(function(o) {
            return String(o || "");
          }) : [];
          var correctIdx = writing ? -1 : typeof q3.correct === "number" ? q3.correct : -1;
          var keyless = writing ? false : correctIdx < 0 || correctIdx >= opts.length || !opts[correctIdx] || opts[correctIdx] === "N/A";
          stats[idx] = {
            idx,
            text: qText(q3),
            kind: writing ? "writing" : "mcq",
            options: opts,
            correctText: writing ? String(q3.modelAnswer || q3.answer || "").slice(0, 200) : keyless ? "" : String.fromCharCode(65 + correctIdx) + ") " + String(opts[correctIdx] || ""),
            keyless,
            allWrong: false,
            attempts: 0,
            wrong: 0,
            wrongStudents: []
          };
        }
        return stats[idx];
      };
      var exam = null;
      try {
        exam = await db.exam.findUnique({ where: { id } });
      } catch (e) {
      }
      if (!exam) return NextResponse.json({ error: "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
      itemMeta.title = exam.title;
      itemMeta.grade = exam.grade;
      itemMeta.createdAt = exam.createdAt;
      baseQuestions = parseJson(exam.questions) || [];
      var results = [];
      try {
        results = await db.$queryRawUnsafe("SELECT id, studentId, score, maxScore, answers, writingGrades, submittedAt FROM ExamResult WHERE examId = ? ORDER BY submittedAt DESC", id);
      } catch (e) {
        try {
          var pr = await db.examResult.findMany({ where: { examId: id }, orderBy: { submittedAt: "desc" } });
          results = pr.map(function(r3) {
            return { id: r3.id, studentId: r3.studentId, score: r3.score, maxScore: r3.maxScore, answers: "", writingGrades: "", submittedAt: r3.submittedAt };
          });
        } catch (e2) {
        }
      }
      itemMeta.submissions = results.length;
      var stats = {};
      for (var ri = 0; ri < results.length; ri++) {
        var r = results[ri];
        var studentId = String(r.studentId || "");
        var stu = studentMap[studentId] || { name: "\u0637\u0627\u0644\u0628", phone: "" };
        var answers = parseJson(r.answers);
        var wGrades = parseJson(r.writingGrades) || [];
        var byOrig = {};
        for (var wi = 0; wi < wGrades.length; wi++) {
          var wg = wGrades[wi];
          if (wg && typeof wg.origIdx === "number") byOrig[wg.origIdx] = wg;
        }
        var qs = baseQuestions;
        try {
          qs = resolveQuestionsForStudent(exam, studentId, id);
        } catch (eQ) {
        }
        for (var qi = 0; qi < qs.length; qi++) {
          var q = qs[qi];
          var st = ensureStat(qi, q);
          if (st.kind === "mcq") {
            var ans = lookupAnswer(answers, qi);
            var answered = ans !== void 0 && ans !== null && ans !== "";
            st.attempts++;
            var correctIdx2 = typeof q.correct === "number" ? q.correct : -1;
            var isC = answered && Number(ans) === correctIdx2;
            if (!isC) {
              var ansText = !answered ? "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629" : typeof ans === "number" && q.options && q.options[ans] ? String.fromCharCode(65 + ans) + ") " + String(q.options[ans]) : String(ans).slice(0, 80);
              st.wrong++;
              if (st.wrongStudents.length < 500) st.wrongStudents.push({ name: stu.name, phone: stu.phone, answerText: ansText });
            }
          } else {
            var g = byOrig[qi];
            if (!g) continue;
            st.attempts++;
            var pts = typeof g.maxPoints === "number" && g.maxPoints > 0 ? g.maxPoints : typeof q.points === "number" && q.points > 0 ? q.points : 1;
            var awarded = typeof g.awardedPoints === "number" ? g.awardedPoints : 0;
            var wIsC = g.isCorrect === true || awarded > 0 && awarded >= Math.ceil(pts * 0.5);
            if (!wIsC) {
              st.wrong++;
              if (st.wrongStudents.length < 500) {
                var extra = String(g.aiExtractedAnswer || g.answer || "").replace(/\[📷[^\]]*\]/g, "").trim().slice(0, 60);
                st.wrongStudents.push({ name: stu.name, phone: stu.phone, answerText: extra ? "\u062D\u0644 \u0645\u0643\u062A\u0648\u0628: " + extra : "\u062D\u0644 \u0645\u0631\u0641\u0642 (\u0635\u0648\u0631\u0629/\u0646\u0635)" });
              }
            }
          }
        }
      }
      var qlist = Object.keys(stats).map(function(k) {
        var q3 = stats[Number(k)];
        q3.allWrong = q3.attempts > 0 && q3.wrong === q3.attempts;
        return q3;
      });
      qlist.sort(function(a, b) {
        if (a.keyless !== b.keyless) return a.keyless ? 1 : -1;
        if (a.allWrong !== b.allWrong) return a.allWrong ? 1 : -1;
        if (b.wrong !== a.wrong) return b.wrong - a.wrong;
        return a.idx - b.idx;
      });
      return NextResponse.json({ item: itemMeta, questions: qlist });
    }
    if (type === "homework") {
      let ensureStat2 = function(idx, q3) {
        if (!stats2[idx]) {
          var writing = isWritingQuestion(q3);
          var opts = writing ? [] : Array.isArray(q3.options) ? q3.options.map(function(o) {
            return String(o || "");
          }) : [];
          var correctIdx = writing ? -1 : typeof q3.correct === "number" ? q3.correct : -1;
          var keyless = writing ? false : correctIdx < 0 || correctIdx >= opts.length || !opts[correctIdx] || opts[correctIdx] === "N/A";
          stats2[idx] = {
            idx,
            text: qText(q3),
            kind: writing ? "writing" : "mcq",
            options: opts,
            correctText: writing ? String(q3.modelAnswer || q3.answer || "").slice(0, 200) : keyless ? "" : String.fromCharCode(65 + correctIdx) + ") " + String(opts[correctIdx] || ""),
            keyless,
            allWrong: false,
            attempts: 0,
            wrong: 0,
            wrongStudents: []
          };
        }
        return stats2[idx];
      };
      var hw = null;
      try {
        hw = await db.homework.findUnique({ where: { id } });
      } catch (e) {
      }
      if (!hw) return NextResponse.json({ error: "\u0627\u0644\u0648\u0627\u062C\u0628 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
      itemMeta.title = hw.title;
      itemMeta.grade = hw.grade;
      itemMeta.createdAt = hw.createdAt;
      baseQuestions = parseJson(hw.questions) || [];
      var hwResults = [];
      try {
        hwResults = await db.$queryRawUnsafe("SELECT id, studentId, score, maxScore, answers, writingResults, submittedAt FROM HomeworkResult WHERE homeworkId = ? ORDER BY submittedAt DESC", id);
      } catch (e) {
        try {
          var pr2 = await db.homeworkResult.findMany({ where: { homeworkId: id }, orderBy: { submittedAt: "desc" } });
          hwResults = pr2.map(function(r3) {
            return { id: r3.id, studentId: r3.studentId, score: r3.score, maxScore: r3.maxScore, answers: "", writingResults: "", submittedAt: r3.submittedAt };
          });
        } catch (e2) {
        }
      }
      itemMeta.submissions = hwResults.length;
      var stats2 = {};
      for (var ri2 = 0; ri2 < hwResults.length; ri2++) {
        var r2 = hwResults[ri2];
        var studentId2 = String(r2.studentId || "");
        var stu2 = studentMap[studentId2] || { name: "\u0637\u0627\u0644\u0628", phone: "" };
        var answers2 = parseJson(r2.answers);
        var wRes = parseJson(r2.writingResults) || [];
        var byOrig2 = {};
        for (var wi2 = 0; wi2 < wRes.length; wi2++) {
          var wr = wRes[wi2];
          if (wr && typeof wr.origIdx === "number") byOrig2[wr.origIdx] = wr;
        }
        for (var qi2 = 0; qi2 < baseQuestions.length; qi2++) {
          var q2 = baseQuestions[qi2];
          var st2 = ensureStat2(qi2, q2);
          if (st2.kind === "mcq") {
            var ans2 = lookupAnswer(answers2, qi2);
            var answered2 = ans2 !== void 0 && ans2 !== null && ans2 !== "";
            st2.attempts++;
            var correctIdx3 = typeof q2.correct === "number" ? q2.correct : -1;
            var isC2 = answered2 && Number(ans2) === correctIdx3;
            if (!isC2) {
              var ansText2 = !answered2 ? "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629" : typeof ans2 === "number" && q2.options && q2.options[ans2] ? String.fromCharCode(65 + ans2) + ") " + String(q2.options[ans2]) : String(ans2).slice(0, 80);
              st2.wrong++;
              if (st2.wrongStudents.length < 500) st2.wrongStudents.push({ name: stu2.name, phone: stu2.phone, answerText: ansText2 });
            }
          } else {
            var wGrade2 = byOrig2[qi2];
            if (!wGrade2) continue;
            st2.attempts++;
            var pts2 = typeof wGrade2.maxPoints === "number" && wGrade2.maxPoints > 0 ? wGrade2.maxPoints : typeof q2.points === "number" && q2.points > 0 ? q2.points : 1;
            var awarded2 = typeof wGrade2.awardedPoints === "number" ? wGrade2.awardedPoints : 0;
            var wIsC2 = wGrade2.isCorrect === true || awarded2 > 0 && awarded2 >= Math.ceil(pts2 * 0.5);
            if (!wIsC2) {
              st2.wrong++;
              if (st2.wrongStudents.length < 500) {
                var extra2 = String(wGrade2.aiExtractedAnswer || wGrade2.answer || "").replace(/\[📷[^\]]*\]/g, "").trim().slice(0, 60);
                st2.wrongStudents.push({ name: stu2.name, phone: stu2.phone, answerText: extra2 ? "\u062D\u0644 \u0645\u0643\u062A\u0648\u0628: " + extra2 : "\u062D\u0644 \u0645\u0631\u0641\u0642 (\u0635\u0648\u0631\u0629/\u0646\u0635)" });
              }
            }
          }
        }
      }
      var qlist2 = Object.keys(stats2).map(function(k) {
        var q3 = stats2[Number(k)];
        q3.allWrong = q3.attempts > 0 && q3.wrong === q3.attempts;
        return q3;
      });
      qlist2.sort(function(a, b) {
        if (a.keyless !== b.keyless) return a.keyless ? 1 : -1;
        if (a.allWrong !== b.allWrong) return a.allWrong ? 1 : -1;
        if (b.wrong !== a.wrong) return b.wrong - a.wrong;
        return a.idx - b.idx;
      });
      return NextResponse.json({ item: itemMeta, questions: qlist2 });
    }
    return NextResponse.json({ error: "\u0646\u0648\u0639 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641" }, { status: 400 });
  } catch (err) {
    console.error("item-analytics error:", err);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" }, { status: 500 });
  }
}
