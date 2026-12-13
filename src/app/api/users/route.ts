// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
function safeUserOut(s) {
  if (!s) return s;
  return {
    id: s.id,
    name: s.name,
    phone: s.phone,
    grade: s.grade,
    status: s.status,
    parentName: s.parentName || "",
    parentPhone: s.parentPhone || "",
    isPaidAccess: !!s.isPaidAccess,
    loginCount: s.loginCount || 0,
    lastLogin: s.lastLogin || null,
    deviceType: s.deviceType || "",
    createdAt: s.createdAt,
    updatedAt: s.updatedAt
  };
}
export async function GET(request) {
  try {
    var adminId = await verifyAdminRequest();
    if (!adminId) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0627\u0644\u0623\u062F\u0645\u0646 \u0645\u0637\u0644\u0648\u0628" }, { status: 401 });
    }
    const students = await db.student.findMany({
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json(students.map(safeUserOut));
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}
