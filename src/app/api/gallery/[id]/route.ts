import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { title, sortOrder } = body;
    const image = await db.galleryImage.update({
      where: { id },
      data: { ...title !== void 0 && { title }, ...sortOrder !== void 0 && { sortOrder } }
    });
    return NextResponse.json({ image });
  } catch (error) {
    console.error("Gallery update error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    await db.galleryImage.delete({ where: { id } });
    return NextResponse.json({ message: "Deleted" });
  } catch (error) {
    console.error("Gallery delete error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
