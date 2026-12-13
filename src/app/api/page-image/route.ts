import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
import { renderPdfPageToJpeg } from "@/lib/image-engine";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(request) {
  try {
    var sp = new URL(request.url).searchParams;
    var adminId = sp.get("adminId") || "";
    var mediaId = sp.get("mediaId") || "";
    var pageNo = parseInt(String(sp.get("page") || "1"), 10);
    if (isNaN(pageNo) || pageNo < 1) pageNo = 1;
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    if (!mediaId) {
      return NextResponse.json({ error: "mediaId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    }
    var media = await db.media.findUnique({ where: { id: mediaId } });
    if (!media || !media.data) {
      return NextResponse.json({ error: "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0635\u0644\u064A \u0645\u0634 \u0645\u062A\u062E\u0632\u0646" }, { status: 404 });
    }
    var buf = Buffer.from(String(media.data), "base64");
    if (!buf || buf.length < 32) {
      return NextResponse.json({ error: "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0623\u0635\u0644\u064A \u0641\u0627\u0636\u064A \u0623\u0648 \u062A\u0627\u0644\u0641" }, { status: 404 });
    }
    var isPdf = String(media.fileType || "").indexOf("pdf") !== -1 || /\.pdf$/i.test(String(media.filename || "")) || buf.length > 4 && buf[0] === 37 && buf[1] === 80 && buf[2] === 68 && buf[3] === 70;
    if (!isPdf) {
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: { "Content-Type": media.fileType || "image/jpeg", "Cache-Control": "no-store" }
      });
    }
    var outJpeg = await renderPdfPageToJpeg(buf, pageNo, 2e3, 0.9);
    if (!outJpeg) {
      return NextResponse.json({ error: "\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u0641\u062A\u062D \u0645\u0644\u0641 \u0627\u0644\u0640 PDF \u0639\u0644\u0649 \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 422 });
    }
    return new NextResponse(new Uint8Array(outJpeg), {
      status: 200,
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" }
    });
  } catch (e) {
    console.error("[page-image] error:", e);
    return NextResponse.json({ error: "\u0641\u0634\u0644 \u0631\u0646\u062F\u0631 \u0627\u0644\u0635\u0641\u062D\u0629 \u0639\u0644\u0649 \u0627\u0644\u0633\u064A\u0631\u0641\u0631: " + String(e && e.message || e) }, { status: 500 });
  }
}
