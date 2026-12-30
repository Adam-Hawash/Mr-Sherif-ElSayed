// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { verifyAdminRequest } from "@/lib/admin-session";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
import { awardXp, ensureGamifyTables } from "@/lib/gamify";
import { ensureXpDailyQuizTables, repairOutageResetsForce } from "@/lib/xp-daily-quiz";
import { cairoToday } from "@/lib/xp-streak";
import { startNewChallengeNow, ensureChallenge, XP_CHALLENGE_TOTAL_DAYS, XP_CHALLENGE2_TOTAL_DAYS, XP_CHALLENGE_PRIZE_TEXT } from "@/lib/xp-challenge";

export const runtime = "nodejs";

/* ============================================================
   (و137) أداة الأدمن — تحدي الإكس بي والتوقعات.
   بالحرف بطلب المستر: «حتى لو هعرف أظبطها من صفحة الأدمن، اعمل لي
   حاجة عشان أعرف أرجّعها وأظبطها من غير ما أقول لك».

   GET  = بحث بأي طالب + حالة كاملة (التحدي/السلسلة/الرصيد) + كل التوقعات
          + محاولات النهارده + أي نقاط اتاخدت النهارده
   POST = ترميم العطل فورًا / عدّل رقم التحدي / رجوع لأفضل سلسلة /
          زوّد يوم / إعادة من الأول / تعديل الرصيد / إلغاء أي نقاط /
          إلغاء توقع واسترداد نقاطه / احسب توقع كسبانة
   كل حاجة محمية بجلسة الأدمن الموقعة + تقييد المعدل.
   ============================================================ */

/* تاريخ القاهرة لصف SQLite المخزن UTC — createdAt 'YYYY-MM-DD HH:MM:SS' */
function cairoDayOfStored(stored) {
  try {
    var t = String(stored || "").replace(" ", "T") + "Z";
    var ms = new Date(t).getTime() + 2 * 36e5;
    return new Date(ms).toISOString().slice(0, 10);
  } catch (e) {
    return "";
  }
}

