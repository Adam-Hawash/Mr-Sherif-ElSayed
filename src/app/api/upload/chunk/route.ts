// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export const maxDuration = 300;

/* ============================================================
   (و149 التحصين) رفعة المنصة — كانت مفتوحة لأي حد من غير تسجيل دخول
   ومن غير فحص نوع ملف: أي حد يرفع HTML/SVG بكود خبيث يجيله لينك
   /api/files/... يفتح على دومين المنصة ويشتغل كأنه المنصة نفسها —
   أخطر ثغرة اتسربت بيها جلسات الأدمن. القواعد الجديدة:
   1) الرفع الإداري (فيديوهات/امتحانات/كتب/صور مصغّرة/معلومات يومية/
      أشكال امتحانات) = جلسة أدمن حقيقية موقّعة (كوكي mg_admin_sess)
   2) رفع حل الواجبات = رقم طالب مسجل فعلاً في الداتا (X-My-Phone)
   3) قايمة أنواع مسموحة لكل تصنيف + بصمة الملف الحقيقية (magic bytes)
      — الـ HTML/SVG/أي ملف تنفيذي مرفوض مهما كانت الحيلة
   4) حدود حجم لكل تصنيف + حدّ معدل على الطلبات
   ============================================================ */

var CHUNK_PREFIX = "__chunks/";
var CHUNK_TTL_MS = 24 * 60 * 60 * 1e3;

/* بصمة الملف من أول البايتات — الحقيقة مش الكلام اللي جاي من العميل */
function sniffType(buf) {
  try {
    if (!buf || buf.length < 12) return "";
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) return "image/png";
    if ((buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38)) return "image/gif";
    if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return "image/webp";
    if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) return "application/pdf";
    if (buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07)) return "application/zip";
    if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) return "video/mp4";
    if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "video/webm";
    if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return "audio/mpeg";
    if (buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53) return "audio/ogg";
    return "";
  } catch (e) {
    return "";
  }
}

var IMG = ["image/jpeg", "image/png", "image/webp", "image/gif"];
/* قايمة التصنيفات والأنواع المسموحة — أي تصنيف تاني مرفوض تمامًا */
var CATEGORY_RULES = {
  "homework-answers": { types: IMG.concat(["application/pdf"]), max: 25 * 1024 * 1024, admin: false },
  "videos": { types: ["video/mp4", "video/webm"], max: 900 * 1024 * 1024, admin: true },
  "thumbnails": { types: IMG, max: 15 * 1024 * 1024, admin: true },
  "exams": { types: IMG.concat(["application/pdf", "application/zip"]), max: 40 * 1024 * 1024, admin: true },
  "exam-figures": { types: IMG, max: 15 * 1024 * 1024, admin: true },
  "question-figures": { types: IMG, max: 15 * 1024 * 1024, admin: true },
  "books": { types: ["application/pdf"], max: 200 * 1024 * 1024, admin: true },
  "daily-info": { types: IMG, max: 15 * 1024 * 1024, admin: true },
  "photos": { types: IMG, max: 15 * 1024 * 1024, admin: true },
  "homework": { types: IMG.concat(["application/pdf", "application/zip"]), max: 40 * 1024 * 1024, admin: true }
};

/* هل هذا الطالب مسجل فعلًا؟ — الرفع بيرتبط برقم موجود في الداتا */
async function studentPhoneOk(phone) {
  var p = String(phone || "").trim();
  if (!p || p.length < 6 || p.length > 20) return false;
  try {
    var rows = await db.$queryRawUnsafe("SELECT id FROM Student WHERE phone = ? LIMIT 1", p);
    return !!(rows && rows.length);
  } catch (e) {
    return false;
  }
}

async function authorize(category, request) {
  var rule = CATEGORY_RULES[String(category || "")];
  if (!rule) return { ok: false, error: "تصنيف رفع غير مسموح" };
  if (rule.admin) {
    var aid = await verifyAdminRequest();
    if (!aid) return { ok: false, error: "غير مصرح — رفع الملفات دي للأدمن بس", status: 401 };
  } else {
    /* حل الواجبات: من عميل الطالب — الباتش بيتبعت مع رقم الطالب المسجل */
    var ph = "";
    try { ph = request.headers.get("x-my-phone") || ""; } catch (eH) { ph = ""; }
    if (!(await studentPhoneOk(ph))) return { ok: false, error: "غير مصرح — افتح المنصة وسجّل دخول الطالب الأول", status: 401 };
    var blocked = rateLimitRequest(request, {
      key: "up-hw:" + ph,
      limit: 40,
      message: "رفع كتير أوي — استنى دقيقة وجرّب تاني"
    });
    if (blocked) return { ok: false, blocked };
  }
  return { ok: true, rule };
}

