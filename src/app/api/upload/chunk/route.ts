// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
export const maxDuration = 300;
var CHUNK_PREFIX = "__chunks/";
var CHUNK_TTL_MS = 24 * 60 * 60 * 1e3;
function chunkSlotPath(uploadId, index) {
  return CHUNK_PREFIX + uploadId + "/" + index;
}
function parseIndexFromPath(filePath) {
  var tail = filePath.substring(filePath.lastIndexOf("/") + 1);
  var n = parseInt(tail, 10);
  return isNaN(n) ? -1 : n;
}
export async function POST(req) {
  try {
    var formData = await req.formData();
    var file = formData.get("file");
    var uploadId = String(formData.get("uploadId") || "").replace(/[^a-zA-Z0-9\-]/g, "");
    var fileName = String(formData.get("fileName") || "file");
    var category = String(formData.get("category") || "general");
    var fileType = String(formData.get("fileType") || file && file.type || "application/octet-stream");
    var chunkIndex = parseInt(String(formData.get("chunkIndex") ?? "0"), 10) || 0;
    var totalChunks = parseInt(String(formData.get("totalChunks") ?? "1"), 10) || 1;
    if (totalChunks < 1) totalChunks = 1;
    if (chunkIndex < 0) chunkIndex = 0;
    var isFinalize = String(formData.get("finalize") || "") === "1";
    if (isFinalize) {
      if (!uploadId) {
        return NextResponse.json({ error: "uploadId \u0645\u0641\u0642\u0648\u062F \u0644\u0625\u062A\u0645\u0627\u0645 \u0627\u0644\u0631\u0641\u0639" }, { status: 400 });
      }
      await cleanupOrphanChunks();
      var parts = await db.media.findMany({
        where: { filePath: { startsWith: CHUNK_PREFIX + uploadId + "/" } },
        orderBy: { createdAt: "asc" }
      });
      parts.sort(function(a, b) {
        return parseIndexFromPath(a.filePath) - parseIndexFromPath(b.filePath);
      });
      if (parts.length < totalChunks) {
        return NextResponse.json(
          {
            error: "\u0627\u062A\u0633\u062A\u0644\u0645 " + parts.length + " \u062C\u0632\u0621 \u0645\u0646 " + totalChunks + " \u2014 \u062D\u0627\u0648\u0644 \u062A\u0631\u0641\u0639 \u0627\u0644\u0645\u0644\u0641 \u062A\u0627\u0646\u064A",
            received: parts.length,
            totalChunks
          },
          { status: 400 }
        );
      }
      var buffers = [];
      var totalSize = 0;
      for (var i = 0; i < totalChunks; i++) {
        var chunkBuf = Buffer.from(String(parts[i].data || ""), "base64");
        buffers.push(chunkBuf);
        totalSize += chunkBuf.length;
      }
      var full = Buffer.concat(buffers);
      var fullBase64 = full.toString("base64");
      var safeName = fileName.replace(/[^a-zA-Z0-9._\-\u0600-\u06FF]/g, "_");
      var finalPath = category + "/" + Date.now() + "_" + safeName;
      var finalMedia = await safeWrite(function() {
        return db.media.create({
          data: {
            filename: fileName,
            filePath: finalPath,
            fileType,
            fileSize: String(totalSize),
            data: fullBase64,
            category
          }
        });
      });
      await safeWrite(function() {
        return db.media.deleteMany({
          where: { filePath: { startsWith: CHUNK_PREFIX + uploadId + "/" } }
        });
      });
      return NextResponse.json({
        filePath: "/api/files/" + finalMedia.id,
        fileType,
        filename: fileName,
        size: totalSize,
        done: true
      });
    }
    if (!file) {
      return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0645\u0644\u0641" }, { status: 400 });
    }
    var arrayBuffer = await file.arrayBuffer();
    var buffer = Buffer.from(arrayBuffer);
    var base64 = buffer.toString("base64");
    if (totalChunks === 1) {
      var safeName1 = fileName.replace(/[^a-zA-Z0-9._\-\u0600-\u06FF]/g, "_");
      var filePath1 = category + "/" + Date.now() + "_" + safeName1;
      var media = await safeWrite(function() {
        return db.media.create({
          data: {
            filename: fileName,
            filePath: filePath1,
            fileType,
            fileSize: String(buffer.length),
            data: base64,
            category
          }
        });
      });
      return NextResponse.json({
        filePath: "/api/files/" + media.id,
        fileType,
        filename: fileName,
        size: buffer.length,
        done: true
      });
    }
    if (!uploadId) {
      return NextResponse.json({ error: "uploadId \u0645\u0641\u0642\u0648\u062F \u0644\u0644\u0631\u0641\u0639 \u0627\u0644\u0645\u062C\u0632\u0623" }, { status: 400 });
    }
    if (chunkIndex === 0) {
      await cleanupOrphanChunks();
    }
    var slotPath = chunkSlotPath(uploadId, chunkIndex);
    await safeWrite(function() {
      return db.media.deleteMany({ where: { filePath: slotPath } });
    });
    await safeWrite(function() {
      return db.media.create({
        data: {
          filename: fileName,
          filePath: slotPath,
          fileType,
          fileSize: String(buffer.length),
          data: base64,
          category: "__chunk__"
        }
      });
    });
    return NextResponse.json({
      done: false,
      chunkIndex,
      totalChunks,
      received: buffer.length
    });
  } catch (err) {
    console.error("Station upload error:", err);
    return NextResponse.json({ error: err.message || "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0627\u0644\u0631\u0641\u0639" }, { status: 500 });
  }
}
async function cleanupOrphanChunks() {
  try {
    await db.media.deleteMany({
      where: {
        filePath: { startsWith: CHUNK_PREFIX },
        createdAt: { lt: new Date(Date.now() - CHUNK_TTL_MS) }
      }
    });
  } catch (e) {
  }
}
