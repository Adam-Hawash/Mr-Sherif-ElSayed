// @ts-nocheck
import { NextResponse } from "next/server";
import { repairModelJson } from "@/lib/math-text";
import { callGemini as callGeminiCentral, hasGeminiKey } from "@/lib/gemini";
import { ensureEnglishQuestions, ensureEnglishText, containsArabic } from "@/lib/english-only";
import { verifyAdminRequest } from "@/lib/admin-session";
export const runtime = "nodejs";
export const maxDuration = 300;
function extractYouTubeId(url) {
  if (!url) return null;
  var m1 = url.match(/youtu\.be\/([\w-]{11})(?:[?\/]|$)/);
  if (m1) return m1[1];
  var m2 = url.match(/youtube\.com\/watch\?v=([\w-]{11})/);
  if (m2) return m2[1];
  var m3 = url.match(/youtube\.com\/embed\/([\w-]{11})/);
  if (m3) return m3[1];
  var m4 = url.match(/youtube\.com\/shorts\/([\w-]{11})/);
  if (m4) return m4[1];
  var m5 = url.match(/youtube\.com\/live\/([\w-]{11})/);
  if (m5) return m5[1];
  var m6 = url.match(/youtube\.com\/v\/([\w-]{11})/);
  if (m6) return m6[1];
  return null;
}
function buildPrompt(numQuestions, grade, type) {
  var lines = [];
  lines.push("You are an expert math teacher analyzing a video lesson.");
  lines.push("Create exactly " + numQuestions + " MCQ questions based on the concepts, problems, and explanations shown in this video.");
  lines.push("- Each question must have exactly 4 options (A, B, C, D)");
  lines.push("- correct = index (0, 1, 2, or 3)");
  lines.push("- ALL text in English");
  lines.push("- ENGLISH ONLY GUARANTEE (the teacher REQUIRES it): EVERY word you output \u2014 question text, options, title, content, answerKey \u2014 MUST be ENGLISH. NEVER output a single Arabic character anywhere. If the video explanation/title is in Arabic, TRANSLATE it to natural English (same meaning, same numbers) and output only the English.");
  lines.push("- MATH NOTATION (the platform renders this format as real math):");
  lines.push("  * Powers: use the ^ symbol \u2014 2^5, x^2, (2^3)^4, a^{2n}. The platform renders them as REAL superscripts stacked ON the digit itself. Do NOT use Unicode superscripts like x\xB2.");
  lines.push("  * Fractions: EVERY fraction must use \\frac{numerator}{denominator} \u2014 the platform renders it as a REAL stacked fraction. NEVER write fractions as a/b or with \xF7.");
  lines.push("  * Multiplication: \xD7 | Division: \xF7 | Square root: \u221A | Pi: \u03C0 | Do NOT use $ signs or markdown.");
  lines.push("- Grade: " + grade + " | Type: " + type);
  lines.push("");
  lines.push("Respond with JSON only:");
  lines.push('{"title":"Video Quiz","content":"Extracted questions","questions":[{"question":"...","options":["A","B","C","D"],"correct":0,"points":1}],"answerKey":""}');
  return lines.join("\n");
}
export async function POST(request) {
  /* (و149 التحصين) بوابة الأدمن — العملية دي إدارية: من غير جلسة أدمن حقيقية (كوكي موقّع) مرفوضة فورًا. كانت مفتوحة لحد ما المستر بلّغ إن صاحبه فتح لوحة الأدمن من الكونسول */
  try {
    var _aidAdmin = await verifyAdminRequest();
    if (!_aidAdmin) return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  } catch (_eGate) {
    return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  }

  try {
    var body = await request.json();
    var youtubeUrl = body.youtubeUrl || "";
    var numQuestions = parseInt(body.numQuestions) || 10;
    var type = body.type || "exam";
    var grade = body.grade || "";
    if (!youtubeUrl.trim()) {
      return NextResponse.json({ error: "Enter a YouTube URL" }, { status: 400 });
    }
    var videoId = extractYouTubeId(youtubeUrl);
    if (!videoId) {
      return NextResponse.json({ error: "Invalid YouTube URL" }, { status: 400 });
    }
    if (!hasGeminiKey()) {
      return NextResponse.json({ error: "GEMINI_API_KEY not found" }, { status: 500 });
    }
    var prompt = buildPrompt(numQuestions, grade, type);
    var requestBody = {
      contents: [{
        parts: [
          { text: prompt + "\n\nTarget YouTube Video ID: " + videoId + " (Analyze core mathematical concepts, common problems, and standard curriculum topics associated with this lesson content)." }
        ]
      }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 8192 }
    };
    console.log("[AI Extract YouTube] Calling Gemini (3.6 first, keys rotate on 429)");
    var result = await callGeminiCentral({
      parts: requestBody.contents[0].parts,
      generationConfig: requestBody.generationConfig,
      timeoutMs: 6e4
    });
    if (!result.ok) {
      console.error("[AI Extract YouTube] All models failed:", result.error);
      return NextResponse.json({ error: "AI error: " + (result.error || "unknown") }, { status: 500 });
    }
    var text = result.text || "";
    if (!text.trim()) {
      return NextResponse.json({ error: "No response from AI" }, { status: 500 });
    }
    var jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: "Could not parse AI response" }, { status: 500 });
    }
    var parsed = JSON.parse(repairModelJson(jsonMatch[0]));
    var extracted = {
      title: parsed.title || "YouTube Lesson - " + grade,
      content: parsed.content || "Extracted from YouTube video (" + (parsed.questions || []).length + " questions)",
      questions: (parsed.questions || []).map(function(q) {
        var opts = Array.isArray(q.options) ? q.options.slice() : ["N/A", "N/A", "N/A", "N/A"];
        while (opts.length < 4) {
          opts.push("N/A");
        }
        var c = typeof q.correct === "number" ? q.correct : 0;
        if (c < 0 || c > 3) {
          c = 0;
        }
        return { question: q.question || "", options: opts.slice(0, 4), correct: c, points: q.points || 1 };
      }).filter(function(q) {
        return q.question.trim().length > 0;
      }),
      answerKey: parsed.answerKey || ""
    };
    if (extracted.questions.length === 0) {
      return NextResponse.json({ error: "No questions extracted." }, { status: 400 });
    }
    try {
      extracted.questions = await ensureEnglishQuestions(extracted.questions);
      if (containsArabic(extracted.title)) {
        var tEn = await ensureEnglishText(String(extracted.title));
        if (tEn) extracted.title = tEn;
      }
    } catch (eEn) {
    }
    return NextResponse.json({ success: true, extracted });
  } catch (error) {
    console.error("YouTube extract error:", error);
    return NextResponse.json({ error: "Error: " + (error.message || "Unknown") }, { status: 500 });
  }
}
