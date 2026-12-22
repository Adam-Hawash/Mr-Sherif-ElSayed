// @ts-nocheck
import { db } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
import { verifyStudentSession } from "@/lib/student-session";
import { normPhone } from "@/lib/validate";

/* التحصين v3 (الملكية): هوية الطالب تتقرر على السيرفر — مين مسموح له
   يقرأ/يكتب بيانات الطالب ده؟
   1) جلسة أدمن موقعة من السيرفر = مسموح (المستر بيفتح بيانات أي طالب
      من لوحة التحكم).
   2) جلسة طالب موقعة من السيرفر (كوكي mg_student_sess) ومطابقة لنفس
      الطالب = مسموح (و152: دي بتصلح «غير مصرح» للطالب المسجل حتى لو
      العميل مبعتش الرقم، وأصرم أمنيًا لأن التوقيع مش قابل للتزوير).
   3) رقم تليفون مطابق لسجل الطالب نفسه = مسموح (الطالب عارف رقمه،
       وحد تاني مش هيلاقي رقم الطالب التاني مع الـ studentId بتاعه).
   غير كده = مرفوض 403. */

export async function isOwnedStudent(studentId, phone) {
  var sid = String(studentId || "").slice(0, 64);
  try {
    var adm = await verifyAdminRequest();
    if (adm) return true;
  } catch (eA) {
    /* مش أدمن — نكمل بفحص الملكية */
  }
  try {
    var sess = await verifyStudentSession(sid);
    if (sess && (!sid || sess === sid)) return true;
  } catch (eS) {
    /* مفيش جلسة طالب صالحة — نكمل بفحص الرقم */
  }
  var ownPhone = normPhone(phone || "");
  if (!sid || !ownPhone) return false;
  try {
    var st = await db.student.findUnique({
      where: { id: sid },
      select: { phone: true }
    });
    if (!st || !st.phone) return false;
    return normPhone(st.phone) === ownPhone;
  } catch (e) {
    return false;
  }
}
