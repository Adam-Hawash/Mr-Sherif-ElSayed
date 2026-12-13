import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
import { normalizeParentPhone } from "@/lib/parent-notify";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request) {
  try {
    var searchParams = new URL(request.url).searchParams;
    var adminId = String(searchParams.get("adminId") || "");
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    var parents = [];
    try {
      parents = await db.parent.findMany({ orderBy: { createdAt: "desc" } });
    } catch (e) {
      parents = [];
    }
    var studentIds = [];
    for (var i = 0; i < parents.length; i++) {
      if (parents[i].studentId && studentIds.indexOf(parents[i].studentId) === -1) studentIds.push(parents[i].studentId);
    }
    var studentsMap = {};
    if (studentIds.length) {
      try {
        var students = await db.student.findMany({ where: { id: { in: studentIds } } });
        for (var si = 0; si < students.length; si++) studentsMap[students[si].id] = students[si];
      } catch (eS) {
      }
    }
    var subs = [];
    var notes = [];
    try {
      subs = await db.parentPushSubscription.findMany();
    } catch (eP) {
      subs = [];
    }
    try {
      notes = await db.parentNotification.findMany();
    } catch (eN) {
      notes = [];
    }
    var subsCount = {};
    for (var sj = 0; sj < subs.length; sj++) subsCount[subs[sj].parentId] = (subsCount[subs[sj].parentId] || 0) + 1;
    var notesCount = {};
    for (var nj = 0; nj < notes.length; nj++) notesCount[notes[nj].parentId] = (notesCount[notes[nj].parentId] || 0) + 1;
    var out = parents.map(function(p) {
      var kids = [];
      var primary = studentsMap[p.studentId] || null;
      if (primary) kids.push({ id: primary.id, name: primary.name, phone: primary.phone, grade: primary.grade });
      var ph = normalizeParentPhone(String(p.phone || ""));
      var devices = (subsCount[ph] || 0) + (ph && ph !== String(p.phone) ? subsCount[String(p.phone)] || 0 : 0);
      var notesN = (notesCount[ph] || 0) + (ph && ph !== String(p.phone) ? notesCount[String(p.phone)] || 0 : 0);
      return {
        id: p.id,
        name: p.name,
        phone: p.phone,
        createdAt: p.createdAt,
        students: kids,
        pushDevices: devices,
        notifications: notesN
      };
    });
    return NextResponse.json({ ok: true, parents: out, total: out.length });
  } catch (err) {
    console.error("[admin/parents] GET error:", err);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
export async function DELETE(request) {
  try {
    var searchParams = new URL(request.url).searchParams;
    var adminId = String(searchParams.get("adminId") || "");
    var body = null;
    try {
      body = await request.json();
    } catch (e) {
      body = null;
    }
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    var id = String(body && body.id || searchParams.get("id") || "");
    if (!id) return NextResponse.json({ error: "\u0645\u0639\u0631\u0641 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0646\u0627\u0642\u0635" }, { status: 400 });
    var parent = null;
    try {
      parent = await db.parent.findUnique({ where: { id } });
    } catch (eF) {
    }
    if (!parent) return NextResponse.json({ error: "\u062D\u0633\u0627\u0628 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F (\u0645\u0645\u0643\u0646 \u064A\u0643\u0648\u0646 \u0627\u062A\u0645\u0633\u062D \u0642\u0628\u0644 \u0643\u062F\u0647)" }, { status: 404 });
    var phoneVariants = [];
    var norm = normalizeParentPhone(String(parent.phone || ""));
    if (norm) phoneVariants.push(norm);
    if (parent.phone && phoneVariants.indexOf(String(parent.phone)) === -1) phoneVariants.push(String(parent.phone));
    var deletedNotifications = 0;
    var deletedSubs = 0;
    try {
      var r1 = await safeWrite(function() {
        return db.parentNotification.deleteMany({ where: { parentId: { in: phoneVariants } } });
      });
      deletedNotifications = r1 ? r1.count : 0;
    } catch (e1) {
    }
    try {
      var r2 = await safeWrite(function() {
        return db.parentPushSubscription.deleteMany({ where: { parentId: { in: phoneVariants } } });
      });
      deletedSubs = r2 ? r2.count : 0;
    } catch (e2) {
    }
    await safeWrite(function() {
      return db.parent.delete({ where: { id } });
    });
    return NextResponse.json({
      ok: true,
      deleted: { notifications: deletedNotifications, pushDevices: deletedSubs }
    });
  } catch (err) {
    console.error("[admin/parents] DELETE error:", err);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A" }, { status: 500 });
  }
}
