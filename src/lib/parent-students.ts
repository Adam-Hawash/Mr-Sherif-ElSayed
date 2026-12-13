// @ts-nocheck
import { db } from "@/lib/db";
var parentStudentDdlDone = null;
export function ensureParentStudentTable() {
  if (!parentStudentDdlDone) {
    parentStudentDdlDone = (async function() {
      await db.$executeRawUnsafe(
        "CREATE TABLE IF NOT EXISTS ParentStudent (id TEXT PRIMARY KEY, parentId TEXT NOT NULL, studentId TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(parentId, studentId))"
      );
      try {
        await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_ps_parent ON ParentStudent(parentId)");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_ps_student ON ParentStudent(studentId)");
      } catch (e) {
      }
    })().catch(function() {
      parentStudentDdlDone = null;
    });
  }
  return parentStudentDdlDone;
}
export function normPhone(v) {
  var s = String(v || "").replace(/[^\d]/g, "");
  if (s.length > 11 && s.indexOf("20") === 0) s = "0" + s.slice(2);
  if (s.length === 10 && s.indexOf("1") === 0) s = "0" + s;
  return s;
}
export function normName(v) {
  return String(v || "").replace(/\s+/g, " ").trim().toLowerCase();
}
export function normPwd(v) {
  return String(v || "").trim();
}
export async function listParentStudents(parent) {
  var out = [];
  var seen = {};
  async function push(studentId) {
    var sid = String(studentId || "");
    if (!sid || seen[sid]) return;
    try {
      var s = await db.student.findUnique({ where: { id: sid } });
      if (s) {
        seen[sid] = true;
        out.push(s);
      }
    } catch (e) {
    }
  }
  await push(parent.studentId);
  try {
    await ensureParentStudentTable();
    var rows = await db.$queryRawUnsafe("SELECT studentId FROM ParentStudent WHERE parentId = ? ORDER BY createdAt ASC", parent.id);
    for (var i = 0; i < (rows || []).length; i++) await push(rows[i].studentId);
  } catch (e) {
  }
  return out;
}
export async function resolveParentStudent(parent, studentIdParam) {
  var students = await listParentStudents(parent);
  var selected = null;
  var want = String(studentIdParam || "").trim();
  if (want) {
    for (var i = 0; i < students.length; i++) {
      if (String(students[i].id) === want) {
        selected = students[i];
        break;
      }
    }
  }
  if (!selected && students.length > 0) selected = students[0];
  return { students, selected };
}
export async function linkParentStudent(parentId, studentId) {
  await ensureParentStudentTable();
  var existing = await db.$queryRawUnsafe(
    "SELECT id FROM ParentStudent WHERE parentId = ? AND studentId = ? LIMIT 1",
    parentId,
    studentId
  );
  if (existing && existing.length > 0) return;
  await db.$executeRawUnsafe(
    "INSERT INTO ParentStudent (id, parentId, studentId, createdAt, updatedAt) VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
    "ps_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 9),
    parentId,
    studentId
  );
}
