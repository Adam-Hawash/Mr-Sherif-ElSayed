import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
export async function POST(req, { params }) {
  try {
    const adminId = await verifyAdminRequest();
    if (!adminId) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0627\u0644\u0623\u062F\u0645\u0646 \u0645\u0637\u0644\u0648\u0628" }, { status: 401 });
    }
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const student = await db.student.findUnique({ where: { id } });
    if (!student) {
      return NextResponse.json({ error: "\u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    const newPaidAccess = typeof body.isPaidAccess === "boolean" ? body.isPaidAccess : !student.isPaidAccess;
    const updated = await db.student.update({
      where: { id },
      data: {
        isPaidAccess: newPaidAccess
      }
    });
    await db.studentActivity.create({
      data: {
        studentId: id,
        action: "\u062A\u063A\u064A\u064A\u0631 \u0646\u0648\u0639 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643",
        details: newPaidAccess ? "\u062A\u0645 \u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0648\u0635\u0648\u0644 \u0627\u0644\u0645\u062C\u0627\u0646\u064A \u0627\u0644\u0643\u0627\u0645\u0644 \u0644\u062C\u0645\u064A\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648\u0647\u0627\u062A (\u2713)" : "\u062A\u0645 \u062A\u062D\u0648\u064A\u0644 \u0627\u0644\u062D\u0633\u0627\u0628 \u0644\u0646\u0638\u0627\u0645 \u0627\u0644\u062F\u0641\u0639 \u0644\u0643\u0644 \u0641\u064A\u062F\u064A\u0648 ($)"
      }
    });
    return NextResponse.json({
      success: true,
      student: updated,
      message: newPaidAccess ? "\u062A\u0645 \u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u0645\u062C\u0627\u0646\u064A \u0627\u0644\u0634\u0627\u0645\u0644 \u0644\u0644\u0637\u0627\u0644\u0628 \u0628\u0646\u062C\u0627\u062D (\u2713)" : "\u062A\u0645 \u0636\u0628\u0637 \u0627\u0644\u062D\u0633\u0627\u0628 \u0639\u0644\u0649 \u0646\u0638\u0627\u0645 \u0627\u0644\u062F\u0641\u0639 \u0644\u0643\u0644 \u0641\u064A\u062F\u064A\u0648 ($)"
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
