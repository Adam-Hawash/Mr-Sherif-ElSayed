"use client";
import { useEffect } from "react";

/* ============================================================
   SecurityBootstrap — بديل الحارس القديم (قرار 2026-12: إلغاء كل
   آليات العقاب المرتبطة بأدوات المطوّر نهائيًا).

   إيه اللي بتعمله:
   1) بتنضف أي أثر قديم للحارس من المتصفح (localStorage + sessionStorage
      + كوكي + IndexedDB) — يعني أي جهاز كان متقفل بشاشة سودة قديمة
      بيرجع يشتغل عادي فورًا من غير أي خطوة إضافية.
   2) بتكلم /api/security/devtools-check مرة واحدة — السيرفر بيعمل
      فيه مسح شامل لحظي: حظر الأجهزة القديم بيتشال من قاعدة البيانات
      والحسابات اللي الحارس القديم قفلها بترجع شغالة.
   3) مفيش أي عدّاد ولا كشف ولا حظر ولا رسايل في الكونسول —
      الكونسول بقت حرة تمامًا زي أي موقع عادي.

   ملاحظة مهمة: الحماية الحقيقية للمنصة سيرفرية بالكامل (جلسات موقعة،
   ملكية بيانات، تحديد معدل) — مش محتاجة أي حاجة من المتصفح.
   ============================================================ */

const OLD_KEYS_LS = ["dv_guard_banned", "dv_guard_warned"];
const OLD_KEY_SS = "dv_guard_tab_locked";
const OLD_COOKIE = "dv_guard_banned_c";
const OLD_IDB = "dv-guard-db";

function clearOldGuardState() {
  try {
    for (var i = 0; i < OLD_KEYS_LS.length; i++) {
      try { localStorage.removeItem(OLD_KEYS_LS[i]); } catch (e) {}
    }
  } catch (e) {}
  try { sessionStorage.removeItem(OLD_KEY_SS); } catch (e) {}
  try {
    document.cookie = OLD_COOKIE + "=; path=/; max-age=0; SameSite=Lax";
  } catch (e) {}
  try {
    var req = indexedDB.deleteDatabase(OLD_IDB);
    req.onsuccess = function () {};
    req.onerror = function () {};
  } catch (e) {}
  try {
    var overlay = document.getElementById("dv-guard");
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    document.body.style.overflow = "";
  } catch (e) {}
}

export function DevToolsGuard() {
  useEffect(function () {
    if (typeof window === "undefined") return;
    clearOldGuardState();
    /* نداء واحد سيرفري: بيمسح حظر الأجهزة القديم من قاعدة البيانات
       ويرجّع الحسابات المقفولة من الحارس القديم — الرد دايمًا
       { ok: true, blocked: false } فمفيش أي تأثير على الصفحة */
    try {
      fetch("/api/security/devtools-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }).catch(function () {});
    } catch (e) {}
  }, []);
  return null;
}
