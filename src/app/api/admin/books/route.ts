// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
import { notifyStudents } from "@/lib/notify";
import { notifyParentsOfNewContent } from "@/lib/parent-notify";
export const runtime = "nodejs";
var _bookTableReady = null;
var BOOK_REQUIRED_COLUMNS = [
  ["description", "TEXT NOT NULL DEFAULT ''"],
  ["filePath", "TEXT NOT NULL DEFAULT ''"],
  ["fileName", "TEXT NOT NULL DEFAULT ''"],
  ["sourceUrl", "TEXT NOT NULL DEFAULT ''"],
  ["fileType", "TEXT NOT NULL DEFAULT 'application/pdf'"],
  ["sizeBytes", "INTEGER NOT NULL DEFAULT 0"],
  ["grade", "TEXT NOT NULL DEFAULT ''"],
  ["usage", "TEXT NOT NULL DEFAULT 'both'"]
];
function ensureBookTable() {
  var run = (async function() {
    try {
      await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS Book (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', filePath TEXT NOT NULL DEFAULT '', fileName TEXT NOT NULL DEFAULT '', sourceUrl TEXT NOT NULL DEFAULT '', fileType TEXT NOT NULL DEFAULT 'application/pdf', sizeBytes INTEGER NOT NULL DEFAULT 0, grade TEXT NOT NULL DEFAULT '', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL)");
    } catch (e) {
    }
    var cols = [];
    try {
      cols = await db.$queryRawUnsafe("PRAGMA table_info(Book)");
    } catch (e) {
      cols = [];
    }
    var have = {};
    (cols || []).forEach(function(c) {
      have[String(c.name)] = true;
    });
    for (var i = 0; i < BOOK_REQUIRED_COLUMNS.length; i++) {
      var colName = BOOK_REQUIRED_COLUMNS[i][0];
      var colDef = BOOK_REQUIRED_COLUMNS[i][1];
      if (have[colName]) continue;
      try {
        await db.$executeRawUnsafe("ALTER TABLE Book ADD COLUMN " + colName + " " + colDef);
      } catch (e) {
      }
      try {
        var re = await db.$queryRawUnsafe("PRAGMA table_info(Book)");
        have = {};
        (re || []).forEach(function(c) {
          have[String(c.name)] = true;
        });
      } catch (e) {
      }
      if (!have[colName]) {
        throw new Error("Book table missing column: " + colName);
      }
    }
  })();
  _bookTableReady = run.catch(function(e) {
    _bookTableReady = null;
    throw e;
  });
  return _bookTableReady;
}
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const adminId = searchParams.get("adminId");
    const admin = await isAdmin(adminId);
    if (!admin) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    await ensureBookTable();
    const books = await db.book.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ books: books || [] });
  } catch (error) {
    console.error("Books list error:", error);
    return NextResponse.json({ error: "Server error: " + (error.message || String(error)) }, { status: 500 });
  }
}
function normalizeBookSourceUrl(raw) {
  var url = String(raw || "").trim();
  if (!/^https?:\/\//i.test(url)) return null;
  return url;
}
export async function POST(request) {
  try {
    const { searchParams } = new URL(request.url);
    const adminId = searchParams.get("adminId");
    const admin = await isAdmin(adminId);
    if (!admin) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    await ensureBookTable();
    const body = await request.json();
    const { title, description, filePath, fileName, fileType, sizeBytes, grade } = body || {};
    var usageRaw = String(body && body.usage || "both");
    var usage = usageRaw === "homework" || usageRaw === "questions" ? usageRaw : "both";
    if (!title || !String(title).trim()) {
      return NextResponse.json({ error: "\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    }
    var sourceUrlRaw = body && body.sourceUrl ? String(body.sourceUrl) : "";
    if (sourceUrlRaw.trim()) {
      var sourceUrl = normalizeBookSourceUrl(sourceUrlRaw);
      if (!sourceUrl) {
        return NextResponse.json({ error: "\u0627\u0644\u0644\u064A\u0646\u0643 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u2014 \u0644\u0627\u0632\u0645 \u064A\u0628\u062F\u0623 \u0628\u0640 http:// \u0623\u0648 https://" }, { status: 400 });
      }
      const linkBook = await safeWrite(function() {
        return db.book.create({
          data: {
            title: String(title).trim(),
            description: String(description || ""),
            filePath: "",
            fileName: "",
            sourceUrl,
            fileType: "application/pdf",
            sizeBytes: 0,
            grade: String(grade || ""),
            usage
          }
        });
      });
      try {
        await notifyStudents({ grade: String(grade || ""), type: "book", title: "\u{1F4D5} \u0643\u062A\u0627\u0628 \u062C\u062F\u064A\u062F \u0627\u062A\u0636\u0627\u0641: " + String(title).trim(), body: String(description || "").slice(0, 200) || "\u062A\u0642\u062F\u0631 \u062A\u0641\u062A\u062D\u0647 \u0623\u0648 \u062A\u062D\u0645\u0644\u0647 \u0645\u0646 \u062A\u0627\u0628 \u0627\u0644\u0643\u062A\u0628 \u0648\u0627\u0644\u0645\u0644\u0627\u0632\u0645" });
      } catch (nE) {
      }
      try {
        await notifyParentsOfNewContent({ grade: String(grade || ""), kind: "book", title: String(title).trim(), body: String(description || "").slice(0, 160) || "\u0643\u062A\u0627\u0628 \u062C\u062F\u064A\u062F \u0641\u064A \u062A\u0627\u0628 \u0627\u0644\u0643\u062A\u0628 \u0648\u0627\u0644\u0645\u0644\u0627\u0632\u0645" });
      } catch (npE) {
      }
      return NextResponse.json({ message: "\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0643\u062A\u0627\u0628 \u0628\u0627\u0644\u0644\u064A\u0646\u0643 \u0627\u0644\u062E\u0627\u0631\u062C\u064A", book: linkBook }, { status: 201 });
    }
    if (!filePath || String(filePath).indexOf("/api/files/") !== 0) {
      return NextResponse.json({ error: "\u0645\u0633\u0627\u0631 \u0627\u0644\u0645\u0644\u0641 \u0645\u0637\u0644\u0648\u0628 (\u0627\u0631\u0641\u0639 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0648\u0644)" }, { status: 400 });
    }
    var sizeNum = parseInt(String(sizeBytes == null ? 0 : sizeBytes), 10);
    if (isNaN(sizeNum) || sizeNum < 0) sizeNum = 0;
    const book = await safeWrite(function() {
      return db.book.create({
        data: {
          title: String(title).trim(),
          description: String(description || ""),
          filePath: String(filePath),
          fileName: String(fileName || ""),
          fileType: String(fileType || "application/pdf"),
          sizeBytes: sizeNum,
          grade: String(grade || ""),
          usage
        }
      });
    });
    try {
      await notifyStudents({ grade: String(grade || ""), type: "book", title: "\u{1F4D5} \u0643\u062A\u0627\u0628 \u062C\u062F\u064A\u062F \u0627\u062A\u0636\u0627\u0641: " + String(title).trim(), body: String(description || "").slice(0, 200) || "\u062A\u0642\u062F\u0631 \u062A\u0641\u062A\u062D\u0647 \u0623\u0648 \u062A\u062D\u0645\u0644\u0647 \u0645\u0646 \u062A\u0627\u0628 \u0627\u0644\u0643\u062A\u0628 \u0648\u0627\u0644\u0645\u0644\u0627\u0632\u0645" });
    } catch (nE) {
    }
    try {
      await notifyParentsOfNewContent({ grade: String(grade || ""), kind: "book", title: String(title).trim(), body: String(description || "").slice(0, 160) || "\u0643\u062A\u0627\u0628 \u062C\u062F\u064A\u062F \u0641\u064A \u062A\u0627\u0628 \u0627\u0644\u0643\u062A\u0628 \u0648\u0627\u0644\u0645\u0644\u0627\u0632\u0645" });
    } catch (npE) {
    }
    return NextResponse.json({ message: "\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0643\u062A\u0627\u0628", book }, { status: 201 });
  } catch (error) {
    console.error("Book create error:", error);
    var msg = error && error.message ? String(error.message) : String(error || "");
    if (msg.indexOf("missing column") !== -1) {
      return NextResponse.json({ error: "\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629 \u0639\u0645\u0648\u062F \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u062B\u0648\u0627\u0646\u064A (\u0627\u0644\u0625\u0635\u0644\u0627\u062D \u0627\u0644\u0630\u0627\u062A\u064A \u0634\u063A\u0627\u0644)" }, { status: 503 });
    }
    return NextResponse.json({ error: "Server error: " + msg }, { status: 500 });
  }
}
export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const adminId = searchParams.get("adminId");
    const admin = await isAdmin(adminId);
    if (!admin) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    await ensureBookTable();
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    }
    var existing = null;
    try {
      existing = await db.book.findUnique({ where: { id } });
    } catch (e) {
    }
    if (!existing) {
      return NextResponse.json({ error: "\u0627\u0644\u0643\u062A\u0627\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    await safeWrite(function() {
      return db.book.delete({ where: { id } });
    });
    try {
      var m = String(existing.filePath || "").match(/\/api\/files\/([\w-]+)/);
      if (m && m[1]) {
        await db.media.deleteMany({ where: { id: m[1] } });
      }
    } catch (mediaErr) {
      console.error("Book media cleanup error:", mediaErr);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Book delete error:", error);
    return NextResponse.json({ error: "Server error: " + (error.message || String(error)) }, { status: 500 });
  }
}
