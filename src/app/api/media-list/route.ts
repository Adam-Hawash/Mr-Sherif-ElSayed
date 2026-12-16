// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
/* (و143) فهرس الملفات المرفوعة للأدمن — سبب طلب المستر: «صورة النصايح اللي
   انا كنت حاططها مش لاقيها» — الصور المرفوعة عبر نظام الرفع بتتخزن في جدول
   Media وبتفضل موجودة حتى لو مفتاح الإعداد اللي بيشاور عليها اتشال —
   الفهرس ده بيسمح للأدمن يشوف كل الملفات ويعرف يرجّع أي صورة في
   إعدادات المحتوى من تاني. بيرجّع بيانات الملف فقط بدون محتوى data. */
export var maxDuration = 10;
export async function GET(request) {
  try {
    var admin = await verifyAdminRequest();
    if (!admin) {
      return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
    }
    var sp = new URL(request.url).searchParams;
    var category = String(sp.get("category") || "").trim();
    var limitRaw = parseInt(String(sp.get("limit") || "300"), 10);
    if (isNaN(limitRaw) || limitRaw < 1) limitRaw = 300;
    if (limitRaw > 1000) limitRaw = 1000;
    var where = {};
    if (category) where.category = category;
    var rows = await db.media.findMany({
      where,
      select: { id: true, filename: true, fileType: true, fileSize: true, category: true, createdAt: true, updatedAt: true },
      orderBy: { createdAt: "desc" },
      take: limitRaw
    });
    /* الرابط الجاهز للنسخ — /api/files/<id> هو اللي بيتحط في إعدادات المحتوى */
    var items = rows.map(function(r) {
      return {
        id: r.id,
        url: "/api/files/" + r.id,
        filename: r.filename,
        fileType: r.fileType,
        fileSize: r.fileSize,
        category: r.category,
        createdAt: r.createdAt
      };
    });
    return NextResponse.json({ items: items, total: items.length }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("media-list error:", e);
    return NextResponse.json({ error: "خطأ في السيرفر" }, { status: 500 });
  }
}
