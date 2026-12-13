// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureGamifyTables, getSeriesQuestions, DEFAULT_PRIZE_TEXT, parseDayDates } from "@/lib/gamify";
import { notifyStudents } from "@/lib/notify";
import { isAdmin } from "@/lib/video-guard-server";
function gid() {
  return "csr" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function cleanDayDates(raw) {
  var out = {};
  try {
    if (raw && typeof raw === "object") {
      for (var k in raw) {
        var n = parseInt(k, 10);
        var v = String(raw[k] || "");
        if (isFinite(n) && n >= 1 && n <= 60 && /^\d{4}-\d{2}-\d{2}$/.test(v)) out[String(n)] = v;
      }
    }
  } catch (e) {
  }
  return Object.keys(out).length ? JSON.stringify(out) : "";
}
async function guardAdmin(req, body) {
  var adminId = body && body.adminId || new URL(req.url).searchParams.get("adminId") || "";
  return isAdmin(adminId);
}
function qid() {
  return "cq" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
export async function GET(req) {
  try {
    if (!await guardAdmin(req)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureGamifyTables();
    var series = await db.$queryRawUnsafe("SELECT * FROM ChallengeSeries ORDER BY createdAt DESC LIMIT 30") || [];
    var out = [];
    for (var i = 0; i < series.length; i++) {
      var s = series[i];
      var qs = await getSeriesQuestions(String(s.id));
      var perDay = {};
      for (var q of qs) {
        var d = String(q.dayNumber);
        perDay[d] = (perDay[d] || 0) + 1;
      }
      out.push({
        id: String(s.id),
        grade: String(s.grade),
        title: String(s.title),
        totalDays: Number(s.totalDays) || 7,
        prize: String(s.prize || ""),
        active: Number(s.active) === 1,
        createdAt: String(s.createdAt || ""),
        /* (ت1) جدولة أيام المستر اليدوية — بترجع للوحة الأدمن زي ما هي */
        dayDates: parseDayDates(s.dayDates),
        questionCount: qs.length,
        perDay,
        questions: qs.map(function(q2) {
          return {
            id: String(q2.id),
            dayNumber: Number(q2.dayNumber),
            orderInDay: Number(q2.orderInDay),
            text: String(q2.text || ""),
            options: (() => {
              try {
                return JSON.parse(String(q2.options || "[]"));
              } catch (e) {
                return [];
              }
            })(),
            correctIndex: Number(q2.correctIndex),
            correctText: String(q2.correctText || ""),
            xpReward: Number(q2.xpReward) || 20,
            difficulty: String(q2.difficulty || "normal")
          };
        })
      });
    }
    return NextResponse.json({ series: out, defaultPrize: DEFAULT_PRIZE_TEXT });
  } catch (error) {
    console.error("gamify series GET error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0633\u0644\u0627\u0633\u0644" }, { status: 500 });
  }
}
export async function POST(req) {
  try {
    var body = await req.json();
    if (!await guardAdmin(req, body)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureGamifyTables();
    var sid = gid();
    await db.$executeRawUnsafe(
      "INSERT INTO ChallengeSeries (id, grade, title, totalDays, prize, active, dayDates) VALUES (?, ?, ?, ?, ?, 0, ?)",
      sid,
      String(body.grade || ""),
      String(body.title || "\u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645").slice(0, 120),
      Math.max(1, Number(body.totalDays) || 10),
      String(body.prize || "").slice(0, 400),
      cleanDayDates(body.dayDates)
    );
    return NextResponse.json({ ok: true, id: sid });
  } catch (error) {
    console.error("gamify series POST error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0633\u0644\u0633\u0644\u0629" }, { status: 500 });
  }
}
export async function PUT(req) {
  try {
    var body = await req.json();
    if (!await guardAdmin(req, body)) return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    await ensureGamifyTables();
    var sid = String(body.id || "");
    if (!sid) return NextResponse.json({ error: "id \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    var action = String(body.action || "update");
    if (action === "publish" || action === "unpublish") {
      var active = action === "publish" ? 1 : 0;
      if (active) {
        var cur = await db.$queryRawUnsafe("SELECT grade FROM ChallengeSeries WHERE id = ?", sid) || [];
        var grade = cur.length ? String(cur[0].grade) : "";
        try {
          await db.$executeRawUnsafe("UPDATE ChallengeSeries SET active = 0 WHERE grade = ?", grade);
        } catch (e) {
        }
      }
      await db.$executeRawUnsafe(
        "UPDATE ChallengeSeries SET active = ?, publishedAt = CURRENT_TIMESTAMP, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
        active,
        sid
      );
      if (active) {
        var s0 = await db.$queryRawUnsafe("SELECT grade, title, totalDays FROM ChallengeSeries WHERE id = ?", sid) || [];
        if (s0.length) {
          var g = String(s0[0].grade || "");
          await notifyStudents({
            grade: g || void 0,
            type: "gamify_challenge",
            title: "\u{1F3AF} \u0627\u0644\u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645\u064A \u0627\u0644\u062C\u062F\u064A\u062F \u0646\u0632\u0644!",
            body: "\u0633\u0644\u0633\u0644\u0629 \xAB" + String(s0[0].title || "") + "\xBB \u0645\u062A\u0627\u062D\u0629 \u062F\u0644\u0648\u0642\u062A\u064A (" + (Number(s0[0].totalDays) || 10) + " \u0623\u064A\u0627\u0645) \u2014 \u062E\u0634 \u062D\u0644 \u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645 \u0648\u0627\u0643\u0633\u0628 XP \u0642\u0628\u0644 \u0645\u0627 \u0627\u0644\u0648\u0642\u062A \u064A\u062E\u0644\u0635! \u{1F525}"
          });
        }
      }
      return NextResponse.json({ ok: true });
    }
    if (action === "delete") {
      await db.$executeRawUnsafe("DELETE FROM ChallengeQuestion WHERE seriesId = ?", sid);
      await db.$executeRawUnsafe("DELETE FROM GamifyAttempt WHERE seriesId = ?", sid);
      await db.$executeRawUnsafe("DELETE FROM ChallengeSeries WHERE id = ?", sid);
      return NextResponse.json({ ok: true });
    }
    await db.$executeRawUnsafe(
      "UPDATE ChallengeSeries SET title = ?, grade = ?, totalDays = ?, prize = ?, dayDates = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
      String(body.title || "\u062A\u062D\u062F\u064A \u0627\u0644\u064A\u0648\u0645").slice(0, 120),
      String(body.grade || ""),
      Math.max(1, Number(body.totalDays) || 10),
      String(body.prize || "").slice(0, 400),
      /* (ت1) التواريخ بتيجي دايمًا مع الحفظ — لو مش مرسلة نحفظ فاضي (المستر مسحها) */
      cleanDayDates(body.dayDates),
      sid
    );
    if (Array.isArray(body.questions)) {
      var dayNumbers = Array.from(new Set(body.questions.map(function(q2) {
        return Number(q2.dayNumber) || 1;
      })));
      for (var d of dayNumbers) {
        await db.$executeRawUnsafe("DELETE FROM ChallengeQuestion WHERE seriesId = ? AND dayNumber = ?", sid, d);
      }
      var order = {};
      for (var q of body.questions) {
        var dn = Math.max(1, Number(q.dayNumber) || 1);
        var key = String(dn);
        order[key] = (order[key] || 0) + 1;
        var opts = Array.isArray(q.options) ? q.options.filter(function(o) {
          return String(o || "").trim() !== "";
        }) : [];
        await db.$executeRawUnsafe(
          "INSERT INTO ChallengeQuestion (id, seriesId, dayNumber, orderInDay, text, options, correctIndex, correctText, xpReward, difficulty) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          qid(),
          sid,
          dn,
          order[key],
          String(q.text || "").slice(0, 2e3),
          JSON.stringify(opts.map(function(o) {
            return String(o);
          })),
          opts.length ? Number(q.correctIndex) || 0 : -1,
          opts.length ? "" : String(q.correctText || ""),
          Math.max(5, Number(q.xpReward) || 20),
          String(q.difficulty || "normal")
        );
      }
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("gamify series PUT error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0633\u0644\u0633\u0644\u0629" }, { status: 500 });
  }
}
