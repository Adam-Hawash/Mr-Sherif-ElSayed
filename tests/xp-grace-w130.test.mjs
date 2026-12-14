/* (2026-و130) إثبات قبول مسامحة أيام العطل — اختبار مباشر على الدوال الحقيقية من src/lib/gamify.ts */
import {
  countGraceDaysBetween,
  streakContinuesFrom,
  isGraceDate,
} from "../src/lib/gamify.ts";

let pass = 0, fail = 0;
function eq(name, got, want) {
  if (String(got) === String(want)) { pass++; console.log("PASS |", name, "→", got); }
  else { fail++; console.log("FAIL |", name, "→ got:", got, "want:", want); }
}

/* أيام العطل المفروضة: 2026-12-14 + 2026-12-15 */
eq("isGraceDate 12-14", isGraceDate("2026-12-14"), true);
eq("isGraceDate 12-15", isGraceDate("2026-12-15"), true);
eq("isGraceDate 12-16 (صارم)", isGraceDate("2026-12-16"), false);
eq("isGraceDate 12-13 (عادي)", isGraceDate("2026-12-13"), false);

/* عدد أيام العطل بين تاريخين */
eq("between 14→15 (مفيش حاجة بينهم)", countGraceDaysBetween("2026-12-14", "2026-12-15"), 0);
eq("between 14→16 (15 عطل)", countGraceDaysBetween("2026-12-14", "2026-12-16"), 1);
eq("between 13→16 (14+15 عطل)", countGraceDaysBetween("2026-12-13", "2026-12-16"), 2);
eq("between 12→16 (13 عادي + 14+15 عطل)", countGraceDaysBetween("2026-12-12", "2026-12-16"), 2);
eq("between 14→17 (15 عطل + 16 عادي)", countGraceDaysBetween("2026-12-14", "2026-12-17"), 1);

/* هل الستريك شغال؟ (زيادة الستريك عند إكمال سؤال النهارده) */
eq("آخر دخول 14 والنهارده 15 → يكمل", streakContinuesFrom("2026-12-14", "2026-12-15"), true);
eq("آخر دخول 14 والنهارده 16 → يكمل (عطل 15)", streakContinuesFrom("2026-12-14", "2026-12-16"), true);
eq("آخر دخول 13 والنهارده 16 → يكمل (14+15 عطل)", streakContinuesFrom("2026-12-13", "2026-12-16"), true);
eq("آخر دخول 12 والنهارده 16 → يقطع (13 فوت حقيقي)", streakContinuesFrom("2026-12-12", "2026-12-16"), false);
eq("آخر دخول 15 والنهارده 17 → يقطع (فوت 16 حقيقي — بكره الصارمة)", streakContinuesFrom("2026-12-15", "2026-12-17"), false);
eq("آخر دخول 16 والنهارده 18 → يقطع (فوت 17 حقيقي)", streakContinuesFrom("2026-12-16", "2026-12-18"), false);
eq("آخر دخول 14 والنهارده 17 → يقطع (فوت 16 حقيقي)", streakContinuesFrom("2026-12-14", "2026-12-17"), false);
eq("دخول متصل عادي 16→17 → يكمل", streakContinuesFrom("2026-12-16", "2026-12-17"), true);

/* الفجوة الفعّالة بعد خصم أيام العطل — نفس العملية الجوه computeStudentState وloadState */
function effGap(last, today) {
  let gap = Math.round((new Date(today + "T00:00:00Z") - new Date(last + "T00:00:00Z")) / 864e5);
  const g = countGraceDaysBetween(last, today);
  if (g > 0) gap = Math.max(1, gap - g);
  return gap;
}
eq("effGap 14→16 = 1 (ما يتصفّرش)", effGap("2026-12-14", "2026-12-16"), 1);
eq("effGap 13→16 = 1 (ما يتصفّرش)", effGap("2026-12-13", "2026-12-16"), 1);
eq("effGap 12→16 = 2 (يرجع من الأول — فوت 13 حقيقي)", effGap("2026-12-12", "2026-12-16"), 2);
eq("effGap 15→17 = 2 (يرجع من الأول — بكره الصارمة)", effGap("2026-12-15", "2026-12-17"), 2);
eq("effGap 14→17 = 2 (يرجع من الأول — فوت 16)", effGap("2026-12-14", "2026-12-17"), 2);
eq("effGap 16→18 = 2 (يرجع من الأول — فوت 17)", effGap("2026-12-16", "2026-12-18"), 2);

console.log("\n=== النتيجة:", pass, "ناجح /", fail, "فاشل ===");
process.exit(fail > 0 ? 1 : 0);
