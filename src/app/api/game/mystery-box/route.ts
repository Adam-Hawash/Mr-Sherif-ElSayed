import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  ensureGameTables,
  addXp,
  xpBalance,
  evaluateBadges,
  COSMETIC_POOL
} from "@/lib/game";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
var COOLDOWN_MS = 24 * 3600 * 1e3;
export async function POST(request) {
  try {
    var body = null;
    try {
      body = await request.json();
    } catch (e) {
    }
    var studentId = String(body && body.studentId || "").trim();
    if (!studentId) return NextResponse.json({ error: "studentId \u0645\u0637\u0644\u0648\u0628" }, { status: 400 });
    await ensureGameTables();
    var lastRows = await db.$queryRawUnsafe(
      "SELECT createdAt FROM MysteryBoxOpen WHERE studentId = ? ORDER BY createdAt DESC, rowid DESC LIMIT 1",
      studentId
    );
    if (Array.isArray(lastRows) && lastRows.length > 0) {
      var lastMs = Date.parse(String(lastRows[0].createdAt).replace(" ", "T") + "Z");
      if (isFinite(lastMs)) {
        var remaining = COOLDOWN_MS - (Date.now() - lastMs);
        if (remaining > 0) {
          return NextResponse.json({ error: "\u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0644\u0633\u0647 \u0645\u0642\u0641\u0648\u0644 \u2014 \u0627\u0633\u062A\u0646\u0649 \u0627\u0644\u062A\u0647\u062F\u064A\u0626\u0629", cooldownMs: remaining }, { status: 429 });
        }
      }
    }
    var streakRows = await db.$queryRawUnsafe("SELECT shields, cosmetics FROM StreakState WHERE studentId = ? LIMIT 1", studentId);
    var shields = Array.isArray(streakRows) && streakRows.length > 0 ? Number(streakRows[0].shields) || 0 : 0;
    var owned = Array.isArray(streakRows) && streakRows.length > 0 ? (function() {
      try {
        var p = JSON.parse(String(streakRows[0].cosmetics || "[]"));
        return Array.isArray(p) ? p.map(function(x) {
          return String(x);
        }) : [];
      } catch (e) {
        return [];
      }
    })() : [];
    var roll = Math.random() * 100;
    var reward = null;
    if (roll < 45) {
      var small = [15, 20, 25, 40, 60][Math.floor(Math.random() * 5)];
      reward = { type: "xp", amount: small, label: "+" + small + " XP" };
    } else if (roll < 65) {
      var mid = 60 + Math.floor(Math.random() * 91);
      reward = { type: "xp", amount: mid, label: "+" + mid + " XP" };
    } else if (roll < 75) {
      var big = 150 + Math.floor(Math.random() * 151);
      reward = { type: "xp", amount: big, label: "+" + big + " XP" };
    } else if (roll < 90) {
      if (shields >= 3) {
        reward = { type: "xp", amount: 60, label: "+60 XP (\u062F\u0631\u0648\u0639\u0643 \u0645\u0644\u064A\u0627\u0646\u0629 \u2014 \u0627\u0644\u062C\u0627\u064A\u0632\u0629 \u0628\u0642\u062A XP)", note: "\u0628\u062F\u0644 \u062F\u0631\u0639 \u2014 \u0627\u0644\u062F\u0631\u0648\u0639 \u0645\u0644\u064A\u0627\u0646\u0629 (3/3)" };
      } else {
        reward = { type: "shield", label: "\u{1F6E1}\uFE0F \u062F\u0631\u0639 \u0633\u062A\u0631\u064A\u0643 \u2014 \u0628\u064A\u063A\u0637\u064A \u064A\u0648\u0645 \u0636\u0627\u064A\u0639 \u0648\u0627\u062D\u062F" };
      }
    } else {
      var notOwned = COSMETIC_POOL.filter(function(c) {
        return owned.indexOf(c.key) === -1;
      });
      if (notOwned.length === 0) {
        reward = { type: "xp", amount: 80, label: "+80 XP (\u0627\u0644\u0643\u0648\u0632\u0645\u062A\u064A\u0643 \u062E\u0644\u0635 \u2014 \u0627\u0644\u062C\u0627\u064A\u0632\u0629 \u0628\u0642\u062A XP)", note: "\u0628\u062F\u0644 \u0643\u0648\u0632\u0645\u062A\u064A\u0643 \u2014 \u0645\u0639\u0627\u0643 \u0643\u0644 \u0627\u0644\u0623\u0634\u0643\u0627\u0644" };
      } else {
        var pick = notOwned[Math.floor(Math.random() * notOwned.length)];
        reward = { type: "cosmetic", cosmeticKey: pick.key, label: "\u2728 " + pick.label + " \u2014 \u0634\u0643\u0644 \u062D\u0635\u0631\u064A \u0644\u0628\u0631\u0648\u0641\u0627\u064A\u0644\u0643" };
      }
    }
    var boxId = "box_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
    var rewardValue = reward.type === "xp" ? String(reward.amount) : reward.type === "shield" ? "shield" : String(reward.cosmeticKey);
    await db.$executeRawUnsafe(
      "INSERT INTO MysteryBoxOpen (id, studentId, rewardType, rewardValue, createdAt) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)",
      boxId,
      studentId,
      reward.type === "xp" ? "xp" : reward.type,
      rewardValue
    );
    if (reward.type === "xp") {
      await addXp(studentId, "mystery", reward.amount, "\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0623\u0633\u0631\u0627\u0631 \u2014 " + (reward.note || "XP"));
    } else if (reward.type === "shield") {
      var shieldRows = await db.$queryRawUnsafe(
        "SELECT shields FROM StreakState WHERE studentId = ? LIMIT 1",
        studentId
      );
      var currentShields = Array.isArray(shieldRows) && shieldRows.length > 0 ? Number(shieldRows[0].shields) || 0 : 0;
      var newShields = Math.min(3, currentShields + 1);
      await db.$executeRawUnsafe(
        "INSERT INTO StreakState (studentId, shields, updatedAt) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(studentId) DO UPDATE SET shields = excluded.shields, updatedAt = CURRENT_TIMESTAMP",
        studentId,
        newShields
      );
    } else if (reward.type === "cosmetic") {
      owned.push(String(reward.cosmeticKey));
      await db.$executeRawUnsafe(
        "INSERT INTO StreakState (studentId, cosmetics, updatedAt) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(studentId) DO UPDATE SET cosmetics = excluded.cosmetics, updatedAt = CURRENT_TIMESTAMP",
        studentId,
        JSON.stringify(owned)
      );
    }
    var newBadges = await evaluateBadges(studentId);
    var openedRows = await db.$queryRawUnsafe("SELECT COUNT(*) AS c FROM MysteryBoxOpen WHERE studentId = ?", studentId);
    var boxesOpened = Number((openedRows || [{}])[0].c) || 0;
    return NextResponse.json({
      ok: true,
      reward,
      balance: await xpBalance(studentId),
      boxesOpened,
      newBadges
    });
  } catch (error) {
    console.error("mystery box error:", error);
    return NextResponse.json({ error: "\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u0641\u062A\u062D \u0627\u0644\u0635\u0646\u062F\u0648\u0642" }, { status: 500 });
  }
}
