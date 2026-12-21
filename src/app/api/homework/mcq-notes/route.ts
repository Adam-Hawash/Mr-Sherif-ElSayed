// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateMcqNotes, mcqNoteKey } from "@/lib/mcq-notes";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request) {
  /* (و149 التحصين) حد معدل — مسارات الـAI مكلفة (كوتا Gemini) ومن غير حد أي حد يقدر يستنزفها */
  var _rlBlocked = rateLimitRequest(request, { key: "ai:" + clientIp(request), limit: 20, message: "طلبات الـAI كتيرة — استنى دقيقة وجرّب تاني" });
  if (_rlBlocked) return _rlBlocked;

  try {
    var body = await request.json();
    var resultId = String(body.resultId || "");
    var rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) return NextResponse.json({ notes: [] });
    if (rawItems.length > 25) rawItems = rawItems.slice(0, 25);
    var items = rawItems.map(function(it) {
      return {
        question: String(it && it.question || "").slice(0, 500),
        options: Array.isArray(it && it.options) ? it.options.slice(0, 6).map(function(o) {
          return String(o || "").slice(0, 200);
        }) : [],
        studentAnswerText: String(it && it.studentAnswerText || "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0625\u062C\u0627\u0628\u0629").slice(0, 200),
        correctAnswerText: String(it && it.correctAnswerText || "").slice(0, 200)
      };
    });
    var cache = {};
    if (resultId) {
      try {
        try {
          await db.$executeRawUnsafe("ALTER TABLE HomeworkResult ADD COLUMN mcqNotes TEXT DEFAULT ''");
        } catch (e) {
        }
        var rows = await db.$queryRawUnsafe("SELECT mcqNotes FROM HomeworkResult WHERE id = ? LIMIT 1", resultId);
        if (rows && rows.length > 0 && rows[0].mcqNotes) {
          var saved = JSON.parse(String(rows[0].mcqNotes));
          if (saved && typeof saved === "object") cache = saved;
        }
      } catch (e) {
      }
    }
    var missing = [];
    var missingIdx = [];
    for (var i = 0; i < items.length; i++) {
      var k = mcqNoteKey(items[i]);
      if (cache[k]) continue;
      missing.push(items[i]);
      missingIdx.push(i);
    }
    if (missing.length > 0) {
      var gen = await generateMcqNotes(missing);
      for (var m = 0; m < missing.length; m++) {
        cache[mcqNoteKey(missing[m])] = gen.notes[m];
      }
      if (resultId) {
        try {
          await db.$executeRawUnsafe("UPDATE HomeworkResult SET mcqNotes = ? WHERE id = ?", JSON.stringify(cache).slice(0, 1e5), resultId);
        } catch (e) {
        }
      }
      console.log("[HW MCQ Notes] generated", missing.length, "notes for", resultId || "(no resultId)", "aiUsed:", gen.aiUsed);
    }
    var notes = items.map(function(it) {
      return cache[mcqNoteKey(it)] || "";
    });
    return NextResponse.json({ notes });
  } catch (e) {
    console.error("[HW MCQ Notes] error:", String(e && e.message || e));
    return NextResponse.json({ notes: [] });
  }
}
