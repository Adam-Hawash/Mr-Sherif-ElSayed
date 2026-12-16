import { db } from "@/lib/db";
var RAW_STUDENT_TABLES = [
  // تحدي الستريك اليومي (ر29) — نقط جايزة الـ 200 ولوحة الصدارة
  "DELETE FROM XpStreakState WHERE studentId = ?",
  "DELETE FROM XpStreakAttempt WHERE studentId = ?",
  // نظام الجيمفاي الرئيسي (غرفة التحدي)
  "DELETE FROM GamifyProfile WHERE studentId = ?",
  "DELETE FROM GamifyAttempt WHERE studentId = ?",
  "DELETE FROM XpBet WHERE studentId = ?",
  "DELETE FROM XpLedger WHERE studentId = ?",
  "DELETE FROM StudentBadge WHERE studentId = ?",
  "DELETE FROM MysteryBoxLog WHERE studentId = ?",
  "DELETE FROM GamifyPopupDismissal WHERE studentId = ?",
  // دفتر النقاط الأكاديمية + معلومة اليوم + تحديات المدرس
  "DELETE FROM PointsLedger WHERE studentId = ?",
  "DELETE FROM DailyInfoView WHERE studentId = ?",
  "DELETE FROM ChallengeEntry WHERE studentId = ?",
  // (و146ب) تحدي XP اليومي (و138) — موقع الطالب في الـ 15 يوم لازم يتمسح مع الطالب
  "DELETE FROM XpChallengeProgress WHERE studentId = ?",
  // (و147) سجل محاولات تحدي XP — العمود الجديد بتاع المحاولتين لازم يتمسح مع الطالب
  "DELETE FROM XpChallengeAnswer WHERE studentId = ?",
  "DELETE FROM FlashcardScore WHERE studentId = ?",
  "DELETE FROM BattlePlayer WHERE studentId = ?"
  // رسايل الجهاز مربوطة بالجهاز مش بالطالب — بتتسيب عمدًا (الجهاز هيفضل موجود)
];
export async function cascadeDeleteStudent(id) {
  var cleaned = {};
  var prismaCleanup = [
    ["StudentActivity", () => db.studentActivity.deleteMany({ where: { studentId: id } })],
    ["ExamResult", () => db.examResult.deleteMany({ where: { studentId: id } })],
    ["HomeworkResult", () => db.homeworkResult.deleteMany({ where: { studentId: id } })],
    ["VideoProgress", () => db.videoProgress.deleteMany({ where: { studentId: id } })],
    ["VideoAccess", () => db.videoAccess.deleteMany({ where: { studentId: id } })],
    ["Notification", () => db.notification.deleteMany({ where: { studentId: id } })],
    ["PlayTicket", () => db.playTicket.deleteMany({ where: { studentId: id } })],
    ["Payment", () => db.payment.deleteMany({ where: { studentId: id } })],
    ["Discussion", () => db.discussion.deleteMany({ where: { studentId: id } })],
    ["Complaint", () => db.complaint.deleteMany({ where: { studentId: id } })],
    /* ولي الأمر المرتبط بحساب الابن + روابط الأبوة (ParentStudent) —
       وروابط الأبوة بتاعة أولياء الأمور دول كمان عشان ما يبقاش لليتامى */
    ["ParentStudent", () => db.$executeRawUnsafe("DELETE FROM ParentStudent WHERE studentId = ? OR parentId IN (SELECT id FROM Parent WHERE studentId = ?)", id, id)],
    ["Parent", () => db.parent.deleteMany({ where: { studentId: id } })]
  ];
  for (var ci = 0; ci < prismaCleanup.length; ci++) {
    var pName = prismaCleanup[ci][0];
    try {
      var pCnt = await prismaCleanup[ci][1]();
      cleaned[pName] = typeof pCnt === "number" ? pCnt : Number(pCnt && pCnt.count || 0);
    } catch (e) {
      console.error("Student cascade cleanup failed for " + pName + ":", e && e.message || e);
    }
  }
  for (var ri = 0; ri < RAW_STUDENT_TABLES.length; ri++) {
    var sql = RAW_STUDENT_TABLES[ri];
    var tName = sql.split(" ")[2] || "raw#" + ri;
    try {
      var rCnt = await db.$executeRawUnsafe(sql, id);
      cleaned[tName] = Number(rCnt) || 0;
    } catch (e) {
      cleaned[tName] = -1;
    }
  }
  await db.student.delete({ where: { id } });
  return cleaned;
}
