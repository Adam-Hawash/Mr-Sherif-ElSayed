// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
var noStore = { "Cache-Control": "no-store" };
function safeRememberOut(r) {
  if (!r) return r;
  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    grade: r.grade,
    status: r.status,
    parentName: r.parentName || "",
    parentPhone: r.parentPhone || "",
    isPaidAccess: !!r.isPaidAccess,
    loginCount: r.loginCount || 0,
    lastLogin: r.lastLogin || null,
    deviceType: r.deviceType || "",
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    watchedVideoCount: 0
  };
}
var LEGACY_IDS = ["null", "undefined", "dev_null", "none", ""];
function cleanId(v) {
  var s = String(v || "").trim();
  return LEGACY_IDS.indexOf(s) !== -1 ? "" : s;
}
export async function GET(request) {
  try {
    var searchParams = new URL(request.url).searchParams;
    var candidates = [];
    try {
      var rawIds = JSON.parse(searchParams.get("deviceIds") || "[]");
      if (Array.isArray(rawIds)) {
        for (var i = 0; i < rawIds.length; i++) {
          var v = cleanId(typeof rawIds[i] === "string" ? rawIds[i] : "");
          if (v && candidates.indexOf(v) === -1) candidates.push(v);
        }
      }
    } catch (e) {
    }
    var deviceIdParam = cleanId(searchParams.get("deviceId") || "");
    if (deviceIdParam && candidates.indexOf(deviceIdParam) === -1) candidates.unshift(deviceIdParam);
    if (!candidates.length) {
      return NextResponse.json({ students: [], remembered: false }, { headers: noStore });
    }
    var ph = candidates.map(function() {
      return "?";
    }).join(",");
    var sql = "SELECT * FROM Student WHERE status IN (?, ?, ?) AND (deviceId IN (" + ph + ") OR deviceFp IN (" + ph + ") OR creationDeviceId IN (" + ph + ") OR creationDeviceFp IN (" + ph + ")) LIMIT 10";
    var args = ["approved", "paid", "active"];
    args = args.concat(candidates, candidates, candidates, candidates);
    var rows = [];
    try {
      var allArgs = [sql].concat(args);
      rows = await db.$queryRawUnsafe.apply(db, allArgs) || [];
    } catch (qErr) {
      console.error("remember query error:", qErr && qErr.message || qErr);
      return NextResponse.json({ students: [], remembered: false }, { headers: noStore });
    }
    if (!rows.length) {
      return NextResponse.json({ students: [], remembered: false }, { headers: noStore });
    }
    var scored = rows.map(function(r) {
      var score = 0;
      if (cleanId(r.deviceId) && candidates.indexOf(String(r.deviceId)) !== -1) score += 4;
      if (cleanId(r.deviceFp) && candidates.indexOf(String(r.deviceFp)) !== -1) score += 3;
      if (cleanId(r.creationDeviceId) && candidates.indexOf(String(r.creationDeviceId)) !== -1) score += 2;
      if (cleanId(r.creationDeviceFp) && candidates.indexOf(String(r.creationDeviceFp)) !== -1) score += 2;
      return { row: r, score };
    }).filter(function(x) {
      return x.score > 0;
    });
    if (!scored.length) {
      return NextResponse.json({ students: [], remembered: false }, { headers: noStore });
    }
    var ordered = scored.map(function(x) {
      return x.row;
    });
    var student = ordered[0];
    var currentUuid = deviceIdParam && deviceIdParam.indexOf("dev_") === 0 ? deviceIdParam : "";
    var currentFp = "";
    for (var fi = 0; fi < candidates.length; fi++) {
      if (String(candidates[fi]).indexOf("dv3_") === 0) {
        currentFp = String(candidates[fi]);
        break;
      }
    }
    var upd = {};
    if (currentUuid && String(student.deviceId || "") !== currentUuid) {
      upd.deviceId = currentUuid;
      upd.creationDeviceId = currentUuid;
    }
    if (currentFp && String(student.deviceFp || "") !== currentFp) {
      upd.deviceFp = currentFp;
      upd.creationDeviceFp = currentFp;
    }
    if (Object.keys(upd).length) {
      try {
        await db.student.update({ where: { id: String(student.id) }, data: upd });
        if (upd.deviceId) student.deviceId = upd.deviceId;
        if (upd.deviceFp) student.deviceFp = upd.deviceFp;
      } catch (uErr) {
      }
    }
    return NextResponse.json(
      {
        students: ordered.map(function(r) {
          return safeRememberOut(r);
        }),
        total: ordered.length,
        remembered: true,
        multiple: ordered.length > 1
      },
      { headers: noStore }
    );
  } catch (error) {
    console.error("Student remember error:", error);
    return NextResponse.json({ students: [], remembered: false }, { headers: noStore });
  }
}
