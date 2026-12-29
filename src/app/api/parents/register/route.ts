import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { ensureParentStudentTable, linkParentStudent } from "@/lib/parent-students";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
import { passwordMatches, storePassword } from "@/lib/student-auth";
import { encPw } from "@/lib/password-vault";
var parentDdlDone = null;
function ensureParentTable() {
  if (!parentDdlDone) {
    parentDdlDone = (async function() {
      try {
        await db.$executeRawUnsafe("CREATE TABLE IF NOT EXISTS Parent (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL UNIQUE, password TEXT NOT NULL DEFAULT '', studentId TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
        try {
          await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS idx_parent_student ON Parent(studentId)");
        } catch (e) {
        }
      } catch (e) {
        parentDdlDone = null;
      }
    })();
  }
  return parentDdlDone;
}
export async function POST(request) {
  try {
    /* التحصين v2: إنشاء حساب ولي أمر — 10 طلبات/دقيقة لكل IP */
    var regBlocked = rateLimitRequest(request, {
      key: "parent-reg:ip:" + clientIp(request),
      limit: 10,
      message: "طلبات كتيرة أوي — استنى دقيقة وجرّب تاني"
    });
    if (regBlocked) return regBlocked;
    var body = null;
    try {
      body = await request.json();
    } catch (e) {
      body = null;
    }
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "\u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629 \u2014 \u0627\u0643\u062A\u0628 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0643\u0644\u0647\u0627 \u0648\u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A" }, { status: 400 });
    }
    var studentName = String(body.studentName || "").trim();
    var studentPhone = String(body.studentPhone || "").trim();
    var studentPassword = String(body.studentPassword || "");
    var parentPhone = String(body.parentPhone || "").trim();
    var parentPassword = String(body.parentPassword || "");
    var parentPassword2 = String(body.parentPassword2 || "");
    var normPhone = function(v) {
      var t = String(v || "");
      t = t.replace(/[٠-٩]/g, function(d) {
        return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d));
      });
      t = t.replace(/[۰-۹]/g, function(d) {
        return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d));
      });
      var digits = t.replace(/[^0-9]/g, "");
      if (digits.length === 12 && digits.indexOf("20") === 0) digits = "0" + digits.slice(2);
      else if (digits.length > 11) digits = digits.slice(digits.length - 11);
      else if (digits.length === 10 && digits.indexOf("1") === 0) digits = "0" + digits;
      return digits;
    };
    var foldArabic = function(t) {
      return t.replace(/[أإآ]/g, "\u0627").replace(/ى/g, "\u064A").replace(/ة/g, "\u0647").replace(/ؤ/g, "\u0648").replace(/ئ/g, "\u064A");
    };
    var normPwd = function(v) {
      var t = String(v || "");
      t = t.replace(/[٠-٩]/g, function(d) {
        return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d));
      });
      t = t.replace(/[۰-۹]/g, function(d) {
        return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d));
      });
      return foldArabic(t.replace(/\s+/g, "")).trim().toLowerCase();
    };
    var normName = function(v) {
      return foldArabic(String(v || "").replace(/\s+/g, " ").trim().toLowerCase());
    };
    if (!studentName) {
      return NextResponse.json({ error: "\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0628\u0646\u0643 \u0632\u064A \u0645\u0627 \u0647\u0648 \u0645\u062A\u0633\u062C\u0644 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629" }, { status: 400 });
    }
    if (!studentPhone || !parentPhone) {
      return NextResponse.json({ error: "\u0644\u0627\u0632\u0645 \u062A\u0643\u062A\u0628 \u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646 \u0627\u0628\u0646\u0643 \u0648\u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0643 \u0627\u0644\u0634\u062E\u0635\u064A" }, { status: 400 });
    }
    if (!parentPassword || parentPassword.length < 4) {
      return NextResponse.json({ error: "\u0628\u0627\u0633\u0648\u0631\u062F\u0643 \u0627\u0644\u0634\u062E\u0635\u064A \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 4 \u0623\u062D\u0631\u0641 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644" }, { status: 400 });
    }
    if (parentPassword2 && normPwd(parentPassword) !== normPwd(parentPassword2)) {
      return NextResponse.json({ error: "\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0645\u0634 \u0645\u0637\u0627\u0628\u0642 \u2014 \u0627\u0643\u062A\u0628 \u0646\u0641\u0633 \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0645\u0631\u062A\u064A\u0646" }, { status: 400 });
    }
    var parentPhoneNorm = normPhone(parentPhone);
    var studentPhoneNorm = normPhone(studentPhone);
    if (!studentPhoneNorm || !parentPhoneNorm) {
      return NextResponse.json({ error: "\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062A\u0644\u064A\u0641\u0648\u0646 \u0644\u0627\u0632\u0645 \u062A\u0643\u0648\u0646 \u0623\u0631\u0642\u0627\u0645 \u0635\u062D\u064A\u062D\u0629" }, { status: 400 });
    }
    try {
      await ensureParentTable();
    } catch (eDdl) {
    }
    var matchStudent = async function(name, phone, password) {
      var phoneNorm = normPhone(phone);
      if (!phoneNorm) return { err: "\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062A\u0644\u064A\u0641\u0648\u0646 \u0644\u0627\u0632\u0645 \u062A\u0643\u0648\u0646 \u0623\u0631\u0642\u0627\u0645 \u0635\u062D\u064A\u062D\u0629", field: "studentPhone" };
      var digits = String(phone || "").replace(/[^0-9]/g, "");
      var variants = [];
      var pushV = function(v) {
        if (v && variants.indexOf(v) === -1) variants.push(v);
      };
      pushV(phoneNorm);
      if (digits.length === 12 && digits.indexOf("20") === 0) pushV("0" + digits.slice(2));
      if (phoneNorm.length === 11 && phoneNorm.indexOf("0") === 0) pushV("20" + phoneNorm.slice(1));
      pushV(digits);
      var cands = [];
      var load = function() {
        return db.student.findMany({ where: { phone: { in: variants } } });
      };
      try {
        cands = await safeWrite(load);
      } catch (e1) {
        try {
          cands = await load();
        } catch (e2) {
          cands = [];
        }
      }
      if (!cands || !cands.length) return { err: "\u0645\u0641\u064A\u0634 \u0637\u0627\u0644\u0628 \u0645\u0633\u062C\u0644 \u0628\u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646\u0643 \u0643\u0627\u062A\u0628 \u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646 \u0627\u0628\u0646\u0643 \u0627\u0644\u0635\u062D (\u0646\u0641\u0633 \u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0644\u064A \u0627\u062A\u0633\u062C\u0644 \u0628\u064A\u0647)", field: "studentPhone" };
      var typed = normName(name);
      var nameHit = function(s) {
        var stored = normName(s.name);
        return stored === typed || typed.length >= 4 && stored.indexOf(typed) !== -1;
      };
      var nameHitButWrongPwd2 = false;
      var anyParentPhoneStored2 = false;
      for (var i = 0; i < cands.length; i++) {
        var c = cands[i];
        if (!nameHit(c)) continue;
        if (!password || !passwordMatches(c.password, password)) {
          nameHitButWrongPwd2 = true;
          continue;
        }
        var cPar = normPhone(String(c.parentPhone || ""));
        if (!cPar) continue;
        anyParentPhoneStored2 = true;
        if (cPar !== parentPhoneNorm) continue;
        return { student: c };
      }
      var anyName = false;
      for (var j = 0; j < cands.length; j++) {
        if (nameHit(cands[j])) {
          anyName = true;
          break;
        }
      }
      if (!anyName) return { err: "\u0627\u0644\u0627\u0633\u0645 \u0645\u0634 \u0645\u0637\u0627\u0628\u0642 \u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628 \u0627\u0644\u0645\u0633\u062C\u0644 \u0628\u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u2014 \u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0628\u0646\u0643 \u0632\u064A \u0645\u0627 \u0647\u0648 \u0645\u062A\u0633\u062C\u0644 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0627\u0644\u0638\u0628\u0637", field: "studentName" };
      if (nameHitButWrongPwd2) return { err: "\u0628\u0627\u0633\u0648\u0631\u062F \u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u0644\u0637 \u2014 \u0627\u0643\u062A\u0628 \u0646\u0641\u0633 \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0627\u0644\u0644\u064A \u0627\u0628\u0646\u0643 \u0628\u064A\u062F\u062E\u0644 \u0628\u064A\u0647 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 (\u0627\u062A\u0623\u0643\u062F \u0625\u0646\u0647 \u0647\u0648 \u0646\u0641\u0633\u0647 \u0627\u0644\u0644\u064A \u0627\u0628\u0646\u0643 \u0628\u064A\u062F\u062E\u0644 \u0628\u064A\u0647 \u062F\u0644\u0648\u0642\u062A\u064A)", field: "studentPassword" };
      if (!anyParentPhoneStored2) return { err: "\u062D\u0633\u0627\u0628 \u0627\u0628\u0646\u0643 \u0645\u0634 \u0645\u0633\u062C\u0644 \u0639\u0644\u064A\u0647 \u0631\u0642\u0645 \u0648\u0644\u064A \u0623\u0645\u0631 \u2014 \u0643\u0644\u0645\u0646\u064A \u0623\u0638\u0628\u0637\u0647 \u0627\u0644\u0623\u0648\u0644", field: "parentPhone" };
      return { err: "\u0631\u0642\u0645\u0643 \u0627\u0644\u0634\u062E\u0635\u064A \u0645\u0634 \u0647\u0648 \u0627\u0644\u0645\u0633\u062C\u0644 \u0639\u0644\u0649 \u062D\u0633\u0627\u0628 \u0627\u0628\u0646\u0643 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0644\u0627\u0632\u0645 \u0646\u0641\u0633 \u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0644\u064A \u0627\u062A\u0633\u062C\u0644 \u0628\u064A\u0647 \u0648\u0642\u062A \u0645\u0627 \u0627\u0628\u0646\u0643 \u0639\u0645\u0644 \u062D\u0633\u0627\u0628\u0647", field: "parentPhone" };
    };
    var extraStudents = [];
    if (Array.isArray(body.extraStudents)) {
      if (body.extraStudents.length > 5) {
        return NextResponse.json({ error: "\u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 6 \u0637\u0644\u0627\u0628 \u0641\u064A \u0627\u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0648\u0627\u062D\u062F" }, { status: 400 });
      }
      var extrasIn = body.extraStudents.slice(0, 5);
      var seenPhones = [studentPhoneNorm];
      for (var ex = 0; ex < extrasIn.length; ex++) {
        var exName = String((extrasIn[ex] || {}).studentName || "").trim();
        var exPhone = String((extrasIn[ex] || {}).studentPhone || "").trim();
        var exPwd = String((extrasIn[ex] || {}).studentPassword || "");
        var label = "\u0627\u0644\u0637\u0627\u0644\u0628 \u0631\u0642\u0645 " + (ex + 2);
        if (!exName || !exPhone || !exPwd) {
          return NextResponse.json({ error: label + ": \u0627\u0643\u062A\u0628 \u0627\u0633\u0645\u0647 \u0648\u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0647 \u0648\u0628\u0627\u0633\u0648\u0631\u062F\u0647 \u0643\u0627\u0645\u0644\u064A\u0646" }, { status: 400 });
        }
        var exNorm = normPhone(exPhone);
        if (seenPhones.indexOf(exNorm) !== -1) {
          return NextResponse.json({ error: label + ": \u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u0645\u0643\u062A\u0648\u0628 \u0642\u0628\u0644 \u0643\u062F\u0647 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0637\u0644\u0628 \u2014 \u0643\u0644 \u0627\u0628\u0646 \u0644\u0647 \u0631\u0642\u0645 \u0645\u062E\u062A\u0644\u0641" }, { status: 400 });
        }
        seenPhones.push(exNorm);
        var matched = await matchStudent(exName, exPhone, exPwd);
        if (matched.err) {
          return NextResponse.json({ error: label + ": " + matched.err }, { status: 400 });
        }
        extraStudents.push(matched.student);
      }
    }
    var digitsOnly = studentPhone.replace(/[^0-9]/g, "");
    var phoneVariants = [];
    var pushVariant = function(v) {
      if (v && phoneVariants.indexOf(v) === -1) phoneVariants.push(v);
    };
    pushVariant(studentPhoneNorm);
    if (digitsOnly.length === 12 && digitsOnly.indexOf("20") === 0) pushVariant("0" + digitsOnly.slice(2));
    if (studentPhoneNorm.length === 11 && studentPhoneNorm.indexOf("0") === 0) pushVariant("20" + studentPhoneNorm.slice(1));
    pushVariant(digitsOnly);
    var candidates = [];
    var loadCandidates = function() {
      return db.student.findMany({ where: { phone: { in: phoneVariants } } });
    };
    try {
      candidates = await safeWrite(loadCandidates);
    } catch (e1) {
      try {
        candidates = await loadCandidates();
      } catch (e2) {
        candidates = [];
      }
    }
    if (!candidates || !candidates.length) {
      return NextResponse.json(
        { error: "\u0645\u0641\u064A\u0634 \u0637\u0627\u0644\u0628 \u0645\u0633\u062C\u0644 \u0628\u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646\u0643 \u0643\u0627\u062A\u0628 \u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646 \u0627\u0628\u0646\u0643 \u0627\u0644\u0635\u062D (\u0646\u0641\u0633 \u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0644\u064A \u0627\u062A\u0633\u062C\u0644 \u0628\u064A\u0647)", field: "studentPhone" },
        { status: 404 }
      );
    }
    var typedName = normName(studentName);
    var nameMatch = function(s) {
      var storedName = normName(s.name);
      return storedName === typedName || typedName.length >= 4 && storedName.indexOf(typedName) !== -1;
    };
    var pwdMatch = function(s) {
      return !!studentPassword && passwordMatches(s.password, studentPassword);
    };
    var student = null;
    var nameHitButWrongPwd = false;
    var anyParentPhoneStored = false;
    for (var ci = 0; ci < candidates.length; ci++) {
      var cand = candidates[ci];
      if (!nameMatch(cand)) continue;
      if (!pwdMatch(cand)) {
        nameHitButWrongPwd = true;
        continue;
      }
      var candParentPhone = normPhone(String(cand.parentPhone || ""));
      if (!candParentPhone) {
        continue;
      }
      anyParentPhoneStored = true;
      if (candParentPhone !== parentPhoneNorm) {
        continue;
      }
      student = cand;
      break;
    }
    if (!student) {
      var anyNameMatch = false;
      for (var ai = 0; ai < candidates.length; ai++) {
        if (nameMatch(candidates[ai])) {
          anyNameMatch = true;
          break;
        }
      }
      if (!anyNameMatch) {
        return NextResponse.json(
          { error: "\u0627\u0644\u0627\u0633\u0645 \u0645\u0634 \u0645\u0637\u0627\u0628\u0642 \u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628 \u0627\u0644\u0645\u0633\u062C\u0644 \u0628\u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u2014 \u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0628\u0646\u0643 \u0632\u064A \u0645\u0627 \u0647\u0648 \u0645\u062A\u0633\u062C\u0644 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u0628\u0627\u0644\u0638\u0628\u0637", field: "studentName" },
          { status: 400 }
        );
      }
      if (nameHitButWrongPwd) {
        return NextResponse.json(
          { error: "\u0628\u0627\u0633\u0648\u0631\u062F \u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u0644\u0637 \u2014 \u0627\u0643\u062A\u0628 \u0646\u0641\u0633 \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0627\u0644\u0644\u064A \u0627\u0628\u0646\u0643 \u0628\u064A\u062F\u062E\u0644 \u0628\u064A\u0647 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 (\u0627\u062A\u0623\u0643\u062F \u0625\u0646\u0647 \u0647\u0648 \u0646\u0641\u0633\u0647 \u0627\u0644\u0644\u064A \u0627\u0628\u0646\u0643 \u0628\u064A\u062F\u062E\u0644 \u0628\u064A\u0647 \u062F\u0644\u0648\u0642\u062A\u064A)", field: "studentPassword" },
          { status: 400 }
        );
      }
      if (!anyParentPhoneStored) {
        return NextResponse.json(
          { error: "\u062D\u0633\u0627\u0628 \u0627\u0628\u0646\u0643 \u0645\u0634 \u0645\u0633\u062C\u0644 \u0639\u0644\u064A\u0647 \u0631\u0642\u0645 \u0648\u0644\u064A \u0623\u0645\u0631 \u2014 \u0643\u0644\u0645\u0646\u064A \u0623\u0638\u0628\u0637\u0647 \u0627\u0644\u0623\u0648\u0644", field: "parentPhone" },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: "\u0631\u0642\u0645\u0643 \u0627\u0644\u0634\u062E\u0635\u064A \u0645\u0634 \u0647\u0648 \u0627\u0644\u0645\u0633\u062C\u0644 \u0639\u0644\u0649 \u062D\u0633\u0627\u0628 \u0627\u0628\u0646\u0643 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0644\u0627\u0632\u0645 \u0646\u0641\u0633 \u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0644\u064A \u0627\u062A\u0633\u062C\u0644 \u0628\u064A\u0647 \u0648\u0642\u062A \u0645\u0627 \u0627\u0628\u0646\u0643 \u0639\u0645\u0644 \u062D\u0633\u0627\u0628\u0647", field: "parentPhone" },
        { status: 400 }
      );
    }
    var existing = null;
    try {
      existing = await db.parent.findFirst({ where: { phone: parentPhoneNorm } });
    } catch (ep) {
    }
    if (existing) {
      return NextResponse.json(
        { error: "\u0627\u0646\u062A \u0645\u0633\u062C\u0644 \u0642\u0628\u0644 \u0643\u062F\u0647 \u0643\u0648\u0644\u064A \u0623\u0645\u0631 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644\u0643 \u0639\u0627\u062F\u064A \u0628\u0631\u0642\u0645\u0643 \u0648\u0628\u0627\u0633\u0648\u0631\u062F\u0643" },
        { status: 409 }
      );
    }
    var asStudent = null;
    try {
      asStudent = await db.student.findFirst({ where: { phone: parentPhoneNorm } });
    } catch (es) {
    }
    if (asStudent) {
      return NextResponse.json(
        { error: "\u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u0645\u062A\u0633\u062C\u0644 \u0643\u0631\u0642\u0645 \u0637\u0627\u0644\u0628 \u2014 \u0644\u0627\u0632\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0643 \u0627\u0644\u0634\u062E\u0635\u064A \u064A\u0643\u0648\u0646 \u0645\u062E\u062A\u0644\u0641 \u0639\u0646 \u062A\u0644\u064A\u0641\u0648\u0646 \u0627\u0628\u0646\u0643" },
        { status: 409 }
      );
    }
    try {
      await db.$executeRawUnsafe("SELECT 1 FROM Parent LIMIT 1");
    } catch (eTbl) {
      try {
        parentDdlDone = null;
        await ensureParentTable();
      } catch (eDdl2) {
      }
    }
    var parentNameDefault = String(student.parentName || "").trim() || "\u0648\u0644\u064A \u0623\u0645\u0631 " + String(student.name || "").split(" ")[0];
    var created = null;
    try {
      var pwEncPar = await encPw(parentPassword);
      created = await safeWrite(function() {
        return db.parent.create({
          data: {
            name: parentNameDefault,
            phone: parentPhoneNorm,
            /* (و149 التحصين) تخزين صريح منسّق لكلمة سر ولي الأمر */
            password: storePassword(parentPassword),
            /* (و140) نسخة الخزنة — AES-256-GCM قابلة للعرض للأدمن بس */
            ...(pwEncPar ? { passwordEnc: pwEncPar } : {}),
            studentId: student.id
          }
        });
      });
    } catch (cErr) {
      console.error("Parent create error:", cErr);
      return NextResponse.json({ error: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0641\u064A \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u062D\u0633\u0627\u0628 \u2014 \u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" }, { status: 500 });
    }
    var linkedExtra = 0;
    try {
      await ensureParentStudentTable();
      for (var li = 0; li < extraStudents.length; li++) {
        try {
          await linkParentStudent(created.id, String(extraStudents[li].id));
          linkedExtra++;
        } catch (eLink) {
          console.error("Parent register extra link error (ignored):", eLink);
        }
      }
    } catch (eT) {
    }
    return NextResponse.json({
      success: true,
      parent: {
        id: created.id,
        name: created.name,
        phone: created.phone,
        studentId: created.studentId,
        student: { id: student.id, name: student.name, grade: student.grade, status: student.status, isPaidAccess: !!student.isPaidAccess }
      },
      linkedExtraStudents: linkedExtra
    });
  } catch (err) {
    console.error("Parent register error:", err);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" }, { status: 500 });
  }
}
