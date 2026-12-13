import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    var adminId = await verifyAdminRequest();
    if (!adminId) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    var a = await db.admin.findUnique({ where: { id: adminId } });
    if (!a) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ admin: { id: a.id, email: a.email, name: a.name } });
  } catch (e) {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
