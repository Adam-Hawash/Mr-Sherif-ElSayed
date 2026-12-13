// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { ensureArenaTables, sweepArena } from "@/lib/arena";
export const runtime = "nodejs";
var ONLINE_WINDOW_MS = 12e3;
var MAX_PLAYERS = 6;
var ADVANCE_GRACE_MS = 900;
function parseObj(s) {
  try {
    return JSON.parse(String(s || "{}")) || {};
  } catch (e) {
    return {};
  }
}
function questionLimitMs(q) {
  return Math.max(5, Number(q && q.timeLimitSec || 25)) * 1e3;
}
function roomTimed(room) {
  var raw = room ? room.timed : void 0;
  if (raw === void 0 || raw === null || raw === "") return true;
  return Number(raw) !== 0;
}
function roomLimitMs(room, q) {
  if (!roomTimed(room)) return 0;
  var qs = Math.round(Number(room && room.qSeconds) || 0);
  if (qs >= 5) return qs * 1e3;
  return questionLimitMs(q);
}
function isActive(p) {
  return String(p && p.status || "active") !== "left";
}
function isFinished(p) {
  return Number(p && p.finished || 0) === 1;
}
async function lazyTickRace(room) {
  if (!room || room.status !== "live") return false;
  var questions = [];
  try {
    questions = JSON.parse(String(room.questions || "[]"));
  } catch (e) {
  }
  if (questions.length === 0) return false;
  var players = [];
  try {
    players = await db.$queryRawUnsafe("SELECT * FROM BattlePlayer WHERE roomId = ?", room.id);
  } catch (e) {
  }
  if (!players || players.length === 0) return false;
  var now = Date.now();
  var changed = false;
  var activeCount = 0;
  var finishedCount = 0;
  for (var i = 0; i < players.length; i++) {
    var p = players[i];
    if (!isActive(p)) continue;
    activeCount++;
    if (isFinished(p)) {
      finishedCount++;
      continue;
    }
    var qIndex = Math.max(0, Number(p.qIndex || 0));
    var advanceTo = -1;
    if (qIndex >= questions.length) {
      advanceTo = questions.length;
    } else {
      var q = questions[qIndex] || {};
      var limit = roomLimitMs(room, q);
      var startAt = Number(p.qStartAt || room.startedAt || 0);
      if (limit > 0 && startAt > 0 && now - startAt > limit + ADVANCE_GRACE_MS) {
        advanceTo = qIndex + 1;
      }
    }
    if (advanceTo >= 0) {
      var willFinish = advanceTo >= questions.length;
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "UPDATE BattlePlayer SET qIndex = ?, qStartAt = ?, finished = ?, finishedAt = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
          advanceTo,
          String(now),
          willFinish ? 1 : 0,
          willFinish ? String(now) : "",
          p.id
        );
      });
      p.qIndex = advanceTo;
      p.finished = willFinish ? 1 : 0;
      if (willFinish) finishedCount++;
      changed = true;
    }
  }
  if (activeCount === 0 || finishedCount >= activeCount) {
    await safeWrite(function() {
      return db.$executeRawUnsafe("UPDATE BattleRoom SET status = 'ended', updatedAt = CURRENT_TIMESTAMP WHERE id = ?", room.id);
    });
    room.status = "ended";
    changed = true;
  }
  return changed;
}
export async function GET(request, { params }) {
  try {
    await ensureArenaTables();
    try {
      await sweepArena();
    } catch (e) {
    }
    var code = String((await params).code || "").toUpperCase().trim();
    var url = new URL(request.url);
    var playerId = String(url.searchParams.get("playerId") || "");
    var token = String(url.searchParams.get("token") || "");
    var roomRows = await db.$queryRawUnsafe("SELECT * FROM BattleRoom WHERE code = ? LIMIT 1", code);
    if (!roomRows || roomRows.length === 0) {
      return NextResponse.json({ ok: false, error: "\u0627\u0644\u063A\u0631\u0641\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629 \u2014 \u0631\u0627\u062C\u0639 \u0627\u0644\u0643\u0648\u062F" }, { status: 404 });
    }
    var room = roomRows[0];
    await lazyTickRace(room);
    var players = await db.$queryRawUnsafe("SELECT * FROM BattlePlayer WHERE roomId = ? ORDER BY lastSeen ASC", room.id);
    players = players || [];
    var questions = [];
    try {
      questions = JSON.parse(String(room.questions || "[]"));
    } catch (e) {
    }
    var me = null;
    if (playerId) {
      for (var i = 0; i < players.length; i++) {
        if (players[i].id === playerId) {
          me = players[i];
          break;
        }
      }
      if (me) {
        if (token && String(me.token || "") !== token) {
          return NextResponse.json({ ok: false, error: "\u062C\u0644\u0633\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 \u2014 \u0627\u062F\u062E\u0644 \u0645\u0646 \u0627\u0644\u0623\u0648\u0644" }, { status: 403 });
        }
        if (!isActive(me)) {
          return NextResponse.json({ ok: false, error: "\u062E\u0631\u062C\u062A \u0645\u0646 \u0627\u0644\u062A\u062D\u062F\u064A \u0648\u0645\u0634 \u0645\u0633\u0645\u0648\u062D \u062A\u0631\u062C\u0639 \u062A\u0627\u0646\u064A" }, { status: 403 });
        }
        try {
          await db.$executeRawUnsafe("UPDATE BattlePlayer SET lastSeen = ? WHERE id = ?", String(Date.now()), me.id);
        } catch (e) {
        }
      }
    }
    var now = Date.now();
    var total = questions.length;
    var live = room.status === "live";
    var startedAt = Number(room.startedAt || 0);
    var effTimed = roomTimed(room);
    var effQSec = Math.round(Number(room.qSeconds) || 0);
    var myQIndex = 0;
    var myFinished = false;
    var myFinishedAt = "";
    var myRemainMs = 0;
    var myAnswers = {};
    var myScore = 0;
    var myStreak = 0;
    if (me) {
      myQIndex = Math.max(0, Number(me.qIndex || 0));
      myFinished = isFinished(me);
      myFinishedAt = String(me.finishedAt || "");
      myAnswers = parseObj(me.answers);
      myScore = Number(me.score || 0);
      myStreak = Number(me.streak || 0);
      var curQ = questions[myQIndex];
      if (live && !myFinished && curQ) {
        var startAt = Number(me.qStartAt || room.startedAt || 0);
        myRemainMs = effTimed ? startAt > 0 ? Math.max(0, roomLimitMs(room, curQ) - (now - startAt)) : roomLimitMs(room, curQ) : 0;
      }
    }
    var myRevealed = {};
    if (me) {
      var revealUpTo = myFinished ? total : myQIndex;
      for (var ri = 0; ri < revealUpTo && ri < total; ri++) {
        var rq = questions[ri];
        if (rq) myRevealed[String(ri)] = { correctIndex: Number(rq.correctIndex), explanation: String(rq.explanation || "") };
      }
      for (var ak in myAnswers) {
        var aq = questions[Number(ak)];
        if (aq && !myRevealed[String(ak)]) myRevealed[String(ak)] = { correctIndex: Number(aq.correctIndex), explanation: String(aq.explanation || "") };
      }
    }
    var playersOut = players.map(function(p) {
      var pa = parseObj(p.answers);
      var pq = Math.max(0, Number(p.qIndex || 0));
      var pOnline = isActive(p) && Number(p.lastSeen || 0) > now - ONLINE_WINDOW_MS;
      return {
        id: p.id,
        name: String(p.name || ""),
        isHost: !!Number(p.isHost || 0),
        score: Number(p.score || 0),
        streak: Number(p.streak || 0),
        qIndex: pq,
        finished: isFinished(p),
        finishedAt: String(p.finishedAt || ""),
        status: String(p.status || "active"),
        online: pOnline,
        isMe: !!(me && p.id === me.id),
        answeredCurrent: !!(pa && pa[String(pq)] !== void 0)
      };
    });
    var activeForBoard = players.filter(function(p) {
      return isActive(p);
    });
    var leaderboard = activeForBoard.slice().sort(function(a, b) {
      var fa = isFinished(a);
      var fb = isFinished(b);
      if (fa && fb) return Number(a.finishedAt || 0) - Number(b.finishedAt || 0);
      if (fa !== fb) return fa ? -1 : 1;
      return Number(b.score || 0) - Number(a.score || 0);
    }).map(function(p, li) {
      return {
        rank: li + 1,
        id: p.id,
        name: String(p.name || ""),
        score: Number(p.score || 0),
        qIndex: Math.max(0, Number(p.qIndex || 0)),
        finished: isFinished(p),
        finishedAt: String(p.finishedAt || ""),
        online: isActive(p) && Number(p.lastSeen || 0) > now - ONLINE_WINDOW_MS,
        isHost: !!Number(p.isHost || 0),
        status: String(p.status || "active"),
        isMe: !!(me && p.id === me.id)
      };
    });
    var ended = room.status === "ended";
    var finalQuestions = null;
    var finalAnswers = null;
    if (ended) {
      finalQuestions = questions.map(function(q) {
        return { text: String(q.text || ""), options: q.options || [], correctIndex: Number(q.correctIndex), explanation: String(q.explanation || "") };
      });
      finalAnswers = {};
      for (var pi = 0; pi < players.length; pi++) {
        finalAnswers[players[pi].id] = parseObj(players[pi].answers);
      }
    }
    return NextResponse.json({
      ok: true,
      room: {
        code: room.code,
        title: room.title,
        status: room.status,
        currentIndex: Number(room.currentIndex || 0),
        totalRounds: total,
        hostPlayerId: room.hostPlayerId,
        mode: String(room.mode || "general"),
        difficulty: String(room.difficulty || "mixed"),
        cardSeconds: Number(room.cardSeconds || 15),
        /* (و88) إعدادات التوقيت بتتنشر للواجهة */
        timed: effTimed ? 1 : 0,
        qSeconds: effQSec >= 5 ? effQSec : 25,
        startedAt,
        currentQuestion: null,
        /* (و72) السؤال بقى لكل لاعب — في me بالأسفل */
        revealed: null,
        /* أسئلة الغرفة من غير الإجابات — العميل بيعرض سؤاله منه فورًا
           (و88) timeLimitSec = الفعّلي (اختيار صاحب الغرفة — صفر لو من غير وقت) */
        questions: questions.map(function(q, qi) {
          var eff = effTimed ? effQSec >= 5 ? effQSec : Number(q.timeLimitSec || 25) : 0;
          return { index: qi, text: String(q.text || ""), options: q.options || [], timeLimitSec: eff };
        }),
        players: playersOut,
        leaderboard,
        finalQuestions,
        finalAnswers
      },
      me: me ? {
        id: me.id,
        name: String(me.name || ""),
        token: String(me.token || ""),
        isHost: !!Number(me.isHost || 0),
        score: myScore,
        streak: myStreak,
        qIndex: myQIndex,
        total,
        finished: myFinished,
        finishedAt: myFinishedAt,
        qStartAt: Number(me.qStartAt || 0),
        remainMs: myRemainMs,
        myAnswer: myAnswers[String(myQIndex)] || null,
        lastResult: myAnswers[String(myQIndex - 1)] || null,
        answers: myAnswers,
        revealed: myRevealed
      } : null,
      now
    });
  } catch (e) {
    console.error("[arena/room GET] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u063A\u0631\u0641\u0629" }, { status: 500 });
  }
}
export async function POST(request, { params }) {
  try {
    await ensureArenaTables();
    var code = String((await params).code || "").toUpperCase().trim();
    var body = await request.json().catch(function() {
      return {};
    });
    var action = String(body.action || "");
    var roomRows = await db.$queryRawUnsafe("SELECT * FROM BattleRoom WHERE code = ? LIMIT 1", code);
    if (!roomRows || roomRows.length === 0) {
      return NextResponse.json({ ok: false, error: "\u0627\u0644\u063A\u0631\u0641\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629" }, { status: 404 });
    }
    var room = roomRows[0];
    var questions = [];
    try {
      questions = JSON.parse(String(room.questions || "[]"));
    } catch (e) {
    }
    if (action === "join") {
      if (room.status === "ended") return NextResponse.json({ ok: false, error: "\u0627\u0644\u062A\u062D\u062F\u064A \u062F\u0647 \u062E\u0644\u0635 \u062E\u0644\u0627\u0635" }, { status: 409 });
      var existingPlayers = await db.$queryRawUnsafe("SELECT * FROM BattlePlayer WHERE roomId = ?", room.id);
      existingPlayers = existingPlayers || [];
      var activePlayers = existingPlayers.filter(function(p) {
        return isActive(p);
      });
      var name = String(body.name || "").trim().slice(0, 40);
      if (!name) return NextResponse.json({ ok: false, error: "\u0627\u0643\u062A\u0628 \u0627\u0633\u0645\u0643 \u0627\u0644\u0623\u0648\u0644" }, { status: 400 });
      var studentId = String(body.studentId || "").trim().slice(0, 64);
      if (room.status === "live") {
        return NextResponse.json({ ok: false, error: "\u0627\u0644\u062A\u062D\u062F\u064A \u0628\u062F\u0623 \u0628\u0627\u0644\u0641\u0639\u0644" }, { status: 409 });
      }
      if (activePlayers.length >= MAX_PLAYERS) {
        return NextResponse.json({ ok: false, error: "\u0627\u0644\u063A\u0631\u0641\u0629 \u0643\u0645\u0644\u062A (" + MAX_PLAYERS + " \u0644\u0627\u0639\u0628\u064A\u0646 \u0643\u062D\u062F \u0623\u0642\u0635\u0649)" }, { status: 409 });
      }
      var taken = activePlayers.some(function(p) {
        return String(p.name) === name;
      });
      if (taken) name = name + " " + (activePlayers.length + 1);
      var pid = "bp_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
      var ptoken = Math.random().toString(36).slice(2) + Date.now().toString(36);
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "INSERT INTO BattlePlayer (id, roomId, name, token, isHost, score, streak, answers, lastSeen, studentId, qIndex, qStartAt, finishedAt, finished, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?, ?, 0, '', '', 0, 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          pid,
          room.id,
          name,
          ptoken,
          "{}",
          String(Date.now()),
          studentId
        );
      });
      return NextResponse.json({
        ok: true,
        me: { id: pid, name, token: ptoken, isHost: false, score: 0, streak: 0 },
        room: { code: room.code, status: room.status, totalRounds: questions.length, mode: String(room.mode || "general"), difficulty: String(room.difficulty || "mixed"), cardSeconds: Number(room.cardSeconds || 15), timed: roomTimed(room) ? 1 : 0, qSeconds: Math.max(25, Math.round(Number(room.qSeconds) || 0)) }
      });
    }
    var playerId = String(body.playerId || "");
    var token = String(body.token || "");
    var meRows = await db.$queryRawUnsafe("SELECT * FROM BattlePlayer WHERE id = ? AND roomId = ? LIMIT 1", playerId, room.id);
    if (!meRows || meRows.length === 0) {
      return NextResponse.json({ ok: false, error: "\u0645\u064A\u0646 \u0627\u0646\u062A\u061F \u0633\u062C\u0644 \u0641\u064A \u0627\u0644\u063A\u0631\u0641\u0629 \u0627\u0644\u0623\u0648\u0644" }, { status: 403 });
    }
    var me = meRows[0];
    if (String(me.token || "") !== token) {
      return NextResponse.json({ ok: false, error: "\u062C\u0644\u0633\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 \u2014 \u0627\u062F\u062E\u0644 \u0645\u0646 \u0627\u0644\u0623\u0648\u0644" }, { status: 403 });
    }
    if (!isActive(me)) {
      return NextResponse.json({ ok: false, error: "\u062E\u0631\u062C\u062A \u0645\u0646 \u0627\u0644\u062A\u062D\u062F\u064A \u0648\u0645\u0634 \u0645\u0633\u0645\u0648\u062D \u062A\u0631\u062C\u0639 \u062A\u0627\u0646\u064A" }, { status: 403 });
    }
    var isHost = !!Number(me.isHost || 0);
    if (action === "start") {
      if (!isHost) return NextResponse.json({ ok: false, error: "\u0627\u0644\u0647\u0648\u0633\u062A \u0628\u0633 \u0627\u0644\u0644\u064A \u0628\u064A\u0628\u062F\u0623 \u0627\u0644\u062A\u062D\u062F\u064A" }, { status: 403 });
      if (room.status !== "lobby") return NextResponse.json({ ok: true, already: true });
      var startMs = String(Date.now());
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE BattleRoom SET status = 'live', currentIndex = 0, questionStartAt = ?, startedAt = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?", startMs, startMs, room.id);
      });
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE BattlePlayer SET qIndex = 0, qStartAt = ?, finished = 0, finishedAt = '', updatedAt = CURRENT_TIMESTAMP WHERE roomId = ? AND status != 'left'", startMs, room.id);
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "answer") {
      if (room.status !== "live") return NextResponse.json({ ok: false, error: "\u0627\u0644\u062A\u062D\u062F\u064A \u0645\u0634 \u0634\u063A\u0627\u0644 \u062F\u0644\u0648\u0642\u062A\u064A" }, { status: 409 });
      if (isFinished(me)) return NextResponse.json({ ok: false, error: "\u0627\u0646\u062A \u062E\u0644\u0635\u062A \u062E\u0644\u0627\u0635 \u2014 \u0627\u0633\u062A\u0646\u0649 \u0627\u0644\u0628\u0627\u0642\u064A\u064A\u0646 \u{1F3C1}" }, { status: 409 });
      var idx = Number(body.questionIndex);
      if (idx !== Number(me.qIndex || 0)) {
        return NextResponse.json({ ok: false, error: "\u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u062A\u063A\u064A\u0631 \u2014 \u0643\u0645\u0644 \u0639\u0644\u0649 \u0627\u0644\u0644\u064A \u0628\u0639\u062F\u0647" }, { status: 409 });
      }
      var q = questions[idx];
      if (!q) return NextResponse.json({ ok: false, error: "\u0633\u0624\u0627\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
      var limitMs = roomLimitMs(room, q);
      var startAt = Number(me.qStartAt || room.startedAt || 0);
      var elapsed = startAt > 0 ? Math.max(0, Date.now() - startAt) : 0;
      if (limitMs > 0 && elapsed > limitMs + ADVANCE_GRACE_MS) {
        return NextResponse.json({ ok: false, error: "\u0627\u0644\u0648\u0642\u062A \u062E\u0644\u0635 \u0639\u0644\u0649 \u0627\u0644\u0633\u0624\u0627\u0644 \u062F\u0647" }, { status: 409 });
      }
      var answersObj = parseObj(me.answers);
      if (answersObj[String(idx)]) {
        return NextResponse.json({ ok: false, error: "\u062C\u0627\u0648\u0628\u062A \u0641\u064A \u0627\u0644\u0633\u0624\u0627\u0644 \u062F\u0647 \u0642\u0628\u0644 \u0643\u0630\u0627" }, { status: 409 });
      }
      var choice = Number(body.choice);
      var ms = Math.max(0, Math.min(Number(body.ms) || elapsed, elapsed || Number(body.ms) || 0));
      var correct = choice === Number(q.correctIndex) ? 1 : 0;
      var gained = 0;
      var streak = Number(me.streak || 0);
      if (correct) {
        if (limitMs > 0) {
          var remainFrac = Math.max(0, 1 - ms / limitMs);
          gained = 60 + Math.round(40 * remainFrac);
        } else {
          gained = 60;
        }
        streak = streak + 1;
        if (streak >= 3) gained += 15;
      } else {
        streak = 0;
      }
      answersObj[String(idx)] = { choice, correct, gained, ms };
      var nextIndex = idx + 1;
      var willFinish = nextIndex >= questions.length;
      var nowMs = String(Date.now());
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "UPDATE BattlePlayer SET answers = ?, score = score + ?, streak = ?, qIndex = ?, qStartAt = ?, finished = ?, finishedAt = ?, lastSeen = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
          JSON.stringify(answersObj),
          gained,
          streak,
          nextIndex,
          nowMs,
          willFinish ? 1 : 0,
          willFinish ? nowMs : "",
          nowMs,
          me.id
        );
      });
      if (willFinish) {
        try {
          var all = await db.$queryRawUnsafe("SELECT finished, status FROM BattlePlayer WHERE roomId = ?", room.id);
          var act = 0;
          var fin = 0;
          for (var ai = 0; ai < (all || []).length; ai++) {
            if (!isActive(all[ai])) continue;
            act++;
            if (isFinished(all[ai])) fin++;
          }
          if (act > 0 && fin >= act) {
            await safeWrite(function() {
              return db.$executeRawUnsafe("UPDATE BattleRoom SET status = 'ended', updatedAt = CURRENT_TIMESTAMP WHERE id = ?", room.id);
            });
          }
        } catch (e2) {
        }
      }
      return NextResponse.json({
        ok: true,
        correct: !!correct,
        gained,
        streak,
        correctIndex: Number(q.correctIndex),
        // للطالب اللي جاوب — محدش تاني بيشوفها
        explanation: String(q.explanation || ""),
        finished: willFinish,
        nextIndex
      });
    }
    if (action === "next") {
      if (!isHost) return NextResponse.json({ ok: false, error: "\u0627\u0644\u0647\u0648\u0633\u062A \u0628\u0633" }, { status: 403 });
      return NextResponse.json({ ok: true, noop: true });
    }
    if (action === "end") {
      if (!isHost) return NextResponse.json({ ok: false, error: "\u0627\u0644\u0647\u0648\u0633\u062A \u0628\u0633" }, { status: 403 });
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE BattleRoom SET status = 'ended', updatedAt = CURRENT_TIMESTAMP WHERE id = ?", room.id);
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "leave") {
      await safeWrite(function() {
        return db.$executeRawUnsafe("UPDATE BattlePlayer SET status = 'left', lastSeen = '0', updatedAt = CURRENT_TIMESTAMP WHERE id = ?", me.id);
      });
      if (isHost && room.status === "lobby") {
        var rest = await db.$queryRawUnsafe("SELECT id FROM BattlePlayer WHERE roomId = ? AND status != 'left' AND id != ? ORDER BY lastSeen ASC LIMIT 1", room.id, me.id);
        if (rest && rest.length > 0) {
          await safeWrite(function() {
            return db.$executeRawUnsafe("UPDATE BattlePlayer SET isHost = 1 WHERE id = ?", rest[0].id);
          });
          await safeWrite(function() {
            return db.$executeRawUnsafe("UPDATE BattleRoom SET hostPlayerId = ? WHERE id = ?", rest[0].id, room.id);
          });
        }
      }
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: "\u0623\u0643\u0634\u0646 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641" }, { status: 400 });
  } catch (e) {
    console.error("[arena/room POST] failed:", String(e && e.message || e));
    return NextResponse.json({ ok: false, error: "\u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u062A\u0646\u0641\u064A\u0630 \u0627\u0644\u0637\u0644\u0628" }, { status: 500 });
  }
}
