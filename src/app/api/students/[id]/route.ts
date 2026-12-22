import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cascadeDeleteStudent } from "@/lib/student-cascade";
import { verifyAdminRequest } from "@/lib/admin-session";
import { storePassword, hashPassword } from "@/lib/student-auth";
import { adminPasswordOut, encPw } from "@/lib/password-vault";
import { canonicalGrade } from "@/lib/grade-canonical";
async function guardAdmin() {
  var adminId = await verifyAdminRequest();
  return !!adminId;
}
function safeStudentOutPublic(s) {
  if (!s) return s;
  return {
    id: s.id,
    name: s.name,
    phone: s.phone,
    grade: s.grade,
    status: s.status,
    parentName: s.parentName || "",
    parentPhone: s.parentPhone || "",
    isPaidAccess: !!s.isPaidAccess,
    loginCount: s.loginCount || 0,
    lastLogin: s.lastLogin || null,
    deviceType: s.deviceType || "",
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    _count: s._count
  };
}
export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const isAdminReq = !!await verifyAdminRequest();
    const student = await db.student.findUnique({
      where: { id },
      include: isAdminReq ? {
        _count: { select: { activities: true } },
        activities: {
          where: { action: "watched_video" },
          select: { details: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 50
        }
      } : { _count: { select: { activities: true } } }
    });
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    if (!isAdminReq) {
      return NextResponse.json({ student: safeStudentOutPublic(student) });
    }
    /* (و156 خزنة كلمات السر) تفاصيل الطالب في اللوحة — كلمة السر بتتعرض مفكوكة
       سيرفريًا بعد تأكيد جلسة الأدمن، والعمود المشفّر مش بيطلع في الرد */
    var pwOutDetail = await adminPasswordOut(student);
    var studentDetail = { ...student, password: pwOutDetail.password, passwordIsHashed: pwOutDetail.passwordIsHashed };
    delete studentDetail.passwordEnc;
    return NextResponse.json({ student: studentDetail });
  } catch (error) {
    console.error("Student detail error:", error);
    return NextResponse.json({ error: "Failed to fetch student" }, { status: 500 });
  }
}
export async function PUT(request, { params }) {
  try {
    if (!await guardAdmin()) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0627\u0644\u0623\u062F\u0645\u0646 \u0645\u0637\u0644\u0648\u0628" }, { status: 401 });
    }
    const { id } = await params;
    const body = await request.json();
    const { name, phone, grade, status, isPaidAccess } = body;
    const existing = await db.student.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    const updateData = {};
    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;
    /* (و149 التحصين) المستر يقدر يظبط كلمة سر الطالب من لوحة التحكم —
       (و156 خزنة كلمات السر) بتتخزن حاش bcrypt للمقارنة + نسخة AES
       للعرض في اللوحة زي ما كتبها بالظبط — مفيش نص صريح في القاعدة */
    if (typeof body.password === "string" && body.password.trim()) {
      updateData.password = hashPassword(body.password);
      updateData.passwordEnc = await encPw(storePassword(body.password));
    }
    /* (و141) تعديل الصف من الأدمن بيتوحّد للاسم الموحد برضه */
    if (grade) updateData.grade = canonicalGrade(String(grade).trim());
    if (status) updateData.status = status;
    if (typeof isPaidAccess === "boolean") updateData.isPaidAccess = isPaidAccess;
    if (typeof body.allowAllDevices === "boolean") updateData.allowAllDevices = body.allowAllDevices;
    if (body.resetDevice === true) {
      updateData.deviceId = "";
      updateData.deviceFp = "";
      updateData.deviceTraits = "";
      updateData.creationDeviceId = "";
      updateData.creationDeviceFp = "";
    }
    if (typeof body.bindDevice === "string" && body.bindDevice) {
      updateData.deviceId = body.bindDevice;
      updateData.creationDeviceId = body.bindDevice;
      if (typeof body.bindDeviceFp === "string" && body.bindDeviceFp) {
        updateData.deviceFp = body.bindDeviceFp;
        updateData.creationDeviceFp = body.bindDeviceFp;
      }
      if (typeof body.bindDeviceTraits === "string" && body.bindDeviceTraits.length <= 4e3) {
        updateData.deviceTraits = body.bindDeviceTraits;
      }
      if (typeof body.bindDeviceType === "string" && ["mobile", "tablet", "computer"].indexOf(body.bindDeviceType) !== -1) {
        updateData.deviceType = body.bindDeviceType;
      }
      if (existing.allowAllDevices === true) updateData.allowAllDevices = false;
    }
    const student = await db.student.update({
      where: { id },
      data: updateData
    });
    if (status && status !== existing.status) {
      await db.studentActivity.create({
        data: { studentId: id, action: "status_changed_to_" + status, details: "Status changed from " + existing.status + " to " + status }
      });
    }
    if (updateData.creationDeviceId && updateData.creationDeviceId !== existing.creationDeviceId) {
      try {
        await db.studentActivity.create({
          data: { studentId: id, action: "device_manual_bind", details: "\u0627\u0644\u0645\u0633\u062A\u0631 \u0631\u0628\u0637 \u0627\u0644\u062D\u0633\u0627\u0628 \u064A\u062F\u0648\u064A\u064B\u0627 \u0628\u062C\u0647\u0627\u0632 \u062C\u062F\u064A\u062F \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645 \u2014 \u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u0628\u0642\u0649 \u062C\u0647\u0627\u0632 \u0627\u0644\u062D\u0633\u0627\u0628" }
        });
      } catch (e) {
      }
    } else if (body.resetDevice === true) {
      try {
        await db.studentActivity.create({
          data: { studentId: id, action: "device_unlinked", details: "\u0627\u0644\u0645\u0633\u062A\u0631 \u0641\u0643 \u0631\u0628\u0637 \u0627\u0644\u062C\u0647\u0627\u0632 \u2014 \u0623\u0648\u0644 \u062C\u0647\u0627\u0632 \u064A\u0633\u062C\u0644 \u062F\u062E\u0648\u0644 \u0628\u0639\u062F \u0643\u062F\u0647 \u0647\u064A\u0628\u0642\u0649 \u0647\u0648 \u062C\u0647\u0627\u0632 \u0627\u0644\u062D\u0633\u0627\u0628" }
        });
      } catch (e) {
      }
    }
    return NextResponse.json({ message: "Student updated", student });
  } catch (error) {
    console.error("Student update error:", error);
    return NextResponse.json({ error: "Failed to update student" }, { status: 500 });
  }
}
export async function DELETE(_request, { params }) {
  try {
    if (!await guardAdmin()) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u2014 \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644 \u0627\u0644\u0623\u062F\u0645\u0646 \u0645\u0637\u0644\u0648\u0628" }, { status: 401 });
    }
    const { id } = await params;
    const existing = await db.student.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    const cleaned = await cascadeDeleteStudent(id);
    return NextResponse.json({ message: "Student deleted", cleaned });
  } catch (error) {
    console.error("Student delete error:", error);
    return NextResponse.json({ error: "Failed to delete student" }, { status: 500 });
  }
}
