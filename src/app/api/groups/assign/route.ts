import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
export const runtime = "nodejs";
export async function POST(request) {
  try {
    var body = await request.json();
    var admin = await isAdmin(body.adminId);
    if (!admin) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    var ids = Array.isArray(body.studentIds) ? body.studentIds.map(function(x) {
      return String(x || "").trim();
    }).filter(Boolean) : [];
    var groupId = String(body.groupId || "");
    if (ids.length === 0) return NextResponse.json({ error: "\u062D\u062F\u062F \u0627\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0623\u0648\u0644" }, { status: 400 });
    if (groupId) {
      var grp = [];
      try {
        var gRows = await db.$queryRawUnsafe("SELECT id FROM StudentGroup WHERE id = ? LIMIT 1", groupId);
        grp = gRows || [];
      } catch (e) {
      }
      if (grp.length === 0) return NextResponse.json({ error: "\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629" }, { status: 404 });
    }
    var updated = 0;
    for (var i = 0; i < ids.length; i++) {
      try {
        await db.$executeRawUnsafe("UPDATE Student SET groupId = ? WHERE id = ?", groupId, ids[i]);
        updated++;
      } catch (e) {
        console.error("[groups/assign] update error:", e);
      }
    }
    return NextResponse.json({
      message: groupId ? "\u062A\u0645 \u062A\u0633\u0643\u064A\u0646 " + updated + " \u0637\u0627\u0644\u0628 \u0641\u064A \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629" : "\u062A\u0645 \u0625\u062E\u0631\u0627\u062C " + updated + " \u0637\u0627\u0644\u0628 \u0645\u0646 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A",
      updated
    });
  } catch (error) {
    console.error("Groups assign error:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u0633\u0643\u064A\u0646 \u0627\u0644\u0637\u0644\u0627\u0628" }, { status: 500 });
  }
}
