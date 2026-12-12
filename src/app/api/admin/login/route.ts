// @ts-nocheck
import { NextRequest, NextResponse } from 'next/server'
import { db, safeWrite } from '@/lib/db'
import { ADMIN_COOKIE, createAdminToken, getSessionSecret } from '@/lib/admin-session'

export var maxDuration = 10

var DEFAULT_EMAIL = 'sherifmath@2026'
var DEFAULT_PASSWORD = '***REMOVED***'
var ADMIN_NAME = 'Mr Sherif Elsayed'
/* the hidden-gate phone (22222222222 / ***REMOVED***) also works as the
   admin email in the login dialog — the teacher knows this pair by heart */
var ADMIN_PHONE_ALIAS = '22222222222'

/* (و121) خنق بسيط ضد تجربة كلمات السر — 6 محاولات فاشلة في 10 دقايق
   لكل IP = قفل مؤقت. الحماية دي ضد القوة الغاشمة (السيرفرليس لكل
   نسخة لوحدها فمش قفل عالمي — بس بيرفع كلفة الهجوم جدًا) */
var failLog: Record<string, { n: number; firstAt: number; until: number }> = {}
var FAIL_WINDOW = 10 * 60 * 1000
var FAIL_MAX = 6
var LOCK_MS = 10 * 60 * 1000

function clientIp(request: NextRequest): string {
  try {
    var xf = request.headers.get('x-forwarded-for') || ''
    if (xf) return String(xf.split(',')[0] || '').trim() || 'local'
  } catch (e) {}
  return 'local'
}

export async function POST(request: NextRequest) {
  var body
  try {
    body = await request.json()
  } catch (e) {
    return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 })
  }

  var email = body.email
  var password = body.password

  if (!email || !password) {
    return NextResponse.json({ error: 'البريد وكلمة المرور مطلوبين' }, { status: 400 })
  }

  // strip ALL whitespace — 'sherif math@2026' and 'sherifmath@2026' both work,
  // so pasted credentials with stray spaces can never lock the teacher out
  var squash = function (v: any) { return String(v || '').replace(/\s+/g, '').toLowerCase() }
  var cleanEmail = squash(email)
  var cleanPassword = squash(password)

  /* ===== (و121) خنق القوة الغاشمة ===== */
  var ip = clientIp(request)
  try {
    var rec = failLog[ip]
    if (rec && rec.until > Date.now()) {
      var mins = Math.ceil((rec.until - Date.now()) / 60000)
      return NextResponse.json({ error: 'محاولات كتير غلط — استنى ' + mins + ' دقيقة وجرب تاني' }, { status: 429 })
    }
  } catch (eT) {}

  /* الرفض الموحد — بيسجل المحاولة الفاشلة قبل ما يرد */
  var deny = function (msg?: string) {
    try {
      var now = Date.now()
      var r = failLog[ip]
      if (!r || now - r.firstAt > FAIL_WINDOW) {
        failLog[ip] = { n: 1, firstAt: now, until: 0 }
      } else {
        r.n++
        if (r.n >= FAIL_MAX) r.until = now + LOCK_MS
      }
    } catch (eF) {}
    return NextResponse.json({ error: msg || 'البريد أو كلمة المرور غلط' }, { status: 401 })
  }

  /* ===== (و121) كلمات السر من البيئة أولًا =====
     لو ADMIN_EMAIL + ADMIN_PASSWORD متظبطين في Vercel → همهم الحكم
     الوحيد (الكود العام على GitHub عمره ما يبقى فيه باسورد حقيقي).
     لو مفيش env → منطق قاعدة البيانات زي ما هو. */
  var envEmail = String(process.env.ADMIN_EMAIL || '')
  var envPass = String(process.env.ADMIN_PASSWORD || '')
  var useEnv = !!(envEmail && envPass && envEmail.length >= 3 && envPass.length >= 3)

  try {
    var admin = await db.admin.findFirst()
    var loggedIn = false

    if (useEnv) {
      var envOk = cleanEmail === squash(envEmail) && cleanPassword === squash(envPass)
      if (!envOk) {
        return deny()
      }
      if (!admin) {
        admin = await safeWrite(function () {
          return db.admin.create({
            data: { email: envEmail, password: envPass, name: ADMIN_NAME },
          })
        })
      }
      loggedIn = true
    } else {
      if (!admin) {
        var emailOkEmpty = cleanEmail === squash(DEFAULT_EMAIL) || cleanEmail === ADMIN_PHONE_ALIAS
        if (!emailOkEmpty || cleanPassword !== squash(DEFAULT_PASSWORD)) {
          return deny()
        }
        admin = await safeWrite(function () {
          return db.admin.create({
            data: { email: DEFAULT_EMAIL, password: DEFAULT_PASSWORD, name: ADMIN_NAME },
          })
        })
        loggedIn = true
      } else {
        var matchesStored = cleanEmail === squash(admin.email) && cleanPassword === squash(admin.password)
        /* phone alias + (stored password | default password) */
        var matchesPhone = cleanEmail === ADMIN_PHONE_ALIAS &&
          (cleanPassword === squash(admin.password) || cleanPassword === squash(DEFAULT_PASSWORD))
        if (!matchesStored && !matchesPhone) {
          return deny()
        }
        loggedIn = true
      }
    }

    if (!loggedIn || !admin || !admin.id) {
      return deny()
    }

    /* ===== (و121) إصدار جلسة موقعة في كوكي HttpOnly =====
       دي التذكرة اللي كل راوتات الأدمن بتتحقق منها — جافاسكريبت
       في أدوات المطوّر مش قادر يقراها ولا يزوّرها */
    var secret = await getSessionSecret()
    var token = createAdminToken(String(admin.id), secret)
    var isHttps = false
    try {
      isHttps = (request.headers.get('x-forwarded-proto') || '') === 'https' ||
        (new URL(request.url).protocol || '') === 'https:'
    } catch (eU) {}

    delete failLog[ip]

    var adminWithoutPassword = { id: admin.id, email: admin.email, name: admin.name, createdAt: admin.createdAt, updatedAt: admin.updatedAt }

    var res = NextResponse.json({
      message: 'تم تسجيل الدخول',
      admin: adminWithoutPassword,
    })
    res.cookies.set({
      name: ADMIN_COOKIE,
      value: token,
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
      maxAge: 90 * 24 * 60 * 60,
    })
    return res
  } catch (error) {
    console.error('Admin login error:', error)
    return NextResponse.json({ error: 'خطأ في السيرفر' }, { status: 500 })
  }
}
