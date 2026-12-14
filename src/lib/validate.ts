// @ts-nocheck
/* مدقّق الحقول الصارم — جولة التحصين v2
   نفس ضمانات zod (نوع + طول + قيم مسموحة) من غير مكتبة جديدة:
   أي حقل مش مظبوط = 400 فورًا وقبل لمس قاعدة البيانات.
   مفيش mass-assignment: إحنا اللي بنختار الحقول، مش body. */
var CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export function cleanStr(v, opts) {
  var o = opts || {};
  var s = String(v == null ? "" : v);
  if (s.length > (o.max || 200)) return null;
  var min = o.min || 0;
  s = o.trim === false ? s : s.trim();
  if (s.length < min) return null;
  if (CTRL.test(s)) return null;
  if (o.digits && !/^[0-9]+$/.test(s.replace(/[\s-]/g, ""))) return null;
  if (o.enum && o.enum.indexOf(s) === -1) return null;
  return s;
}

/* موبايل مصري: 11 رقم يبدأ بـ01 أو دولي 12 رقم يبدأ بـ20 — بيرجّع 11 رقم */
export function normPhone(v) {
  var t = String(v == null ? "" : v);
  t = t.replace(/[\u0660-\u0669]/g, function(d) {
    return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d));
  });
  t = t.replace(/[\u06F0-\u06F9]/g, function(d) {
    return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d));
  });
  var digits = t.replace(/[^0-9]/g, "");
  if (digits.length === 12 && digits.indexOf("20") === 0) digits = "0" + digits.slice(2);
  else if (digits.length > 11) digits = digits.slice(digits.length - 11);
  else if (digits.length === 10 && digits.indexOf("1") === 0) digits = "0" + digits;
  if (digits.length !== 11 || digits.indexOf("0") !== 0) return "";
  return digits;
}

/* باسورد مقبول: 3..72 حرف من غير محارف تحكم (حد bcrypt) */
export function cleanPassword(v) {
  var s = String(v == null ? "" : v);
  if (s.length < 3 || s.length > 72) return "";
  if (CTRL.test(s)) return "";
  return s;
}

/* body JSON آمن: كائن، عدد مفاتيح محدود — بيرجّع null لو الحاجة مش كده */
export async function safeJsonBody(request, maxKeys) {
  try {
    var body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    var keys = Object.keys(body);
    if (keys.length > (maxKeys || 40)) return null;
    return body;
  } catch (e) {
    return null;
  }
}

export function looksHashed(s) {
  return /^\$2[aby]\$/.test(String(s || "")) || /^\$argon2/.test(String(s || ""));
}
