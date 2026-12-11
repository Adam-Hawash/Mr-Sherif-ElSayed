'use client'

// ============================================================
// (2026-وN8) student-push-client — تفعيل إشعارات الموبايل للطالب
//   طلب المستر الحرفي:
//   «خلي الطالب برده يفعل الاشعارات كده كده ان هو في دلوقتي حالا
//    [التحدي اليومي] وهتكسب 200 جنيه من مستر شريف كاش لاعلى واحد هيجيب نقاط»
//   - نفس التدفق المثبت لولي الأمر (و89/و90/Z-30): إذن → SW جاهز فعليًا
//     → اشتراك (3 محاولات) → حفظ عند السيرفر (2 محاولات) → إعادة المحاولة
//     الكاملة مرة واحدة — كل دروس الموثوقة منقولة زي ما هي.
//   - الحفظ عند السيرفر بيكون kind=student بمفتاح studentId
//     في جدول StudentPushSubscription.
// ============================================================

import {
  urlBase64ToUint8Array,
  detectPushContext,
  getPushPermissionState,
  type PushPermState,
  type PushContext,
} from './parent-push-client'

export { detectPushContext, getPushPermissionState }
export type { PushPermState, PushContext }

/* علم التفعيل المحلي لكل طالب (عشان الكارت ما يظهرش تاني بعد التفعيل) */
function flagKey(studentId: string): string {
  return 'student_push_enabled_' + String(studentId || '')
}

export function isStudentPushEnabled(studentId: string): boolean {
  try {
    return String(localStorage.getItem(flagKey(studentId)) || '') === '1'
  } catch (e) {
    return false
  }
}

export function setStudentPushFlag(studentId: string, on: boolean): void {
  try {
    if (on) localStorage.setItem(flagKey(studentId), '1')
    else localStorage.removeItem(flagKey(studentId))
  } catch (e) {}
}

/* علامة «قفل الكارت» — (وN12) طلب المستر الحرفي:
   «مفيش زرار شايفه يفعل الإشعارات، عاوزه يجي للطالب أول ما يخش —
   يجي لكل الأجهزة» — الـ X بقى بيخفيه **لليوم ده بس** (زي سؤال التحدي)،
   وبكرة يرجع يظهر تاني على كل جهاز لحد ما الطالب يفعّل فعلًا —
   القفل الدائم القديم كان بيخفي الزرار للأبد وده اللي عمل «مفيش زرار» */
function cairoTodayKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date())
  } catch (e) {
    return new Date().toISOString().slice(0, 10)
  }
}

function dismissKey(): string {
  return 'student_push_prompt_dismissed_' + cairoTodayKey()
}

export function dismissStudentPushPrompt(): void {
  try {
    localStorage.setItem(dismissKey(), '1')
    /* نضيف المفتاح القديم الدائم — عشان أي قفل قديم من قبل ما نصلّح ده يرجع يشتغل */
    localStorage.removeItem('student_push_prompt_dismissed')
  } catch (e) {}
}

export function isStudentPushPromptDismissed(): boolean {
  try {
    /* المفتاح الدائم القديم اتلغى — القفل بقى يومي بس */
    return String(localStorage.getItem(dismissKey()) || '') === '1'
  } catch (e) { return false }
}

function wait(ms: number): Promise<void> {
  return new Promise(function (r) { setTimeout(r, ms) })
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise(function (resolve, reject) {
    var done = false
    var to = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')) } }, ms)
    p.then(function (v) { if (!done) { done = true; clearTimeout(to); resolve(v) } }).catch(function (e) { if (!done) { done = true; clearTimeout(to); reject(e) } })
  })
}

function subscriptionKeyMatches(sub: PushSubscription | null, publicKey: string): boolean {
  try {
    if (!sub || !sub.options || !sub.options.applicationServerKey) return false
    var buf = sub.options.applicationServerKey as BufferSource
    var bytes = new Uint8Array(buf as ArrayBuffer)
    var s = ''
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
    var b64 = btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    return b64 === String(publicKey || '').replace(/=+$/, '')
  } catch (e) {
    return false
  }
}

