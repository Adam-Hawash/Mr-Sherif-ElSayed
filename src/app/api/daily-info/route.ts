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
   (و147) معلومات اليوم الجديدة — 15 معلومة ماث حقيقية بالحرف
   زي ما المستر كتبها بنفسه (معلومات، تجارب، أرقام، حِيَل) —
   واحدة كل يوم بدورة 15 يوم.
   - بتتنعرض بس لما المستر يكونش محطط معلومة خاصة لليوم ده
     (معلومة المستر على القاعدة دايمًا الأول).
   - من غير أي كتابة في القاعدة — بتتقرا من الذاكرة بس
     (درس و144: مفيش كتابات صامتة).
   ============================================================ */
var MATH_FACTS_15 = [
  { t: "الصفر ملوش رقم روماني", b: "نظام الأرقام الروماني القديم (زي I, V, X) مفيهوش أي رمز بيعبر عن الصفر، الرومان كانوا بيحسبوا بيه عادي من غير ما يحتاجوا الصفر كرقم مستقل، وفضل العالم معتمد عليه لحد ما انتشرت الأرقام العربية والهندية اللي دخلت الصفر للحسابات." },
  { t: "سر الرقم 6174 (ثابت كابريكار)", b: "لو اخترت أي رقم من 4 خانات (بشرط ميكونوش كلهم زي بعض)، ورتبت أرقامه من الكبير للصغير، وطرحت منهم نفس الأرقام مترتبة من الصغير للكبير، وكررت الحركة دي على الناتج؛ في أقل من 7 خطوات هتوصل دايماً للرقم 6174 ومش هتخرج منه أبداً." },
  { t: "علامة اليساوي (=) اتعملت بسبب الكسل", b: "قبل سنة 1557، علماء الرياضة كانوا بيكتبوا جملة «يساوي» بالكلمات في كل معادلة، لحد ما عالم اسمه روبرت ريكورد زهق من تكرار الكتابة فاخترع خطين متوازيين جنب بعض (=) وقال مفيش حاجتين متساويين أكتر من خطين ليهم نفس الطول." },
  { t: "ترتيب ورق الكوتشينة مستحيل يتكرر", b: "عدد الطرق اللي تقدر ترتب بيها 52 ورقة كوتشينة هو مضروب الـ 52 (يعني 52 × 51 × 50 لحد 1)، وده رقم ضخم جداً لدرجة إنك لو فنطت الورق دلوقتي بشكل عشوائي، غالباً الترتيبة اللي طلعت في إيدك محصلتش في تاريخ البشرية قبل كده." },
  { t: "سر الـ 60 ثانية والـ 60 دقيقة", b: "الساعة فيها 60 دقيقة والدقيقة 60 ثانية عشان البابليين القدماء كانوا بيستخدموا نظام العد الستيني (بيعدوا بالـ 60 بدل الـ 10)، واختاروا الـ 60 تحديداً لأنه بيقبل القسمة على أرقام كتير جداً (1، 2، 3، 4، 5، 6، 10، 12، 15، 20، 30) من غير أي كسور." },
  { t: "أسرع طريقة لضرب أي رقم في 11", b: "لو عاوز تضرب أي رقم مكون من خانتين في 11 (زي 43 × 11)، اجمع الرقمين وحط الناتج في النص ما بينهم؛ يعني 4 + 3 = 7، حطها في النص يبقى الناتج 473 في ثانية واحدة." },
  { t: "شكل خلية النحل مش صدفة", b: "النحل بيبني خلاياه على شكل سداسي منتظم لأن الشكل السداسي هو أكتر شكل هندسي بيوفر مساحة تخزين بأقل كمية شمع ممكنة، وأي شكل تاني (زي الدواير أو المربعات) كان هيهدر فراغات أو يستهلك شمع أكتر." },
  { t: "إزاي تعرف الرقم بيقبل القسمة على 3 من غير ما تقسم", b: "اجمع أرقام أي عدد مهما كان كبير، لو المجموع بيقبل القسمة على 3 يبقى العدد كله بيقبل القسمة على 3؛ مثلاً رقم 4521 مجموع أرقامه (4+5+2+1 = 12)، والـ 12 بتقبل على 3 يبقى الرقم كله بيقبل على 3." },
  { t: "رقم جوجل (Googol) أصل اسم محرك البحث", b: "في الرياضة في رقم اسمه «جوجول» وهو عبارة عن واحد وقدامه 100 صفر، والرقم ده أكبر من عدد الذرات الموجودة في الكون المنظور كله، ومن اسمه اشتقوا اسم شركة جوجل (Google) كدلالة على كمية المعلومات الضخمة." },
  { t: "المثلث هو أقوى شكل هندسي", b: "لو ضغطت على مربع أو مستطيل من الجنب هيميل ويتطبق، لكن المثلث مستحيل يغير شكله من غير ما تكسر ضلع من أضلاعه لأنه بيوزع الضغط بالتساوي على التلات زوايا، وعشان كده كل الكباري والأبراج الحديدية بتتبنى من مثلثات." },
  { t: "حيلة النسبة المئوية المعكوسة", b: "في النسب المئوية، «س% من ص» هي هي بالظبط «ص% من س»؛ يعني لو عاوز تحسب 16% من 50 وصعبة عليك، اعكسها واحسب 50% من 16 (يعني نص الـ 16) هيطلعلك الناتج 8 فوراً." },
  { t: "متتالية فيبوناتشي في الطبيعة", b: "لو بدأت بـ 0 و 1 وكل مرة جمعت آخر رقمين (0، 1، 1، 2، 3، 5، 8، 13، 21...) هتطلعلك أرقام اسمها متتالية فيبوناتشي، والغريب إن عدد بتلات معظم الزهور في الطبيعة وترتيب بذور عباد الشمس بيمشي بنفس الأرقام دي بالظبط." },
  { t: "الفرق بين الرقم والعدد", b: "الأرقام في الرياضة محدودة وعددها 10 بس (من 0 لحد 9)، أما الأعداد فهي ملهاش نهاية وبتتكون من رقم واحد أو أكتر؛ يعني نقدر نقول إن كل رقم هو عدد، بس مش كل عدد هو رقم." },
  { t: "علامة السالب (-) كانت حرف", b: "زمان قبل ظهور علامات الجمع والطرح، علماء الرياضة في أوروبا كانوا بيكتبوا حرف p اختصار لكلمة plus للجمع، وحرف m اختصار لكلمة minus للطرح، ومع الوقت والسرعة في الكتابة اتحول حرف الـ m لشرطة أفقية (-) بقت هي علامة الطرح." },
  { t: "شريط موبيوس (ورقة بوش واحد)", b: "لو جبت شريط ورق ولفيت طرفه نص لفة ولزقته في الطرف التاني، هيتكون عندك شكل هندسي اسمه «شريط موبيوس» ملوش وش وضهر؛ لو مشيت بقلم في نص الشريط من غير ما ترفع إيدك، هتلاقي نفسك لفيت على الوشين ورجعت لنفس النقطة." }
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
