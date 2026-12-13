// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { ensureArenaTables } from "@/lib/arena";
import { callGemini, hasGeminiKey, parseGeminiJson } from "@/lib/gemini";
import { verifyAdminRequest } from "@/lib/admin-session";
import ZAI from "z-ai-web-dev-sdk";
export const runtime = "nodejs";
export const maxDuration = 60;
async function youtubeMeta(url) {
  try {
    var ctl = new AbortController();
    var to = setTimeout(function() {
      ctl.abort();
    }, 7e3);
    var res = await fetch("https://www.youtube.com/oembed?url=" + encodeURIComponent(url) + "&format=json", { signal: ctl.signal });
    clearTimeout(to);
    if (!res.ok) return null;
    var j = await res.json();
    return { title: String(j.title || ""), author: String(j.author_name || "") };
  } catch (e) {
    return null;
  }
}
var MM_SYSTEM = [
  "You are an expert educational mind-map builder for a math platform (Maths Genius).",
  "\u0633\u0648\u0641 \u062A\u0633\u062A\u0644\u0645 \u0645\u062D\u062A\u0648\u0649 \u062F\u0631\u0633 (\u0639\u0646\u0648\u0627\u0646 \u0641\u064A\u062F\u064A\u0648 \u0623\u0648 \u0646\u0635 \u0645\u0627\u062F\u0629 \u062F\u0631\u0627\u0633\u064A\u0629) \u0648\u0645\u0645\u0643\u0646 \u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0627\u0644\u0645\u062F\u0631\u0633 \u2014 \u0642\u062F \u064A\u0643\u0648\u0646 \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629.",
  "\u0623\u0646\u062A \u0639\u0627\u064A\u0632 \u0627\u0644\u062E\u0631\u064A\u0637\u0629 \u0643\u0644\u0647\u0627 **\u0628\u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629** (2026-\u0648106 \u2014 \u0637\u0644\u0628 \u0627\u0644\u0645\u062F\u0631\u0633 \u0627\u0644\u0635\u0631\u064A\u062D):",
  "- The main node = the lesson title (translated to English if the source is Arabic).",
  "- 4-7 main branches: key concepts, laws/formulas, examples, common mistakes.",
  "- Each main branch gets 2-4 sub-branches (details/steps/numbers).",
  '- Each node may carry a short "note" (formula/quick fact) \u2014 ALSO IN ENGLISH.',
  "- Write formulas as plain text (a/b for fractions, x^2 for powers) \u2014 NO LaTeX.",
  "- CRITICAL: labels + notes + title + summary MUST be in ENGLISH. Do NOT output Arabic anywhere.",
  "Return JSON only, in exactly this shape:",
  '{"title":"Lesson Title","summary":"two-line summary","root":{"label":"Title","note":"","children":[{"label":"Branch","note":"formula","children":[{"label":"Detail","note":""}]}]}}'
].join("\n");
function buildUserContent(meta, text, notes) {
  var parts = [];
  if (meta && meta.title) parts.push("\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648: \xAB" + meta.title + "\xBB" + (meta.author ? " (\u0642\u0646\u0627\u0629: " + meta.author + ")" : ""));
  if (text) parts.push("\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0645\u0627\u062F\u0629:\n" + String(text).slice(0, 6e3));
  if (notes) parts.push("\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0627\u0644\u0645\u062F\u0631\u0633: " + String(notes).slice(0, 1e3));
  parts.push("\u0627\u0639\u0645\u0644 \u0627\u0644\u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u0630\u0647\u0646\u064A\u0629 (JSON \u0628\u0633).");
  return parts.join("\n\n");
}
function normalizeMap(parsed, fallbackTitle) {
  try {
    let normNode = function(n) {
      var out = { id: nid(), label: String(n.label || n.title || "").slice(0, 120) };
      if (n.note || n.formula || n.desc) out.note = String(n.note || n.formula || n.desc).slice(0, 240);
      var kids = n.children || n.kids || [];
      if (Array.isArray(kids) && kids.length > 0) out.children = kids.slice(0, 6).map(normNode);
      return out;
    };
    var root = parsed && (parsed.root || parsed.map || parsed);
    if (!root || !String(root.label || root.title || "").trim()) return null;
    var idc = 0;
    var nid = function() {
      return "n" + ++idc;
    };
    var title = String(parsed.title || root.label || fallbackTitle || "\u062E\u0631\u064A\u0637\u0629 \u0630\u0647\u0646\u064A\u0629");
    var summary = String(parsed.summary || "").slice(0, 400);
    var rootNode = normNode(root);
    if (!rootNode.children || rootNode.children.length === 0) return null;
    return { title, summary, root: rootNode };
  } catch (e) {
    return null;
  }
}
function heuristicMap(meta, text, notes, sourceType) {
  var title = meta && meta.title || (notes ? notes.slice(0, 60) : text ? String(text).slice(0, 60) : "\u062F\u0631\u0633 \u0631\u064A\u0627\u0636\u064A\u0627\u062A");
  var idc = 0;
  var nid = function() {
    return "n" + ++idc;
  };
  var branches = [];
  if (text) {
    var lines = String(text).split(/\n+/).map(function(s) {
      return s.trim();
    }).filter(function(s) {
      return s.length > 8;
    }).slice(0, 4);
    for (var i = 0; i < lines.length; i++) {
      branches.push({
        id: nid(),
        label: lines[i].slice(0, 80),
        children: [{ id: nid(), label: "\u0634\u0631\u062D \u0648\u062E\u0637\u0648\u0627\u062A \u0627\u0644\u062D\u0644", note: "" }, { id: nid(), label: "\u0645\u062B\u0627\u0644 \u062A\u0637\u0628\u064A\u0642\u064A", note: "" }]
      });
    }
  }
  if (branches.length < 3) {
    branches = [
      { id: nid(), label: "\u0627\u0644\u0645\u0641\u0627\u0647\u064A\u0645 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629", note: "\u0641\u0647\u0645 \u0627\u0644\u0645\u0635\u0637\u0644\u062D\u0627\u062A \u0642\u0628\u0644 \u0627\u0644\u062D\u0644", children: [{ id: nid(), label: "\u062A\u0639\u0631\u064A\u0641\u0627\u062A \u0648\u0645\u0635\u0637\u0644\u062D\u0627\u062A", note: "" }, { id: nid(), label: "\u0634\u0631\u0648\u0637 \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645", note: "" }] },
      { id: nid(), label: "\u0627\u0644\u0642\u0648\u0627\u0646\u064A\u0646 \u0648\u0627\u0644\u0642\u0648\u0627\u0639\u062F", note: notes ? notes.slice(0, 200) : "\u0627\u0643\u062A\u0628 \u0627\u0644\u0642\u0648\u0627\u0646\u064A\u0646 \u0647\u0646\u0627 \u0645\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648", children: [{ id: nid(), label: "\u0627\u0644\u0642\u0627\u0646\u0648\u0646 \u0627\u0644\u0631\u0626\u064A\u0633\u064A", note: "" }, { id: nid(), label: "\u062A\u062D\u0648\u064A\u0644\u0627\u062A \u0645\u0647\u0645\u0629", note: "" }] },
      { id: nid(), label: "\u0623\u0645\u062B\u0644\u0629 \u0645\u062D\u0644\u0648\u0644\u0629", children: [{ id: nid(), label: "\u0645\u062B\u0627\u0644 \u0633\u0647\u0644", note: "" }, { id: nid(), label: "\u0645\u062B\u0627\u0644 \u0635\u0639\u0628", note: "" }] },
      { id: nid(), label: "\u0623\u062E\u0637\u0627\u0621 \u0634\u0627\u0626\u0639\u0629", note: "\u062E\u062F \u0628\u0627\u0644\u0643 \u0645\u0646 \u062F\u0648\u0644 \u0641\u064A \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646", children: [{ id: nid(), label: "\u063A\u0644\u0637\u0629 \u0627\u0644\u0625\u0634\u0627\u0631\u0627\u062A", note: "" }, { id: nid(), label: "\u0646\u0633\u064A\u0627\u0646 \u0627\u0644\u0648\u062D\u062F\u0627\u062A", note: "" }] }
    ];
  }
  return {
    title,
    summary: sourceType === "youtube" ? "\u062E\u0631\u064A\u0637\u0629 \u0627\u0633\u062A\u0631\u0634\u0627\u062F\u064A\u0629 \u0645\u0646 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u062F\u0631\u0633 \u2014 \u0632\u0648\u062F \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0648\u0627\u0639\u0645\u0644 \u062A\u0648\u0644\u064A\u062F \u062A\u0627\u0646\u064A \u0644\u0644\u062F\u0642\u0629" : "\u062E\u0631\u064A\u0637\u0629 \u0627\u0633\u062A\u0631\u0634\u0627\u062F\u064A\u0629 \u0645\u0646 \u0627\u0644\u0645\u0627\u062F\u0629 \u0627\u0644\u0645\u0631\u0641\u0648\u0639\u0629",
    root: { id: nid(), label: title.slice(0, 100), children: branches }
  };
}
async function zaiMindMap(userContent) {
  try {
    var zai = await ZAI.create();
    var t = null;
    var completion = await Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "assistant", content: MM_SYSTEM },
          { role: "user", content: userContent }
        ],
        thinking: { type: "disabled" }
      }),
      new Promise(function(_, rej) {
        t = setTimeout(function() {
          rej(new Error("timeout"));
        }, 45e3);
      })
    ]);
    if (t) try {
      clearTimeout(t);
    } catch (e) {
    }
    var text = completion?.choices?.[0]?.message?.content || "";
    var parsed = parseGeminiJson(String(text || ""));
    if (!parsed) return null;
    return normalizeMap(parsed, "");
  } catch (e) {
    return null;
  }
}
async function geminiMindMap(userContent) {
  try {
    if (!hasGeminiKey()) return null;
    var res = await callGemini({
      parts: [{ text: MM_SYSTEM + "\n\n" + userContent }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 4096 },
      timeoutMs: 4e4
    });
    if (!res || !res.ok || !res.text) return null;
    var parsed = parseGeminiJson(res.text);
    if (!parsed) return null;
    return normalizeMap(parsed, "");
  } catch (e) {
    return null;
  }
}
export async function GET() {
  try {
    var adminMmGet = await verifyAdminRequest();
    if (!adminMmGet) {
      return NextResponse.json({ ok: false, error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    await ensureArenaTables();
    var rows = await db.$queryRawUnsafe("SELECT * FROM MindMap ORDER BY createdAt DESC LIMIT 100");
    var maps = (rows || []).map(function(m) {
      var data = {};
      try {
        data = JSON.parse(String(m.data || "{}"));
      } catch (e) {
      }
      return {
        id: m.id,
        videoId: String(m.videoId || ""),
        title: String(m.title || ""),
        sourceType: String(m.sourceType || ""),
        sourceUrl: String(m.sourceUrl || ""),
        sourceName: String(m.sourceName || ""),
        data,
        createdAt: String(m.createdAt || "")
      };
    });
    return NextResponse.json({ ok: true, maps });
  } catch (e) {
    return NextResponse.json({ ok: false, error: "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u062A\u062D\u0645\u064A\u0644" }, { status: 500 });
  }
}
export async function POST(request) {
  try {
    var adminMmPost = await verifyAdminRequest();
    if (!adminMmPost) {
      return NextResponse.json({ ok: false, error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    await ensureArenaTables();
    var body = await request.json().catch(function() {
      return {};
    });
    var action = String(body.action || "");
    if (action === "generate") {
      var sourceType = String(body.sourceType || "youtube");
      var youtubeUrl = String(body.youtubeUrl || "").trim();
      var text = String(body.text || "").trim();
      var notes = String(body.notes || "").trim();
      var meta = null;
      if (sourceType === "youtube") {
        if (!youtubeUrl || !/youtube\.com|youtu\.be/i.test(youtubeUrl)) {
          return NextResponse.json({ ok: false, error: "\u0627\u0644\u0635\u0642 \u0644\u064A\u0646\u0643 \u064A\u0648\u062A\u064A\u0648\u0628 \u0635\u062D\u064A\u062D" }, { status: 400 });
        }
        meta = await youtubeMeta(youtubeUrl);
        if (!meta) meta = { title: "", author: "" };
        if (!meta.title && !notes) {
          return NextResponse.json({ ok: false, error: "\u0645\u0639\u0631\u0641\u0646\u0627\u0634 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u2014 \u0627\u0643\u062A\u0628 \u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0639\u0646 \u0627\u0644\u062F\u0631\u0633 \u0641\u064A \u0627\u0644\u062E\u0627\u0646\u0629 \u062A\u062D\u062A \u0648\u0642\u0631\u0628 \u062A\u0648\u0644\u064A\u062F \u062A\u0627\u0646\u064A" }, { status: 422 });
        }
      } else {
        if (!text && !notes) {
          return NextResponse.json({ ok: false, error: "\u0627\u0644\u0635\u0642 \u0646\u0635 \u0627\u0644\u0645\u0627\u062F\u0629 \u0623\u0648 \u0627\u0643\u062A\u0628 \u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0639\u0646 \u0627\u0644\u062F\u0631\u0633" }, { status: 400 });
        }
      }
      var userContent = buildUserContent(meta, text, notes);
      var map = await zaiMindMap(userContent);
      if (!map) map = await geminiMindMap(userContent);
      var usedAi = !!map;
      if (!map) map = heuristicMap(meta, text, notes, sourceType);
      return NextResponse.json({ ok: true, ai: usedAi, map });
    }
    if (action === "save") {
      var mapToSave = body.map;
      if (!mapToSave || !mapToSave.root) {
        return NextResponse.json({ ok: false, error: "\u0645\u0641\u064A\u0634 \u062E\u0631\u064A\u0637\u0629 \u0646\u0642\u062F\u0631 \u0646\u062D\u0641\u0638\u0647\u0627" }, { status: 400 });
      }
      var id = "mm_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      var title = String(body.title || mapToSave.title || "\u062E\u0631\u064A\u0637\u0629 \u0630\u0647\u0646\u064A\u0629").slice(0, 160);
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "INSERT INTO MindMap (id, videoId, title, sourceType, sourceUrl, sourceName, data, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          id,
          String(body.videoId || ""),
          title,
          String(body.sourceType || "youtube"),
          String(body.sourceUrl || ""),
          String(body.sourceName || ""),
          JSON.stringify(mapToSave)
        );
      });
      return NextResponse.json({ ok: true, id });
    }
    if (action === "delete") {
      await safeWrite(function() {
        return db.$executeRawUnsafe("DELETE FROM MindMap WHERE id = ?", String(body.id || ""));
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "link") {
      var linkId = String(body.id || "");
      if (!linkId) return NextResponse.json({ ok: false, error: "\u0645\u0641\u064A\u0634 \u062E\u0631\u064A\u0637\u0629 \u0645\u062D\u062F\u062F\u0629" }, { status: 400 });
      var linkVideoId = String(body.videoId || "").trim();
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE MindMap SET videoId = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?", linkVideoId, linkId);
      });
      return NextResponse.json({ ok: true, videoId: linkVideoId });
    }
    return NextResponse.json({ ok: false, error: "\u0623\u0643\u0634\u0646 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641" }, { status: 400 });
  } catch (e) {
    console.error("[admin/mindmap POST] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u0633\u062A\u0648\u062F\u064A\u0648 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 500 });
  }
}
