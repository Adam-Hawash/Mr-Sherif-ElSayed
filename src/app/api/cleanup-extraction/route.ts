// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { cleanTextDeep } from "@/lib/math-text";
import { splitEmbeddedOptions } from "@/lib/question-figures";
import { isAdmin } from "@/lib/video-guard-server";
export const runtime = "nodejs";
export const maxDuration = 300;
const TAKE = 200;
function cleanQuestionsArr(questions) {
  var changed = false;
  if (!Array.isArray(questions)) return { arr: questions, changed: false };
  var arr = questions.map(function(q) {
    if (!q || typeof q !== "object") return q;
    var r = cleanTextDeep(q);
    var qq = splitEmbeddedOptions(r.val);
    if (qq && typeof qq === "object" && qq._figureSplitPending) delete qq._figureSplitPending;
    if (qq && typeof qq === "object" && Array.isArray(qq.options)) {
      var hadNA = false;
      var optsC = qq.options.map(function(o) {
        var s = String(o == null ? "" : o);
        if (s === "N/A") {
          hadNA = true;
          return "";
        }
        return o;
      });
      if (hadNA) {
        qq = Object.assign({}, qq, { options: optsC });
        changed = true;
      }
    }
    if (r.changed || qq !== q) changed = true;
    return qq;
  });
  return { arr, changed };
}
function cleanQuestionsStr(raw) {
  if (!raw || String(raw).trim() === "" || String(raw).trim() === "[]") return { str: raw, changed: false };
  try {
    var qs = JSON.parse(String(raw));
    if (!Array.isArray(qs) || qs.length === 0) return { str: raw, changed: false };
    var r = cleanQuestionsArr(qs);
    if (!r.changed) return { str: raw, changed: false };
    return { str: JSON.stringify(r.arr), changed: true };
  } catch (e) {
    return { str: raw, changed: false };
  }
}
function cleanModelsStr(raw) {
  if (!raw || String(raw).trim() === "" || String(raw).trim() === "[]") return { str: raw, changed: false };
  try {
    var models = JSON.parse(String(raw));
    if (!Array.isArray(models) || models.length === 0) return { str: raw, changed: false };
    var changed = false;
    for (var i = 0; i < models.length; i++) {
      var m = models[i];
      if (!m || typeof m !== "object" || !Array.isArray(m.questions)) continue;
      var r = cleanQuestionsArr(m.questions);
      if (r.changed) {
        m.questions = r.arr;
        changed = true;
      }
    }
    if (!changed) return { str: raw, changed: false };
    return { str: JSON.stringify(models), changed: true };
  } catch (e) {
    return { str: raw, changed: false };
  }
}
export async function POST(request) {
  try {
    var body = await request.json().catch(function() {
      return null;
    });
    var adminId = String(body && body.adminId || "");
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u0623\u062F\u0645\u0646 \u0627\u0644\u0623\u0648\u0644" }, { status: 401 });
    }
    var stats = { scanned: 0, fixed: 0, homeworks: 0, exams: 0, models: 0 };
    try {
      var hws = [];
      var skipHwN5 = 0;
      for (; ; ) {
        var batchHw = await db.homework.findMany({ orderBy: { createdAt: "desc" }, skip: skipHwN5, take: TAKE });
        if (!batchHw || batchHw.length === 0) break;
        hws = hws.concat(batchHw);
        if (batchHw.length < TAKE) break;
        skipHwN5 += TAKE;
      }
      for (var i = 0; i < hws.length; i++) {
        var h = hws[i];
        stats.scanned++;
        var rH = cleanQuestionsStr(h.questions);
        if (rH.changed) {
          var hRef = h;
          var strH = rH.str;
          await safeWrite(function() {
            return db.homework.update({ where: { id: hRef.id }, data: { questions: strH } });
          });
          stats.fixed++;
          stats.homeworks++;
        }
      }
    } catch (eH) {
    }
    try {
      var exs = [];
      var skipExN5 = 0;
      for (; ; ) {
        var batchEx = await db.exam.findMany({ orderBy: { createdAt: "desc" }, skip: skipExN5, take: TAKE });
        if (!batchEx || batchEx.length === 0) break;
        exs = exs.concat(batchEx);
        if (batchEx.length < TAKE) break;
        skipExN5 += TAKE;
      }
      for (var j = 0; j < exs.length; j++) {
        var e = exs[j];
        stats.scanned++;
        var rQ = cleanQuestionsStr(e.questions);
        var rM = cleanModelsStr(e.models);
        if (rQ.changed || rM.changed) {
          var data = {};
          if (rQ.changed) {
            data.questions = rQ.str;
            stats.exams++;
          }
          if (rM.changed) {
            data.models = rM.str;
            stats.models++;
          }
          var exRef = e;
          await safeWrite(function() {
            return db.exam.update({ where: { id: exRef.id }, data });
          });
          stats.fixed++;
        }
      }
    } catch (eE) {
    }
    return NextResponse.json({
      success: true,
      scanned: stats.scanned,
      fixed: stats.fixed,
      homeworks: stats.homeworks,
      exams: stats.exams,
      models: stats.models
    });
  } catch (error) {
    console.error("cleanup-extraction error:", error);
    return NextResponse.json({ error: "Error: " + (error.message || "Unknown") }, { status: 500 });
  }
}
