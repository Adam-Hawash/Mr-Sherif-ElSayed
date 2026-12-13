import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin, getStudentAnyStatus, computePlayback, safeThumb } from "@/lib/video-guard-server";
export const dynamic = "force-dynamic";
export async function GET(req, { params }) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId");
    const adminId = searchParams.get("adminId");
    const video = await db.video.findUnique({ where: { id } });
    if (!video) {
      return NextResponse.json({ error: "\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    const admin = await isAdmin(adminId);
    const student = admin ? null : await getStudentAnyStatus(studentId);
    if (!admin && !student) {
      const isFree = !video.price || Number(video.price) <= 0;
      if (!isFree) {
        return NextResponse.json({ error: "\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D" }, { status: 404 });
      }
    }
    let isUnlocked = Number(video.price || 0) <= 0;
    if (studentId && !isUnlocked) {
      const result = await computePlayback(id, studentId);
      isUnlocked = result.ok;
    }
    if (admin) {
      return NextResponse.json({ ...video, isUnlocked, isLocked: !isUnlocked });
    }
    return NextResponse.json({
      ...video,
      url: "",
      filePath: "",
      thumb: safeThumb(video),
      isUnlocked,
      isLocked: !isUnlocked
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { adminId } = body;
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D" }, { status: 401 });
    }
    const video = await db.video.update({
      where: { id },
      data: {
        ...body,
        adminId: void 0,
        price: body.price !== void 0 ? Number(body.price) : void 0,
        /* (2026-ص2) ملاحظة المستر — أي تغيير في الملاحظة بيجدد بصمة
           noteUpdatedAt عشان الطلاب اللي شافوها يشوفوها تاني لو اتعدلت */
        noteUpdatedAt: body.note !== void 0 ? body.note && String(body.note).trim() ? /* @__PURE__ */ new Date() : null : void 0
      }
    });
    return NextResponse.json(video);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
export async function DELETE(req, { params }) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const adminId = searchParams.get("adminId");
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D" }, { status: 401 });
    }
    var videoCleanup = [
      ["VideoAccess", () => db.videoAccess.deleteMany({ where: { videoId: id } })],
      ["VideoProgress", () => db.videoProgress.deleteMany({ where: { videoId: id } })],
      ["VideoGroupSchedule", () => db.$executeRawUnsafe("DELETE FROM VideoGroupSchedule WHERE videoId = ?", id)],
      ["PlayTicket", () => db.playTicket.deleteMany({ where: { videoId: id } })]
    ];
    for (var vi = 0; vi < videoCleanup.length; vi++) {
      try {
        await videoCleanup[vi][1]();
      } catch (e) {
        console.error("Video cascade cleanup failed for " + videoCleanup[vi][0] + ":", e && e.message || e);
      }
    }
    await db.video.delete({ where: { id } });
    return NextResponse.json({ success: true, message: "\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0628\u0646\u062C\u0627\u062D" });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
