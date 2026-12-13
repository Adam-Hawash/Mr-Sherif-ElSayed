import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const { name, phone, password, grade, parentName, parentPhone } = body;
    if (!name || !phone || !password) {
      return NextResponse.json(
        { error: "\u0627\u0644\u0631\u062C\u0627\u0621 \u0625\u062F\u062E\u0627\u0644 \u0627\u0644\u0627\u0633\u0645\u060C \u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641\u060C \u0648\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631" },
        { status: 400 }
      );
    }
    const cleanPhone = String(phone).trim();
    const existing = await db.student.findUnique({
      where: { phone: cleanPhone }
    });
    if (existing) {
      return NextResponse.json(
        { error: "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0645\u0633\u062C\u0644 \u0645\u0633\u0628\u0642\u0627\u064B\u060C \u064A\u0645\u0643\u0646\u0643 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0645\u0628\u0627\u0634\u0631\u0629" },
        { status: 400 }
      );
    }
    const student = await db.student.create({
      data: {
        name: String(name).trim(),
        phone: cleanPhone,
        password: String(password),
        grade: grade || "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A",
        parentName: parentName ? String(parentName).trim() : "",
        parentPhone: parentPhone ? String(parentPhone).trim() : "",
        status: "active",
        isPaidAccess: false,
        loginCount: 1,
        lastLogin: /* @__PURE__ */ new Date()
      }
    });
    return NextResponse.json({
      success: true,
      student: {
        id: student.id,
        name: student.name,
        phone: student.phone,
        grade: student.grade,
        status: student.status,
        isPaidAccess: student.isPaidAccess
      }
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u062D\u0633\u0627\u0628" },
      { status: 500 }
    );
  }
}
