// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
import { cascadeDeleteStudent } from "@/lib/student-cascade";
var LEGACY_IDS = ["null", "undefined", "dev_null", "none", ""];
function cleanId(v) {
  var s = String(v || "").trim();
  return LEGACY_IDS.indexOf(s) !== -1 ? "" : s;
}
function normName(v) {
  var t = String(v || "").replace(/\s+/g, " ").trim().toLowerCase();
  t = t.replace(/[أإآ]/g, "\u0627").replace(/ة/g, "\u0647").replace(/ى/g, "\u064A");
  return t;
}
export async function GET(request) {
  try {
    let find = function(x) {
      if (parentOf[x] === x) return x;
      parentOf[x] = find(parentOf[x]);
      return parentOf[x];
    }, union = function(a, b) {
      var ra = find(a), rb = find(b);
      if (ra !== rb) parentOf[ra] = rb;
    };
    var adminId = new URL(request.url).searchParams.get("adminId") || "";
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    var students = await db.student.findMany({
      select: {
        id: true,
        name: true,
        phone: true,
        grade: true,
        status: true,
        parentPhone: true,
        loginCount: true,
        lastLogin: true,
        createdAt: true,
        deviceType: true,
        allowAllDevices: true,
        groupId: true,
        deviceId: true,
        deviceFp: true,
        creationDeviceId: true,
        creationDeviceFp: true
      }
    });
    var parentOf = {};
    for (var si = 0; si < students.length; si++) {
      var sid = String(students[si].id);
      parentOf[sid] = sid;
    }
    var idOwners = {};
    var ID_FIELDS = [
      ["deviceId", true],
      ["creationDeviceId", true],
      ["deviceFp", false],
      ["creationDeviceFp", false]
    ];
    for (var fi = 0; fi < ID_FIELDS.length; fi++) {
      var fieldName = ID_FIELDS[fi][0];
      var isUuid = ID_FIELDS[fi][1];
      for (var di = 0; di < students.length; di++) {
        var sVal = cleanId(students[di][fieldName]);
        if (!sVal) continue;
        var owner = idOwners[sVal];
        if (!owner) {
          idOwners[sVal] = { first: String(students[di].id), uuid: isUuid && sVal.indexOf("dev_") === 0 };
        } else {
          union(owner.first, String(students[di].id));
          if (isUuid && sVal.indexOf("dev_") === 0) owner.uuid = true;
        }
      }
    }
    var clusters = {};
    for (var ci2 = 0; ci2 < students.length; ci2++) {
      var sid2 = String(students[ci2].id);
      var root = find(sid2);
      if (!clusters[root]) clusters[root] = [];
      clusters[root].push(students[ci2]);
    }
    var groups = [];
    for (var rootKey in clusters) {
      var members = clusters[rootKey];
      if (members.length < 2) continue;
      var sharedUuids = [];
      var sharedFps = [];
      for (var ownerKey in idOwners) {
        var ow = idOwners[ownerKey];
        var inGroup = 0;
        for (var mi = 0; mi < members.length; mi++) {
          for (var fj = 0; fj < ID_FIELDS.length; fj++) {
            if (cleanId(members[mi][ID_FIELDS[fj][0]]) === ownerKey) {
              inGroup++;
              break;
            }
          }
        }
        if (inGroup >= 2) {
          if (ownerKey.indexOf("dev_") === 0) sharedUuids.push(ownerKey);
          else sharedFps.push(ownerKey);
        }
      }
      var strength = sharedUuids.length ? "strong" : "fp-only";
      var dupMembers = members.map(function(m) {
        var matched = [];
        for (var mk = 0; mk < ID_FIELDS.length; mk++) {
          var mv = cleanId(m[ID_FIELDS[mk][0]]);
          if (mv && (sharedUuids.indexOf(mv) !== -1 || sharedFps.indexOf(mv) !== -1)) {
            matched.push(ID_FIELDS[mk][0]);
          }
        }
        var boundNow = !!cleanId(m.deviceId) && sharedUuids.indexOf(String(m.deviceId)) !== -1;
        return {
          id: String(m.id),
          name: String(m.name || ""),
          phone: String(m.phone || ""),
          grade: String(m.grade || ""),
          status: String(m.status || ""),
          parentPhone: String(m.parentPhone || ""),
          loginCount: Number(m.loginCount) || 0,
          lastLogin: m.lastLogin ? new Date(m.lastLogin).toISOString() : "",
          createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : "",
          deviceType: String(m.deviceType || ""),
          allowAllDevices: m.allowAllDevices === true,
          groupId: String(m.groupId || ""),
          matchedOn: matched,
          boundCurrent: boundNow
        };
      });
      var names = dupMembers.map(function(m) {
        return normName(m.name);
      });
      var sameName = names.every(function(n) {
        return n && n === names[0];
      });
      var pPhones = dupMembers.map(function(m) {
        return String(m.parentPhone || "").replace(/[^0-9]/g, "");
      });
      var sameParent = pPhones.every(function(p) {
        return p && p === pPhones[0];
      });
      var sorted = dupMembers.slice().sort(function(a, b) {
        if (a.boundCurrent !== b.boundCurrent) return a.boundCurrent ? -1 : 1;
        if (b.loginCount !== a.loginCount) return b.loginCount - a.loginCount;
        return String(a.createdAt).localeCompare(String(b.createdAt));
      });
      var keep = sorted[0];
      var suggestedDeleteIds = sorted.slice(1).filter(function(m) {
        return !m.allowAllDevices;
      }).map(function(m) {
        return m.id;
      });
      var reviewOnlyIds = sorted.slice(1).filter(function(m) {
        return m.allowAllDevices;
      }).map(function(m) {
        return m.id;
      });
      groups.push({
        sharedDevices: sharedUuids,
        sharedFingerprints: sharedFps,
        strength,
        members: sorted,
        sameName,
        sameParentPhone: sameParent,
        suggestedKeepId: String(keep.id),
        suggestedDeleteIds,
        reviewOnlyIds
      });
    }
    groups.sort(function(a, b) {
      var wA = (a.strength === "strong" ? 2 : 0) + (a.sameName ? 1 : 0) + (a.sameParentPhone ? 1 : 0);
      var wB = (b.strength === "strong" ? 2 : 0) + (b.sameName ? 1 : 0) + (b.sameParentPhone ? 1 : 0);
      if (wB !== wA) return wB - wA;
      return b.members.length - a.members.length;
    });
    return NextResponse.json({
      ok: true,
      groups,
      totalGroups: groups.length,
      totalExtraAccounts: groups.reduce(function(acc, g) {
        return acc + g.suggestedDeleteIds.length + g.reviewOnlyIds.length;
      }, 0),
      scanned: students.length
    });
  } catch (error) {
    console.error("duplicates scan error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u0641\u062D\u0635 \u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0627\u0644\u0645\u0643\u0631\u0631\u0629" }, { status: 500 });
  }
}
export async function POST(request) {
  try {
    var body = await request.json();
    var adminId = String(body.adminId || "");
    var deleteIds = Array.isArray(body.deleteIds) ? body.deleteIds.map(String) : [];
    var keepId = String(body.keepId || "");
    if (!await isAdmin(adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 401 });
    }
    if (!deleteIds.length) {
      return NextResponse.json({ ok: false, error: "\u0645\u0641\u064A\u0634 \u062D\u0633\u0627\u0628\u0627\u062A \u0645\u062E\u062A\u0627\u0631\u0629 \u0644\u0644\u062D\u0630\u0641" }, { status: 400 });
    }
    if (keepId && deleteIds.indexOf(keepId) !== -1) {
      return NextResponse.json({ ok: false, error: "\u0627\u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0644\u064A \u0639\u0627\u064A\u0632 \u062A\u062D\u062A\u0641\u0638 \u0628\u064A\u0647 \u0645\u0634 \u0645\u0645\u0643\u0646 \u064A\u062A\u062D\u0630\u0641" }, { status: 400 });
    }
    var results = [];
    for (var i = 0; i < deleteIds.length; i++) {
      var did = deleteIds[i];
      try {
        var existing = await db.student.findUnique({ where: { id: did }, select: { id: true, name: true, phone: true } });
        if (!existing) {
          results.push({ id: did, ok: false, error: "\u0645\u0634 \u0645\u0648\u062C\u0648\u062F" });
          continue;
        }
        var cleaned = await cascadeDeleteStudent(did);
        results.push({ id: did, name: String(existing.name || ""), phone: String(existing.phone || ""), ok: true, cleanedTables: Object.keys(cleaned).length });
        try {
          console.log("[duplicates-cleanup] deleted student " + did + " (" + (existing.name || "") + ") \u2014 " + Object.keys(cleaned).length + " tables cleaned");
        } catch (e) {
        }
      } catch (dErr) {
        results.push({ id: did, ok: false, error: String(dErr && dErr.message || dErr) });
      }
    }
    var okCount = results.filter(function(r) {
      return r.ok;
    }).length;
    return NextResponse.json({ ok: true, deleted: okCount, failed: results.length - okCount, results });
  } catch (error) {
    console.error("duplicates cleanup error:", error);
    return NextResponse.json({ error: "\u062E\u0637\u0623 \u0641\u064A \u062A\u0646\u0636\u064A\u0641 \u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0627\u0644\u0645\u0643\u0631\u0631\u0629" }, { status: 500 });
  }
}
