// @ts-nocheck
import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { linkParentStudent, listParentStudents, normPhone, normName, normPwd } from "@/lib/parent-students";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
import { passwordMatches, storePassword, hashPassword } from "@/lib/student-auth";
import { encPw } from "@/lib/password-vault";
import { canonicalGrade } from "@/lib/grade-canonical";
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
function studentsOut(students) {
  return (students || []).map(function(s) {
    return { id: s.id, name: s.name, grade: s.grade, status: s.status, isPaidAccess: !!s.isPaidAccess };
  });
}
export async function POST(request) {
  try {
    /* التحصين v2: ربط/إنشاء حساب ابن — 10 طلبات/دقيقة لكل IP */
    var addBlocked = rateLimitRequest(request, {
      key: "parent-add:ip:" + clientIp(request),
      limit: 10,
      message: "طلبات كتيرة أوي — استنى دقيقة وجرّب تاني"
    });
    if (addBlocked) return addBlocked;
    var body = await request.json().catch(function() {
      return {};
    });
    var parentId = String(body.parentId || "");
    var mode = String(body.mode || "link");
    if (!parentId) return NextResponse.json({ error: "\u0637\u0644\u0628 \u0646\u0627\u0642\u0635" }, { status: 400 });
    try {
      await ensureParentTable();
    } catch (eDdl) {
    }
    var parent = null;
    try {
      parent = await db.parent.findUnique({ where: { id: parentId } });
    } catch (pErr) {
    }
    if (!parent) return NextResponse.json({ error: "\u062C\u0644\u0633\u0629 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0645\u0646\u062A\u0647\u064A\u0629 \u2014 \u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A" }, { status: 401 });
    var currentCount = 1;
    try {
      var curList = await listParentStudents(parent);
      currentCount = Math.max(1, (curList || []).length);
    } catch (eCnt) {
    }
    if (currentCount >= 6) {
      return NextResponse.json({ error: "\u0648\u0635\u0644\u062A \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u2014 \u0627\u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0648\u0627\u062D\u062F \u0628\u064A\u0634\u064A\u0644 6 \u0637\u0644\u0627\u0628 \u0643\u062D\u062F \u0623\u0642\u0635\u0649" }, { status: 400 });
    }
    var parentPhoneNorm = normPhone(parent.phone);
    if (mode === "link") {
      var studentName = String(body.studentName || "").trim();
      var studentPhone = normPhone(body.studentPhone);
      var studentPassword = String(body.studentPassword || "");
      if (!studentPhone || !studentName || !studentPassword) {
        return NextResponse.json({ error: "\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0628\u0646\u0643 \u0648\u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0647 \u0648\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0628\u062A\u0627\u0639 \u0627\u0644\u0645\u0646\u0635\u0629" }, { status: 400 });
      }
      var student = null;
      try {
        student = await db.student.findFirst({ where: { phone: studentPhone } });
      } catch (e1) {
      }
      if (!student) {
        return NextResponse.json({ error: "\u0645\u0641\u064A\u0634 \u0637\u0627\u0644\u0628 \u0645\u0633\u062C\u0644 \u0628\u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629 \u2014 \u0644\u0648 \u0627\u0628\u0646\u0643 \u0644\u0633\u0647 \u0645\u0639\u0646\u062F\u0648\u0634 \u062D\u0633\u0627\u0628 \u0627\u0639\u0645\u0644\u0647 \u0645\u0646 \xAB\u062D\u0633\u0627\u0628 \u062C\u062F\u064A\u062F\xBB" }, { status: 404 });
      }
      var storedName = normName(student.name);
      var typedName = normName(studentName);
      var nameOk = storedName === typedName || typedName.length >= 4 && storedName.indexOf(typedName) !== -1;
      if (!nameOk) {
        return NextResponse.json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0645\u0634 \u0645\u0637\u0627\u0628\u0642 \u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628 \u0627\u0644\u0645\u0633\u062C\u0644 \u0628\u0627\u0644\u0631\u0642\u0645 \u062F\u0647" }, { status: 400 });
      }
      if (!passwordMatches(student.password, studentPassword)) {
        return NextResponse.json({ error: "\u0628\u0627\u0633\u0648\u0631\u062F \u0627\u0644\u0637\u0627\u0644\u0628 \u063A\u0644\u0637 \u2014 \u0627\u0643\u062A\u0628 \u0646\u0641\u0633 \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0627\u0644\u0644\u064A \u0627\u0628\u0646\u0643 \u0628\u064A\u062F\u062E\u0644 \u0628\u064A\u0647 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629" }, { status: 400 });
      }
      var storedParentPhone = normPhone(String(student.parentPhone || ""));
      if (!storedParentPhone || storedParentPhone !== parentPhoneNorm) {
        return NextResponse.json({ error: "\u0627\u0644\u062D\u0633\u0627\u0628 \u062F\u0647 \u0645\u0634 \u0645\u0633\u062C\u0644 \u0639\u0644\u064A\u0647 \u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0643 \u0643\u0648\u0644\u064A \u0623\u0645\u0631 \u2014 \u0643\u0644\u0645\u0646\u064A \u0623\u0638\u0628\u0637\u0647 \u0627\u0644\u0623\u0648\u0644" }, { status: 400 });
      }
      await linkParentStudent(parent.id, student.id);
      var students = await listParentStudents(parent);
      return NextResponse.json({ ok: true, students: studentsOut(students), added: { id: student.id, name: student.name } });
    }
    if (mode === "create") {
      var newName = String(body.studentName || "").trim().slice(0, 80);
      var newPhone = normPhone(body.studentPhone);
      var newPwd = String(body.studentPassword || "");
      /* (و141) الصف بيتوحّد للاسم الموحد من أول لحظة إنشاء الحساب */
      var newGrade = canonicalGrade(String(body.grade || "").trim());
      if (!newName || !newPhone || !newPwd) {
        return NextResponse.json({ error: "\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0628\u0646\u0643 \u0648\u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0647 \u0648\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F" }, { status: 400 });
      }
      if (newPwd.length < 4) {
        return NextResponse.json({ error: "\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0642\u0635\u064A\u0631 \u2014 4 \u062D\u0631\u0648\u0641 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644" }, { status: 400 });
      }
      var dup = null;
      try {
        dup = await db.student.findFirst({ where: { phone: newPhone } });
      } catch (e2) {
      }
      if (dup) {
        return NextResponse.json({ error: "\u0627\u0644\u0631\u0642\u0645 \u062F\u0647 \u0645\u0633\u062C\u0644 \u0628\u0647 \u062D\u0633\u0627\u0628 \u0637\u0627\u0644\u0628 \u0628\u0627\u0644\u0641\u0639\u0644 \u2014 \u0627\u0633\u062A\u062E\u062F\u0645 \xAB\u0631\u0628\u0637 \u062D\u0633\u0627\u0628 \u0645\u0648\u062C\u0648\u062F\xBB" }, { status: 409 });
      }
      var pid = "st_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
      /* (و156 خزنة كلمات السر) حاش bcrypt + نسخة AES — مفيش نص صريح في القاعدة */
      var newPwdEnc = await encPw(storePassword(newPwd));
      await safeWrite(function() {
        return db.$executeRawUnsafe(
          "INSERT INTO Student (id, name, phone, password, passwordEnc, grade, status, parentName, parentPhone, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          pid,
          newName,
          newPhone,
          hashPassword(newPwd),
          newPwdEnc,
          newGrade || "",
          String(parent.name || ""),
          parentPhoneNorm
        );
      });
      await linkParentStudent(parent.id, pid);
      var students2 = await listParentStudents(parent);
      return NextResponse.json({ ok: true, students: studentsOut(students2), added: { id: pid, name: newName }, created: true });
    }
    return NextResponse.json({ error: "\u0646\u0648\u0639 \u0627\u0644\u0637\u0644\u0628 \u0645\u0634 \u0645\u0639\u0631\u0648\u0641" }, { status: 400 });
  } catch (err) {
    console.error("Parent add-student error:", err);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0645\u0624\u0642\u062A \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" }, { status: 500 });
  }
}
