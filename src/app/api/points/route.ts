import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureLedgerTable, syncLedger, newManualLedgerId } from "@/lib/points-ledger";
export async function GET() {
  try {
    await syncLedger();
    var rows = await db.$queryRawUnsafe(
      "SELECT s.id, s.name, s.grade, s.phone, COALESCE(SUM(pl.points), 0) AS totalPoints, COALESCE(SUM(CASE WHEN pl.kind = 'exam' THEN pl.points ELSE 0 END), 0) AS examPoints, COALESCE(SUM(CASE WHEN pl.kind = 'homework' THEN pl.points ELSE 0 END), 0) AS homeworkPoints, COALESCE(SUM(CASE WHEN pl.kind = 'manual' THEN pl.points ELSE 0 END), 0) AS manualPoints FROM Student s LEFT JOIN PointsLedger pl ON pl.studentId = s.id WHERE s.status IN ('approved', 'paid') GROUP BY s.id, s.name, s.grade, s.phone ORDER BY totalPoints DESC, s.name ASC"
    ) || [];
    var manualRows = await db.$queryRawUnsafe(
      "SELECT resultId, studentId, points, note, updatedAt FROM PointsLedger WHERE kind = 'manual' ORDER BY updatedAt DESC LIMIT 500"
    ) || [];
    var manualByStudent = {};
    for (var i = 0; i < manualRows.length; i++) {
      var sid = String(manualRows[i].studentId || "");
      if (!manualByStudent[sid]) manualByStudent[sid] = [];
      manualByStudent[sid].push({
        resultId: manualRows[i].resultId,
        points: Number(manualRows[i].points) || 0,
        note: String(manualRows[i].note || ""),
        updatedAt: manualRows[i].updatedAt
      });
    }
    var clean = function(n) {
      var v = Number(n) || 0;
      var r = Math.round(v * 10) / 10;
      return r % 1 === 0 ? Math.round(r) : r;
    };
    var students = (rows || []).map(function(r) {
      var sid2 = String(r.id);
      return {
        id: sid2,
        name: String(r.name || ""),
        grade: String(r.grade || ""),
        phone: String(r.phone || ""),
        totalPoints: clean(r.totalPoints),
        examPoints: clean(r.examPoints),
        homeworkPoints: clean(r.homeworkPoints),
        manualPoints: clean(r.manualPoints),
        manualRows: manualByStudent[sid2] || []
      };
    });
    return NextResponse.json({ students });
  } catch (error) {
    console.error("Points GET error:", error);
    return NextResponse.json({ students: [] });
  }
}
export async function POST(req) {
  try {
    var body = null;
    try {
      body = await req.json();
    } catch (e) {
    }
    var studentId = String(body && body.studentId || "").trim();
    var delta = Number(body && body.delta);
    var note = String(body && body.note || "").trim();
    if (!studentId) return NextResponse.json({ error: "studentId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    if (!isFinite(delta) || delta === 0) return NextResponse.json({ error: "\u0642\u064A\u0645\u0629 \u0627\u0644\u0646\u0642\u0627\u0637 \u0645\u0637\u0644\u0648\u0628\u0629 (\u0645\u0634 \u0635\u0641\u0631)" }, { status: 400 });
    if (Math.abs(delta) > 1e4) return NextResponse.json({ error: "\u0623\u0642\u0635\u0649 \u0642\u064A\u0645\u0629 \u0641\u064A \u0627\u0644\u0645\u0631\u0629 10000" }, { status: 400 });
    delta = Math.round(delta * 10) / 10;
    await ensureLedgerTable();
    var st = await db.$queryRawUnsafe(
      "SELECT id, name FROM Student WHERE id = ? LIMIT 1",
      studentId
    );
    if (!st || Array.isArray(st) && st.length === 0) {
      return NextResponse.json({ error: "\u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    var resultId = newManualLedgerId();
    await db.$executeRawUnsafe(
      "INSERT INTO PointsLedger (resultId, studentId, kind, points, note, updatedAt) VALUES (?, ?, 'manual', ?, ?, CURRENT_TIMESTAMP)",
      resultId,
      studentId,
      delta,
      note || null
    );
    return NextResponse.json({ ok: true, resultId });
  } catch (error) {
    console.error("Points POST error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u062A\u0639\u062F\u064A\u0644" }, { status: 500 });
  }
}
export async function DELETE(req) {
  try {
    var body = null;
    try {
      body = await req.json();
    } catch (e) {
    }
    var resultId = String(body && body.resultId || "").trim();
    if (!resultId || resultId.indexOf("manual_") !== 0) {
      return NextResponse.json({ error: "\u0645\u0639\u0631\u0641 \u062A\u0639\u062F\u064A\u0644 \u064A\u062F\u0648\u064A \u063A\u064A\u0631 \u0635\u062D\u064A\u062D" }, { status: 400 });
    }
    await ensureLedgerTable();
    await db.$executeRawUnsafe(
      "DELETE FROM PointsLedger WHERE resultId = ? AND kind = 'manual'",
      resultId
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Points DELETE error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062A\u0631\u0627\u062C\u0639" }, { status: 500 });
  }
}
