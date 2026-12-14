import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { computePlayback, isAdmin, ensurePlayTicketTable, checkSequentialUnlock } from "@/lib/video-guard-server";
import { isOwnedStudent } from "@/lib/ownership";
export const dynamic = "force-dynamic";
const TICKET_TTL_MS = 120 * 1e3;
async function createTicketSafe(videoId, studentId) {
  const ticket = crypto.randomBytes(24).toString("hex");
  try {
    await db.playTicket.create({
      data: { id: ticket, videoId, studentId, expiresAt: new Date(Date.now() + TICKET_TTL_MS) }
    });
  } catch (createErr) {
    const msg = String(createErr && (createErr.message || createErr));
    const isMissingTable = msg.indexOf("does not exist") !== -1 || msg.indexOf("no such table") !== -1;
    if (!isMissingTable) throw createErr;
    await ensurePlayTicketTable(true);
    await db.playTicket.create({
      data: { id: ticket, videoId, studentId, expiresAt: new Date(Date.now() + TICKET_TTL_MS) }
    });
  }
  return ticket;
}
export async function GET(request) {
  try {
    await ensurePlayTicketTable();
    const { searchParams } = new URL(request.url);
    const videoId = searchParams.get("videoId") || "";
    const galleryId = searchParams.get("galleryId") || "";
    const studentId = searchParams.get("studentId") || "";
    const adminId = searchParams.get("adminId") || "";
    if (galleryId) {
      try {
        const g = await db.galleryImage.findUnique({ where: { id: galleryId } });
        if (!g || !g.videoUrl) return NextResponse.json({ error: "\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
      } catch (e) {
        return NextResponse.json({ error: "\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
      }
      try {
        await db.playTicket.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 10 * 60 * 1e3) } } });
      } catch {
      }
      const galTicket = await createTicketSafe("gal_" + galleryId, "");
      return NextResponse.json({ ok: true, ticket: galTicket });
    }
    if (!videoId) return NextResponse.json({ error: "videoId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    await ensurePlayTicketTable();
    /* التحصين v3 (الملكية): التذكرة بترتبط بطالب معين — مين بياخد تذكرة
       باسم studentId؟ صاحب الرقم المطابق بس أو الأدمن. كده مفيش حد
       يقدر يشوف فيديو مدفوع باسم طالب تاني حتى لو عرف الـ studentId بتاعه */
    if (studentId) {
      var ownedTicket = false;
      try {
        ownedTicket = await isOwnedStudent(studentId, new URL(request.url).searchParams.get("phone") || "");
      } catch (eO) {
        ownedTicket = false;
      }
      if (!ownedTicket) {
        return NextResponse.json({ error: "غير مصرح — تأكد إنك بتفتح بياناتك بنفسك" }, { status: 403 });
      }
    }
    let authorized = false;
    if (adminId && await isAdmin(adminId)) {
      authorized = true;
    } else {
      const result = await computePlayback(videoId, studentId || null);
      if (result.ok) {
        const seq = await checkSequentialUnlock(videoId, studentId || null);
        if (!seq.ok) return NextResponse.json({ error: seq.reason }, { status: seq.code || 423 });
        authorized = true;
      } else return NextResponse.json({ error: result.reason }, { status: result.code });
    }
    if (!authorized) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D" }, { status: 401 });
    try {
      await db.playTicket.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 10 * 60 * 1e3) } } });
    } catch {
    }
    const ticket = await createTicketSafe(videoId, studentId || "");
    return NextResponse.json({ ok: true, ticket });
  } catch (error) {
    console.error("video-ticket error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