function tooLarge(limit) {
  return NextResponse.json(
    { error: "الملف أكبر من الحد المسموح (" + Math.round(limit / (1024 * 1024)) + " ميجا) — استخدم «لينك خارجي» للملفات الكبيرة" },
    { status: 413 }
  );
}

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
    /* حدّ عام سريع جدًا قبل أي قراءة — 300 نداء/دقيقة لكل IP
       (الرفع المجزأ بيبعت أجزاء كتير فالحد ده مريح للاستخدام الطبيعي
       وما يسيبش حد يضغط السيرفر بدفع ملايين الأجزاء) */
    var ipBlocked = rateLimitRequest(req, {
      key: "up-ip:" + clientIp(req),
      limit: 300,
      message: "طلبات رفع كتيرة أوي — استنى دقيقة وجرّب تاني"
    });
    if (ipBlocked) return ipBlocked;

    /* (و150 التحصين) الراوت ده بيقبل multipart/form-data بس — أي حاجة
       تانية (JSON/نص) مرفوضة 400 فورًا من غير ما نحلل بايتات المُرسل،
       والتصريح الحقيقي (جلسة أدمن/هوية طالب) بيتم بعد قراءة التصنيف تحت */
    var ctHeader = String(req.headers.get("content-type") || "");
    if (ctHeader.indexOf("multipart/form-data") !== 0) {
      return NextResponse.json({ error: "طلب غير صالح — الرفع لازم multipart/form-data" }, { status: 400 });
    }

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

    var auth = await authorize(category, req);
    if (!auth.ok) {
      if (auth.blocked) return auth.blocked;
      return NextResponse.json({ error: auth.error }, { status: auth.status || 403 });
    }
    var rule = auth.rule;

    if (isFinalize) {
      if (!uploadId) {
        return NextResponse.json({ error: "uploadId مفقود لإتمام الرفع" }, { status: 400 });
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
            error: "اتستلم " + parts.length + " جزء من " + totalChunks + " — حاول ترفع الملف تاني",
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
      if (totalSize > rule.max) return tooLarge(rule.max);
      var full = Buffer.concat(buffers);
      /* بصمة الملف النهائي لازم تطلع نوع مسموح — الالتقاط الأخير ضد أي ملف خبيث */
      var finalSniff = sniffType(full.subarray(0, 16));
      var finalAllowed = finalSniff === "application/zip"
        ? rule.types.indexOf("application/zip") !== -1
        : rule.types.indexOf(finalSniff) !== -1;
      if (!finalSniff || !finalAllowed) {
        try { await db.media.deleteMany({ where: { filePath: { startsWith: CHUNK_PREFIX + uploadId + "/" } } }); } catch (eDel) {}
        return NextResponse.json({ error: "نوع الملف مش مسموح — المسموح: " + rule.types.join(" / ") }, { status: 400 });
      }
      var fullBase64 = full.toString("base64");
      var safeName = fileName.replace(/[^a-zA-Z0-9._\-\u0600-\u06FF]/g, "_");
      var finalPath = category + "/" + Date.now() + "_" + safeName;
      var finalMedia = await safeWrite(function() {
        return db.media.create({
          data: {
            filename: safeName,
            filePath: finalPath,
            fileType: finalSniff,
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
        fileType: finalSniff,
        filename: safeName,
        size: totalSize,
        done: true
      });
    }
    if (!file) {
      return NextResponse.json({ error: "مفيش ملف" }, { status: 400 });
    }
    var arrayBuffer = await file.arrayBuffer();
    var buffer = Buffer.from(arrayBuffer);
    if (totalChunks === 1) {
      if (buffer.length > rule.max) return tooLarge(rule.max);
      var singleSniff = sniffType(buffer.subarray(0, 16));
      var singleAllowed = singleSniff === "application/zip"
        ? rule.types.indexOf("application/zip") !== -1
        : rule.types.indexOf(singleSniff) !== -1;
      if (!singleSniff || !singleAllowed) {
        return NextResponse.json({ error: "نوع الملف مش مسموح — المسموح: " + rule.types.join(" / ") }, { status: 400 });
      }
      var safeName1 = fileName.replace(/[^a-zA-Z0-9._\-\u0600-\u06FF]/g, "_");
      var filePath1 = category + "/" + Date.now() + "_" + safeName1;
      var media = await safeWrite(function() {
        return db.media.create({
          data: {
            filename: safeName1,
            filePath: filePath1,
            fileType: singleSniff,
            fileSize: String(buffer.length),
            data: buffer.toString("base64"),
            category
          }
        });
      });
      return NextResponse.json({
        filePath: "/api/files/" + media.id,
        fileType: singleSniff,
        filename: safeName1,
        size: buffer.length,
        done: true
      });
    }
    if (buffer.length > 6 * 1024 * 1024) {
      return NextResponse.json({ error: "حجم الجزء أكبر من المسموح" }, { status: 413 });
    }
    if (!uploadId) {
      return NextResponse.json({ error: "uploadId مفقود للرفع المجزأ" }, { status: 400 });
    }
    if (chunkIndex === 0) {
      /* أول جزء = بصمة الملف الحقيقية لازم تطابق القايمة من أول لحظة */
      var firstSniff = sniffType(buffer.subarray(0, 16));
      var firstAllowed = firstSniff === "application/zip"
        ? rule.types.indexOf("application/zip") !== -1
        : rule.types.indexOf(firstSniff) !== -1;
      if (!firstSniff || !firstAllowed) {
        return NextResponse.json({ error: "نوع الملف مش مسموح — المسموح: " + rule.types.join(" / ") }, { status: 400 });
      }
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
          fileType: chunkIndex === 0 ? sniffType(buffer.subarray(0, 16)) : "chunk",
          fileSize: String(buffer.length),
          data: buffer.toString("base64"),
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
    return NextResponse.json({ error: err.message || "حصلت مشكلة في الرفع" }, { status: 500 });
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
