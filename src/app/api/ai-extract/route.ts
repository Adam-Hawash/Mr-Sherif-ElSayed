// @ts-nocheck
import { NextResponse } from "next/server";
import { callGemini as callGeminiCentral, hasGeminiKey } from "@/lib/gemini";
import { repairModelJson, repairCorruptMath } from "@/lib/math-text";
import { db } from "@/lib/db";
import { isWritingQuestion, splitEmbeddedOptions } from "@/lib/question-figures";
import { ensureEnglishQuestions, ensureEnglishText } from "@/lib/english-only";
import { fetchRemoteFile } from "@/lib/drive-fetch";
import { verifyAdminRequest } from "@/lib/admin-session";
export const runtime = "nodejs";
export const maxDuration = 300;
function toBase64(file) {
  return file.arrayBuffer().then(function(buf) {
    return Buffer.from(new Uint8Array(buf)).toString("base64");
  });
}
function getMimeType(file) {
  var fname = (file.name || "").toLowerCase();
  if (fname.endsWith(".pdf")) return "application/pdf";
  if (fname.endsWith(".png")) return "image/png";
  if (fname.endsWith(".webp")) return "image/webp";
  return file.type || "image/jpeg";
}
async function callGemini(apiKey, parts) {
  console.log("[AI Extract] Calling Gemini (3.6 first, keys rotate on 429)");
  var result = await callGeminiCentral({
    parts,
    generationConfig: { temperature: 0.1, maxOutputTokens: 16384 },
    timeoutMs: 9e4
  });
  if (result.ok) {
    console.log("[AI Extract] Model", result.model, "succeeded");
    return { ok: true, text: result.text };
  }
  console.error("[AI Extract] All models failed:", result.error);
  return { ok: false, error: result.error || "unknown" };
}
function normalizeMath(s) {
  if (!s) return s;
  var out = repairCorruptMath(String(s));
  out = out.replace(/\$\$([\s\S]+?)\$\$/g, "$1").replace(/\$([^$\n]+?)\$/g, "$1");
  out = out.replace(/\\left\s*/g, "").replace(/\\right\s*/g, "");
  out = out.replace(/\\frac\s*\{\s*\(([^{}]*)\)\s*\}\s*\{\s*\(([^{}]*)\)\s*\}/g, "\\frac{$1}{$2}");
  return out;
}
function parseAIJson(text) {
  if (!text || !text.trim()) return null;
  var jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  var raw = repairModelJson(jsonMatch[0]);
  try {
    return JSON.parse(raw);
  } catch (e) {
  }
  var attempts = 0;
  for (var i = raw.length - 1; i > 0 && attempts < 200; i--) {
    if (raw.charAt(i) === "}") {
      attempts++;
      try {
        return JSON.parse(raw.substring(0, i + 1));
      } catch (e) {
      }
    }
  }
  var stack = [];
  var inStr = false;
  var esc = false;
  for (var j = 0; j < raw.length; j++) {
    var ch = raw.charAt(j);
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === "{") stack.push("}");
      else if (ch === "[") stack.push("]");
      else if (ch === "}" || ch === "]") {
        if (stack.length) stack.pop();
      }
    }
  }
  if (stack.length > 0 && stack.length <= 8) {
    var repaired = raw;
    if (inStr || esc) repaired += '"';
    while (stack.length) {
      repaired += stack.pop();
    }
    try {
      return JSON.parse(repaired);
    } catch (e) {
    }
  }
  return null;
}
function mergeQuestionsAndAnswers(questions, answers) {
  if (!Array.isArray(questions)) questions = [];
  if (!Array.isArray(answers)) answers = [];
  var byIndex = {};
  answers.forEach(function(a, ai) {
    if (!a || typeof a !== "object") return;
    var ix = typeof a.index === "number" ? a.index : parseInt(String(a.index), 10);
    if (isFinite(ix) && ix >= 0 && ix < questions.length && !byIndex[ix]) byIndex[ix] = a;
  });
  return questions.map(function(q, i) {
    q = splitEmbeddedOptions(q);
    var ans = byIndex[i] || answers[i];
    if (!ans && q.question) {
      var qNorm = q.question.trim().toLowerCase().replace(/\s+/g, " ").substring(0, 80);
      for (var j = 0; j < answers.length; j++) {
        var aQ = (answers[j].question || answers[j].q || "").trim().toLowerCase().replace(/\s+/g, " ").substring(0, 80);
        if (aQ && (aQ === qNorm || aQ.includes(qNorm) || qNorm.includes(aQ))) {
          ans = answers[j];
          break;
        }
      }
    }
    var qType = isWritingQuestion(q) ? "writing" : "mcq";
    var modelAnswer = ans && (ans.modelAnswer || ans.answer || ans.solution) || q.modelAnswer || "";
    var acceptedAnswers = ans && Array.isArray(ans.acceptedAnswers) ? ans.acceptedAnswers : Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers : [];
    var wsFields = {};
    ["sourcePage", "srcName", "table", "figure", "optionFigures"].forEach(function(k) {
      if (q[k] !== void 0 && q[k] !== null) wsFields[k] = q[k];
    });
    if (qType === "writing") {
      return Object.assign({
        type: "writing",
        question: q.question || "",
        options: [],
        correct: -1,
        points: q.points || 5,
        modelAnswer,
        acceptedAnswers
      }, wsFields);
    }
    var correctIdx = typeof q.correct === "number" ? q.correct : -1;
    var needsReview = false;
    var keyQuote = "";
    var confidence = "";
    if (ans && typeof ans.correct === "number" && ans.correct >= 0) {
      correctIdx = ans.correct;
      keyQuote = ans.keyQuote || "";
      confidence = ans.confidence || "high";
      if (confidence === "low") needsReview = true;
    } else {
      needsReview = true;
      confidence = "low";
    }
    if (correctIdx >= 0 && Array.isArray(q.options) && correctIdx >= q.options.length) {
      needsReview = true;
    }
    var outQ = Object.assign({
      type: "mcq",
      question: q.question || "",
      /* (ز43) سقف 8 اختيارات بدل 4 — كتب بتيجي بـ 5 و7 اختيارات */
      options: (q.options || ["", "", "", ""]).slice(0, 8),
      correct: correctIdx,
      points: q.points || 1,
      modelAnswer
    }, wsFields);
    if (needsReview) outQ.needsReview = true;
    if (keyQuote) outQ.keyQuote = keyQuote;
    if (confidence) outQ.confidence = confidence;
    return outQ;
  });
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
    var formData = await request.formData();
    var questionFile = formData.get("file") || formData.get("questionFile");
    var answerFile = formData.get("answerFile");
    var fileUrl = formData.get("fileUrl") || formData.get("questionUrl") || "";
    var answerUrl = formData.get("answerUrl") || "";
    var type = formData.get("type") || "exam";
    var grade = formData.get("grade") || "";
    console.log("[AI Extract] Request received:", {
      hasQuestionFile: !!(questionFile && questionFile.size > 0),
      hasAnswerFile: !!(answerFile && answerFile.size > 0),
      fileUrl: fileUrl ? "yes" : "no",
      answerUrl: answerUrl ? "yes" : "no",
      type,
      grade
    });
    if ((!questionFile || questionFile.size === 0) && !fileUrl.trim()) {
      return NextResponse.json({ error: "Upload a question file or enter a URL" }, { status: 400 });
    }
    var apiKey = process.env.GEMINI_API_KEY || "";
    if (!hasGeminiKey()) {
      console.error("[AI Extract] GEMINI_API_KEY not found in environment");
      return NextResponse.json({ error: "GEMINI_API_KEY not found \u2014 \u0623\u0636\u0641 \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0641\u064A Vercel Environment Variables \u0623\u0648 \u0645\u0644\u0641 .env.local" }, { status: 500 });
    }
    var qPart = null;
    var hasQuestionFile = questionFile && questionFile.size > 0;
    if (hasQuestionFile) {
      var qBase64 = await toBase64(questionFile);
      qPart = { inlineData: { mimeType: getMimeType(questionFile), data: qBase64 } };
    } else if (fileUrl.trim()) {
      try {
        var fetchedQ = await fetchRemoteFile(fileUrl.trim());
        if (!fetchedQ.ok || !fetchedQ.buffer) {
          return NextResponse.json({ error: "\u0641\u0634\u0644 \u062A\u062D\u0645\u064A\u0644 \u0645\u0644\u0641 \u0627\u0644\u0623\u0633\u0626\u0644\u0629: " + (fetchedQ.error || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629") }, { status: 400 });
        }
        var qBase64Url = fetchedQ.buffer.toString("base64");
        var ct = fetchedQ.mime || "";
        var qMime = ct.includes("pdf") ? "application/pdf" : ct.includes("png") ? "image/png" : ct.includes("webp") ? "image/webp" : ct.includes("image") ? ct : "image/jpeg";
        qPart = { inlineData: { mimeType: qMime, data: qBase64Url } };
      } catch (err) {
        return NextResponse.json({ error: "Failed to download question file" }, { status: 400 });
      }
    }
    var srcMediaId = "";
    try {
      var srcB64 = qPart && qPart.inlineData ? String(qPart.inlineData.data || "") : "";
      if (srcB64 && srcB64.length > 0 && srcB64.length < 15 * 1024 * 1024) {
        var srcName = hasQuestionFile && questionFile ? String(questionFile.name || "source") : String(fileUrl || "").split("/").pop() || "source";
        var srcMedia = await db.media.create({
          data: {
            filename: srcName.substring(0, 120),
            filePath: "extraction-source/" + Date.now(),
            fileType: qPart && qPart.inlineData && qPart.inlineData.mimeType || "application/octet-stream",
            fileSize: String(srcB64.length),
            data: srcB64,
            category: "extraction-source"
          }
        });
        srcMediaId = srcMedia.id;
      }
    } catch (eStore) {
      console.error("[AI Extract] source store failed (non-fatal):", eStore && eStore.message || eStore);
    }
    var aPart = null;
    var hasAnswerFile = answerFile && answerFile.size > 0;
    if (hasAnswerFile) {
      var aBase64 = await toBase64(answerFile);
      aPart = { inlineData: { mimeType: getMimeType(answerFile), data: aBase64 } };
    } else if (answerUrl.trim()) {
      try {
        var fetchedA = await fetchRemoteFile(answerUrl.trim());
        if (fetchedA.ok && fetchedA.buffer) {
          var aBase64Url = fetchedA.buffer.toString("base64");
          var aCt = fetchedA.mime || "";
          var aMime = aCt.includes("pdf") ? "application/pdf" : aCt.includes("png") ? "image/png" : aCt.includes("webp") ? "image/webp" : aCt.includes("image") ? aCt : "image/jpeg";
          aPart = { inlineData: { mimeType: aMime, data: aBase64Url } };
        }
      } catch (err) {
      }
    }
    var twoFilesMode = !!qPart && !!aPart;
    if (!twoFilesMode) {
      var singlePrompt = buildSingleFilePrompt(grade, type);
      var singleParts = [{ text: singlePrompt }, qPart];
      var singleRes = await callGemini(apiKey, singleParts);
      if (!singleRes.ok) {
        return NextResponse.json({ error: "AI error: " + singleRes.error }, { status: 500 });
      }
      var extracted = parseAIJson(singleRes.text);
      if (!extracted) {
        return NextResponse.json({ error: "Could not parse AI response", raw: (singleRes.text || "").substring(0, 500) }, { status: 500 });
      }
      var missingAnswers = (extracted.questions || []).filter(function(q) {
        return !(q.modelAnswer || q.answer || "").trim();
      });
      if (missingAnswers.length > 0) {
        console.log("[AI Extract] Found", missingAnswers.length, "questions with empty modelAnswer. Running smart answer pass (extract-or-solve)...");
        var answersPrompt = buildAnswersOnlyPrompt(grade, type, extracted.questions);
        var answersParts = [{ text: answersPrompt }, qPart];
        var answersRes = await callGemini(apiKey, answersParts);
        if (answersRes.ok) {
          var answersData = parseAIJson(answersRes.text);
          if (answersData && Array.isArray(answersData.answers)) {
            var ansByIx = {};
            answersData.answers.forEach(function(a) {
              if (!a || typeof a !== "object") return;
              var ix = typeof a.index === "number" ? a.index : parseInt(String(a.index), 10);
              if (isFinite(ix) && ix >= 0 && ix < extracted.questions.length) ansByIx[ix] = a;
            });
            extracted.questions = extracted.questions.map(function(q, i) {
              var ans = ansByIx[i] || answersData.answers[i];
              if (ans) {
                return Object.assign({}, q, {
                  modelAnswer: q.modelAnswer || ans.modelAnswer || ans.answer || "",
                  acceptedAnswers: Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.length > 0 ? q.acceptedAnswers : Array.isArray(ans.acceptedAnswers) ? ans.acceptedAnswers : [],
                  correct: q.type === "writing" || q.type === "essay" ? -1 : typeof ans.correct === "number" ? ans.correct : typeof q.correct === "number" ? q.correct : 0
                });
              }
              return q;
            });
          }
        }
      }
      return await finalizeExtracted(Object.assign({}, extracted, { sourceMediaId: srcMediaId }), type, grade, false);
    }
    var questionsPrompt = buildQuestionsOnlyPrompt(grade, type);
    var questionsParts = [{ text: questionsPrompt }, qPart];
    var questionsRes = await callGemini(apiKey, questionsParts);
    if (!questionsRes.ok) {
      return NextResponse.json({ error: "AI error extracting questions: " + questionsRes.error }, { status: 500 });
    }
    var questionsData = parseAIJson(questionsRes.text);
    if (!questionsData || !Array.isArray(questionsData.questions) || questionsData.questions.length === 0) {
      return NextResponse.json({ error: "Could not extract questions from questions file", raw: (questionsRes.text || "").substring(0, 500) }, { status: 500 });
    }
    var answersPrompt = buildAnswersOnlyPrompt(grade, type, questionsData.questions);
    var answersParts = [{ text: answersPrompt }, aPart];
    var answersRes = await callGemini(apiKey, answersParts);
    var answersData = { answers: [] };
    if (answersRes.ok) {
      answersData = parseAIJson(answersRes.text) || { answers: [] };
      if (!Array.isArray(answersData.answers)) {
        if (Array.isArray(answersData.questions)) {
          answersData.answers = answersData.questions;
        } else {
          answersData.answers = [];
        }
      }
    }
    var mergedQuestions = mergeQuestionsAndAnswers(questionsData.questions, answersData.answers || []);
    var extracted2 = {
      title: questionsData.title || type + " - " + grade,
      content: questionsData.content || "",
      questions: mergedQuestions,
      answerKey: typeof answersData === "object" ? answersData.answerKey || "" : ""
    };
    return await finalizeExtracted(Object.assign({}, extracted2, { sourceMediaId: srcMediaId }), type, grade, true);
  } catch (error) {
    console.error("AI extract error:", error);
    return NextResponse.json({ error: "Error: " + (error.message || "Unknown") }, { status: 500 });
  }
}
function buildSingleFilePrompt(grade, type) {
  var lines = [];
  lines.push("You are an expert math teacher. I will give you ONE document containing math questions AND their answers.");
  lines.push("Extract questions AND their answers from this single document.");
  lines.push("");
  lines.push("IMPORTANT: Extract ONLY the questions that actually exist in the document. Do NOT invent, create, or add any questions that are not in the document.");
  lines.push("If the document has 5 questions, extract exactly those 5. If it has 20, extract all 20.");
  lines.push("NUMBERING COVERAGE (most important \u2014 the teacher loses questions if you skip): if the document shows numbered questions (1., 2., 3., \u2026), your output MUST contain EVERY number that appears \u2014 exactly ONE object per number, in the same order. NEVER skip, merge, or drop any question number, even if two questions start with the same words (they are DIFFERENT questions).");
  lines.push('PICTURE-ONLY QUESTIONS (very common in primary math books): a question that is only a drawing/picture/figure with little or no text MUST STILL be extracted \u2014 return it with question text "" (empty) plus its "figure" bbox. NEVER drop a question just because it has no text.');
  lines.push("");
  lines.push("There are TWO types of questions you should extract:");
  lines.push('1. "mcq" - Multiple Choice Questions: the document shows ANSWER CHOICES under the question (A/B/C/D letters, numbered choices, boxes, or any listed options).');
  lines.push('2. "writing" - Essay/Written Questions: NO answer choices are printed under the question \u2014 the student writes the full solution themselves.');
  lines.push('DECISIVE CLASSIFICATION RULE (follow it EXACTLY): choices/options printed under the question \u2192 "mcq". NO choices printed \u2192 "writing". The VERB in the question NEVER decides the type: math questions that say "Solve", "Find x", "Calculate", "Simplify" are STILL "mcq" whenever choices are listed under them. Only classify "writing" when the document truly shows no choices at all.');
  lines.push('IMAGE-CHOICE RULE (2026-W45 \u2014 mandatory): a question whose choices are PICTURES / FIGURES / GRAPHS (not text) is STILL "mcq": return "options" as an array of empty strings with the SAME length as the number of picture-choices, and put each choice picture in "optionFigures" aligned by index. NEVER label a picture-choices question as "writing" and NEVER flatten its choices into text.');
  lines.push("");
  lines.push('For "mcq" questions:');
  lines.push("- Copy the EXACT question text from the document (translate to English if needed)");
  lines.push("- Copy the EXACT options from the document (translate to English if needed)");
  lines.push("- If the document has fewer than 4 options, add plausible wrong options");
  lines.push("- If the document has no options, create 4 options with the correct answer included");
  lines.push("- Set correct answer index (0=A, 1=B, 2=C, 3=D)");
  lines.push("- Provide a modelAnswer with the step-by-step solution");
  lines.push("");
  lines.push('For "writing" questions:');
  lines.push("- Copy the EXACT question text from the document");
  lines.push("- Set options to empty array []");
  lines.push("- Set correct to -1");
  lines.push("- Provide a modelAnswer with the COMPLETE step-by-step solution (this is the reference answer for grading)");
  lines.push('- Set acceptedAnswers to an array of acceptable final answers (e.g. ["5", "x=5", "x = 5"])');
  lines.push("");
  lines.push("Rules:");
  lines.push("- ALL output text in English");
  lines.push("- ENGLISH ONLY GUARANTEE (\u063231 \u2014 the teacher REQUIRES it): EVERY word you output \u2014 question text, options, modelAnswer, acceptedAnswers, title, content \u2014 MUST be ENGLISH. NEVER output a single Arabic character anywhere. If the document text is Arabic, TRANSLATE it to natural English (same meaning, same numbers) and output only the English.");
  lines.push("- MATH FORMAT (very important \u2014 the platform renders this format as real math):");
  lines.push("  * Powers: use the ^ symbol \u2014 x^2, y^5, 2^12. The platform renders them as REAL superscripts (x\xB2).");
  lines.push("  * Fractions: EVERY fraction must use the marker \\frac{numerator}{denominator} \u2014 the platform renders it as a REAL stacked fraction (numerator above a bar, denominator below).");
  lines.push("    Example: \\frac{2^4}{2^3} renders as 2\u2074 above 2\xB3 with a fraction bar.");
  lines.push("    Do NOT wrap the whole numerator or denominator in parentheses: write \\frac{2^4}{2^3} NOT \\frac{(2^4)}{(2^3)}.");
  lines.push("    Parentheses are allowed ONLY when they are part of the math itself, e.g. \\frac{(a+1)(a-1)}{a-1}.");
  lines.push("    NEVER write fractions as a/b or \xBE or with \xF7 \u2014 ALWAYS use the \\frac{numerator}{denominator} marker (also inside options and acceptedAnswers).");
  lines.push("  * Square root: \u221A (e.g. \u221A9 = 3) | Cube root: \u221B | Fourth root: \u221C");
  lines.push("  * Multiplication: \xD7 (e.g. 2 \xD7 3 = 6) | Division: \xF7 | Pi: \u03C0 | Plus/minus: \xB1");
  lines.push("  * Less/greater than: < > \u2264 \u2265 | NOT equal: \u2260 | Approximate: \u2248 | Angle: \u2220 | Degree: \xB0 | Percent: %");
  lines.push('  * Do NOT write "squared", "cubed", "to the power of" as words.');
  lines.push("  * Do NOT use any other LaTeX: no $ signs, no \\sqrt, no \\times, no \\left, no \\right, no markdown (**, *, #). The ONLY LaTeX allowed is \\frac{numerator}{denominator}.");
  lines.push("- Do NOT add questions from outside the document");
  lines.push("- Do NOT skip any question from the document");
  lines.push("- Preserve the order of questions as they appear in the document");
  lines.push("- Match each question with its correct answer/solution");
  lines.push("");
  lines.push("");
  lines.push("WORKSHEET STRUCTURE (very important \u2014 many worksheet questions contain TABLES and GRAPHS):");
  lines.push('- For EVERY question include "sourcePage": the 1-based page number of the source document where the question appears (a single-page document \u2192 1).');
  lines.push('- If you are told the source file label, also include "srcName": that label (e.g. "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0648\u0644"). Otherwise omit srcName.');
  lines.push('- TABLES: if the question shows a table, return "table" reproducing it EXACTLY: {"headers":["x","f(x)","(x, f(x))"],"rows":[[{"t":"-2"},{"t":"","blank":true},{"t":"","blank":true}]]}.');
  lines.push('  * Printed cells \u2192 {"t":"<exact printed text>"}. Cells the STUDENT must fill \u2192 {"t":"","blank":true}.');
  lines.push("  * Do NOT blank printed cells, and do NOT fill the blank cells \u2014 the student writes inside them.");
  lines.push("  * TABLE FIDELITY (\u063231 \u2014 the teacher requires EXACT tables): copy the table EXACTLY as printed \u2014 SAME number of columns, SAME column order (left \u2192 right exactly as printed), SAME row order (top \u2192 bottom), SAME cell values in their original cells. NEVER reverse, rotate, transpose, merge, split or re-order columns or rows.");
  lines.push("HARD RULE \u2014 FIGURES: for EVERY question (and every MCQ option) that contains or depends on any drawing, graph, plotted curve, geometric shape, diagram, chart, or image-based table: you MUST return figure/optionFigures data:");
  lines.push('  * question-level "figure":{"page":N,"bbox":{"x":..,"y":..,"w":..,"h":..}}');
  lines.push('  * option-level "optionFigures":[{"page":N,"bbox":{...}} or null, ...] aligned with the options array.');
  lines.push("  * bbox = tight rectangle around the drawing INCLUDING its axes/labels, as FRACTIONS of the whole page image (0..1, x/y = top-left).");
  lines.push("  * NEVER convert a drawing into text: do NOT describe the graph, do NOT write coordinate tables or step-by-step plotting inside question text or modelAnswer.");
  lines.push('  * modelAnswer = concise final results only (example: "axis of symmetry: x = 3, maximum value = 4").');
  lines.push("  * If unsure whether something is a figure, treat it AS a figure. Options that are pure images get empty string text plus their optionFigures entry.");
  lines.push('- modelAnswer must include the expected table values when applicable (e.g. "f(-1)=5, f(0)=3 \u2192 points (-1,5), (0,3)").');
  lines.push("");
  lines.push("SMART ANSWER RULE (very important \u2014 the teacher relies on this):");
  lines.push("* If the document CONTAINS the answer for a question \u2192 extract THAT exact answer as written in the document.");
  lines.push("* If a question has NO answer anywhere in the document \u2192 SOLVE it yourself completely: you are an expert math teacher, so produce a correct, clear, step-by-step solution that matches the grade curriculum level (Grade: " + grade + ").");
  lines.push("* (\u063233 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u0631: \xAB\u0633\u0648\u0627\u0621 \u0628\u0627\u0644\u0627\u062C\u0627\u0628\u0629 \u0623\u0648 \u0645\u0634 \u0628\u0627\u0644\u0627\u062C\u0627\u0628\u0629 \u0647\u0648 \u0628\u064A\u062D\u0644\xBB) For MCQ questions you solved yourself: set correct = the 0-based index of YOUR chosen answer among the options \u2014 NEVER -1.");
  lines.push("* NEVER leave modelAnswer empty. EVERY question must end up with a full modelAnswer (extracted from the document OR solved by you).");
  lines.push("* For writing questions you solved yourself, also fill acceptedAnswers with the acceptable final answers.");
  lines.push("- Grade: " + grade + " | Type: " + type);
  lines.push("");
  lines.push("Return ONE single valid JSON object \u2014 no text before or after, no markdown fences, no fields outside the object:");
  lines.push('{"title":"...","content":"...","questions":[{"type":"mcq","question":"...","options":["A","B","C","D"],"correct":0,"points":1,"modelAnswer":"step by step solution","sourcePage":1},{"type":"writing","question":"...","options":[],"correct":-1,"points":5,"modelAnswer":"full step by step solution","acceptedAnswers":["5","x=5"],"sourcePage":1,"table":{"headers":["x","f(x)"],"rows":[[{"t":"-1"},{"t":"","blank":true}]]},"figure":{"page":1,"bbox":{"x":0.05,"y":0.3,"w":0.4,"h":0.35}}}],"answerKey":""}');
  return lines.join("\n");
}
function buildQuestionsOnlyPrompt(grade, type) {
  var lines = [];
  lines.push("You are an expert math teacher. I will give you ONE document containing math QUESTIONS ONLY (no answers).");
  lines.push("Extract ONLY the questions from this document. Do NOT extract or invent any answers.");
  lines.push("");
  lines.push("IMPORTANT: Extract ONLY the questions that actually exist in the document. Do NOT invent, create, or add any questions that are not in the document.");
  lines.push("If the document has 5 questions, extract exactly those 5. If it has 20, extract all 20.");
  lines.push("NUMBERING COVERAGE (most important \u2014 the teacher loses questions if you skip): if the document shows numbered questions (1., 2., 3., \u2026), your output MUST contain EVERY number that appears \u2014 exactly ONE object per number, in the same order. NEVER skip, merge, or drop any question number, even if two questions start with the same words (they are DIFFERENT questions).");
  lines.push('PICTURE-ONLY QUESTIONS (very common in primary math books): a question that is only a drawing/picture/figure with little or no text MUST STILL be extracted \u2014 return it with question text "" (empty) plus its "figure" bbox. NEVER drop a question just because it has no text.');
  lines.push("");
  lines.push("There are TWO types of questions you should extract:");
  lines.push('1. "mcq" - Multiple Choice Questions: the document shows ANSWER CHOICES under the question (A/B/C/D letters, numbered choices, boxes, or any listed options).');
  lines.push('2. "writing" - Essay/Written Questions: NO answer choices are printed under the question \u2014 the student writes the full solution themselves.');
  lines.push('DECISIVE CLASSIFICATION RULE (follow it EXACTLY): choices/options printed under the question \u2192 "mcq". NO choices printed \u2192 "writing". The VERB in the question NEVER decides the type: math questions that say "Solve", "Find x", "Calculate", "Simplify" are STILL "mcq" whenever choices are listed under them. Only classify "writing" when the document truly shows no choices at all.');
  lines.push('IMAGE-CHOICE RULE (2026-W45 \u2014 mandatory): a question whose choices are PICTURES / FIGURES / GRAPHS (not text) is STILL "mcq": return "options" as an array of empty strings with the SAME length as the number of picture-choices, and put each choice picture in "optionFigures" aligned by index. NEVER label a picture-choices question as "writing" and NEVER flatten its choices into text.');
  lines.push("");
  lines.push('For "mcq" questions:');
  lines.push("- Copy the EXACT question text from the document (translate to English if needed)");
  lines.push("- Copy the EXACT options from the document (translate to English if needed)");
  lines.push("- If the document has fewer than 4 options, add plausible wrong options");
  lines.push("- If the document has no options, create 4 options (correct index will be filled later from answer key, just set 0 for now)");
  lines.push("- Set correct to 0 (will be corrected later from answer key)");
  lines.push('- Set modelAnswer to empty string "" (will be filled from answer key)');
  lines.push("");
  lines.push('For "writing" questions:');
  lines.push("- Copy the EXACT question text from the document");
  lines.push("- Set options to empty array []");
  lines.push("- Set correct to -1");
  lines.push('- Set modelAnswer to empty string "" (will be filled from answer key)');
  lines.push("- Set acceptedAnswers to empty array [] (will be filled from answer key)");
  lines.push("");
  lines.push("Rules:");
  lines.push("- ALL output text in English");
  lines.push("- ENGLISH ONLY GUARANTEE (\u063231 \u2014 the teacher REQUIRES it): EVERY word you output \u2014 question text, options \u2014 MUST be ENGLISH. NEVER output a single Arabic character anywhere. If the document text is Arabic, TRANSLATE it to natural English (same meaning, same numbers) and output only the English.");
  lines.push("- MATH FORMAT (very important \u2014 the platform renders this format as real math):");
  lines.push("  * Powers: use the ^ symbol \u2014 x^2, y^5, 2^12. The platform renders them as REAL superscripts.");
  lines.push("  * Fractions: EVERY fraction must use the marker \\frac{numerator}{denominator} \u2014 rendered as a REAL stacked fraction (numerator above a bar, denominator below). Example: \\frac{3}{4}.");
  lines.push("    Do NOT wrap the whole numerator or denominator in parentheses: write \\frac{2^4}{2^3} NOT \\frac{(2^4)}{(2^3)}.");
  lines.push("    NEVER write fractions as a/b or \xBE or with \xF7 \u2014 ALWAYS use the \\frac{numerator}{denominator} marker (also inside options arrays).");
  lines.push("  * Use \u221A for square root, \u221B for cube root, \xD7 for multiplication, \xF7 for division, \u03C0 for pi.");
  lines.push("  * Do NOT use any other LaTeX: no $ signs, no \\sqrt, no \\times, no \\left, no \\right, no markdown. The ONLY LaTeX allowed is \\frac{numerator}{denominator}.");
  lines.push("- Do NOT add questions from outside the document");
  lines.push("- Do NOT skip any question from the document");
  lines.push("- Preserve the order of questions as they appear in the document");
  lines.push("- Grade: " + grade + " | Type: " + type);
  lines.push("");
  lines.push("WORKSHEET STRUCTURE (very important \u2014 many worksheet questions contain TABLES and GRAPHS):");
  lines.push('- For EVERY question include "sourcePage": the 1-based page number of the source document where the question appears (a single-page document \u2192 1).');
  lines.push('- TABLES: if the question shows a table, return "table" reproducing it EXACTLY: {"headers":["x","f(x)","(x, f(x))"],"rows":[[{"t":"-2"},{"t":"","blank":true},{"t":"","blank":true}]]}.');
  lines.push('  * Printed cells \u2192 {"t":"<exact printed text>"}. Cells the STUDENT must fill \u2192 {"t":"","blank":true}.');
  lines.push("  * Do NOT blank printed cells, and do NOT fill the blank cells \u2014 the student writes inside them.");
  lines.push("  * TABLE FIDELITY (\u063231 \u2014 the teacher requires EXACT tables): copy the table EXACTLY as printed \u2014 SAME number of columns, SAME column order (left \u2192 right exactly as printed), SAME row order (top \u2192 bottom), SAME cell values in their original cells. NEVER reverse, rotate, transpose, merge, split or re-order columns or rows.");
  lines.push("HARD RULE \u2014 FIGURES: for EVERY question (and every MCQ option) that contains or depends on any drawing, graph, plotted curve, geometric shape, diagram, chart, or image-based table: you MUST return figure/optionFigures data:");
  lines.push('  * question-level "figure":{"page":N,"bbox":{"x":..,"y":..,"w":..,"h":..}}');
  lines.push('  * option-level "optionFigures":[{"page":N,"bbox":{...}} or null, ...] aligned with the options array.');
  lines.push("  * bbox = tight rectangle around the drawing INCLUDING its axes/labels, as FRACTIONS of the whole page image (0..1, x/y = top-left).");
  lines.push("  * NEVER convert a drawing into text: do NOT describe the graph, do NOT write coordinate tables or step-by-step plotting inside question text or modelAnswer.");
  lines.push('  * modelAnswer = concise final results only (example: "axis of symmetry: x = 3, maximum value = 4").');
  lines.push("  * If unsure whether something is a figure, treat it AS a figure. Options that are pure images get empty string text plus their optionFigures entry.");
  lines.push("");
  lines.push("Return ONE single valid JSON object \u2014 no text before or after, no markdown fences, no fields outside the object:");
  lines.push('{"title":"...","content":"...","questions":[{"type":"mcq","question":"...","options":["A","B","C","D"],"correct":0,"points":1,"modelAnswer":"","sourcePage":1},{"type":"writing","question":"...","options":[],"correct":-1,"points":5,"modelAnswer":"","acceptedAnswers":[],"sourcePage":1,"table":{"headers":["x","f(x)"],"rows":[[{"t":"-1"},{"t":"","blank":true}]]},"figure":{"page":1,"bbox":{"x":0.05,"y":0.3,"w":0.4,"h":0.35}}}]}');
  return lines.join("\n");
}
function buildAnswersOnlyPrompt(grade, type, questions) {
  var lines = [];
  lines.push("You are an expert math teacher. I will give you ONE document containing ANSWERS / answer key for math questions.");
  lines.push("Extract the answer for EACH question. The answers should match the questions I list below.");
  lines.push("");
  lines.push("Here are the questions extracted from a separate questions document (in order):");
  questions.forEach(function(q, i) {
    var qType = isWritingQuestion(q) ? "writing" : "mcq";
    if (qType === "mcq") {
      lines.push(i + 1 + ". [MCQ] " + (q.question || ""));
      if (Array.isArray(q.options) && q.options.length > 0) {
        lines.push("   Options: " + q.options.map(function(o, oi) {
          return String.fromCharCode(65 + oi) + ") " + o;
        }).join(" | "));
      }
    } else {
      lines.push(i + 1 + ". [WRITING] " + (q.question || ""));
    }
    if (q.table && Array.isArray(q.table.rows) && q.table.rows.length > 0) {
      var tHead = Array.isArray(q.table.headers) ? q.table.headers.join(" | ") : "";
      var tRows = q.table.rows.map(function(row) {
        if (!Array.isArray(row)) return "";
        return row.map(function(cell) {
          var isBlank = cell && typeof cell === "object" && cell.blank === true;
          return isBlank ? "____" : String((cell && typeof cell === "object" ? cell.t : cell) || "");
        }).join(" | ");
      }).join(" ; ");
      lines.push("   Table: " + (tHead ? tHead + " :: " : "") + tRows);
    }
  });
  lines.push("");
  lines.push("For EACH question above, find its answer in the answer-key document and return:");
  lines.push("- For MCQ: the correct option index (0=A, 1=B, 2=C, 3=D) and a step-by-step modelAnswer");
  lines.push("- For WRITING: a complete step-by-step modelAnswer AND an array of acceptedAnswers (acceptable final answers)");
  lines.push("");
  lines.push("WORKSHEET STRUCTURE (2026-\u064840-w):");
  lines.push('- Some questions have a fillable TABLE (shown above with ____ for the blank cells the student must fill). For those, the modelAnswer MUST include the expected table values row by row (e.g. "f(-1)=5, f(0)=3 \u2192 points (-1,5), (0,3)").');
  lines.push("- If a question has a figure/graph, NEVER flatten it into text \u2014 only provide the numeric/verbal answer; the figure itself is kept as an image crop.");
  lines.push("");
  lines.push("ACCURACY RULES (most important \u2014 the teacher complained about random answers):");
  lines.push('- READ the answer key EXACTLY as written. For MCQ the "correct" index MUST be the letter/number actually written in the key for that question (e.g. key says "12-B" \u2192 correct:1).');
  lines.push('- ALWAYS include "keyQuote": the exact text you read from the key for that question (like "12-B" or "Q5: x=7"). This proves you read it, do not invent it.');
  lines.push('- ALWAYS include "confidence": "high" when the key clearly states the answer, "low" when the key is ambiguous, unreadable, or the answer is not there.');
  lines.push('- If the answer for a question is NOT clearly found in the key \u2192 set "correct": -1 (MCQ) and confidence "low" \u2014 NEVER guess a letter. Still provide your best modelAnswer (marked as solved by you).');
  lines.push("- Watch out for common traps: shifted numbering (answer 5 belongs to question 6), columns read in the wrong order, and answer letters written next to the PREVIOUS question. Verify the question number in the key matches before assigning.");
  lines.push("- Match by the question NUMBER first; only fall back to matching by text when the key has no numbers.");
  lines.push("");
  lines.push("SMART RULE: If the answer for a question IS found in the document \u2192 extract it exactly as written in the document.");
  lines.push("If the answer is NOT found in the document \u2192 SOLVE that question yourself completely: expert math teacher, correct, clear step-by-step solution matching the grade curriculum level (Grade: " + grade + ') \u2014 and mark confidence "low".');
  lines.push("NEVER return empty values: EVERY question must get a complete modelAnswer (extracted OR solved by you). For writing questions also fill acceptedAnswers.");
  lines.push("");
  lines.push("Rules:");
  lines.push("- ALL output text in English");
  lines.push("- ENGLISH ONLY GUARANTEE (\u063231 \u2014 the teacher REQUIRES it): EVERY word you output \u2014 modelAnswer, acceptedAnswers, keyQuote \u2014 MUST be ENGLISH. NEVER output a single Arabic character anywhere. If the key or the question is Arabic, output the natural English translation (same meaning, same numbers).");
  lines.push("- MATH FORMAT (very important \u2014 the platform renders this format as real math):");
  lines.push("  * Powers: use the ^ symbol \u2014 x^2, y^5, 2^12 (rendered as REAL superscripts).");
  lines.push('  * In modelAnswer / acceptedAnswers write every fraction as \\frac{numerator}{denominator} \u2014 rendered as a REAL stacked fraction. Example: "\\frac{3}{4}". NEVER write a/b or \xBE.');
  lines.push("  * Do NOT wrap the whole numerator or denominator in parentheses: write \\frac{2^4}{2^3} NOT \\frac{(2^4)}{(2^3)}.");
  lines.push("  * Use proper Unicode symbols: \u221A \xD7 \xF7 \u03C0 \u2264 \u2265 \u2260 \u2248 \u2220 \xB0. Do NOT use other LaTeX ($, \\sqrt, \\times\u2026) or markdown.");
  lines.push('- The "answers" array MUST have the same length and order as the questions above');
  lines.push('- Each answer object MUST have an "index" field matching the question number (0-based)');
  lines.push("");
  lines.push("Return ONE single valid JSON object \u2014 no text before or after, no markdown fences, no fields outside the object:");
  lines.push('{"answers":[{"index":0,"correct":0,"confidence":"high","keyQuote":"1-A","modelAnswer":"step by step"},{"index":1,"correct":-1,"confidence":"low","keyQuote":"","modelAnswer":"full solution","acceptedAnswers":["5","x=5"]}]}');
  return lines.join("\n");
}
async function finalizeExtracted(extracted, type, grade, twoFilesMode) {
  if (!extracted.title) {
    extracted.title = type + " - " + grade;
  }
  if (!extracted.content) {
    extracted.content = "";
  }
  if (!Array.isArray(extracted.questions)) {
    extracted.questions = [];
  }
  if (!extracted.answerKey) {
    extracted.answerKey = "";
  }
  extracted.questions = extracted.questions.map(function(q) {
    q = splitEmbeddedOptions(q);
    var qType = isWritingQuestion(q) ? "writing" : "mcq";
    var worksheet = {};
    var spN = parseInt(String(q.sourcePage), 10);
    if (isFinite(spN) && spN > 0) worksheet.sourcePage = spN;
    if (q.srcName && String(q.srcName).trim()) worksheet.srcName = String(q.srcName).trim();
    if (q.table && Array.isArray(q.table.rows)) worksheet.table = q.table;
    if (q.figure && q.figure.bbox) worksheet.figure = q.figure;
    if (Array.isArray(q.optionFigures)) worksheet.optionFigures = q.optionFigures;
    if (q._figureSplitPending) worksheet._figureSplitPending = q._figureSplitPending;
    var withWs = function(obj) {
      return Object.assign({}, obj, worksheet);
    };
    if (qType === "writing") {
      return withWs({
        type: "writing",
        question: normalizeMath(q.question || ""),
        options: [],
        correct: -1,
        points: q.points || 5,
        modelAnswer: normalizeMath(q.modelAnswer || q.answer || ""),
        acceptedAnswers: (Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers : []).map(function(a) {
          return normalizeMath(String(a));
        })
      });
    }
    return withWs({
      type: "mcq",
      question: normalizeMath(q.question || ""),
      /* (و45) لو الاختيارات صور من غير نص — بنملأ نص فاضي بنفس عدد رسومات الاختيارات
         عشان الفهارس تبقى متوافقة والسؤال يفضل اختياري صور مش مقالي */
      options: (function() {
        var opts = Array.isArray(q.options) ? q.options.slice() : [];
        if (opts.length === 0 && Array.isArray(q.optionFigures) && q.optionFigures.length > 0) {
          for (var ofi = 0; ofi < q.optionFigures.length; ofi++) opts.push("");
        }
        if (opts.length === 0) opts = ["", "", "", ""];
        return opts.slice(0, 8).map(function(o) {
          return normalizeMath(String(o));
        });
      })(),
      correct: typeof q.correct === "number" ? q.correct : 0,
      points: q.points || 1,
      modelAnswer: normalizeMath(q.modelAnswer || "")
    });
  });
  var mcqCount = extracted.questions.filter(function(q) {
    return q.type === "mcq";
  }).length;
  var writingCount = extracted.questions.filter(function(q) {
    return q.type === "writing";
  }).length;
  extracted.stats = { mcq: mcqCount, writing: writingCount, total: extracted.questions.length, twoFilesMode };
  try {
    extracted.questions = await ensureEnglishQuestions(extracted.questions);
    if (containsArabicStr(extracted.title)) {
      var tEn = await ensureEnglishText(String(extracted.title));
      if (tEn) extracted.title = tEn;
    }
  } catch (eEn) {
  }
  return NextResponse.json({ success: true, extracted });
}
function containsArabicStr(s) {
  return typeof s === "string" && /[\u0600-\u06FF]/.test(s);
}