async function ensureTablesAdmin() {
  try {
    await ensureGamifyTables();
  } catch (e) {
  }
  try {
    await ensureXpDailyQuizTables();
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS XpStreak (studentId TEXT PRIMARY KEY, streak INTEGER NOT NULL DEFAULT 0, best INTEGER NOT NULL DEFAULT 0, lastDay TEXT NOT NULL DEFAULT '', updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    );
  } catch (e) {
  }
  /* (و158) جدول تقدم التحدي + عمود التحدي (الأول/التاني) — ضمان إن أداة
     الأدمن تشتغل حتى لو محرك الطالب لسه ما اشتغلش على النسخة الجديدة */
  try {
    await db.$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS XpChallengeProgress (studentId TEXT PRIMARY KEY, pos INTEGER NOT NULL DEFAULT 1, lastSolvedDay TEXT NOT NULL DEFAULT '', updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    );
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE XpChallengeProgress ADD COLUMN lastAwarded INTEGER NOT NULL DEFAULT 0");
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE XpChallengeProgress ADD COLUMN lastAwardedDay TEXT NOT NULL DEFAULT ''");
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE XpChallengeProgress ADD COLUMN phase INTEGER NOT NULL DEFAULT 1");
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS XpChallengeAnswer (id TEXT PRIMARY KEY, studentId TEXT NOT NULL DEFAULT '', day INTEGER NOT NULL DEFAULT 0, choice INTEGER NOT NULL DEFAULT 0, correct INTEGER NOT NULL DEFAULT 0, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  } catch (e) {
  }
  try {
    await db.$executeRawUnsafe("ALTER TABLE XpChallengeAnswer ADD COLUMN dayKey TEXT NOT NULL DEFAULT ''");
  } catch (e) {
  }
}

/* الحالة الكاملة لطالب واحد — كل الأنظمة الثلاثة + التوقعات */
async function studentFullState(sid) {
  var out = { studentId: sid, profile: null, challenge: null, oldStreak: null, bets: [] };
  try {
    var p = await db.$queryRawUnsafe("SELECT studentId, xp, streak, bestStreak, lastActiveDate FROM GamifyProfile WHERE studentId = ? LIMIT 1", sid);
    if (p && p.length) out.profile = { xp: Math.round(Number(p[0].xp) || 0), streak: Math.max(0, Number(p[0].streak) || 0), bestStreak: Math.max(0, Number(p[0].bestStreak) || 0), lastActiveDate: String(p[0].lastActiveDate || "") };
  } catch (e) {
  }
  try {
    var st = await db.$queryRawUnsafe("SELECT currentDay, cyclePoints, totalPoints, bestDay, lastAnsweredDate, lastResetDate FROM XpStreakState WHERE studentId = ? LIMIT 1", sid);
    if (st && st.length) out.challenge = { currentDay: Math.max(1, Number(st[0].currentDay) || 1), cyclePoints: Number(st[0].cyclePoints) || 0, totalPoints: Number(st[0].totalPoints) || 0, bestDay: Number(st[0].bestDay) || 0, lastAnsweredDate: String(st[0].lastAnsweredDate || ""), lastResetDate: String(st[0].lastResetDate || "") };
  } catch (e) {
  }
  try {
    var x = await db.$queryRawUnsafe("SELECT streak, best, lastDay FROM XpStreak WHERE studentId = ? LIMIT 1", sid);
    if (x && x.length) out.oldStreak = { streak: Math.max(0, Number(x[0].streak) || 0), best: Math.max(0, Number(x[0].best) || 0), lastDay: String(x[0].lastDay || "") };
  } catch (e) {
  }
  try {
    out.bets = await db.$queryRawUnsafe("SELECT id, examTitle, stake, prediction, totalQuestions, status, targetType, payout, createdAt FROM XpBet WHERE studentId = ? ORDER BY createdAt DESC LIMIT 15", sid) || [];
  } catch (e) {
  }
  return out;
}

export async function GET(request) {
  try {
    var adm = await verifyAdminRequest();
    if (!adm) return NextResponse.json({ ok: false, error: "غير مسموح" }, { status: 401 });
    var blocked = rateLimitRequest(request, { key: "xpadmin:get:" + clientIp(request), limit: 60, message: "طلبات كتير" });
    if (blocked) return blocked;
    /* (و138) الإقلاع الآلي للتحدي الجديد — حتى لو أول زائر للأداة هو الأدمن */
    try {
      await ensureChallenge();
    } catch (eBoot) {
    }
    await ensureTablesAdmin();
    var url = new URL(request.url);
    var q = String(url.searchParams.get("q") || "").trim();
    var gradeParam = String(url.searchParams.get("grade") || "").trim();
    var today = cairoToday(0);
    var yesterday = cairoToday(-1);

    var searchOut = [];
    if (q) {
      var like = "%" + q + "%";
      var sRows = await db.$queryRawUnsafe(
        "SELECT id, name, phone, grade, status FROM Student WHERE (name LIKE ? OR phone LIKE ?) ORDER BY name ASC LIMIT 30",
        like, like
      );
      for (var i = 0; i < (sRows || []).length; i++) {
        var s = sRows[i];
        var full = await studentFullState(String(s.id));
        searchOut.push({
          studentId: String(s.id),
          name: String(s.name || "طالب"),
          phone: String(s.phone || ""),
          grade: String(s.grade || ""),
          status: String(s.status || ""),
          profile: full.profile,
          challenge: full.challenge,
          oldStreak: full.oldStreak,
          bets: full.bets
        });
      }
    }

    /* كل الطلاب اللي ليهم تقدم في التحدي — لوحة سريعة للأدمن */
    var challengeRows = [];
    try {
      var cRows = await db.$queryRawUnsafe(
        "SELECT st.studentId, st.currentDay, st.cyclePoints, st.totalPoints, st.bestDay, st.lastAnsweredDate, s.name, s.phone FROM XpStreakState st LEFT JOIN Student s ON s.id = st.studentId ORDER BY st.totalPoints DESC LIMIT 300"
      );
      challengeRows = (cRows || []).map(function(r) {
        return {
          studentId: String(r.studentId || ""),
          name: String(r.name || "طالب"),
          phone: String(r.phone || ""),
          currentDay: Math.max(1, Number(r.currentDay) || 1),
          cyclePoints: Number(r.cyclePoints) || 0,
          totalPoints: Number(r.totalPoints) || 0,
          bestDay: Number(r.bestDay) || 0,
          lastAnsweredDate: String(r.lastAnsweredDate || "")
        };
      });
    } catch (eC) {
    }

    /* كل التوقعات */
    var bets = [];
    try {
      var bRows = await db.$queryRawUnsafe(
        "SELECT b.id, b.studentId, b.examTitle, b.stake, b.prediction, b.totalQuestions, b.status, b.targetType, b.payout, b.createdAt, s.name AS studentName FROM XpBet b LEFT JOIN Student s ON s.id = b.studentId ORDER BY b.createdAt DESC LIMIT 120"
      );
      bets = (bRows || []).map(function(r) {
        return {
          id: String(r.id),
          studentId: String(r.studentId || ""),
          studentName: String(r.studentName || "طالب"),
          examTitle: String(r.examTitle || ""),
          stake: Number(r.stake) || 0,
          prediction: Number(r.prediction) || 0,
          totalQuestions: Number(r.totalQuestions) || 0,
          status: String(r.status || "locked"),
          targetType: String(r.targetType || "exam"),
          payout: Number(r.payout) || 0,
          createdAt: String(r.createdAt || "")
        };
      });
    } catch (eB) {
    }

    /* محاولات النهارده في لوحات الترتيب — عشان الأدمن يلغي أي نقاط اتاخدت تاني */
    var attempts = [];
    var flashs = [];
    try {
      var aRows = await db.$queryRawUnsafe("SELECT id, studentId, name, score, correctCount, totalQuestions, createdAt FROM ChallengeAttempt ORDER BY createdAt DESC LIMIT 200");
      attempts = (aRows || []).filter(function(r) {
        return cairoDayOfStored(r.createdAt) === today;
      }).map(function(r) {
        return { id: String(r.id), studentId: String(r.studentId || ""), name: String(r.name || ""), score: Number(r.score) || 0, correctCount: Number(r.correctCount) || 0, totalQuestions: Number(r.totalQuestions) || 0, createdAt: String(r.createdAt || "") };
      });
      var fRows = await db.$queryRawUnsafe("SELECT id, studentId, name, score, correctCount, totalCards, createdAt FROM FlashcardScore ORDER BY createdAt DESC LIMIT 200");
      flashs = (fRows || []).filter(function(r) {
        return cairoDayOfStored(r.createdAt) === today;
      }).map(function(r) {
        return { id: String(r.id), studentId: String(r.studentId || ""), name: String(r.name || ""), score: Number(r.score) || 0, correctCount: Number(r.correctCount) || 0, totalCards: Number(r.totalCards) || 0, createdAt: String(r.createdAt || "") };
      });
    } catch (eA) {
    }

    /* أي نقاط موجبة اتاخدت النهارده (أي مصدر) — الأدمن يقدر يلغيها بضغطة */
    var todayPoints = [];
    try {
      var lRows = await db.$queryRawUnsafe(
        "SELECT l.id, l.studentId, l.source, l.amount, l.note, l.createdAt, s.name AS studentName FROM XpLedger l LEFT JOIN Student s ON s.id = l.studentId ORDER BY l.createdAt DESC LIMIT 300"
      );
      todayPoints = (lRows || []).filter(function(r) {
        return Number(r.amount) > 0 && cairoDayOfStored(r.createdAt) === today;
      }).slice(0, 80).map(function(r) {
        return { id: String(r.id), studentId: String(r.studentId || ""), studentName: String(r.studentName || "طالب"), source: String(r.source || ""), amount: Number(r.amount) || 0, note: String(r.note || ""), createdAt: String(r.createdAt || "") };
      });
    } catch (eL) {
    }

    var repairStatus = "";
    try {
      var rk = await db.$queryRawUnsafe("SELECT value FROM SiteConfig WHERE key = 'xp_streak_outage_repair_v3' LIMIT 1");
      if (rk && rk.length) repairStatus = String(rk[0].value || "");
    } catch (eR) {
    }

    /* (و138) بيانات التحدي الجديد الحالي — الجيل ويوم البداية */
    var newChallengeMeta = { totalDays: XP_CHALLENGE_TOTAL_DAYS, prize: XP_CHALLENGE_PRIZE_TEXT, generation: "", startDay: "", dayNow: 0, daysLeft: 0, participantsCount: 0 };
    try {
      var cfgRows = await db.$queryRawUnsafe("SELECT key, value FROM SiteConfig WHERE key IN ('xp_challenge_generation', 'xp_challenge_start_day')");
      for (var ci = 0; ci < (cfgRows || []).length; ci++) {
        if (String(cfgRows[ci].key) === "xp_challenge_generation") newChallengeMeta.generation = String(cfgRows[ci].value || "");
        if (String(cfgRows[ci].key) === "xp_challenge_start_day") newChallengeMeta.startDay = String(cfgRows[ci].value || "");
      }
      /* (و157) اليوم الفعلي في التحدي + المتبقي — بالحرف بطلب المستر:
         «عايز اعرف التحدي اللي انا فيه ده احنا في اليوم الكام فعليا وفاضل له كام يوم» */
      if (newChallengeMeta.startDay) {
        var diffMs = new Date(today + "T00:00:00Z").getTime() - new Date(newChallengeMeta.startDay + "T00:00:00Z").getTime();
        var diffDays = Math.floor(diffMs / 86400000);
        newChallengeMeta.dayNow = Math.max(1, Math.min(XP_CHALLENGE_TOTAL_DAYS, diffDays + 1));
        newChallengeMeta.daysLeft = Math.max(0, XP_CHALLENGE_TOTAL_DAYS - newChallengeMeta.dayNow);
      }
    } catch (eM) {
    }

    /* (و157) المشاركون في تحدي XP اليومي — كل طالب + موقعه + نقاطه + فلترة الصف */
    var participants = [];
    try {
      /* (و158) كل الطلاب — مش بس المشاركين — بالحرف بطلب المستر:
         «في عيال كتير مش عارف، انت مش حاططهم لي كلهم في صفحة الادمن، مظبطها» —
         الطلاب كلهم من جدول الطلاب، واللي شارك معاه موقعه والتحدي اللي فيه
         (الأول 15 يوم / التاني والأخير 20 يوم)، واللي ما شاركش بيبان كمان */
      var pSql = "SELECT s.id AS studentId, s.name, s.phone, s.grade, p.pos, p.phase, p.lastSolvedDay, g.xp AS xpBalance FROM Student s LEFT JOIN XpChallengeProgress p ON p.studentId = s.id LEFT JOIN GamifyProfile g ON g.studentId = s.id" + (gradeParam ? " WHERE s.grade = ?" : "") + " ORDER BY (p.pos IS NULL) ASC, p.pos DESC, s.name ASC LIMIT 1000";
      var pRows = await db.$queryRawUnsafe(pSql, ...(gradeParam ? [gradeParam] : []));
      var chMap = {};
      try {
        var cSum = await db.$queryRawUnsafe("SELECT studentId, COALESCE(SUM(amount),0) AS pts FROM XpLedger WHERE source IN ('xp_challenge','xp_challenge_bonus') GROUP BY studentId");
        for (var smi = 0; smi < (cSum || []).length; smi++) chMap[String(cSum[smi].studentId)] = Math.round(Number(cSum[smi].pts) || 0);
      } catch (eS2) { }
      participants = (pRows || []).map(function(r) {
        var hasProgress = r.pos !== null && r.pos !== undefined;
        return {
          studentId: String(r.studentId || ""),
          name: String(r.name || "طالب"),
          phone: String(r.phone || ""),
          grade: String(r.grade || ""),
          /* (و158) pos=0 معناها الطالب ما شاركش في التحدي لسه */
          pos: hasProgress ? Math.max(1, Number(r.pos) || 1) : 0,
          phase: hasProgress ? (Math.max(1, Number(r.phase) || 1) === 2 ? 2 : 1) : 1,
          lastSolvedDay: String(r.lastSolvedDay || ""),
          challengePoints: chMap[String(r.studentId)] || 0,
          xpBalance: Math.round(Number(r.xpBalance) || 0),
          solvedToday: hasProgress && String(r.lastSolvedDay || "") === today
        };
      });
      /* (و158) المشاركون الفعليين + إجمالي الطلاب + اللي في التحدي التاني */
      newChallengeMeta.participantsCount = participants.filter(function(r) { return r.pos > 0; }).length;
      newChallengeMeta.allStudentsCount = participants.length;
      newChallengeMeta.challenge2Count = participants.filter(function(r) { return r.phase === 2 && r.pos > 0; }).length;
      newChallengeMeta.challenge2Days = XP_CHALLENGE2_TOTAL_DAYS;
      /* (و160) تقدّم التحدي التاني والأخير — أعلى يوم واصل له طالب + اللي خلصوا 20/20
         بالحرف بطلب المستر: «انا اعرف التحدي ده اليوم كام من ساعه ما نزل؟» */
      var c2Rows = participants.filter(function(r) { return r.phase === 2 && r.pos > 0; });
      var topC2 = null;
      for (var c2i = 0; c2i < c2Rows.length; c2i++) {
        if (!topC2 || c2Rows[c2i].pos > topC2.pos) topC2 = c2Rows[c2i];
      }
      newChallengeMeta.challenge2MaxPos = topC2 ? Math.min(XP_CHALLENGE2_TOTAL_DAYS, Number(topC2.pos) || 1) : 0;
      newChallengeMeta.challenge2TopName = topC2 ? String(topC2.name || "") : "";
      newChallengeMeta.challenge2Done = c2Rows.filter(function(r) { return r.pos > XP_CHALLENGE2_TOTAL_DAYS; }).length;
    } catch (ePart) {
    }

    return NextResponse.json({ ok: true, today, yesterday, search: searchOut, challenge: challengeRows, bets, attempts, flashcards: flashs, todayPoints, repairStatus, newChallenge: newChallengeMeta, participants, grades: await listGradesSafe() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[xp-admin GET] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "مشكلة في تحميل الأداة" }, { status: 500 });
  }
}

/* (و157) قايمة الصفوف الموجودة فعلًا — للفلتر في الأداة */
async function listGradesSafe() {
  try {
    var rows = await db.$queryRawUnsafe("SELECT DISTINCT grade FROM Student WHERE grade IS NOT NULL AND grade != '' ORDER BY grade LIMIT 30") || [];
    return rows.map(function(r) {
      return String(r.grade || "");
    });
  } catch (e) {
    return [];
  }
}

export async function POST(request) {
  try {
    var adm = await verifyAdminRequest();
    if (!adm) return NextResponse.json({ ok: false, error: "غير مسموح" }, { status: 401 });
    var blocked = rateLimitRequest(request, { key: "xpadmin:post:" + clientIp(request), limit: 60, message: "طلبات كتير" });
    if (blocked) return blocked;
    await ensureTablesAdmin();
    var body = {};
    try {
      body = await request.json();
    } catch (e0) {
    }
    var action = String(body.action || "");
    var sid = String(body.studentId || "").trim();

    /* (و138) بالحرف بطلب المستر: «تعيد خالص يعني تلغي التحدي اللي كان
       موجود النهارده وتبدا في تحدي جديد من يوم واحد» — زرار واحد
       بيلغي التحدي الشغّال وبيمسح كل السلاسل والأدوات القديمة ولوحات
       الترتيب وبيبدأ التحدي الجديد 15 سؤال من يوم 1 وبيبعت إشعار
       لكل الموبايلات (طلاب + أولياء أمور) */
    if (action === "new_challenge") {
      var boot = await startNewChallengeNow();
      return NextResponse.json({ ok: true, boot });
    }

    /* (و157) زوّد/خصم يوم للطالب في التحدي — «هو في يوم ما حضرهوش
       فانا ممكن اعديه له عادي ازود له يوم» — بتزحزح pos ±1 */
    if (action === "challenge_day_shift") {
      if (!sid) return NextResponse.json({ ok: false, error: "محددش الطالب" }, { status: 400 });
      var shift = Math.round(Number(body.shift) || 0);
      if (!shift) return NextResponse.json({ ok: false, error: "حدد الاتجاه" }, { status: 400 });
      try {
        await ensureChallenge();
      } catch (eCh) { }
      var rShift = await db.$queryRawUnsafe("SELECT pos, lastSolvedDay, phase FROM XpChallengeProgress WHERE studentId = ? LIMIT 1", sid);
      if (!rShift || !rShift.length) {
        /* (و158) الطالب اللي ما شاركش — أول زوّد يوم بيعمل له صف في التحدي الأول */
        await safeWrite(function() {
          return db.$executeRawUnsafe("INSERT OR REPLACE INTO XpChallengeProgress (studentId, pos, lastSolvedDay, phase, updatedAt) VALUES (?, ?, '', 1, CURRENT_TIMESTAMP)", sid, shift > 0 ? Math.min(2, XP_CHALLENGE_TOTAL_DAYS) : 1);
        });
        return NextResponse.json({ ok: true, pos: shift > 0 ? Math.min(2, XP_CHALLENGE_TOTAL_DAYS) : 1 });
      }
      /* (و158) الزحزحة واعية بالتحدي: الأول سقفه 15 — التاني والأخير سقفه 20 */
      var shiftPhase = Math.max(1, Number(rShift[0].phase) || 1) === 2 ? 2 : 1;
      var shiftTotal = shiftPhase === 2 ? XP_CHALLENGE2_TOTAL_DAYS : XP_CHALLENGE_TOTAL_DAYS;
      var curPos = Math.max(1, Number(rShift[0].pos) || 1);
      if (curPos > shiftTotal) {
        /* الطالب اللي خلص تحديه — الزوّد/الخصم ما يلمسوش؛ الانتقال للتحدي التاني بيجي من عند الطالب نفسه */
        return NextResponse.json({ ok: true, pos: curPos, completed: true });
      }
      var newPos = Math.min(shiftTotal, Math.max(1, curPos + shift));
      if (shift > 0) {
        /* عدّي يوم فات — آخر حل بقى امبارح عشان يحل الجاية عادي */
        await safeWrite(function() {
          return db.$executeRawUnsafe("UPDATE XpChallengeProgress SET pos = ?, lastSolvedDay = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?", newPos, yesterday, sid);
        });
      } else {
        await safeWrite(function() {
          return db.$executeRawUnsafe("UPDATE XpChallengeProgress SET pos = ?, lastSolvedDay = '', updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?", newPos, sid);
        });
      }
      return NextResponse.json({ ok: true, pos: newPos });
    }

    /* (و157) إعادة التحدي للطالب ده من الأول — مسح تقدمه في تحدي XP
       اليومي بس (السلاسل والرصيد القديم مش بيتلمس) */
    if (action === "reset_student_challenge") {
      if (!sid) return NextResponse.json({ ok: false, error: "محددش الطالب" }, { status: 400 });
      await safeWrite(function() {
        return db.$executeRawUnsafe("DELETE FROM XpChallengeProgress WHERE studentId = ?", sid);
      });
      await safeWrite(function() {
        return db.$executeRawUnsafe("DELETE FROM XpChallengeAnswer WHERE studentId = ?", sid);
      });
      return NextResponse.json({ ok: true, reset: true });
    }

    /* 1) ترميم ضحايا العطل فورًا — متاح في أي وقت مهما اتعمل قبل كده */
    if (action === "repair_now") {
      await repairOutageResetsForce();
      var val = "";
      try {
        var rk2 = await db.$queryRawUnsafe("SELECT value FROM SiteConfig WHERE key = 'xp_streak_outage_repair_v3' LIMIT 1");
        if (rk2 && rk2.length) val = String(rk2[0].value || "");
      } catch (eR2) {
      }
      return NextResponse.json({ ok: true, repairStatus: val });
    }

    if (!sid) return NextResponse.json({ ok: false, error: "محددش الطالب" }, { status: 400 });

    /* 2) عدّل رقم التحدي (التحدي السادس مثلاً = 6) ونقاط دورته */
    if (action === "challenge_set") {
      var day = Math.min(Math.max(Math.round(Number(body.day) || 1), 1), 10);
      var cyc = Math.max(0, Math.round(Number(body.cyclePoints) || 0));
      var ex = await db.$queryRawUnsafe("SELECT id FROM XpStreakState WHERE studentId = ? LIMIT 1", sid);
      if (ex && ex.length) {
        await safeWrite(function() {
          return db.$executeRawUnsafe("UPDATE XpStreakState SET currentDay = ?, cyclePoints = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?", day, cyc, sid);
        });
      } else {
        await safeWrite(function() {
          return db.$executeRawUnsafe(
            "INSERT INTO XpStreakState (id, studentId, currentDay, cyclePoints) VALUES (?, ?, ?, ?)",
            "xps" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), sid, day, cyc
          );
        });
      }
      return NextResponse.json({ ok: true, day, cyclePoints: cyc });
    }

    /* 3) رجّع الطالب لأفضل سلسلة له — ده اللي بيصلح اللي عاد من الأول */
    if (action === "restore_best") {
      var gp = await db.$queryRawUnsafe("SELECT streak, bestStreak FROM GamifyProfile WHERE studentId = ? LIMIT 1", sid);
      var xs = await db.$queryRawUnsafe("SELECT streak, best FROM XpStreak WHERE studentId = ? LIMIT 1", sid);
      var bestVal = Math.max(
        gp && gp.length ? Number(gp[0].bestStreak) || 0 : 0,
        xs && xs.length ? Number(xs[0].best) || 0 : 0,
        gp && gp.length ? Number(gp[0].streak) || 0 : 0
      );
      if (bestVal <= 0) return NextResponse.json({ ok: false, error: "الطالب ده مالوش أفضل سلسلة أصلًا" }, { status: 404 });
      bestVal = Math.max(1, bestVal);
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE GamifyProfile SET streak = ?, bestStreak = MAX(bestStreak, ?), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?", bestVal, bestVal, cairoToday(-1), sid);
      });
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "INSERT OR REPLACE INTO XpStreak (studentId, streak, best, lastDay, updatedAt) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)",
          sid, bestVal, Math.max(bestVal, xs && xs.length ? Number(xs[0].best) || 0 : 0), cairoToday(-1)
        );
      });
      return NextResponse.json({ ok: true, streak: bestVal });
    }

    /* 4) زوّد يوم واحد في السلسلة */
    if (action === "add_day") {
      var gp2 = await db.$queryRawUnsafe("SELECT streak, bestStreak FROM GamifyProfile WHERE studentId = ? LIMIT 1", sid);
      var cur = gp2 && gp2.length ? Math.max(0, Number(gp2[0].streak) || 0) : 0;
      var nv = cur + 1;
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE GamifyProfile SET streak = ?, bestStreak = MAX(bestStreak, ?), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?", nv, nv, cairoToday(-1), sid);
      });
      var xs2 = await db.$queryRawUnsafe("SELECT streak, best FROM XpStreak WHERE studentId = ? LIMIT 1", sid);
      var cur2 = xs2 && xs2.length ? Math.max(0, Number(xs2[0].streak) || 0) : 0;
      var nv2 = cur2 + 1;
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "INSERT OR REPLACE INTO XpStreak (studentId, streak, best, lastDay, updatedAt) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)",
          sid, nv2, Math.max(nv2, xs2 && xs2.length ? Number(xs2[0].best) || 0 : 0), cairoToday(-1)
        );
      });
      return NextResponse.json({ ok: true, streak: nv });
    }

    /* 5) عدّل رقم السلسلة يدويًا (الصفر = إعادة من الأول) */
    if (action === "streak_set") {
      var v = Math.max(0, Math.min(Math.round(Number(body.streak) || 0), 365));
      if (v === 0) {
        await safeWrite(function() {
          return db.$executeRawUnsafe("DELETE FROM XpStreak WHERE studentId = ?", sid);
        });
        await safeWrite(function() {
          return db.$executeRawUnsafe("UPDATE GamifyProfile SET streak = 0, lastActiveDate = NULL, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?", sid);
        });
        return NextResponse.json({ ok: true, reset: true });
      }
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE GamifyProfile SET streak = ?, bestStreak = MAX(bestStreak, ?), lastActiveDate = ?, updatedAt = CURRENT_TIMESTAMP WHERE studentId = ?", v, v, cairoToday(-1), sid);
      });
      var xs3 = await db.$queryRawUnsafe("SELECT best FROM XpStreak WHERE studentId = ? LIMIT 1", sid);
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "INSERT OR REPLACE INTO XpStreak (studentId, streak, best, lastDay, updatedAt) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)",
          sid, v, Math.max(v, xs3 && xs3.length ? Number(xs3[0].best) || 0 : 0), cairoToday(-1)
        );
      });
      return NextResponse.json({ ok: true, streak: v });
    }

    /* 6) تعديل رصيد النقاط — زيادة أو خصم (قيمة سالبة للخصم) */
    if (action === "points_adjust") {
      var amt = Math.max(-10000, Math.min(Math.round(Number(body.amount) || 0), 10000));
      if (amt === 0) return NextResponse.json({ ok: false, error: "اكتب قيمة غير صفر" }, { status: 400 });
      var note = String(body.note || "").slice(0, 120) || (amt > 0 ? "إضافة نقاط (أدمن)" : "خصم نقاط (أدمن)");
      await awardXp(sid, "admin_adjust", amt, note);
      var bal = amt;
      try {
        bal = await (await import("@/lib/gamify")).syncStudentXpBalance(sid);
      } catch (eBal) {
      }
      return NextResponse.json({ ok: true, amount: amt, balance: bal });
    }

    /* 7) إلغاء أي نقاط اتاخدت النهارده (أو أي صف سجل نقاط) — عكسها بسجل مراجع */
    if (action === "reverse_ledger") {
      var lid = String(body.ledgerId || "").trim();
      if (!lid) return NextResponse.json({ ok: false, error: "محددش السجل" }, { status: 400 });
      var lRows = await db.$queryRawUnsafe("SELECT studentId, amount, note, source FROM XpLedger WHERE id = ? LIMIT 1", lid);
      if (!lRows || !lRows.length) return NextResponse.json({ ok: false, error: "السجل مش موجود" }, { status: 404 });
      var amt2 = Number(lRows[0].amount) || 0;
      if (amt2 <= 0) return NextResponse.json({ ok: false, error: "السجل ده مش نقاط موجبة — مش محتاج إلغاء" }, { status: 400 });
      await awardXp(String(lRows[0].studentId), "admin_reverse", -amt2, "إلغاء: " + String(lRows[0].note || lRows[0].source || "نقاط").slice(0, 100));
      return NextResponse.json({ ok: true, reversed: amt2 });
    }

    /* 8) إلغاء توقع واسترداد نقاطه للطالب */
    if (action === "bet_refund") {
      var bid = String(body.betId || "").trim();
      if (!bid) return NextResponse.json({ ok: false, error: "محددش التوقع" }, { status: 400 });
      var bRows = await db.$queryRawUnsafe("SELECT studentId, stake, status FROM XpBet WHERE id = ? LIMIT 1", bid);
      if (!bRows || !bRows.length) return NextResponse.json({ ok: false, error: "التوقع مش موجود" }, { status: 404 });
      if (String(bRows[0].status) !== "locked") return NextResponse.json({ ok: false, error: "التوقع ده اتسوى قبل كده (" + String(bRows[0].status) + ")" }, { status: 409 });
      await awardXp(String(bRows[0].studentId), "bet_refund", Number(bRows[0].stake) || 0, "إلغاء توقع واسترداد النقاط (أدمن)");
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE XpBet SET status = 'refunded', payout = ?, settledAt = CURRENT_TIMESTAMP WHERE id = ?", Number(bRows[0].stake) || 0, bid);
      });
      return NextResponse.json({ ok: true, refund: Number(bRows[0].stake) || 0 });
    }

    /* 9) احسب توقع كسبانة — ضعف النقاط للطالب */
    if (action === "bet_win") {
      var bid2 = String(body.betId || "").trim();
      if (!bid2) return NextResponse.json({ ok: false, error: "محددش التوقع" }, { status: 400 });
      var bRows2 = await db.$queryRawUnsafe("SELECT studentId, stake, prediction, status FROM XpBet WHERE id = ? LIMIT 1", bid2);
      if (!bRows2 || !bRows2.length) return NextResponse.json({ ok: false, error: "التوقع مش موجود" }, { status: 404 });
      if (String(bRows2[0].status) !== "locked") return NextResponse.json({ ok: false, error: "التوقع ده اتسوى قبل كده (" + String(bRows2[0].status) + ")" }, { status: 409 });
      var payout = (Number(bRows2[0].stake) || 0) * 2;
      await awardXp(String(bRows2[0].studentId), "bet_settle", payout, "كسبانة توقع (قرار أدمن)");
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE XpBet SET status = 'won', payout = ?, actual = ?, settledAt = CURRENT_TIMESTAMP WHERE id = ?", payout, Number(bRows2[0].prediction) || 0, bid2);
      });
      return NextResponse.json({ ok: true, payout });
    }

    /* 10) حذف محاولة من لوحة الترتيب — إلغاء نقاط اتاخدت تاني */
    if (action === "board_delete") {
      var kind = String(body.kind || "");
      var rid = String(body.id || "").trim();
      if (!rid) return NextResponse.json({ ok: false, error: "محددش السجل" }, { status: 400 });
      if (kind === "attempt") {
        await safeWrite(function() {
          return db.$executeRawUnsafe("DELETE FROM ChallengeAttempt WHERE id = ?", rid);
        });
        return NextResponse.json({ ok: true });
      }
      if (kind === "flashcard") {
        await safeWrite(function() {
          return db.$executeRawUnsafe("DELETE FROM FlashcardScore WHERE id = ?", rid);
        });
        return NextResponse.json({ ok: true });
      }
      return NextResponse.json({ ok: false, error: "نوع غير معروف" }, { status: 400 });
    }

    return NextResponse.json({ ok: false, error: "أكشن غير معروف" }, { status: 400 });
  } catch (e) {
    console.error("[xp-admin POST] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "مشكلة في تنفيذ الطلب" }, { status: 500 });
  }
}
