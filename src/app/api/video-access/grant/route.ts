// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export async function POST(request) {
  try {
    const { videoId, studentId } = await request.json();
    if (!videoId || !studentId) {
      return NextResponse.json({ error: "videoId and studentId required" }, { status: 400 });
    }
    await db.$executeRawUnsafe(
      `INSERT OR IGNORE INTO VideoAccess (id, studentId, videoId, grantedAt) VALUES (?, ?, ?, datetime('now'))`,
      "va_" + videoId + "_" + studentId,
      studentId,
      videoId
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Grant access error:", error);
    return NextResponse.json({ error: "Failed to grant access" }, { status: 500 });
  }
}
export async function DELETE(request) {
  try {
    const { videoId, studentId } = await request.json();
    if (!videoId || !studentId) {
      return NextResponse.json({ error: "videoId and studentId required" }, { status: 400 });
    }
    await db.$executeRawUnsafe(
      `DELETE FROM VideoAccess WHERE studentId = ? AND videoId = ?`,
      studentId,
      videoId
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Remove access error:", error);
    return NextResponse.json({ error: "Failed to remove access" }, { status: 500 });
  }
}
