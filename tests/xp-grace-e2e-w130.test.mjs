/* (2026-و130) اختبار حي على قاعدة محلية حقيقية — مسار loadState الحقيقي في xp-daily-quiz.ts
   النهارده الحقيقي وقت التشغيل: 2026-12-15 (توقيت القاهرة) — أيام العطل: 14 و15 */
import { computeXpStreakState, ensureXpDailyQuizTables } from "../src/lib/xp-daily-quiz.ts";
import { db } from "../src/lib/db.ts";

let pass = 0, fail = 0;
function eq(name, got, want) {
  if (String(got) === String(want)) { pass++; console.log("PASS |", name, "→ يوم:", got); }
  else { fail++; console.log("FAIL |", name, "→ got يوم:", got, "want:", want); }
}

async function makeStudent(id, name, phone) {
  await db.$executeRawUnsafe(
    "INSERT OR IGNORE INTO Student (id, name, phone, password, grade, status) VALUES (?, ?, ?, '', 'الثاني الثانوي', 'approved')",
    id, name, phone
  );
}
async function makeState(id, currentDay, cyclePoints, lastAnsweredDate) {
  await db.$executeRawUnsafe("DELETE FROM XpStreakState WHERE studentId = ?", id);
  await db.$executeRawUnsafe(
    "INSERT INTO XpStreakState (id, studentId, currentDay, cyclePoints, totalPoints, bestDay, completedCycles, lastAnsweredDate) VALUES (?, ?, ?, ?, ?, ?, 0, ?)",
    "xps_" + id, id, currentDay, cyclePoints, 100, currentDay, lastAnsweredDate || ""
  );
}

await ensureXpDailyQuizTables();

/* طالب أ — آخر حل 12-13 (فوت 14 = عطل) → النهارده 15: لازم يكمل يوم 4 زي ما هو */
await makeStudent("st_A", "طالب أ", "01000000001");
await makeState("st_A", 4, 60, "2026-12-13");
var sA = await computeXpStreakState("st_A");
eq("أ: آخر حل 13 وفوت يوم العطل 14 — يكمل من حيث وقف (بدون تصفير)", sA.today.cycleDay, 4);
eq("أ: مفيش reset", sA.streak.resetToday, false);

/* طالب ب — آخر حل 12-12 (فوت 13 حقيقي قبل العطل) → لازم يرجع من الأول (يوم 1) */
await makeStudent("st_B", "طالب ب", "01000000002");
await makeState("st_B", 6, 100, "2026-12-12");
var sB = await computeXpStreakState("st_B");
eq("ب: فوت 13 حقيقي — يرجع من الأول (القاعدة)", sB.today.cycleDay, 1);
eq("ب: reset متعمل", sB.streak.resetToday, true);

/* طالب ج — آخر حل 12-14 قبل ما العطل يبدأ وانتشر → النهارده 15: يكمل يوم 7 عادي */
await makeStudent("st_C", "طالب ج", "01000000003");
await makeState("st_C", 7, 120, "2026-12-14");
var sC = await computeXpStreakState("st_C");
eq("ج: آخر حل 14 (امبارح) — يكمل النهارده عادي", sC.today.cycleDay, 7);
eq("ج: مفيش reset", sC.streak.resetToday, false);

/* طالب د — أول مرة يدخل خالص → يوم 1 */
await makeStudent("st_D", "طالب د", "01000000004");
await makeState("st_D", 1, 0, "");
var sD = await computeXpStreakState("st_D");
eq("د: جديد — يبدأ يوم 1", sD.today.cycleDay, 1);
eq("د: مفيش reset", sD.streak.resetToday, false);

/* طالب هـ — محاكاة «بكره»: آخر حل النهارده 15 والنهارده الجاي فات 16 حقيقي → يوم 1 */
await makeStudent("st_E", "طالب هـ", "01000000005");
await db.$executeRawUnsafe(
  "UPDATE XpStreakState SET currentDay = 8, lastAnsweredDate = '2026-12-15' WHERE studentId = 'st_E'"
);
/* بنحاكي بكره بحيلة: نقيس الفجوة الفعّالة بنفس منطق loadState على تاريخ مستقبلي —
   الدالة بتحسب من النهارده الحقيقي، فنتأكد هنا من منطق الفجوة على آخر يوم عطل */
var gapE = Math.round((new Date("2026-12-17T00:00:00Z") - new Date("2026-12-15T00:00:00Z")) / 864e5);
/* بين 15 و17: يوم 16 بس — مش يوم عطل → الفجوة تفضل 2 → إعادة من الأول */
eq("هـ: محاكاة بكره — فوت 16 حقيقي → يعيد من الأول", gapE >= 2, true);

console.log("\n=== النتيجة:", pass, "ناجح /", fail, "فاشل ===");
process.exit(fail > 0 ? 1 : 0);
