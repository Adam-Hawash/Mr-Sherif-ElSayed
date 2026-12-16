// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
/* (و144ج) تشخيص مباشر لقاعدة البيانات — سبب ضياع حفظات المحتوى بصمت:
   بنجرب INSERT/UPDATE/CREATE على جدول SiteConfig من نفس الكود اللي
   شغال في النشر ونبعت النتيجة الحقيقية لكل خطوة — للأدمن فقط */
export var maxDuration = 15;
export async function GET(request) {
  try {
    var admin = await verifyAdminRequest();
    if (!admin) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
    }
    var out = {};
    /* (و144ج) مقارنة القراءة بالنموذج (Prisma) مع القراءة الخام في نفس الطلب */
    try {
      out.prisma_count = await db.siteConfig.count();
      var pm = await db.siteConfig.findMany({ select: { key: true }, orderBy: { key: "asc" } });
      out.prisma_first_keys = pm.slice(0, 12).map(function(r) { return r.key; });
      out.prisma_has_tips_title = pm.some(function(r) { return r.key === "tips_title"; });
      out.prisma_has_wm_interval = pm.some(function(r) { return r.key === "wm_interval"; });
    } catch (eP) {
      out.prisma_read_error = String(eP && eP.message || eP).slice(0, 250);
    }
    try {
      var ddl = await db.$queryRawUnsafe("SELECT sql, name FROM sqlite_master WHERE type='table' AND name IN ('SiteConfig','Student')");
      out.tables = ddl;
    } catch (eQ) {
      out.tables_error = String(eQ && eQ.message || eQ);
    }
    try {
      var cnt = await db.$queryRawUnsafe("SELECT COUNT(*) AS c FROM SiteConfig");
      out.siteconfig_count = cnt;
    } catch (eC) {
      out.count_error = String(eC && eC.message || eC);
    }
    var testKey = "zdiag_" + Date.now();
    /* محاولة 1: prisma create */
    try {
      var c1 = await db.siteConfig.create({ data: { key: testKey + "_prisma", value: "v1" } });
      out.prisma_create = "OK id=" + String(c1 && c1.id || "?");
    } catch (e1) {
      out.prisma_create = "FAIL: " + String(e1 && e1.message || e1).slice(0, 200);
    }
    /* محاولة 2: raw insert بالـid */
    try {
      var nid = "zdiag" + Date.now().toString(36);
      await db.$executeRawUnsafe("INSERT INTO SiteConfig (id, key, value, \"updatedAt\") VALUES (?, ?, ?, CURRENT_TIMESTAMP)", nid, testKey + "_rawid", "v2");
      out.raw_insert_with_id = "OK id=" + nid;
    } catch (e2) {
      out.raw_insert_with_id = "FAIL: " + String(e2 && e2.message || e2).slice(0, 200);
    }
    /* محاولة 3: raw insert من غير الـid */
    try {
      await db.$executeRawUnsafe("INSERT INTO SiteConfig (key, value, \"updatedAt\") VALUES (?, ?, CURRENT_TIMESTAMP)", testKey + "_rawnoid", "v3");
      out.raw_insert_no_id = "OK";
    } catch (e3) {
      out.raw_insert_no_id = "FAIL: " + String(e3 && e3.message || e3).slice(0, 200);
    }
    /* قراءة النتيجة */
    try {
      var rows = await db.$queryRawUnsafe("SELECT key, value FROM SiteConfig WHERE key LIKE ?", testKey + "%");
      out.visible_rows = rows;
    } catch (eR) {
      out.read_error = String(eR && eR.message || eR);
    }
    /* تنظيف التجارب */
    try {
      await db.$executeRawUnsafe("DELETE FROM SiteConfig WHERE key LIKE ?", testKey + "%");
    } catch (eD) {
    }
    return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: String(e && e.message || e) }, { status: 500 });
  }
}

/* (و144ج4) تنظيف مفاتيح الاختبار اللي اتحفظت أثناء التشخيص — للأدمن فقط
   وقايمة مفاتيح ثابتة بالحرف (مش مدخلة من العميل) */
var DIAG_TEST_KEYS = ["zver_144b", "znow_1", "zctrl_1797453649", "ztest_1797452552", "zv144b_1797453371", "video_sequence_lock"];
export async function POST(request) {
  try {
    var admin = await verifyAdminRequest();
    if (!admin) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
    }
    var deleted = 0;
    for (var i = 0; i < DIAG_TEST_KEYS.length; i++) {
      try {
        var n = await db.$executeRawUnsafe("DELETE FROM SiteConfig WHERE key = ?", DIAG_TEST_KEYS[i]);
        deleted += (n && n.count) || (n === 1 ? 1 : 0) || 0;
      } catch (eD1) {
      }
    }
    var rest = [];
    try {
      rest = await db.$queryRawUnsafe("SELECT key FROM SiteConfig ORDER BY key ASC");
    } catch (eD2) {
    }
    return NextResponse.json({ ok: true, deleted: deleted, remaining: (rest || []).length, keys: (rest || []).map(function(r) { return r.key; }) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: String(e && e.message || e) }, { status: 500 });
  }
}
