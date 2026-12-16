// @ts-nocheck
/* (و141) توحيد أسماء الصفوف — سبب الشكوى الحرفي للمستر:
   «أنا كان عندي طلاب في رابعة وخامسة فانت تقريبًا حذفتهم… كل حساباتهم اتقفلت…
   حتى بالعمارة هتلاقيهم اسمهم رابعة ابتدائي وخامسة ابتدائي… هما اتمسحوا عندي
   من صفحة الأدمن — مش عارف أضيف لهم أي حاجة».
   التشخيص الحقيقي (مراجعة القاعدة لايف 2026-12-15): الطلاب مش متمسحين ولا
   مقفولين — 163 طالب كلهم approved — بس صفهم متخزن بالأسماء القديمة
   («رابعة ابتدائي» 13 + «خمسة ابتدائي» 17 + طالب واحد قيمته بايتات
   مشوّهة) ومش متطابقين بالحرف مع الأسماء الموحدة في قوائم الصفوف
   («الصف الرابع الابتدائي» / «الصف الخامس الابتدائي») — ففلتر الصف
   في صفحة الأدمن بيرجّع صفر والمحتوى مش بيتوجه لهم.
   الدالة دي بتحوّل أي شكل مكتوب للصف للاسم الموحد — ولو مش متأكدة
   بترجّع القيمة زي ما هي (عمرها ما بتبوّظ بيانات). */

/* (و142) طلب المستر الحرفي: «خليها رابعة ابتدائي وخمسة ابتدائي عشان الطلاب
   مسجلين كده وكمان الفيديوهات والأدوات متسجلة كده — بنجي نبحث على فيديوهات
   للصف الرابع الابتدائي بيقول ما فيش» — الأسماء الموحدة بقت بالصيغة القصيرة
   زي ما هي متخزنة في القاعدة للطلاب والفيديوهات والواجبات والكتب */
var CANON_G4 = "رابعة ابتدائي";
var CANON_G5 = "خمسة ابتدائي";
var CANON_G6 = "الصف السادس الابتدائي";
var CANON_P1 = "أولى إعدادي";
var CANON_P2 = "تانية إعدادي";
var CANON_P3 = "تالتة إعدادي";
var CANON_1B = "أولى بكالوريا";

/* كل الأسماء الموحدة المقبولة في المنصة (نفس ترتيب قوائم الواجهة) */
export var CANONICAL_GRADES = [CANON_G4, CANON_G5, CANON_G6, CANON_P1, CANON_P2, CANON_P3, CANON_1B];

export function isCanonicalGrade(g) {
  return CANONICAL_GRADES.indexOf(String(g || "").trim()) !== -1;
}

/* تنظيف البايتات المشوّهة (U+FFFD) وحروف التحكم + مسافات زايدة —
   حالة الطالب اللي قيمة صفها اتحفظت بايتات بايظة من نسخة قديمة */
function cleanRaw(raw) {
  var g = String(raw || "");
  g = g.replace(/[\uFFFD\u0000-\u0008\u000B-\u001F\u007F]/g, "");
  g = g.replace(/\s+/g, " ").trim();
  /* توحيد ألف/همزة/تاء مربوطة الشائعة في الكتابة اليدوية */
  g = g.replace(/أ/g, "ا").replace(/إ/g, "ا").replace(/آ/g, "ا").replace(/ى/g, "ي");
  return g;
}

export function canonicalGrade(raw) {
  var orig = String(raw || "").trim();
  if (!orig) return orig;
  if (isCanonicalGrade(orig)) return orig;
  var g = cleanRaw(orig);
  if (!g) return orig;
  var lower = g.toLowerCase();

  var hasPrep = g.indexOf("اعدادي") !== -1 || g.indexOf("إعدادي") !== -1 || /prep/i.test(orig);
  var hasBac = g.indexOf("بكالوريا") !== -1 || g.indexOf("بكلوريا") !== -1 || /bac(?!o)/i.test(orig)
    || g.indexOf("ثانوي") !== -1 || g.indexOf("ثانوية") !== -1;
  var hasPrim = g.indexOf("ابتدا") !== -1 || /primary|elementary/i.test(orig);

  /* أرقام غربية وعربية: 4/5/6 و ٤/٥/٦ */
  var has4 = /(^|[^0-9])(4|٤)([^0-9]|$)/.test(g) || /grade\s*4/i.test(orig) || /(^|[^a-z])g\s*4([^0-9a-z]|$)/i.test(orig);
  var has5 = /(^|[^0-9])(5|٥)([^0-9]|$)/.test(g) || /grade\s*5/i.test(orig) || /(^|[^a-z])g\s*5([^0-9a-z]|$)/i.test(orig);
  var has6 = /(^|[^0-9])(6|٦)([^0-9]|$)/.test(g) || /grade\s*6/i.test(orig) || /(^|[^a-z])g\s*6([^0-9a-z]|$)/i.test(orig);

  var is4th = g.indexOf("راب") !== -1 || g.indexOf("اربع") !== -1 || g.indexOf("رابع") !== -1 || has4 || /fourth/i.test(orig);
  var is5th = g.indexOf("خامس") !== -1 || g.indexOf("خمسة") !== -1 || g.indexOf("خمس") !== -1 || has5 || /fifth/i.test(orig);
  var is6th = g.indexOf("سادس") !== -1 || has6 || /sixth/i.test(orig);

  var isFirst = g.indexOf("اولي") !== -1 || g.indexOf("الأول") !== -1 || g.indexOf("الاول") !== -1 || /first|grade\s*1([^0-9]|$)/i.test(orig);
  var isSecond = g.indexOf("تاني") !== -1 || g.indexOf("الثاني") !== -1 || /second|grade\s*2([^0-9]|$)/i.test(orig);
  var isThird = g.indexOf("تالت") !== -1 || g.indexOf("الثالت") !== -1 || g.indexOf("ثالث") !== -1 || /third|grade\s*3([^0-9]|$)/i.test(orig);

  /* الأولوية: إعدادي ← بكالوريا ← ابتدائي */
  if (hasPrep) {
    if (isFirst) return CANON_P1;
    if (isSecond) return CANON_P2;
    if (isThird) return CANON_P3;
    return orig;
  }
  if (hasBac) {
    if (isFirst) return CANON_1B;
    return orig;
  }
  if (is4th && (hasPrim || !is5th && !is6th && !hasPrep && !hasBac)) return CANON_G4;
  if (is5th && (hasPrim || !is4th && !is6th)) return CANON_G5;
  if (is6th && (hasPrim || !is4th && !is5th)) return CANON_G6;
  return orig;
}
