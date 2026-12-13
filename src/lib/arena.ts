// @ts-nocheck
import { ensureSchema, makeLibsqlClient } from "@/lib/ensure-schema";
import { db } from "@/lib/db";
var _arenaReady = null;
export function ensureArenaTables() {
  if (!_arenaReady) {
    _arenaReady = (async function() {
      try {
        var client = makeLibsqlClient();
        if (client) {
          try {
            await ensureSchema(client);
          } finally {
            try {
              await client.close();
            } catch (e2) {
            }
          }
        }
      } catch (e) {
      }
    })();
  }
  return _arenaReady;
}
export var CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeRoomCode() {
  var s = "";
  for (var i = 0; i < 6; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return s;
}
export function makeId(prefix) {
  return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}
export function makeToken() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
var _lastArenaSweep = 0;
export async function sweepArena() {
  var now = Date.now();
  if (now - _lastArenaSweep < 5 * 60 * 1e3) return;
  _lastArenaSweep = now;
  try {
    var cutoffDay = new Date(now - 24 * 60 * 60 * 1e3).toISOString().replace("T", " ").substring(0, 19);
    var stale = await db.$queryRawUnsafe(
      "SELECT id FROM BattleRoom WHERE (status IN ('ended', 'finished') AND updatedAt < ?) OR createdAt < ?",
      cutoffDay,
      cutoffDay
    ) || [];
    for (var i = 0; i < stale.length; i++) {
      try {
        await db.$executeRawUnsafe("DELETE FROM BattlePlayer WHERE roomId = ?", stale[i].id);
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("DELETE FROM BattleRoom WHERE id = ?", stale[i].id);
      } catch (e) {
      }
    }
  } catch (e) {
  }
}