/* تسجيل الـ SW وانتظار جاهزيته فعلًا — نفس درس و90 بالحرف */
async function ensureSWReady(): Promise<ServiceWorkerRegistration> {
  var reg = await navigator.serviceWorker.getRegistration('/')
  if (!reg) {
    reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  } else {
    try { reg.update() } catch (e) {}
  }
  var start = Date.now()
  while (!(reg as ServiceWorkerRegistration).active && Date.now() - start < 6000) {
    await wait(150)
  }
  if (!(reg as ServiceWorkerRegistration).active) {
    try { await withTimeout(navigator.serviceWorker.ready as unknown as Promise<ServiceWorkerRegistration>, 5000) } catch (e) {}
    if (!(reg as ServiceWorkerRegistration).active) {
      try { reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' }); await wait(400) } catch (e2) {}
    }
  }
  return reg as ServiceWorkerRegistration
}

/**
 * تفعيل إشعارات الطالب كامل: إذن → SW → اشتراك → حفظ (kind=student)
 */
export async function enableStudentPush(studentId: string): Promise<{ ok: boolean; reason?: string }> {
  var result = await enableStudentPushOnce(studentId)
  if (!result.ok && ['denied', 'dismissed', 'unsupported', 'inapp', 'ios-browser'].indexOf(result.reason || '') === -1) {
    await wait(900)
    result = await enableStudentPushOnce(studentId)
  }
  return result
}

async function enableStudentPushOnce(studentId: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    var ctx = detectPushContext()
    if (ctx === 'inapp') return { ok: false, reason: 'inapp' }
    if (ctx === 'ios-browser') return { ok: false, reason: 'ios-browser' }
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return { ok: false, reason: 'unsupported' }
    }
    var perm = await Notification.requestPermission()
    if (perm !== 'granted') return { ok: false, reason: perm === 'denied' ? 'denied' : 'dismissed' }
    var reg: ServiceWorkerRegistration
    try {
      reg = await ensureSWReady()
    } catch (swErr) {
      console.error('[student-push] sw registration failed:', swErr)
      return { ok: false, reason: 'sw-failed' }
    }
    if (!reg.active) return { ok: false, reason: 'sw-failed' }
    var publicKey = ''
    for (var ki = 0; ki < 2 && !publicKey; ki++) {
      try {
        var keyRes = await fetch('/api/push/vapid', { cache: 'no-store' })
        var keyJson = await keyRes.json()
        publicKey = String((keyJson && keyJson.publicKey) || '')
        if (!keyJson.ok) publicKey = ''
      } catch (kErr) {}
      if (!publicKey && ki === 0) await wait(500)
    }
    if (!publicKey) return { ok: false, reason: 'no-key' }
    var sub: PushSubscription | null = null
    try {
      var existing = await reg.pushManager.getSubscription()
      if (existing && subscriptionKeyMatches(existing, publicKey)) {
        sub = existing
      } else if (existing) {
        try { await existing.unsubscribe() } catch (eUn) {}
        await wait(300)
      }
    } catch (eGet) {}
    if (!sub) {
      var lastErr: any = null
      for (var si = 0; si < 3 && !sub; si++) {
        try {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey) as any,
          })
        } catch (sErr) {
          lastErr = sErr
          console.error('[student-push] subscribe attempt ' + (si + 1) + ' failed:', sErr)
          await wait(si === 0 ? 350 : 800)
        }
      }
      if (!sub) return { ok: false, reason: 'subscribe-failed' }
    }
    var saved = false
    for (var sv = 0; sv < 2 && !saved; sv++) {
      try {
        var saveRes = await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ kind: 'student', studentId: studentId, subscription: sub.toJSON() }),
        })
        var saveJson = await saveRes.json()
        if (saveRes.ok && saveJson && saveJson.ok) saved = true
      } catch (svErr) {}
      if (!saved && sv === 0) await wait(700)
    }
    if (!saved) return { ok: false, reason: 'save-failed' }
    setStudentPushFlag(studentId, true)
    return { ok: true }
  } catch (e: any) {
    console.error('[student-push] enable failed:', e)
    return { ok: false, reason: 'error' }
  }
}

/* شفاء ذاتي — الإذن ممنوح بس الاشتراك ضاع من القاعدة (نشر/بارد) */
export async function healStudentPushIfNeeded(studentId: string): Promise<boolean> {
  try {
    if (getPushPermissionState() !== 'granted') return false
    if (detectPushContext() !== 'ok') return false
    var r = await enableStudentPushOnce(studentId)
    if (r.ok) { setStudentPushFlag(studentId, true); return true }
    return false
  } catch (e) {
    return false
  }
}
