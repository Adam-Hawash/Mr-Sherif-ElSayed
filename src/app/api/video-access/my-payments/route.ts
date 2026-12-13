// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const studentId = searchParams.get("studentId") || "";
  if (!studentId) {
    return NextResponse.json({ error: "studentId required" }, { status: 400 });
  }
  try {
    const payments = await db.payment.findMany({
      where: { studentId },
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json({ payments });
  } catch (error) {
    console.error("My payments error:", error);
    return NextResponse.json({ error: "Failed to fetch payments" }, { status: 500 });
  }
}
