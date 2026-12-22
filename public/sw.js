/* ============================================================
   sw.js — Service Worker موحد (دمج و89 + و106)
   (و89) إشعارات أولياء الأمور — push + notificationclick
   (و106) PWA — تثبيت المنصة كتطبيق + صفحة أوفلاين للتنقلات
   ============================================================ */

var PWA_CACHE = 'sherif-pwa-v3'
var OFFLINE_URL = '/offline.html'

self.addEventListener('install', function (event) {
  /* (و89) skipWaiting الأصلي */
  self.skipWaiting()
  /* (و106) PWA — تجهيز صفحة الأوفلاين */
  event.waitUntil(
    caches.open(PWA_CACHE).then(function (cache) {
      return cache.addAll([OFFLINE_URL])
    }).catch(function () {})
  )
})

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== PWA_CACHE }).map(function (k) { return caches.delete(k) })
      )
    }).then(function () {
      return self.clients.claim()
    })
  )
})

/* ===== (و106) PWA — التنقلات: شبكة أولاً وصفحة أوفلاين كاحتياط ===== */
self.addEventListener('fetch', function (event) {
  var req = event.request
  if (req.mode === 'navigate' && !new URL(req.url).pathname.startsWith('/api/')) {
    /* (و155) مهلة قصوى لكل محاولة شبكة — 10 ثواني بس:
       على الأجهزة اللي كاشحها كاش QUIC الميت (السيرفر كان معلن h3 وUDP مقفول)
       الـ fetch بيتعلق ثواني طويلة قبل ما كروم يفصل لـ TCP — ومن غير مهلة
       كانت ٤ محاولات بيمدموا في تعليق دقيقة كاملة قبل صفحة الأوفلاين.
       دلوقتي: كل محاولة معملة timeout فالفشل بيتكشف بسرعة والاتصال
       الشغال (TCP) بيكسب من المحاولة اللي بعدها فورًا. */
    function fetchWithTimeout(r, ms) {
      var ctrl = new AbortController()
      var t = setTimeout(function () { try { ctrl.abort() } catch (eA) {} }, ms)
      return fetch(r, { signal: ctrl.signal }).finally(function () { clearTimeout(t) })
    }
    /* (ر23) فشل الشبكة اللحظي مش معناه مفيش نت — ٣ محاولات إعادة متدرجة
       (٧٠٠ ثم ١٣٠٠ ثم ٢٢٠٠ms) قبل ما نطوع صفحة الأوفلاين — عشان رسالة
       «مفيش اتصال» ما تظهرش والمنصة شغالة (المستر: بتقول مفيش نت وبعدين تشتغل) */
    event.respondWith(
      (async function () {
        var waits = [700, 1300, 2200]
        for (var i = -1; i < waits.length; i++) {
          try {
            if (i >= 0) {
              await new Promise(function (resolve) { setTimeout(resolve, waits[i]) })
            }
            return await fetchWithTimeout(req, 10000)
          } catch (e) { /* خدعة شبكة لحظية — محاولة تانية */ }
        }
        /* (و152) عمرها ما بترجّع Response.error() — الرد الفاضي ده هو اللي
           بيولّد صفحة كروم «This page couldn't load / Reload to try again»
           لما الكاش يبقى فاضي وقت نشر/ريستارت للسيرفر. بدلها: صفحة أوفلاين
           من الكاش، ولو مش موجودة نكوّنها لحظيًا كـ 503 HTML بتنعرض عادي */
        var hit = await caches.match(OFFLINE_URL).catch(function () { return null })
        if (hit) return hit
        try {
          var c = await caches.open(PWA_CACHE)
          await c.add(OFFLINE_URL)
          var hit2 = await c.match(OFFLINE_URL)
          if (hit2) return hit2
        } catch (eC) { }
        return new Response(
          '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>منصة مستر شريف</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0F0D0A;color:#F5EFE0;font-family:system-ui,sans-serif;text-align:center"><div><h1 style="font-size:20px;color:#E5BE5A">المنصة بتقفل وتفتح لحظة — نشر جديد</h1><p style="color:#B9AF97">اعمل إعادة محاولة بعد ثواني</p><button onclick="location.reload()" style="background:#C49A38;color:#0F0D0A;font-weight:700;border:0;border-radius:12px;padding:12px 28px;font-size:15px;cursor:pointer">إعادة المحاولة</button></div></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
        )
      })()
    )
  }
  /* غير التنقلات (API/ملفات) — تمرير عادي. ممنوع كاش أي API (بيانات حية) */
})

/* ===== (و89) إشعارات أولياء الأمور — زي ما هي حرفيًا ===== */
self.addEventListener('push', function (event) {
  var data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (err) {
    data = { title: '🔔 إشعار جديد', body: event.data ? event.data.text() : '' }
  }
  var title = String(data.title || '🔔 إشعار جديد')
  var options = {
    body: String(data.body || ''),
    icon: String(data.icon || '/push-icon.png'),
    badge: String(data.badge || '/push-icon.png'),
    tag: String(data.tag || 'parent-notification'),
    renotify: true,
    vibrate: [200, 100, 200],
    requireInteraction: false,
    data: { url: String(data.url || '/#parent-login') },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', function (event) {
  event.notification.close()
  var raw = (event.notification.data && event.notification.data.url) ? String(event.notification.data.url) : '/#parent-login'
  event.waitUntil(
    (async function () {
      var base = new URL(self.registration.scope)
      var target
      try { target = new URL(raw, base).href } catch (e) { target = base.origin + '/#parent-login' }
      var pathOnly = target.split('#')[0]

      var clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (var i = 0; i < clientList.length; i++) {
        var c = clientList[i]
        if (c.url && c.url.split('#')[0] === pathOnly) {
          /* المنصة مفتوحة بالفعل — نركزها ونحولها جوه صفحتها نفسها
             (لوولي الأمر مسجل → بورتال الإشعارات / غير كده → شاشة الدخول) */
          try { await c.focus() } catch (eFocus) {}
          try { c.postMessage({ type: 'parent-notification-click', url: raw }) } catch (eMsg) {}
          return
        }
      }
      return self.clients.openWindow(target)
    })()
  )
})

self.addEventListener('message', function (event) {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})
