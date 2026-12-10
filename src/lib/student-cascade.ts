// ============================================================
// FILE: src/lib/student-cascade.ts
// (وN9 — طلب المستر الحرفي: «اي حد عامل حسابين من نفس الجهاز امسحه من كل
//  المنصات») مكتبة الحذف المتسلسل الموحدة للطالب — بتستخدم من:
//   1) DELETE /api/students/[id] (زرار السلة في لوحة الأدمن)
//   2) POST /api/students/duplicates (تنضيف الحسابات المكررة من نفس الجهاز)
//
// الدرس من و81: الحذف بيبقى متسلسل يدوي عشان الفورين كيز مش مفروضة على
// الإنتاج (جداول raw SQL) — كل جدول في try/catch لوحده عشان فشل واحد
// ما يمنعش باقي التنضيف ولا حذف الطالب نفسه.
//
// (وN9 جديد): السلسلة كانت بتسيب جداول الجيمفاي الخام يتيمة —
// XpStreakState/GamifyProfile/XpBet/XpLedger... فطالب اتمسح كان بيفضل
// ظاهر في لوحة صدارة جايزة الـ 200 جنيه للأبد. دلوقتي كل جداول الطالب
// بتتنضف من كل المنصة بالحرف — «امسحه من كل المنصات».
// ============================================================

import { db } from '@/lib/db'

/** الجداول الخام (raw SQL) اللي مفتاحها studentId — مش في Prisma schema
 *  عشان كده Prisma deleteMany مش شايفها والتنضيف بيتم بـ $executeRawUnsafe.
 *  كل واحدة في try/catch — جدول مش موجود على قاعدة قديمة = تجاهل عادي. */
var RAW_STUDENT_TABLES: string[] = [
  // تحدي الستريك اليومي (ر29) — نقط جايزة الـ 200 ولوحة الصدارة
  'DELETE FROM XpStreakState WHERE studentId = ?',
  'DELETE FROM XpStreakAttempt WHERE studentId = ?',
  // نظام الجيمفاي الرئيسي (غرفة التحدي)
  'DELETE FROM GamifyProfile WHERE studentId = ?',
  'DELETE FROM GamifyAttempt WHERE studentId = ?',
  'DELETE FROM XpBet WHERE studentId = ?',
  'DELETE FROM XpLedger WHERE studentId = ?',
  'DELETE FROM StudentBadge WHERE studentId = ?',
  'DELETE FROM MysteryBoxLog WHERE studentId = ?',
  'DELETE FROM GamifyPopupDismissal WHERE studentId = ?',
  // دفتر النقاط الأكاديمية + معلومة اليوم + تحديات المدرس
  'DELETE FROM PointsLedger WHERE studentId = ?',
  'DELETE FROM DailyInfoView WHERE studentId = ?',
  'DELETE FROM ChallengeEntry WHERE studentId = ?',
  'DELETE FROM FlashcardScore WHERE studentId = ?',
  'DELETE FROM BattlePlayer WHERE studentId = ?',
  // رسايل الجهاز مربوطة بالجهاز مش بالطالب — بتتسيب عمدًا (الجهاز هيفضل موجود)
]

/** حذف الطالب نهائيًا من كل المنصة — كل صفوفه في كل الجداول (Prisma + raw)
 *  بيرجع تقرير التنضيف لكل جدول عشان التسجيل والعرض في اللوحة. */
export async function cascadeDeleteStudent(id: string): Promise<Record<string, number>> {
  var cleaned: Record<string, number> = {}

  /* ---------------- 1) جداول Prisma ---------------- */
  var prismaCleanup: Array<[string, () => Promise<any>]> = [
    ['StudentActivity', () => db.studentActivity.deleteMany({ where: { studentId: id } })],
    ['ExamResult', () => db.examResult.deleteMany({ where: { studentId: id } })],
    ['HomeworkResult', () => db.homeworkResult.deleteMany({ where: { studentId: id } })],
    ['VideoProgress', () => db.videoProgress.deleteMany({ where: { studentId: id } })],
    ['VideoAccess', () => db.videoAccess.deleteMany({ where: { studentId: id } })],
    ['Notification', () => db.notification.deleteMany({ where: { studentId: id } })],
    ['PlayTicket', () => db.playTicket.deleteMany({ where: { studentId: id } })],
    ['Payment', () => db.payment.deleteMany({ where: { studentId: id } })],
    ['Discussion', () => db.discussion.deleteMany({ where: { studentId: id } })],
    ['Complaint', () => db.complaint.deleteMany({ where: { studentId: id } })],
    /* ولي الأمر المرتبط بحساب الابن + روابط الأبوة (ParentStudent) —
       وروابط الأبوة بتاعة أولياء الأمور دول كمان عشان ما يبقاش لليتامى */
    ['ParentStudent', () => db.$executeRawUnsafe('DELETE FROM ParentStudent WHERE studentId = ? OR parentId IN (SELECT id FROM Parent WHERE studentId = ?)', id, id)],
    ['Parent', () => db.parent.deleteMany({ where: { studentId: id } })],
  ]
  for (var ci = 0; ci < prismaCleanup.length; ci++) {
    var pName = prismaCleanup[ci][0]
    try {
      var pCnt = await prismaCleanup[ci][1]()
      cleaned[pName] = typeof pCnt === 'number' ? pCnt : Number((pCnt && pCnt.count) || 0)
    } catch (e: any) {
      console.error('Student cascade cleanup failed for ' + pName + ':', (e && e.message) || e)
    }
  }

  /* ---------------- 2) الجداول الخام (جيمفاي/ستريك/نقاط...) ---------------- */
  for (var ri = 0; ri < RAW_STUDENT_TABLES.length; ri++) {
    var sql = RAW_STUDENT_TABLES[ri]
    var tName = sql.split(' ')[2] || ('raw#' + ri)
    try {
      var rCnt = await db.$executeRawUnsafe(sql, id)
      cleaned[tName] = Number(rCnt) || 0
    } catch (e: any) {
      /* الجدول لسه متعملش على القاعدة دي — تجاهل عادي */
      cleaned[tName] = -1
    }
  }

  /* ---------------- 3) صف الطالب نفسه في الآخر مهما حصل ---------------- */
  await db.student.delete({ where: { id } })

  return cleaned
}
