import { db } from "@/lib/db";
export async function ensureLedgerTable() {
  await db.$executeRawUnsafe(
    "CREATE TABLE IF NOT EXISTS PointsLedger (resultId TEXT PRIMARY KEY, studentId TEXT NOT NULL, kind TEXT NOT NULL, points REAL DEFAULT 0, updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP)"
  );
  try {
    await db.$executeRawUnsafe("ALTER TABLE PointsLedger ADD COLUMN note TEXT");
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE PointsLedger ADD COLUMN preReset INTEGER DEFAULT 0");
  } catch (e) {
  }
}
export async function syncLedger() {
  await ensureLedgerTable();
  try {
    await db.$executeRawUnsafe(
      "INSERT INTO PointsLedger (resultId, studentId, kind, points, updatedAt, preReset) SELECT er.id, er.studentId, 'exam', COALESCE(er.score, 0), CURRENT_TIMESTAMP, 0 FROM ExamResult er WHERE er.studentId IS NOT NULL AND er.studentId != '' ON CONFLICT(resultId) DO UPDATE SET points = excluded.points, kind = excluded.kind, preReset = PointsLedger.preReset, updatedAt = CASE WHEN PointsLedger.points != excluded.points THEN CURRENT_TIMESTAMP ELSE PointsLedger.updatedAt END"
    );
  } catch (e) {
    console.error("ledger sync exam error:", e);
  }
  try {
    await db.$executeRawUnsafe(
      "INSERT INTO PointsLedger (resultId, studentId, kind, points, updatedAt, preReset) SELECT hr.id, hr.studentId, 'homework', COALESCE(hr.score, 0), CURRENT_TIMESTAMP, 0 FROM HomeworkResult hr WHERE hr.studentId IS NOT NULL AND hr.studentId != '' ON CONFLICT(resultId) DO UPDATE SET points = excluded.points, kind = excluded.kind, preReset = PointsLedger.preReset, updatedAt = CASE WHEN PointsLedger.points != excluded.points THEN CURRENT_TIMESTAMP ELSE PointsLedger.updatedAt END"
    );
  } catch (e) {
    console.error("ledger sync homework error:", e);
  }
  try {
    await db.$executeRawUnsafe(
      "DELETE FROM PointsLedger WHERE studentId NOT IN (SELECT id FROM Student)"
    );
  } catch (e) {
    console.error("ledger ghost cleanup error:", e);
  }
}
export function newManualLedgerId() {
  return "manual_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
}
