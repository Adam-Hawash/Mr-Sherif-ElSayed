// ============================================================
// (و121) أحداث حارس الفيديو — فصل ملف client-safe عن video-guard
// ============================================================
// video-guard نفسه رجع server-only (فيه Prisma + جلسة الأدمن الموقعة
// — مش مسموح يدخل الرسم البياني بتاع المتصفح). الثوابت والدوال اللي
// العميل بيستخدمها (DevToolsGuard + SecurePlayerModal + VideoProtectionSettings)
// بقت هنا في ملف نضيف بدون أي server imports.
// ============================================================

export var VIDEO_OPENED_EVENT = 'mg_video_opened'
export var VIDEO_CLOSED_EVENT = 'mg_video_closed'

export function notifyVideoOpened() {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(VIDEO_OPENED_EVENT))
    }
  } catch (e) {}
}

export function notifyVideoClosed() {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(VIDEO_CLOSED_EVENT))
    }
  } catch (e) {}
}

/* مفتاح إعداد المهلة في إعدادات الموقع (site-config) — الأدمن يتحكم
   فيه من لوحة «حماية الفيديوهات» — القيمة بالثواني وافتراضيها 8 */
export var GUARD_COUNTDOWN_KEY = 'guard_countdown_seconds'
export var GUARD_COUNTDOWN_DEFAULT = 8
