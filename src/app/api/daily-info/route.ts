// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
var _tablesReady = false;
async function ensureDailyInfoTables() {
  if (_tablesReady) return;
  var DDL = [
    // معلومة/حكمة اليوم — المستر بيحدد اليوم بتوقيت القاهرة (dateKey)
    `CREATE TABLE IF NOT EXISTS DailyInfo (id TEXT PRIMARY KEY, dateKey TEXT NOT NULL DEFAULT "", kind TEXT NOT NULL DEFAULT 'info', title TEXT NOT NULL DEFAULT "", body TEXT NOT NULL DEFAULT "", mediaPath TEXT NOT NULL DEFAULT "", mediaName TEXT NOT NULL DEFAULT "", active INTEGER NOT NULL DEFAULT 1, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
    // من شافها — الطالب ما يشوفش نفس المعلومة تاني بعد الـ X أو الـ 30 ثانية
    "CREATE TABLE IF NOT EXISTS DailyInfoView (infoId TEXT NOT NULL, studentId TEXT NOT NULL, seenAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(infoId, studentId))",
    "CREATE INDEX IF NOT EXISTS idx_daily_info_date ON DailyInfo(dateKey)"
  ];
  await Promise.all(DDL.map(function(q, i) {
    return db.$executeRawUnsafe(q).catch(function(e) {
      console.error("[daily-info] DDL fail #" + i, e);
    });
  }));
  _tablesReady = true;
}
function nid() {
  return "di" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function cairoDateKey(d) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(d || /* @__PURE__ */ new Date());
  } catch (e) {
    return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  }
}
function cairoDaysAgo(n) {
  var d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() - n);
  return cairoDateKey(d);
}
function rowToInfo(r) {
  return {
    id: String(r.id),
    dateKey: String(r.dateKey || ""),
    kind: String(r.kind || "info"),
    title: String(r.title || ""),
    body: String(r.body || ""),
    mediaPath: String(r.mediaPath || ""),
    mediaName: String(r.mediaName || ""),
    active: Number(r.active) === 1,
    createdAt: String(r.createdAt || "")
  };
}

/* ============================================================
   (و146) معلومات الماث الحقيقية — 15 معلومة حلوة، واحدة كل يوم
   (دورة 15 يوم) — بالحرف بطلب المستر:
   «تضيف لي معلومات اليوم دي تضيف معلومات عن الماث بس معلومات حلوة
   كل يوم معلومة برضه لمدة 15 يوم بس معلومات عن الماث حقيقية،
   عالم ماث، تجربة، رقم، كده».
   - بتتنعرض بس لما المستر يكونش محطط معلومة خاصة لليوم ده
     (معلومة المستر على القاعدة دايمًا الأول).
   - من غير أي كتابة في القاعدة — بتتقرا من الذاكرة بس
     (درس و144: مفيش كتابات صامتة).
   ============================================================ */
var MATH_FACTS_15 = [
  { t: "مين اخترع الصفر؟", b: "قبل الصفر الناس كانت بتكتب «يوجد» و«لا يوجد» بس! العرب والهنود هم اللي تعاملوا مع الصفر كرقم حقيقي بيجمع ويطرح ويضرب — وبدونه ما كانش هيوجد حساب ولا كمبيوتر ولا موبايل." },
  { t: "كلمة Algorithm من مصر العرب؟", b: "كلمة الخوارزمية (Algorithm) اللي العالم كله بيقولها جاية من اسم العالم العربي محمد بن موسى الخوارزمي — أول من علّم العالم حل أي مسألة خطوة خطوة مرتبة." },
  { t: "الجبر معناه الترميم!", b: "كلمة Algebra جاية من كتاب الخوارزمي «حساب الجبر والمقابلة» — والجبر معناه «ترميم المكسور» — يعني الرياضيات بتصلّح المكسور زي الدكتور بالظبط!" },
  { t: "الرقم اللي ما بيخلصش π", b: "رقم باي (π ≈ 3.14159) عشري لا نهائي وغير متكرر — الحاسبات الخارقة حسبت تريليونات خانة منه ومفيش أي نمط بيتكرر أبدًا — رمز غموض الرياضيات!" },
  { t: "العدد المثالي 6", b: "6 = 1 + 2 + 3 — مجموع قواسم العدد بيساوي العدد نفسه! اللي بعده من الأعداد المثالية 28 و 496 و 8128 — والرياضيين بيدوروا على اللي بعدهم من 2000 سنة." },
  { t: "تجربة الأرز والشطرنج", b: "لو حطيت حبة أرز في أول مربع من الشطرنج وضاعفت في كل مربع: آخر مربع من الـ 64 هيحتاج 18,446,744,073,709,551,615 حبة أرز — أكتر من كل الأرز الموجود على الأرض! جرّبها ورق بنفسك." },
  { t: "النحل مهندس رياضيات", b: "خلية النحل سداسية مش دايرية أو مربعة — لأن الشكل السداسي بيغطي أكبر مساحة بأقل شمع! ده قانون رياضي حقيقي اتأكد منه بالبرهان سنة 1999." },
  { t: "أرقام فيبوناتشي في الطبيعة", b: "السلسلة الشهيرة 1، 1، 2، 3، 5، 8، 13، 21، 34... بتلاقيها في عدد بتلات الورد وعباد الشمس وقشرة الأناناس والصنوبر — الطبيعة بتحسب قبلنا!" },
  { t: "1729 — رقم التاكسي", b: "أشهر رقم في تاريخ الرياضيات: 1729 = 1³ + 12³ = 9³ + 10³ — أصغر عدد بيتكتب مجموع مكعبين بطريقتين مختلفتين! حكاية قصة بين العالمين هاردي ورامانوجان سنة 1919." },
  { t: "سحر الرقم 6174", b: "تجربة مضمونة: خذ أي 4 أرقام مختلفة، رتبها تنازليًا ثم صاعديًا واطرح — وكرر الخطوة بنفس الطريقة: هتوصل للرقم 6174 دايمًا وفي 7 خطوات كأقصى حد! اسمه «ثابت كابريكار»." },
  { t: "قوة المضاعفة", b: "لو جنيه واحد اتضعف كل يوم لمدة 30 يوم: في اليوم الـ 30 هتاخد 1,073,741,824 جنيه في اليوم الواحد! القوة الأسية أسرع من أي تخيل — ده أساس الفايدة المركبة." },
  { t: "يوم الرياضيات العالمي", b: "14 مارس من كل سنة هو اليوم العالمي للرياضيات — لأن التاريخ 3/14 زي 3.14 أول خانات في π! وكمان ده عيد ميلاد أينشتاين نفسه." },
  { t: "ليه الأرقام اسمها عربية؟", b: "الأرقام 1، 2، 3 اللي العالم كله بيستخدمها اسمها «الأرقام العربية» — العرب طوّروا شكلها ونقلوها لأوروبا، ولهذا بنقراها من الشمال لليمين زي كل الكتابة الرياضية." },
  { t: "الاختراع اللي خلى الضرب جمع", b: "لما اكتشف جون نابيّر اللوجاريتم سنة 1614، الضرب الأرقام الكبيرة بقى جمع بسيط! قبل الحاسبات، الفلكيين كانوا بيقضوا شهور في الضرب، وبعد اللوجاريتم بقى دقايق." },
  { t: "الرياضيات وصلتنا للقمر", b: "مسبار المريخ «مناخ المريخ» ضاع سنة 1999 لأن فريق حسب بوحدات ومكتب تاني بقيم مختلفة (متر وقدم)! رسالة للكل: الدقة في الأرقام هي اللي بتوصل الصواريخ للنجوم." }
];
function mathFactOfToday() {
  var today = cairoDateKey();
  var idx = 0;
  try {
    var y = Number(today.slice(0, 4)), mo = Number(today.slice(5, 7)), dd = Number(today.slice(8, 10));
    idx = Math.floor(Date.UTC(y, mo - 1, dd) / 86400000) % 15;
  } catch (e) {
    idx = 0;
  }
  if (!(idx >= 0 && idx < 15)) idx = 0;
  var f = MATH_FACTS_15[idx] || MATH_FACTS_15[0];
  return {
    id: "mathfact-" + today,
    dateKey: today,
    kind: "info",
    title: f.t,
    body: f.b,
    mediaPath: "",
    mediaName: "",
    active: true,
    createdAt: "",
    auto: true
  };
}
export async function GET(req) {
  try {
    var sp = new URL(req.url).searchParams;
    var adminId = sp.get("adminId") || "";
    await ensureDailyInfoTables();
    if (adminId) {
      if (!await isAdmin(adminId)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
      var all = await db.$queryRawUnsafe("SELECT * FROM DailyInfo ORDER BY dateKey DESC, createdAt DESC LIMIT 60") || [];
      var out = [];
      for (var i = 0; i < all.length; i++) {
        var item = rowToInfo(all[i]);
        try {
          var vc = await db.$queryRawUnsafe("SELECT COUNT(*) AS c FROM DailyInfoView WHERE infoId = ?", item.id) || [];
          item.views = Number(vc[0] && vc[0].c) || 0;
        } catch (e) {
          item.views = 0;
        }
        out.push(item);
      }
      return NextResponse.json({ items: out });
    }
    var today = cairoDateKey();
    var todayRows = await db.$queryRawUnsafe(
      "SELECT * FROM DailyInfo WHERE active = 1 AND dateKey = ? ORDER BY createdAt DESC LIMIT 1",
      today
    ) || [];
    if (todayRows.length > 0) return NextResponse.json({ info: rowToInfo(todayRows[0]), today });
    var from = cairoDaysAgo(7);
    var rows = await db.$queryRawUnsafe(
      "SELECT * FROM DailyInfo WHERE active = 1 AND dateKey >= ? AND dateKey <= ? ORDER BY dateKey DESC, createdAt DESC LIMIT 1",
      from,
      today
    ) || [];
    if (rows.length > 0) return NextResponse.json({ info: rowToInfo(rows[0]), today });
    /* (و146) المستر محططش معلومة النهاردة — معلومة الماث الحقيقية لليوم (واحدة كل يوم × 15) */
    return NextResponse.json({ info: mathFactOfToday(), today, auto: true });
  } catch (error) {
    console.error("daily-info GET error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0645\u0639\u0644\u0648\u0645\u0629 \u0627\u0644\u064A\u0648\u0645" }, { status: 500 });
  }
}
export async function POST(req) {
  try {
    /* التحصين v2: كتابة المعلومات اليومية للأدمن بس + 10/دقيقة */
    var diBlocked = rateLimitRequest(req, { key: "daily-info-w:ip:" + clientIp(req), limit: 10, message: "طلبات كتابة كتيرة أوي — استنى دقيقة" });
    if (diBlocked) return diBlocked;
    var body = await req.json();
    if (!await isAdmin(String(body.adminId || ""))) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureDailyInfoTables();
    var nidV = nid();
    await db.$executeRawUnsafe(
      "INSERT INTO DailyInfo (id, dateKey, kind, title, body, mediaPath, mediaName, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      nidV,
      /^\d{4}-\d{2}-\d{2}$/.test(String(body.dateKey || "")) ? String(body.dateKey) : cairoDateKey(),
      String(body.kind || "info") === "wisdom" ? "wisdom" : "info",
      String(body.title || "").slice(0, 200),
      String(body.body || "").slice(0, 4e3),
      String(body.mediaPath || "").slice(0, 400),
      String(body.mediaName || "").slice(0, 200),
      body.active === false ? 0 : 1
    );
    return NextResponse.json({ ok: true, id: nidV });
  } catch (error) {
    console.error("daily-info POST error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629" }, { status: 500 });
  }
}
export async function PUT(req) {
  try {
    var diBlocked2 = rateLimitRequest(req, { key: "daily-info-w:ip:" + clientIp(req), limit: 10, message: "طلبات كتابة كتيرة أوي — استنى دقيقة" });
    if (diBlocked2) return diBlocked2;
    var body = await req.json();
    if (!await isAdmin(String(body.adminId || ""))) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureDailyInfoTables();
    var id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "id \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    await db.$executeRawUnsafe(
      "UPDATE DailyInfo SET dateKey = ?, kind = ?, title = ?, body = ?, mediaPath = ?, mediaName = ?, active = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
      /^\d{4}-\d{2}-\d{2}$/.test(String(body.dateKey || "")) ? String(body.dateKey) : cairoDateKey(),
      String(body.kind || "info") === "wisdom" ? "wisdom" : "info",
      String(body.title || "").slice(0, 200),
      String(body.body || "").slice(0, 4e3),
      String(body.mediaPath || "").slice(0, 400),
      String(body.mediaName || "").slice(0, 200),
      body.active === false ? 0 : 1,
      id
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("daily-info PUT error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629" }, { status: 500 });
  }
}
export async function DELETE(req) {
  try {
    var diBlocked3 = rateLimitRequest(req, { key: "daily-info-w:ip:" + clientIp(req), limit: 10, message: "طلبات كتابة كتيرة أوي — استنى دقيقة" });
    if (diBlocked3) return diBlocked3;
    var sp = new URL(req.url).searchParams;
    if (!await isAdmin(sp.get("adminId") || "")) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureDailyInfoTables();
    var id = sp.get("id") || "";
    if (!id) return NextResponse.json({ error: "id \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    await db.$executeRawUnsafe("DELETE FROM DailyInfo WHERE id = ?", id);
    await db.$executeRawUnsafe("DELETE FROM DailyInfoView WHERE infoId = ?", id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("daily-info DELETE error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u0645\u0633\u062D \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0629" }, { status: 500 });
  }
}
