// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
var GRADE_TABLES = [
  { table: "Student", column: "grade" },
  { table: "Video", column: "grade" },
  { table: "Homework", column: "grade" },
  { table: "Exam", column: "grade" },
  { table: "Announcement", column: "grade" },
  { table: "Discussion", column: "grade" },
  { table: "Complaint", column: "grade" },
  // Payment بيخزن صف الطالب في عمود باسم مختلف
  { table: "Payment", column: "studentGrade" }
];
function esc(value) {
  return String(value == null ? "" : value).split("'").join("''");
}
export async function POST(request) {
  try {
    var body = await request.json();
    var renames = body && body.renames;
    if (!Array.isArray(renames) || renames.length === 0) {
      return NextResponse.json({ success: true, updated: {} });
    }
    var updated = {};
    for (var r = 0; r < renames.length; r++) {
      var item = renames[r] || {};
      var from = typeof item.from === "string" ? item.from.trim() : "";
      var to = typeof item.to === "string" ? item.to.trim() : "";
      if (!from || !to || from === to) continue;
      for (var t = 0; t < GRADE_TABLES.length; t++) {
        var target = GRADE_TABLES[t];
        try {
          var sql = 'UPDATE "' + target.table + '" SET "' + target.column + `" = '` + esc(to) + `' WHERE "` + target.column + `" = '` + esc(from) + "'";
          var n = await db.$executeRawUnsafe(sql);
          var prev = typeof updated[target.table] === "number" ? updated[target.table] : 0;
          updated[target.table] = prev + Number(n || 0);
        } catch (e) {
        }
      }
    }
    return NextResponse.json({ success: true, updated });
  } catch (error) {
    console.error("grades/apply-rename error:", error);
    return NextResponse.json({ error: "Failed to apply grade rename" }, { status: 500 });
  }
}
