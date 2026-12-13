// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export const runtime = "nodejs";
var _bookTableReady = null;
function ensureBookTable() {
  if (!_bookTableReady) {
    _bookTableReady = (async function() {
      try {
        await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS Book (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', filePath TEXT NOT NULL DEFAULT '', sourceUrl TEXT NOT NULL DEFAULT '', fileName TEXT NOT NULL DEFAULT '', fileType TEXT NOT NULL DEFAULT 'application/pdf', sizeBytes INTEGER NOT NULL DEFAULT 0, grade TEXT NOT NULL DEFAULT '', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL)");
        try {
          await db.$executeRawUnsafe("ALTER TABLE Book ADD COLUMN sourceUrl TEXT NOT NULL DEFAULT ''");
        } catch (e2) {
        }
      } catch (e) {
      }
    })();
  }
  return _bookTableReady;
}
function normalizeGrade(grade) {
  if (!grade) return "";
  var g = grade.trim();
  g = g.replace(/^الصف\s+/i, "");
  g = g.replace(/الاعدادي/gi, "\u0625\u0639\u062F\u0627\u062F\u064A");
  g = g.replace(/الإعدادي/gi, "\u0625\u0639\u062F\u0627\u062F\u064A");
  g = g.replace(/البكالوريا/gi, "\u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627");
  g = g.replace(/بكالوريا/gi, "\u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627");
  if (g.includes("\u0623\u0648\u0644\u0649") || g.includes("\u0627\u0648\u0644\u0649") || g.includes("\u0627\u0644\u0623\u0648\u0644")) g = "\u0623\u0648\u0644\u0649";
  if (g.includes("\u062A\u0627\u0646\u064A\u0629") || g.includes("\u0627\u0644\u062B\u0627\u0646\u064A")) g = "\u062A\u0627\u0646\u064A\u0629";
  if (g.includes("\u062A\u0627\u0644\u062A\u0629") || g.includes("\u0627\u0644\u062B\u0627\u0644\u062B")) g = "\u062A\u0627\u0644\u062A\u0629";
  if (g.includes("\u0627\u0644\u0631\u0627\u0628\u0639")) g = "\u0627\u0644\u0631\u0627\u0628\u0639";
  if (g.includes("\u0627\u0644\u062E\u0627\u0645\u0633")) g = "\u0627\u0644\u062E\u0627\u0645\u0633";
  if (g.includes("\u0627\u0644\u0633\u0627\u062F\u0633")) g = "\u0627\u0644\u0633\u0627\u062F\u0633";
  if (g === "\u0623\u0648\u0644\u0649" && grade.includes("\u0639\u062F\u0627\u062F")) g = "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u062A\u0627\u0646\u064A\u0629" && grade.includes("\u0639\u062F\u0627\u062F")) g = "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u062A\u0627\u0644\u062A\u0629" && grade.includes("\u0639\u062F\u0627\u062F")) g = "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A";
  if (g === "\u0623\u0648\u0644\u0649" && grade.includes("\u0643\u0627\u0644\u0648\u0631")) g = "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627";
  return g;
}
export async function GET(request) {
  try {
    await ensureBookTable();
    const { searchParams } = new URL(request.url);
    const grade = searchParams.get("grade");
    const where = {};
    if (grade) {
      const normalizedGrade = normalizeGrade(grade);
      where.OR = [
        { grade },
        { grade: normalizedGrade },
        { grade: { contains: normalizedGrade.split(" ")[0] } }
      ];
    }
    const books = await db.book.findMany({ where, orderBy: { createdAt: "desc" } });
    const safeBooks = (books || []).map(function(b) {
      return {
        id: b.id,
        title: b.title,
        description: b.description || "",
        filePath: b.filePath || "",
        sourceUrl: b.sourceUrl || "",
        fileName: b.fileName || "",
        fileType: b.fileType || "application/pdf",
        sizeBytes: b.sizeBytes || 0,
        grade: b.grade || "",
        createdAt: b.createdAt
      };
    });
    return NextResponse.json({ books: safeBooks });
  } catch (error) {
    console.error("Public books fetch error:", error);
    return NextResponse.json({ error: "Server error: " + (error.message || String(error)) }, { status: 500 });
  }
}
