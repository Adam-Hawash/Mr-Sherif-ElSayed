// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { ensureArenaTables, makeId } from "@/lib/arena";
import { callGemini as callGeminiCentral, hasGeminiKey } from "@/lib/gemini";
import { parseAIJsonRobust } from "@/lib/ai-json";
export const runtime = "nodejs";
export const maxDuration = 120;
function mapBankQ(r, includeAnswer) {
  var options = [];
  try {
    options = JSON.parse(String(r.options || "[]"));
  } catch (e) {
  }
  var out = {
    id: String(r.id),
    question: String(r.question || ""),
    options,
    points: Number(r.points || 10)
  };
  if (includeAnswer) out.correctIndex = Number(r.correctIndex || 0);
  return out;
}
export async function GET(request) {
  try {
    await ensureArenaTables();
    var url = new URL(request.url);
    var mode = String(url.searchParams.get("mode") || "round");
    if (mode === "list") {
      var rows = await db.$queryRawUnsafe("SELECT * FROM ChallengeBankQuestion ORDER BY createdAt DESC LIMIT 500");
      var list = (rows || []).map(function(r) {
        return mapBankQ(r, true);
      });
      return NextResponse.json({ ok: true, questions: list, count: list.length });
    }
    if (mode === "board") {
      var bRows = await db.$queryRawUnsafe("SELECT * FROM ChallengeAttempt ORDER BY score DESC, timeMs ASC, createdAt ASC LIMIT 30");
      var board = (bRows || []).map(function(r, i) {
        return {
          rank: i + 1,
          name: String(r.name || "Student"),
          score: Number(r.score || 0),
          correctCount: Number(r.correctCount || 0),
          totalQuestions: Number(r.totalQuestions || 10),
          timeMs: Number(r.timeMs || 0),
          createdAt: String(r.createdAt || "")
        };
      });
      return NextResponse.json({ ok: true, board });
    }
    var count = Math.max(3, Math.min(Number(url.searchParams.get("count")) || 10, 20));
    var activeRows = await db.$queryRawUnsafe("SELECT COUNT(*) as c FROM ChallengeBankQuestion WHERE active = 1");
    var total = Number(activeRows && activeRows[0] && activeRows[0].c || 0);
    if (mode === "info") {
      return NextResponse.json({ ok: true, bankCount: total });
    }
    if (total === 0) {
      return NextResponse.json({ ok: true, bankCount: 0, questions: [] });
    }
    var rnd = await db.$queryRawUnsafe("SELECT * FROM ChallengeBankQuestion WHERE active = 1 ORDER BY RANDOM() LIMIT " + count);
    var qs = (rnd || []).map(function(r) {
      return mapBankQ(r, false);
    });
    return NextResponse.json({ ok: true, bankCount: total, questions: qs });
  } catch (e) {
    console.error("[challenges/bank GET] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0628\u0646\u0643 \u0627\u0644\u062A\u062D\u062F\u064A" }, { status: 500 });
  }
}
function buildExtractPrompt(mimeType, fileName) {
  var lines = [];
  lines.push("You are an expert math teacher. Analyze this " + (mimeType === "application/pdf" ? "PDF document" : "image") + " (" + (fileName || "challenge file") + ") carefully.");
  lines.push("Extract ALL math questions from it as multiple-choice questions for a CHALLENGE BANK.");
  lines.push("For each question:");
  lines.push("- Write the full question text in ENGLISH");
  lines.push("- Provide exactly 4 answer options (A, B, C, D) in ENGLISH");
  lines.push("- Identify the correct answer index (0=A, 1=B, 2=C, 3=D)");
  lines.push("");
  lines.push("Rules:");
  lines.push("- ALL questions and options in English only");
  lines.push("- MATH NOTATION (very important \u2014 the platform renders this format as real math):");
  lines.push("  * Copy the math EXACTLY as it appears \u2014 same numbers, same meaning.");
  lines.push("  * Powers: use the ^ symbol \u2014 2^5, x^2, (2^3)^4.");
  lines.push("  * Fractions: EVERY fraction must use the marker \\frac{numerator}{denominator}. NEVER write fractions as a/b.");
  lines.push("  * Multiplication: \xD7 | Division: \xF7 | Square root: \u221A | Cube root: \u221B | Pi: \u03C0 | Plus/minus: \xB1");
  lines.push("  * Comparisons: < > \u2264 \u2265 \u2260 \u2248 | Angle: \u2220 | Degree: \xB0 | Percent: %");
  lines.push("  * No $ signs, no \\sqrt, no markdown. The ONLY LaTeX allowed is \\frac{numerator}{denominator}.");
  lines.push("- If a question has fewer than 4 options, add plausible wrong options");
  lines.push("- Extract as many questions as you can find");
  lines.push("");
  lines.push("Respond with JSON only, no additional text:");
  lines.push('{"questions": [{"question": "question text", "options": ["A", "B", "C", "D"], "correct": 0}]}');
  return lines.join("\n");
}
export async function POST(request) {
  try {
    await ensureArenaTables();
    var contentType = String(request.headers.get("content-type") || "");
    if (contentType.indexOf("multipart/form-data") !== -1) {
      var formData = await request.formData();
      var file = formData.get("file");
      if (!file || !(file instanceof File) || file.size === 0) {
        return NextResponse.json({ ok: false, error: "\u0627\u0631\u0641\u0639 \u0645\u0644\u0641 (PDF \u0623\u0648 \u0635\u0648\u0631\u0629) \u0627\u0644\u0623\u0648\u0644" }, { status: 400 });
      }
      if (file.size > 12 * 1024 * 1024) {
        return NextResponse.json({ ok: false, error: "\u0627\u0644\u0645\u0644\u0641 \u0643\u0628\u064A\u0631 \u0623\u0648\u064A (\u0627\u0644\u062D\u062F 12MB)" }, { status: 413 });
      }
      if (!hasGeminiKey()) {
        return NextResponse.json({ ok: false, error: "\u0645\u0641\u062A\u0627\u062D Gemini \u0645\u0634 \u0645\u062A\u0638\u0628\u0637 \u2014 \u0636\u064A\u0641 GEMINI_API_KEYS \u0641\u064A Vercel" }, { status: 500 });
      }
      var bytes = new Uint8Array(await file.arrayBuffer());
      var base64Data = Buffer.from(bytes).toString("base64");
      var fname = String(file.name || "").toLowerCase();
      var mimeType = "image/jpeg";
      if (fname.endsWith(".pdf")) mimeType = "application/pdf";
      else if (fname.endsWith(".png")) mimeType = "image/png";
      else if (fname.endsWith(".webp")) mimeType = "image/webp";
      else if (file.type && file.type.indexOf("image/") === 0) mimeType = file.type;
      var parts = [{ text: buildExtractPrompt(mimeType, String(file.name || "")) }];
      parts.push({ inlineData: { mimeType, data: base64Data } });
      var result = await callGeminiCentral({
        parts,
        generationConfig: { temperature: 0.1, maxOutputTokens: 8192, response_mime_type: "application/json" },
        timeoutMs: 9e4
      });
      if (!result || !result.ok || !result.text) {
        return NextResponse.json({ ok: false, error: "\u0641\u0634\u0644 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0627\u0644\u0623\u0633\u0626\u0644\u0629: " + (result && result.error || "unknown") }, { status: 500 });
      }
      var parsed = parseAIJsonRobust(result.text);
      if (!parsed) {
        return NextResponse.json({ ok: false, error: "\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u0642\u0631\u0627 \u0623\u0633\u0626\u0644\u0629 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641 \u062F\u0647 \u2014 \u062C\u0631\u0628 \u0645\u0644\u0641 \u0623\u0648\u0636\u062D" }, { status: 422 });
      }
      var extracted = (parsed.questions || []).map(function(q2) {
        var opts = Array.isArray(q2.options) ? q2.options.map(function(o) {
          return String(o || "").trim();
        }).filter(Boolean) : [];
        while (opts.length < 4) opts.push("N/A");
        var correct = Math.max(0, Math.min(Number(q2.correct) || 0, 3));
        return { question: String(q2.question || "").trim(), options: opts.slice(0, 4), correct };
      }).filter(function(q2) {
        return q2.question.length > 3;
      });
      if (extracted.length === 0) {
        return NextResponse.json({ ok: false, error: "\u0645\u0641\u064A\u0634 \u0623\u0633\u0626\u0644\u0629 \u0627\u062A\u0633\u062A\u062E\u0631\u062C\u062A \u0645\u0646 \u0627\u0644\u0645\u0644\u0641 \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646\u0647 \u0641\u064A\u0647 \u0623\u0633\u0626\u0644\u0629 \u0648\u0627\u0636\u062D\u0629" }, { status: 422 });
      }
      var fileName = String(file.name || "").slice(0, 120);
      var inserted = 0;
      for (var i = 0; i < extracted.length; i++) {
        var q = extracted[i];
        var correctText = q.options[q.correct];
        var shuffled = q.options.slice();
        for (var si = shuffled.length - 1; si > 0; si--) {
          var sj = Math.floor(Math.random() * (si + 1));
          var tmp = shuffled[si];
          shuffled[si] = shuffled[sj];
          shuffled[sj] = tmp;
        }
        var newCorrect = Math.max(0, shuffled.indexOf(correctText));
        var id = makeId("cbq");
        try {
          await safeWrite(function() {
            return db.$executeRawUnsafe(
              "INSERT INTO ChallengeBankQuestion (id, fileName, question, options, correctIndex, points, active, createdAt) VALUES (?, ?, ?, ?, ?, 10, 1, CURRENT_TIMESTAMP)",
              id,
              fileName,
              q.question,
              JSON.stringify(shuffled),
              newCorrect
            );
          });
          inserted++;
        } catch (e2) {
        }
      }
      var totalRow = await db.$queryRawUnsafe("SELECT COUNT(*) as c FROM ChallengeBankQuestion WHERE active = 1");
      var totalActive = Number(totalRow && totalRow[0] && totalRow[0].c || 0);
      return NextResponse.json({ ok: true, added: inserted, bankCount: totalActive, fileName });
    }
    var body = await request.json().catch(function() {
      return {};
    });
    var action = String(body.action || "");
    if (action === "delete") {
      var delId = String(body.id || "");
      if (!delId) return NextResponse.json({ ok: false, error: "\u0645\u0639\u0631\u0641 \u0627\u0644\u0633\u0624\u0627\u0644 \u0646\u0627\u0642\u0635" }, { status: 400 });
      await safeWrite(function() {
        return db.$executeRawUnsafe("DELETE FROM ChallengeBankQuestion WHERE id = ?", delId);
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "toggle") {
      var tid = String(body.id || "");
      var act = body.active ? 1 : 0;
      if (!tid) return NextResponse.json({ ok: false, error: "\u0645\u0639\u0631\u0641 \u0627\u0644\u0633\u0624\u0627\u0644 \u0646\u0627\u0642\u0635" }, { status: 400 });
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE ChallengeBankQuestion SET active = ? WHERE id = ?", act, tid);
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "clearAll") {
      await safeWrite(function() {
        return db.$executeRawUnsafe("DELETE FROM ChallengeBankQuestion");
      });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: "\u0623\u0643\u0634\u0646 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641" }, { status: 400 });
  } catch (e) {
    console.error("[challenges/bank POST] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0628\u0646\u0643 \u0627\u0644\u062A\u062D\u062F\u064A" }, { status: 500 });
  }
}
