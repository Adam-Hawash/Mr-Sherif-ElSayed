"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  Eye,
  FileText,
  Lightbulb,
  ListOrdered,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { chunkedUpload } from "@/lib/chunked-upload";
var AR_MONTHS = ["\u064A\u0646\u0627\u064A\u0631", "\u0641\u0628\u0631\u0627\u064A\u0631", "\u0645\u0627\u0631\u0633", "\u0623\u0628\u0631\u064A\u0644", "\u0645\u0627\u064A\u0648", "\u064A\u0648\u0646\u064A\u0648", "\u064A\u0648\u0644\u064A\u0648", "\u0623\u063A\u0633\u0637\u0633", "\u0633\u0628\u062A\u0645\u0628\u0631", "\u0623\u0643\u062A\u0648\u0628\u0631", "\u0646\u0648\u0641\u0645\u0628\u0631", "\u062F\u064A\u0633\u0645\u0628\u0631"];
function cairoToday() {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(/* @__PURE__ */ new Date());
  } catch (e) {
    return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  }
}
function fmtDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ""));
  if (!m) return String(v || "\u2014");
  return String(parseInt(m[3], 10)) + " " + AR_MONTHS[parseInt(m[2], 10) - 1] + " " + m[1];
}
function addDaysKey(key, add) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
  if (!m) return String(key || "");
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + add));
  return d.toISOString().slice(0, 10);
}
var SEP_LINE = /^[=\-_*~•·]{3,}$/;
var NUM_START = /^\s*(\d{1,3}|[٠-٩]{1,3}|[أ-ى]|[A-Za-z])\s*[.):\-،:]\s*/;
var ABJAD = "\u0623\u0628\u062C\u062F\u0647\u0648\u0632\u062D\u0637\u064A\u0643\u0644\u0645\u0646\u0633\u0639\u0641\u0635\u0642\u0631\u0634\u062A\u062B\u062E\u0630\u0636\u0638\u063A";
function normAbjad(c) {
  if (c === "\u0627" || c === "\u0625" || c === "\u0622") return "\u0623";
  if (c === "\u0649") return "\u064A";
  if (c === "\u0629") return "\u0647";
  return c;
}
function numToken(line) {
  const m = NUM_START.exec(line);
  if (!m) return null;
  const tok = m[1];
  if (/^\d{1,3}$/.test(tok)) return { type: "digit", value: parseInt(tok, 10) };
  if (/^[٠-٩]{1,3}$/.test(tok)) {
    var v = parseInt(tok.replace(/[٠-٩]/g, function(c) {
      return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(c));
    }), 10);
    return isNaN(v) ? null : { type: "digit", value: v };
  }
  if (/[أ-ى]/.test(tok)) {
    const idx = ABJAD.indexOf(normAbjad(tok));
    return idx < 0 ? null : { type: "letter", value: idx + 1 };
  }
  const L = tok.toLowerCase();
  if (L >= "a" && L <= "z") return { type: "letter", value: L.charCodeAt(0) - 96 };
  return null;
}
function toFacts(blocks, stripNum) {
  const out = [];
  for (var i = 0; i < blocks.length; i++) {
    const ls = blocks[i].map(function(l) {
      return l.trim();
    }).filter(Boolean);
    if (!ls.length) continue;
    let first = ls[0];
    if (stripNum) first = first.replace(NUM_START, "");
    out.push({ title: "", body: [first].concat(ls.slice(1)).join("\n") });
  }
  return out;
}
function parseFacts(raw) {
  const text = String(raw || "").replace(/\r\n?/g, "\n").trim();
  if (!text) return [];
  const lines = text.split("\n");
  let blocks = [];
  let cur = [];
  var sawSep = false;
  cur = [];
  blocks = [];
  for (var i = 0; i < lines.length; i++) {
    if (SEP_LINE.test(lines[i].trim())) {
      sawSep = true;
      if (cur.length) {
        blocks.push(cur);
        cur = [];
      }
    } else {
      cur.push(lines[i]);
    }
  }
  if (cur.length) blocks.push(cur);
  if (sawSep && blocks.length >= 2) return toFacts(blocks);
  var cands = [];
  for (var j = 0; j < lines.length; j++) {
    const t = numToken(lines[j]);
    if (t && lines[j].trim().length > 2) cands.push({ line: j, value: t.value, type: t.type });
  }
  if (cands.length >= 2) {
    var picked = [];
    var expected = -1;
    for (var c = 0; c < cands.length; c++) {
      if (!picked.length || cands[c].type === picked[0].type && cands[c].value === expected) {
        picked.push(cands[c]);
        expected = cands[c].value + 1;
      }
    }
    if (picked.length >= 2) {
      blocks = [];
      const pre = lines.slice(0, picked[0].line);
      if (pre.map(function(l) {
        return l.trim();
      }).filter(Boolean).length) blocks.push(pre);
      for (var k = 0; k < picked.length; k++) {
        const end = k + 1 < picked.length ? picked[k + 1].line : lines.length;
        blocks.push(lines.slice(picked[k].line, end));
      }
      return toFacts(blocks, true);
    }
  }
  blocks = [];
  cur = [];
  for (var p = 0; p < lines.length; p++) {
    if (!lines[p].trim()) {
      if (cur.length) {
        blocks.push(cur);
        cur = [];
      }
    } else {
      cur.push(lines[p]);
    }
  }
  if (cur.length) blocks.push(cur);
  if (blocks.length >= 2) return toFacts(blocks);
  return [{ title: "", body: text }];
}
function distributeDays(facts, days, startKey) {
  const n = facts.length;
  if (!n) return [];
  const d = Math.max(1, Math.min(60, Math.floor(Number(days) || n)));
  const out = [];
  if (n <= d) {
    for (var i = 0; i < n; i++) {
      out.push({ dateKey: addDaysKey(startKey, i), title: facts[i].title, body: facts[i].body });
    }
  } else {
    for (var j = 0; j < d; j++) {
      const a = Math.floor(n * j / d);
      const b = Math.floor(n * (j + 1) / d);
      const slice = facts.slice(a, Math.max(b, a + 1));
      if (!slice.length) continue;
      out.push({
        dateKey: addDaysKey(startKey, j),
        title: slice.length === 1 ? slice[0].title : "",
        body: slice.map(function(s) {
          return (s.title ? s.title + "\n" : "") + s.body;
        }).filter(Boolean).join("\n\n")
      });
    }
  }
  return out;
}
async function extractDocxText(f) {
  const u8 = new Uint8Array(await f.arrayBuffer());
  const dv = new DataView(u8.buffer);
  var eocd = -1;
  for (var i = u8.length - 22; i >= 0 && i >= u8.length - 22 - 65558; i--) {
    if (dv.getUint32(i, true) === 101010256) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("\u0627\u0644\u0645\u0644\u0641 \u0645\u0634 \u0645\u0644\u0641 Word \u0633\u0644\u064A\u0645 (.docx) \u2014 \u0627\u062D\u0641\u0638\u0647 \u0628\u0635\u064A\u063A\u0629 txt \u0623\u0648 \u0627\u0644\u0635\u0642 \u0627\u0644\u0646\u0635");
  var count = dv.getUint16(eocd + 10, true);
  var ptr = dv.getUint32(eocd + 16, true);
  for (var e = 0; e < count; e++) {
    if (ptr + 46 > u8.length || dv.getUint32(ptr, true) !== 33639248) break;
    var method = dv.getUint16(ptr + 10, true);
    var compSize = dv.getUint32(ptr + 20, true);
    var nameLen = dv.getUint16(ptr + 28, true);
    var extraLen = dv.getUint16(ptr + 30, true);
    var cmtLen = dv.getUint16(ptr + 32, true);
    var lho = dv.getUint32(ptr + 42, true);
    var name = new TextDecoder().decode(u8.subarray(ptr + 46, ptr + 46 + nameLen));
    if (name === "word/document.xml") {
      if (lho + 30 > u8.length) throw new Error("\u0645\u0644\u0641 \u0627\u0644\u0640 Word \u062A\u0627\u0644\u0641");
      var lhName = dv.getUint16(lho + 26, true);
      var lhExtra = dv.getUint16(lho + 28, true);
      var start = lho + 30 + lhName + lhExtra;
      var data = u8.subarray(start, Math.min(start + compSize, u8.length));
      var xmlBytes;
      if (method === 0) {
        xmlBytes = data;
      } else if (method === 8) {
        try {
          const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
          xmlBytes = new Uint8Array(await new Response(stream).arrayBuffer());
        } catch (e2) {
          throw new Error("\u0627\u0644\u0645\u062A\u0635\u0641\u062D \u062F\u0647 \u0645\u0634 \u0628\u064A\u062F\u0639\u0645 \u0641\u0643 \u0645\u0644\u0641\u0627\u062A Word \u2014 \u0627\u0633\u062A\u062E\u062F\u0645 \u0645\u0644\u0641 txt \u0623\u0648 \u0627\u0644\u0635\u0642 \u0627\u0644\u0646\u0635 \u0645\u0628\u0627\u0634\u0631\u0629");
        }
      } else {
        throw new Error("\u0637\u0631\u064A\u0642\u0629 \u0636\u063A\u0637 \u0627\u0644\u0645\u0644\u0641 \u0645\u0634 \u0645\u062F\u0639\u0648\u0645\u0629 \u2014 \u0627\u062D\u0641\u0638\u0647 \u0628\u0635\u064A\u063A\u0629 txt \u0623\u0648 \u0627\u0644\u0635\u0642 \u0627\u0644\u0646\u0635 \u0645\u0628\u0627\u0634\u0631\u0629");
      }
      return docxXmlToText(new TextDecoder("utf-8").decode(xmlBytes));
    }
    ptr += 46 + nameLen + extraLen + cmtLen;
  }
  throw new Error("\u0645\u0641\u064A\u0634 \u0646\u0635 \u062C\u0648\u0647 \u0645\u0644\u0641 \u0627\u0644\u0640 Word \u2014 \u0627\u062D\u0641\u0638\u0647 \u0628\u0635\u064A\u063A\u0629 txt \u0623\u0648 \u0627\u0644\u0635\u0642 \u0627\u0644\u0646\u0635 \u0645\u0628\u0627\u0634\u0631\u0629");
}
function docxXmlToText(xml) {
  const paras = xml.split(/<\/w:p>/);
  const lines = [];
  for (var i = 0; i < paras.length; i++) {
    const m = paras[i].match(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g);
    if (!m) continue;
    const t = m.map(function(x) {
      return x.replace(/<[^>]*>/g, "");
    }).join("").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function(_all, n) {
      return String.fromCharCode(Number(n));
    }).replace(/&amp;/g, "&");
    if (t.trim()) lines.push(t);
  }
  return lines.join("\n");
}
async function readBatchFile(f) {
  const name = (f.name || "").toLowerCase();
  if (/\.docx$/.test(name)) return await extractDocxText(f);
  if (/\.(txt|md|csv|text)$/.test(name) || f.type && f.type.indexOf("text/") === 0) {
    return await f.text();
  }
  throw new Error("\u0627\u0644\u0635\u064A\u063A\u0629 \u062F\u064A \u0645\u0634 \u0645\u062F\u0639\u0648\u0645\u0629 \u2014 \u0627\u0631\u0641\u0639 \u0645\u0644\u0641 txt \u0623\u0648 docx (Word) \u0623\u0648 \u0627\u0644\u0635\u0642 \u0627\u0644\u0646\u0635 \u0645\u0628\u0627\u0634\u0631\u0629");
}
var QUICK_DAYS = [5, 6, 7, 10, 14, 20];
export function DailyInfoAdmin({ adminId }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [mode, setMode] = useState("one");
  const [editId, setEditId] = useState("");
  const [fKind, setFKind] = useState("info");
  const [fDate, setFDate] = useState(cairoToday());
  const [fTitle, setFTitle] = useState("");
  const [fBody, setFBody] = useState("");
  const [fActive, setFActive] = useState(true);
  const [fMediaPath, setFMediaPath] = useState("");
  const [fMediaName, setFMediaName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteFor, setDeleteFor] = useState(null);
  const fileRef = useRef(null);
  const [bKind, setBKind] = useState("info");
  const [bStart, setBStart] = useState(cairoToday());
  const [bDays, setBDays] = useState(7);
  const [bRaw, setBRaw] = useState("");
  const [batchSaving, setBatchSaving] = useState(false);
  const [bFileBusy, setBFileBusy] = useState(false);
  const batchFileRef = useRef(null);
  const load = useCallback(async function() {
    try {
      const res = await fetch("/api/daily-info?adminId=" + encodeURIComponent(adminId));
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && Array.isArray(data.items)) {
        setItems(data.items);
      } else {
        toast.error(String(data && data.error || "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    }
    setLoading(false);
  }, [adminId]);
  useEffect(function() {
    const kick = setTimeout(function() {
      load();
    }, 0);
    return function() {
      clearTimeout(kick);
    };
  }, [load]);
  const parsedFacts = useMemo(function() {
    return parseFacts(bRaw);
  }, [bRaw]);
  const factsCount = parsedFacts.length;
  const [daysTouched, setDaysTouched] = useState(false);
  useEffect(function() {
    if (factsCount > 0 && !daysTouched) setBDays(factsCount);
  }, [factsCount, daysTouched]);
  const batchPlan = useMemo(function() {
    return distributeDays(parsedFacts, bDays, bStart);
  }, [parsedFacts, bDays, bStart]);
  const [planEdits, setPlanEdits] = useState(null);
  const [editIdx, setEditIdx] = useState(-1);
  useEffect(function() {
    setPlanEdits(null);
    setEditIdx(-1);
  }, [bRaw, bDays, bStart]);
  const effectivePlan = planEdits || batchPlan;
  const updatePlanItem = function(i, field, v) {
    setPlanEdits(function(prev) {
      const arr = (prev || batchPlan).slice();
      if (!arr[i]) return prev;
      const next = { dateKey: arr[i].dateKey, title: arr[i].title, body: arr[i].body };
      if (field === "title") next.title = v;
      else next.body = v;
      arr[i] = next;
      return arr;
    });
  };
  const removePlanItem = function(i) {
    setPlanEdits(function(prev) {
      const arr = (prev || batchPlan).slice();
      arr.splice(i, 1);
      return arr;
    });
    if (editIdx === i) setEditIdx(-1);
  };
  const mergePlanItem = function(i) {
    setPlanEdits(function(prev) {
      const arr = (prev || batchPlan).slice();
      if (i <= 0 || !arr[i] || !arr[i - 1]) return prev;
      const p = arr[i - 1];
      const c = arr[i];
      arr[i - 1] = {
        dateKey: p.dateKey,
        title: p.title,
        body: [p.body, c.title, c.body].map(function(x) {
          return String(x || "").trim();
        }).filter(Boolean).join("\n")
      };
      arr.splice(i, 1);
      return arr;
    });
    if (editIdx === i) setEditIdx(-1);
  };
  const resetForm = function() {
    setEditId("");
    setFKind("info");
    setFDate(cairoToday());
    setFTitle("");
    setFBody("");
    setFActive(true);
    setFMediaPath("");
    setFMediaName("");
  };
  const openEdit = function(it) {
    setMode("one");
    setEditId(it.id);
    setFKind(it.kind === "wisdom" ? "wisdom" : "info");
    setFDate(/^\d{4}-\d{2}-\d{2}$/.test(it.dateKey) ? it.dateKey : cairoToday());
    setFTitle(it.title || "");
    setFBody(it.body || "");
    setFActive(!!it.active);
    setFMediaPath(it.mediaPath || "");
    setFMediaName(it.mediaName || "");
    try {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
    }
  };
  const pickMedia = async function(f) {
    if (!f) return;
    const name = (f.name || "").toLowerCase();
    if (!f.type.startsWith("image/") && name.indexOf(".pdf") < 0) {
      toast.error("\u0644\u0627\u0632\u0645 \u0635\u0648\u0631\u0629 \u0623\u0648 PDF");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      toast.error("\u0627\u0644\u0645\u0644\u0641 \u0643\u0628\u064A\u0631 \u062C\u062F\u064B\u0627 \u2014 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 10MB");
      return;
    }
    setUploading(true);
    try {
      const data = await chunkedUpload(f, "daily-info", function() {
      });
      setFMediaPath(String(data.filePath || ""));
      setFMediaName(String(f.name || "\u0645\u0644\u0641").slice(0, 120));
      toast.success("\u0627\u0644\u0645\u0644\u0641 \u0627\u062A\u062E\u0632\u0646 \u2705 \u2014 \u0647\u064A\u0638\u0647\u0631 \u0644\u0644\u0637\u0627\u0644\u0628 \u0645\u0639 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629");
    } catch (e) {
      toast.error(String(e && e.message || "\u0641\u0634\u0644 \u0631\u0641\u0639 \u0627\u0644\u0645\u0644\u0641 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const pickBatchFile = async function(f) {
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) {
      toast.error("\u0627\u0644\u0645\u0644\u0641 \u0643\u0628\u064A\u0631 \u062C\u062F\u064B\u0627 \u2014 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 15MB");
      return;
    }
    setBFileBusy(true);
    try {
      const text = await readBatchFile(f);
      if (!text.trim()) {
        toast.error("\u0645\u0641\u064A\u0634 \u0646\u0635 \u0642\u0627\u0628\u0644 \u0644\u0644\u0642\u0631\u0627\u0621\u0629 \u0641\u064A \u0627\u0644\u0645\u0644\u0641 \u062F\u0647");
      } else {
        setBRaw(text);
        toast.success("\u0627\u062A\u0642\u0631\u0627 \u0627\u0644\u0645\u0644\u0641 \u2014 \u0631\u0627\u062C\u0639 \u0627\u0644\u062A\u0642\u0633\u064A\u0645 \u062A\u062D\u062A \u062B\u0645 \u0627\u062D\u0641\u0638");
      }
    } catch (e) {
      toast.error(String(e && e.message || "\u0641\u0634\u0644 \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0645\u0644\u0641"));
    } finally {
      setBFileBusy(false);
      if (batchFileRef.current) batchFileRef.current.value = "";
    }
  };
  const save = async function() {
    if (!fTitle.trim() && !fBody.trim() && !fMediaPath) {
      toast.error("\u0627\u0643\u062A\u0628 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629 \u0623\u0648 \u0627\u0644\u062D\u0643\u0645\u0629 \u2014 \u0623\u0648 \u0627\u0631\u0641\u0639 \u0645\u0644\u0641");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        adminId,
        id: editId || void 0,
        dateKey: fDate,
        kind: fKind,
        title: fTitle.trim(),
        body: fBody.trim(),
        mediaPath: fMediaPath,
        mediaName: fMediaName,
        active: fActive
      };
      const res = await fetch("/api/daily-info", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success(editId ? "\u0627\u062A\u0639\u062F\u0644\u062A \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629 \u2705" : "\u0627\u062A\u062D\u0641\u0638\u062A \u2014 \u0627\u0644\u0637\u0627\u0644\u0628 \u0647\u064A\u0634\u0648\u0641\u0647\u0627 \u0623\u0648\u0644 \u0645\u0627 \u064A\u0641\u062A\u062D \u0627\u0644\u0645\u0646\u0635\u0629 \u{1F4A1}");
        resetForm();
        await load();
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u0627\u0644\u062D\u0641\u0638 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setSaving(false);
    }
  };
  const saveBatch = async function() {
    if (!effectivePlan.length) {
      toast.error("\u0645\u0641\u064A\u0634 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u2014 \u0627\u0644\u0635\u0642 \u0627\u0644\u0646\u0635 \u0623\u0648 \u0627\u0631\u0641\u0639 \u0645\u0644\u0641 \u0627\u0644\u0623\u0648\u0644");
      return;
    }
    setBatchSaving(true);
    try {
      const res = await fetch("/api/daily-info/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, kind: bKind, items: effectivePlan })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success("\u0627\u062A\u062D\u0641\u0638\u062A " + String(data.created || effectivePlan.length) + " \u0645\u0639\u0644\u0648\u0645\u0629 \u2014 \u0643\u0644 \u0645\u0639\u0644\u0648\u0645\u0629 \u0641\u064A \u064A\u0648\u0645\u0647\u0627 \u0648\u0627\u0644\u0637\u0627\u0644\u0628 \u0647\u064A\u0634\u0648\u0641\u0647\u0627 \u0623\u0648\u0644 \u0645\u0627 \u064A\u0641\u062A\u062D \u{1F4A1}");
        setBRaw("");
        await load();
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u062D\u0641\u0638 \u0627\u0644\u062F\u0641\u0639\u0629 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setBatchSaving(false);
    }
  };
  const doDelete = async function() {
    if (!deleteFor) return;
    const target = deleteFor;
    setDeleteFor(null);
    setBusy("delete:" + target.id);
    try {
      const res = await fetch("/api/daily-info?adminId=" + encodeURIComponent(adminId) + "&id=" + encodeURIComponent(target.id), { method: "DELETE" });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success("\u0627\u062A\u0645\u0633\u062D\u062A \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629 \u{1F5D1}\uFE0F");
        if (editId === target.id) resetForm();
        await load();
      } else {
        toast.error(String(data && data.error || "\u0641\u0634\u0644 \u0627\u0644\u0645\u0633\u062D \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setBusy("");
    }
  };
  const toggleActive = async function(it) {
    setBusy("toggle:" + it.id);
    try {
      const res = await fetch("/api/daily-info", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId,
          id: it.id,
          dateKey: it.dateKey,
          kind: it.kind,
          title: it.title,
          body: it.body,
          mediaPath: it.mediaPath,
          mediaName: it.mediaName,
          active: !it.active
        })
      });
      const data = await res.json().catch(function() {
        return null;
      });
      if (res.ok && data && data.ok) {
        toast.success(!it.active ? "\u0628\u0642\u062A \u0634\u063A\u0627\u0644\u0629 \u2014 \u0628\u062A\u0638\u0647\u0631 \u0644\u0644\u0637\u0644\u0627\u0628 \u2705" : "\u0627\u062A\u0648\u0642\u0641\u062A \u2014 \u0645\u0634 \u0628\u062A\u0638\u0647\u0631 \u0644\u0644\u0637\u0644\u0627\u0628 \u270B");
        await load();
      } else {
        toast.error(String(data && data.error || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629"));
      }
    } catch (e) {
      toast.error("\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A");
    } finally {
      setBusy("");
    }
  };
  return <div className="space-y-4">
      {
    /* هيدر شرح */
  }
      <div className="rounded-xl border border-sky-300/60 bg-sky-50/60 dark:border-sky-700/50 dark:bg-sky-950/20 p-3">
        <p className="flex items-center gap-1.5 text-sm font-bold text-sky-700 dark:text-sky-300">
          <Lightbulb className="h-4 w-4" />
          معلومة اليوم / حكمة اليوم — أول ما الطالب يفتح المنصة
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          معلومة واحدة: اكتب المعلومة واختار اليوم بتوقيت القاهرة (وتقدر ترفع ملف/صورة معاها).
          وملف كامل: حدد عدد الأيام (7 أو 6 أو 10 أو أي عدد) وارفع الملف — بيتقسم بالظبط زي ما كاتبها
          (فاصل أو ترقيم متسلسل أو سطر فاضي) وبتشوف المعاينة وتعدل فيها قبل الحفظ.
          الكارت هيظهر للكل على الصفحة الرئيسية حتى غير المسجلين، وبيفضل ثابت بعد تسجيل الدخول،
          وبيتقفل بس لما الطالب يدوس على الـ X — من غير أي وقت — ومش بيظهر تاني على نفس الجهاز.
        </p>
      </div>

      {
    /* الفورم */
  }
      <Card className="border-sky-300/70 dark:border-sky-700/70">
        <CardHeader className="pb-3">
          <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-lg">
            <span className="flex items-center gap-2">
              {mode === "batch" ? <ListOrdered className="h-5 w-5 text-sky-600" /> : editId ? <Pencil className="h-5 w-5 text-sky-600" /> : <Plus className="h-5 w-5 text-sky-600" />}
              {mode === "batch" ? "\u0645\u0644\u0641 \u0643\u0627\u0645\u0644 \u2014 \u0645\u0639\u0644\u0648\u0645\u0629 \u0644\u0643\u0644 \u064A\u0648\u0645" : editId ? "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629" : "\u0645\u0639\u0644\u0648\u0645\u0629 / \u062D\u0643\u0645\u0629 \u062C\u062F\u064A\u062F\u0629"}
            </span>
            <span className="flex items-center gap-2">
              <span className="flex rounded-lg border bg-muted/40 p-0.5">
                <Button type="button" size="sm" variant={mode === "one" ? "default" : "ghost"} className="h-8 gap-1 text-xs" onClick={function() {
    setMode("one");
  }}>
                  <Plus className="h-3.5 w-3.5" />معلومة واحدة
                </Button>
                <Button type="button" size="sm" variant={mode === "batch" ? "default" : "ghost"} className="h-8 gap-1 text-xs" onClick={function() {
    setMode("batch");
    if (editId) resetForm();
  }}>
                  <ListOrdered className="h-3.5 w-3.5" />ملف كامل
                </Button>
              </span>
              {editId && mode === "one" ? <Button variant="ghost" size="sm" onClick={resetForm} className="shrink-0">إلغاء التعديل</Button> : null}
            </span>
          </CardTitle>
        </CardHeader>

        {mode === "batch" ? (
    /* ============ وضع الملف الكامل — عدد أيام + تقسيم تلقائي ============ */
    <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium">النوع</label>
                <Select value={bKind} onValueChange={setBKind}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="info">💡 معلومة اليوم</SelectItem>
                    <SelectItem value="wisdom">🧠 حكمة اليوم</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">يوم البداية (بتوقيت القاهرة)</label>
                <Input type="date" dir="ltr" value={bStart} onChange={function(e) {
      setBStart(e.target.value || cairoToday());
    }} />
              </div>
            </div>

            {
      /* عدد الأيام — طلب المستر: يحدد 10 أو 6 أو 7 أو أي عدد — واختياره محترم */
    }
            <div>
              <label className="mb-1.5 block text-sm font-medium">عدد الأيام</label>
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_DAYS.map(function(n) {
      return <Button key={n} type="button" variant={bDays === n ? "default" : "outline"} size="sm" className="h-9 min-w-10 px-2.5 text-xs" onClick={function() {
        setDaysTouched(true);
        setBDays(n);
      }}>
                      {n}
                    </Button>;
    })}
                <Input
      type="number"
      dir="ltr"
      min={1}
      max={60}
      value={bDays}
      onChange={function(e) {
        setDaysTouched(true);
        setBDays(Math.max(1, Math.min(60, Math.floor(Number(e.target.value) || 1))));
      }}
      className="h-9 w-24"
      aria-label="عدد الأيام"
    />
                <span className="text-xs text-muted-foreground">يوم</span>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">بتتظبط لوحده على عدد المعلومات لأول مرة بس — وبعد ما تحددها بنفسك بنحترم اختيارك.</p>
            </div>

            {
      /* مصدر المعلومات — لصق أو ملف */
    }
            <div>
              <label className="mb-1.5 block text-sm font-medium">المعلومات — كل معلومة في يوم</label>
              <Textarea
      rows={10}
      value={bRaw}
      onChange={function(e) {
        setBRaw(e.target.value);
      }}
      placeholder={"\u0627\u0644\u0635\u0642 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0647\u0646\u0627 \u0623\u0648 \u0627\u0631\u0641\u0639 \u0645\u0644\u0641\u2026\n\n\u0628\u064A\u062A\u0642\u0633\u0645 \u0628\u0627\u0644\u0638\u0628\u0637 \u0632\u064A \u0645\u0627 \u0643\u0627\u062A\u0628\u0647\u0627 \u0644\u0645\u0627 \u064A\u0644\u0627\u0642\u064A:\n\u2022 \u0641\u0627\u0635\u0644 --- \u0628\u064A\u0646 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A\n\u2022 \u0623\u0648 \u062A\u0631\u0642\u064A\u0645 \u0645\u062A\u0633\u0644\u0633\u0644: 1. \u0645\u0639\u0644\u0648\u0645\u0629 \u0623\u0648\u0644 \u064A\u0648\u0645\n2. \u0645\u0639\u0644\u0648\u0645\u0629 \u062A\u0627\u0646\u064A \u064A\u0648\u0645\n3. \u2026 (\u0623\u0648 \u0661- \u0662- \u0663-)\n\u2022 \u0623\u0648 \u0633\u0637\u0631 \u0641\u0627\u0636\u064A \u0628\u064A\u0646 \u0643\u0644 \u0645\u0639\u0644\u0648\u0645\u0629 \u0648\u0627\u0644\u062A\u0627\u0646\u064A\u0629\n\u0648\u0627\u0644\u0644\u064A \u064A\u0638\u0647\u0631 \u0641\u064A \u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629 \u062A\u062D\u062A \u0647\u0648 \u0627\u0644\u0644\u064A \u0628\u064A\u062A\u062D\u0641\u0638 \u0628\u0627\u0644\u062D\u0631\u0641 \u2014 \u0648\u062A\u0642\u062F\u0631 \u062A\u0639\u062F\u0644 \u0623\u064A \u0645\u0639\u0644\u0648\u0645\u0629 \u0642\u0628\u0644 \u0627\u0644\u062D\u0641\u0638"}
    />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
      ref={batchFileRef}
      type="file"
      accept=".txt,.md,.csv,.docx,text/plain"
      className="hidden"
      onChange={function(e) {
        pickBatchFile(e.target.files && e.target.files[0]);
      }}
      aria-hidden="true"
      tabIndex={-1}
    />
                <Button type="button" variant="outline" size="sm" disabled={bFileBusy} onClick={function() {
      batchFileRef.current?.click();
    }} className="min-h-9 gap-1.5">
                  {bFileBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  {bFileBusy ? "\u062C\u0627\u0631\u064A \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0645\u0644\u0641\u2026" : "\u0627\u0631\u0641\u0639 \u0645\u0644\u0641 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A (txt \u0623\u0648 Word)"}
                </Button>
                {factsCount > 0 ? <Badge className="border-0 bg-sky-600 text-white text-[10px]">اتكتشفت {factsCount} معلومة</Badge> : <span className="text-[11px] text-muted-foreground">بيتقسم لما يلاقي: فاصل --- أو ترقيم متسلسل 1. 2. 3. أو سطر فاضي — ومفيش حاجة بتتفصل من عندنا</span>}
                {bRaw ? <Button type="button" variant="ghost" size="sm" className="h-7 text-[11px] text-red-600 hover:bg-red-500/10" onClick={function() {
      setBRaw("");
    }}>
                    <X className="h-3 w-3" />فضّي النص
                  </Button> : null}
              </div>
            </div>

            {
      /* پريفيو التوزيع — اللي تشوفه هنا هو اللي بيتحفظ بالحرف — عدّل/اشيل/ادمج براحتك */
    }
            {effectivePlan.length > 0 ? <div className="rounded-lg border bg-muted/30 p-2.5 space-y-2">
                <p className="text-xs font-bold">
                  معاينة التوزيع — {effectivePlan.length} معلومة (من {fmtDate(bStart)}) — عدّل براحتك قبل الحفظ
                </p>
                {factsCount > bDays ? <p className="rounded-md bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    المعلومات أكتر من الأيام — بعض الأيام هتاخد أكتر من معلومة ورا بعض بالترتيب.
                  </p> : null}
                {factsCount < bDays ? <p className="rounded-md bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    الأيام أكتر من المعلومات — كل معلومة في يومها ورا بعض، والأيام الزيادة من غير معلومة جديدة.
                  </p> : null}
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent">
                  {effectivePlan.map(function(p, i) {
      const dayNo = (() => {
        const t0 = Date.parse(bStart + "T00:00:00Z");
        const t1 = Date.parse(p.dateKey + "T00:00:00Z");
        if (isNaN(t0) || isNaN(t1)) return i + 1;
        return Math.round((t1 - t0) / 864e5) + 1;
      })();
      const editing = editIdx === i;
      return <div key={p.dateKey + ":" + i} className="rounded-md border bg-card px-2 py-1.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline" className="shrink-0 gap-1 text-[10px]"><CalendarDays className="h-3 w-3" />يوم {dayNo} — {fmtDate(p.dateKey)}</Badge>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label="تعديل المعلومة" title="تعديل" onClick={function() {
        setEditIdx(editing ? -1 : i);
      }}>
                              <Pencil className={editing ? "h-3.5 w-3.5 text-sky-600" : "h-3.5 w-3.5"} />
                            </Button>
                            <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label="دمج في اليوم اللي فوقه" title="دمج في اليوم اللي فوقه" disabled={i === 0} onClick={function() {
        mergePlanItem(i);
      }}>
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-600 hover:bg-red-500/10" aria-label="شيل المعلومة دي" title="شيل" onClick={function() {
        removePlanItem(i);
      }}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        {editing ? <div className="space-y-1.5">
                            <Input
        value={p.title}
        placeholder="العنوان (اختياري)"
        onChange={function(e) {
          updatePlanItem(i, "title", e.target.value);
        }}
        className="h-8 text-xs"
      />
                            <Textarea
        rows={3}
        value={p.body}
        placeholder="نص المعلومة"
        onChange={function(e) {
          updatePlanItem(i, "body", e.target.value);
        }}
        className="text-xs"
      />
                          </div> : <p className="min-w-0 whitespace-pre-wrap break-words text-[11px] leading-relaxed text-muted-foreground line-clamp-2">
                            {(p.title ? p.title + " \u2014 " : "") + p.body}
                          </p>}
                      </div>;
    })}
                </div>
              </div> : null}

            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={saveBatch} disabled={batchSaving || bFileBusy || !effectivePlan.length} className="bg-sky-600 text-white hover:bg-sky-700 gap-1.5">
                {batchSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                احفظ الدفعة{effectivePlan.length ? " (" + effectivePlan.length + " \u0645\u0639\u0644\u0648\u0645\u0629)" : ""}
              </Button>
              <span className="text-[11px] text-muted-foreground">اللي في المعاينة فوق هو اللي بيتحفظ بالحرف — وتقدر تعدل أي واحدة بعد الحفظ من القايمة تحت.</span>
            </div>
          </CardContent>
  ) : (
    /* ============ وضع المعلومة الواحدة — زي ما هو ============ */
    <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium">النوع</label>
                <Select value={fKind} onValueChange={setFKind}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="info">💡 معلومة اليوم</SelectItem>
                    <SelectItem value="wisdom">🧠 حكمة اليوم</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">اليوم (بتوقيت القاهرة)</label>
                <Input type="date" dir="ltr" value={fDate} onChange={function(e) {
      setFDate(e.target.value || cairoToday());
    }} />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-medium">العنوان (اختياري)</label>
                <Input value={fTitle} onChange={function(e) {
      setFTitle(e.target.value);
    }} placeholder="مثال: عجائب الأعداد الأولية" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-medium">المعلومة / الحكمة</label>
                <Textarea rows={4} value={fBody} onChange={function(e) {
      setFBody(e.target.value);
    }} placeholder="اكتب هنا اللي هيشوفه الطالب أول ما يفتح المنصة…" />
              </div>
            </div>

            {
      /* ملف/صورة مرفقة */
    }
            <div className="rounded-lg border bg-card p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-sm font-semibold"><FileText className="h-4 w-4 text-sky-600" />ملف/صورة مع المعلومة (اختياري)</label>
                {fMediaPath ? <Button variant="ghost" size="sm" className="h-7 text-[11px] text-red-600 hover:bg-red-500/10" onClick={function() {
      setFMediaPath("");
      setFMediaName("");
    }}>
                    <X className="h-3 w-3" />شيل الملف
                  </Button> : null}
              </div>
              <input
      ref={fileRef}
      type="file"
      accept="image/*,.pdf"
      className="hidden"
      onChange={function(e) {
        pickMedia(e.target.files && e.target.files[0]);
      }}
      aria-hidden="true"
      tabIndex={-1}
    />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={function() {
      fileRef.current?.click();
    }} className="min-h-9 gap-1.5">
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  {uploading ? "\u062C\u0627\u0631\u064A \u0627\u0644\u0631\u0641\u0639\u2026" : "\u0627\u062E\u062A\u0627\u0631 \u0635\u0648\u0631\u0629 \u0623\u0648 PDF"}
                </Button>
                {fMediaPath ? <Badge variant="outline" className="text-[10px]" dir="ltr">📎 {fMediaName || "\u0645\u0644\u0641"}</Badge> : null}
              </div>
              {fMediaPath && fMediaPath.indexOf(".pdf") < 0 ? (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img src={fMediaPath} alt="معاينة المرفق" className="max-h-40 rounded-lg border object-contain" />
    ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Switch checked={fActive} onCheckedChange={setFActive} aria-label="شغالة للطلاب" />
                <span className="text-xs font-medium">{fActive ? "\u0634\u063A\u0627\u0644\u0629 \u2014 \u0628\u062A\u0638\u0647\u0631 \u0644\u0644\u0637\u0644\u0627\u0628" : "\u0645\u062A\u0648\u0642\u0641\u0629 \u2014 \u0645\u062E\u0641\u064A\u0629"}</span>
              </div>
              <Button onClick={save} disabled={saving || uploading} className="bg-sky-600 text-white hover:bg-sky-700 gap-1.5">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {editId ? "\u0627\u062D\u0641\u0638 \u0627\u0644\u062A\u0639\u062F\u064A\u0644" : "\u0627\u062D\u0641\u0638 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629"}
              </Button>
            </div>
          </CardContent>
  )}
      </Card>

      {
    /* القايمة */
  }
      {loading ? <div className="space-y-3">
          {[0, 1, 2].map(function(i) {
    return <div key={i} className="h-20 w-full animate-pulse rounded-xl bg-muted" />;
  })}
        </div> : items.length === 0 ? <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">مفيش معلومات لسه — اكتب أول معلومة/حكمة فوق 👆</CardContent>
        </Card> : <div className="space-y-2">
          {items.map(function(it) {
    return <div key={it.id} className="rounded-xl border bg-card p-3 space-y-1.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className="border-0 bg-sky-600 text-white text-[10px]">
                        {it.kind === "wisdom" ? "\u{1F9E0} \u062D\u0643\u0645\u0629 \u0627\u0644\u064A\u0648\u0645" : "\u{1F4A1} \u0645\u0639\u0644\u0648\u0645\u0629 \u0627\u0644\u064A\u0648\u0645"}
                      </Badge>
                      <Badge variant="outline" className="gap-1 text-[10px]"><CalendarDays className="h-3 w-3" />{fmtDate(it.dateKey)}</Badge>
                      {it.active ? <Badge className="border-0 bg-emerald-500/15 text-[10px] font-black text-emerald-700 dark:text-emerald-300">شغالة</Badge> : <Badge className="border-0 bg-slate-500/15 text-[10px] font-black text-slate-600 dark:text-slate-300">متوقفة</Badge>}
                      {typeof it.views === "number" ? <Badge variant="outline" className="gap-1 text-[10px]"><Eye className="h-3 w-3" />{it.views} شافوها</Badge> : null}
                    </div>
                    {it.title ? <p className="text-sm font-bold">{it.title}</p> : null}
                    {it.body ? <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-muted-foreground line-clamp-3">{it.body}</p> : null}
                    {it.mediaPath ? <p className="truncate text-[10px] text-muted-foreground" dir="ltr">📎 {it.mediaName || it.mediaPath}</p> : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Switch checked={it.active} onCheckedChange={function() {
      toggleActive(it);
    }} disabled={busy === "toggle:" + it.id} aria-label="تفعيل" />
                    <Button variant="outline" size="sm" className="h-8 gap-1 text-xs" onClick={function() {
      openEdit(it);
    }}>
                      <Pencil className="h-3.5 w-3.5" />تعديل
                    </Button>
                    <Button
      variant="ghost"
      size="sm"
      className="h-8 gap-1 text-xs text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400"
      onClick={function() {
        setDeleteFor(it);
      }}
    >
                      <Trash2 className="h-3.5 w-3.5" />حذف
                    </Button>
                  </div>
                </div>
              </div>;
  })}
        </div>}

      {
    /* تأكيد المسح */
  }
      <AlertDialog open={!!deleteFor} onOpenChange={function(o) {
    if (!o) setDeleteFor(null);
  }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>تمسح {deleteFor ? deleteFor.kind === "wisdom" ? "\u0627\u0644\u062D\u0643\u0645\u0629" : "\u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629" : ""} دي نهائيًا؟</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteFor ? fmtDate(deleteFor.dateKey) : ""} — الطالب مش هيشوفها تاني، والمسح مبيترجعش.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>لا، سيبها</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 text-white hover:bg-red-700" onClick={doDelete}>احذف</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>;
}
