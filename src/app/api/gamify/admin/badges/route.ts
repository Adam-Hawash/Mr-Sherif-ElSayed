// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureGamifyTables, getStudentBadges } from "@/lib/gamify";
import { isAdmin } from "@/lib/video-guard-server";
function bid() {
  return "bdg" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
async function guardAdmin(req, body) {
  var adminId = body && body.adminId || new URL(req.url).searchParams.get("adminId") || "";
  return isAdmin(adminId);
}
var CONDITIONS = ["streak_days", "accuracy", "homework_speed", "xp_total", "challenge_days", "purchase"];
export async function GET(req) {
  try {
    if (!await guardAdmin(req)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureGamifyTables();
    var badges = await db.$queryRawUnsafe("SELECT * FROM Badge ORDER BY sort ASC, createdAt ASC") || [];
    var studentId = new URL(req.url).searchParams.get("studentId") || "";
    var unlockedFor = studentId ? await getStudentBadges(studentId) : null;
    return NextResponse.json({
      badges: badges.map(function(b) {
        return {
          id: String(b.id),
          name: String(b.name),
          desc: String(b.desc || ""),
          icon: String(b.icon || "\u{1F3C5}"),
          rarity: String(b.rarity || "common"),
          conditionType: String(b.conditionType || "streak_days"),
          threshold: Number(b.threshold) || 1,
          active: Number(b.active) === 1,
          sort: Number(b.sort) || 0
        };
      }),
      conditions: CONDITIONS,
      studentBadges: unlockedFor
    });
  } catch (error) {
    console.error("gamify badges GET error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0634\u0627\u0631\u0627\u062A" }, { status: 500 });
  }
}
export async function POST(req) {
  try {
    var body = await req.json();
    if (!await guardAdmin(req, body)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureGamifyTables();
    var id = bid();
    await db.$executeRawUnsafe(
      "INSERT INTO Badge (id, name, desc, icon, rarity, conditionType, threshold, active, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      id,
      String(body.name || "\u0634\u0627\u0631\u0629 \u062C\u062F\u064A\u062F\u0629").slice(0, 80),
      String(body.desc || "").slice(0, 300),
      String(body.icon || "\u{1F3C5}").slice(0, 8),
      String(body.rarity || "common"),
      CONDITIONS.indexOf(String(body.conditionType)) >= 0 ? String(body.conditionType) : "streak_days",
      Math.max(1, Number(body.threshold) || 1),
      body.active === false ? 0 : 1,
      Number(body.sort) || 99
    );
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("gamify badges POST error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0634\u0627\u0631\u0629" }, { status: 500 });
  }
}
export async function PUT(req) {
  try {
    var body = await req.json();
    if (!await guardAdmin(req, body)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureGamifyTables();
    var id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "id \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    await db.$executeRawUnsafe(
      "UPDATE Badge SET name = ?, desc = ?, icon = ?, rarity = ?, conditionType = ?, threshold = ?, active = ?, sort = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
      String(body.name || "\u0634\u0627\u0631\u0629").slice(0, 80),
      String(body.desc || "").slice(0, 300),
      String(body.icon || "\u{1F3C5}").slice(0, 8),
      String(body.rarity || "common"),
      CONDITIONS.indexOf(String(body.conditionType)) >= 0 ? String(body.conditionType) : "streak_days",
      Math.max(1, Number(body.threshold) || 1),
      body.active === false ? 0 : 1,
      Number(body.sort) || 99,
      id
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("gamify badges PUT error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0634\u0627\u0631\u0629" }, { status: 500 });
  }
}
export async function DELETE(req) {
  try {
    if (!await guardAdmin(req)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureGamifyTables();
    var id = new URL(req.url).searchParams.get("id") || "";
    if (!id) return NextResponse.json({ error: "id \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    await db.$executeRawUnsafe("DELETE FROM StudentBadge WHERE badgeId = ?", id);
    await db.$executeRawUnsafe("DELETE FROM Badge WHERE id = ?", id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("gamify badges DELETE error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062D\u0630\u0641 \u0627\u0644\u0634\u0627\u0631\u0629" }, { status: 500 });
  }
}
