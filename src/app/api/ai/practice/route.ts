// @ts-nocheck
import { NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";
import { callGemini, hasGeminiKey, parseGeminiJson } from "@/lib/gemini";
import { generatePracticeSet, sanitizeAiPractice, matchTopicKey } from "@/lib/question-gen";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export const runtime = "nodejs";
export const maxDuration = 60;
function buildSystemPrompt(count) {
  var n = Math.max(3, Math.min(Number(count) || 10, 20));
  return [
    'You are an expert Egyptian math teacher on the "Maths Genius" platform.',
    "The student will send you: an idea, a rule/law, a specific problem, or an EQUATION they struggle with (as text or as a photo).",
    "Your task: analyze the request and generate EXACTLY " + n + " unique practice questions on the SAME skill/law:",
    "- Different numbers for every question (never repeat the same numbers)",
    "- A different quick solving trick for every question",
    "- Clear step-by-step solution (2-3 short steps each)",
    "- If the student sent a specific problem/equation: generate " + n + " similar problems using the SAME rule with different numbers",
    "- Difficulty gradient: first third Easy, middle third Medium, last third Hard",
    '- EVERYTHING you output must be in ENGLISH (question, answer, steps, trick, topic) \u2014 school math style like "Solve for x: 6(x - 1) = 18"',
    "- The math MUST be 100% correct \u2014 verify every calculation before writing it",
    "- No LaTeX or complex symbols \u2014 write fractions as a/b and powers as x\xB2 or 2^3",
    "- Keep steps short (2-3 per question) and the trick in one line \u2014 so the response is fast",
    "Return JSON only with no extra text, in this exact shape:",
    '{"questions":[{"question":"question text","answer":"final answer","steps":["step 1","step 2","step 3"],"trick":"quick solving trick","topic":"skill name","difficulty":"Easy or Medium or Hard"}]}'
  ].join("\n");
}
function buildUserPrompt(topic, grade, count) {
  var n = Math.max(3, Math.min(Number(count) || 10, 20));
  return [
    "Student request: \xAB" + String(topic || "").slice(0, 600) + "\xBB",
    grade ? "Grade level: " + grade : "",
    "Generate " + n + " practice questions on this skill in the required shape (JSON only, everything in English)."
  ].filter(Boolean).join("\n");
}
function parseDataUrl(dataUrl) {
  var m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(String(dataUrl || ""));
  if (!m) return null;
  var mime = m[1].toLowerCase();
  if (mime.indexOf("image/") !== 0) return null;
  var data = m[2].replace(/\s/g, "");
  if (!data || data.length < 64) return null;
  return { mimeType: mime, data };
}
async function zaiGenerate(topic, grade, imageDataUrl, count) {
  try {
    var zai = await ZAI.create();
    var userContent = buildUserPrompt(topic, grade, count);
    if (imageDataUrl) {
      userContent = [
        { type: "text", text: buildUserPrompt(topic, grade, count) },
        { type: "image_url", image_url: { url: imageDataUrl } }
      ];
    }
    var timeout = null;
    var completion = await Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "assistant", content: buildSystemPrompt(count) },
          { role: "user", content: userContent }
        ],
        thinking: { type: "disabled" }
      }),
      new Promise(function(_, rej) {
        timeout = setTimeout(function() {
          rej(new Error("timeout"));
        }, 48e3);
      })
    ]);
    if (timeout) try {
      clearTimeout(timeout);
    } catch (e) {
    }
    var text = completion?.choices?.[0]?.message?.content || "";
    var parsed = parseGeminiJson(String(text || ""));
    if (!parsed) return null;
    var qs = sanitizeAiPractice(parsed.questions || parsed.items || parsed, count);
    return qs.length >= Math.min(5, count) ? qs : null;
  } catch (e) {
    return null;
  }
}
async function geminiGenerate(topic, grade, imageDataUrl, count) {
  try {
    if (!hasGeminiKey()) return null;
    var parts = [{ text: buildSystemPrompt(count) + "\n\n" + buildUserPrompt(topic, grade, count) }];
    var img = parseDataUrl(imageDataUrl);
    if (img) {
      parts.push({ inline_data: { mime_type: img.mimeType, data: img.data } });
    }
    var res = await callGemini({
      parts,
      generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
      timeoutMs: 35e3
    });
    if (!res || !res.ok || !res.text) return null;
    var parsed = parseGeminiJson(res.text);
    if (!parsed) return null;
    var qs = sanitizeAiPractice(parsed.questions || parsed.items || parsed, count);
    return qs.length >= Math.min(5, count) ? qs : null;
  } catch (e) {
    return null;
  }
}
export async function POST(request) {
  /* (و149 التحصين) حد معدل — مسارات الـAI مكلفة (كوتا Gemini) ومن غير حد أي حد يقدر يستنزفها */
  var _rlBlocked = rateLimitRequest(request, { key: "ai:" + clientIp(request), limit: 20, message: "طلبات الـAI كتيرة — استنى دقيقة وجرّب تاني" });
  if (_rlBlocked) return _rlBlocked;

  var started = Date.now();
  var body = {};
  try {
    body = await request.json().catch(function() {
      return {};
    });
    var topic = String(body.topic || body.message || "").trim();
    var grade = String(body.grade || "").trim();
    var imageDataUrl = String(body.image || "").trim();
    var count = Math.max(3, Math.min(Math.round(Number(body.count) || 10), 20));
    var hasImage = !!parseDataUrl(imageDataUrl);
    if (topic.length > (hasImage ? 1200 : 600)) topic = topic.slice(0, hasImage ? 1200 : 600);
    if (!topic && !hasImage) {
      return NextResponse.json({ ok: false, error: "\u0627\u0643\u062A\u0628 \u0627\u0644\u0641\u0643\u0631\u0629 \u0623\u0648 \u0627\u0644\u0645\u0633\u0623\u0644\u0629 \u0627\u0644\u0644\u064A \u0639\u0627\u064A\u0632 \u062A\u062A\u062F\u0631\u0628 \u0639\u0644\u064A\u0647\u0627 \u0627\u0644\u0623\u0648\u0644" }, { status: 400 });
    }
    if (hasImage && imageDataUrl.length > 8 * 1024 * 1024) {
      return NextResponse.json({ ok: false, error: "\u0627\u0644\u0635\u0648\u0631\u0629 \u0643\u0628\u064A\u0631\u0629 \u0623\u0648\u064A \u2014 \u0635\u0648\u0651\u0631 \u0627\u0644\u0645\u0639\u0627\u062F\u0644\u0629 \u0628\u062D\u062C\u0645 \u0623\u0635\u063A\u0631 \u0648 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 413 });
    }
    var source = "ai";
    var questions = null;
    if (!hasImage && matchTopicKey(topic).length > 0) {
      var localFirst = generatePracticeSet(topic, count);
      if (localFirst.length >= count) {
        return NextResponse.json({
          ok: true,
          source: "local",
          engine: "Maths Genius Engine",
          elapsedMs: Date.now() - started,
          questions: localFirst
        });
      }
    }
    questions = await zaiGenerate(topic, grade, hasImage ? imageDataUrl : "", count);
    if (!questions || questions.length < count) {
      var g = await geminiGenerate(topic, grade, hasImage ? imageDataUrl : "", count);
      if (g && g.length > (questions ? questions.length : 0)) questions = g;
    }
    if (!hasImage) {
      var local = generatePracticeSet(topic, count);
      if (!questions || questions.length === 0) {
        questions = local;
        source = "local";
      } else if (questions.length < count) {
        var have = new Set(questions.map(function(q) {
          return q.question;
        }));
        for (var i = 0; i < local.length && questions.length < count; i++) {
          if (!have.has(local[i].question)) questions.push(local[i]);
        }
      }
      questions = questions.slice(0, count);
    } else if (questions) {
      questions = questions.slice(0, count);
    }
    if (!questions || questions.length === 0) {
      return NextResponse.json({ ok: false, error: "\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u0642\u0631\u0627 \u0627\u0644\u0635\u0648\u0631\u0629 \u0643\u0648\u064A\u0633 \u2014 \u062C\u0631\u0628 \u062A\u0635\u0648\u0631\u0647\u0627 \u0628\u0625\u0636\u0627\u0621\u0629 \u0623\u062D\u0633\u0646\u060C \u0623\u0648 \u0627\u0643\u062A\u0628 \u0627\u0644\u0645\u0639\u0627\u062F\u0644\u0629 \u0646\u0635" }, { status: 502 });
    }
    return NextResponse.json({
      ok: true,
      source,
      engine: source === "ai" ? "AI" : "Maths Genius Engine",
      elapsedMs: Date.now() - started,
      questions
    });
  } catch (e) {
    try {
      var t = String(body && body.topic ? body.topic : "");
      if (t) {
        var questionsLocal = generatePracticeSet(t, count);
        return NextResponse.json({ ok: true, source: "local", engine: "Maths Genius Engine", questions: questionsLocal });
      }
    } catch (e2) {
    }
    return NextResponse.json({ ok: false, error: "\u0627\u0644\u0645\u0648\u0644\u062F \u0645\u0634\u063A\u0648\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 500 });
  }
}
