/* ============================================================
   (و148) تحدي الـ XP اليومي — منصة مستر شريف السيد بس
   بطلب المستر الحرفي: «الغي تحدي الاكس بي من منصة ماجينيس
   وذا كولا الناس وخليه موجود بس في منصة مستر شريف السيد».

   التلات منصات (ماث استيشن — ماث جينيس — ذكولا) شغالة بنفس الكود،
   والتمييز بينها بدومين المنصة:
   - maths-station.com = منصة مستر شريف السيد → التحدي موجود.
   - أي دومين تاني (ماث جينيس / ذكولا) = التحدي بيختفي خالص:
     لا كارت فتح المنصة، لا الكارت الأسود، لا الكرة العائمة،
     لا إشعار التحدي الجديد، لا كارت الجايزة في غرفة التحدي.

   القاعدة hydration-safe: كل المكونات بتبدأ مخفية على السيرفر
   وأول رسمة على العميل، والسماح بتتحدد بعد التركيب (mounted) —
   فمفيش hydration mismatch ولا وميض للواجهة.
   ============================================================ */

/* دومين منصة مستر شريف السيد — التحدي شغال عليه بس */
var XP_CHALLENGE_HOST = "maths-station.com";

export function isXpChallengeHost(hostname?: string | null): boolean {
  try {
    var h = String(hostname || "").toLowerCase().trim();
    if (!h) return false;
    if (h.indexOf("www.") === 0) h = h.slice(4);
    /* منصة مستر شريف السيد — الدومين الأساسي وأي سب دومين بتاعه */
    if (h === XP_CHALLENGE_HOST) return true;
    if (h.indexOf("." + XP_CHALLENGE_HOST) === h.length - XP_CHALLENGE_HOST.length - 1) return true;
    /* بيئة التطوير المحلي — التحدي شغال زي ما هو */
    if (h === "localhost" || h === "127.0.0.1" || h === "0.0.0.0") return true;
    if (h.length > 10 && h.indexOf(".localhost") === h.length - 10) return true;
    return false;
  } catch (e) {
    return false;
  }
}

/* للعميل — من غير SSR: مكونات التحدي بتستدعيها جوه useEffect */
export function isXpChallengePlatform(): boolean {
  try {
    if (typeof window === "undefined") return false;
    return isXpChallengeHost(window.location.hostname);
  } catch (e) {
    return false;
  }
}
