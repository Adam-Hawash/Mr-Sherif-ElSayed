import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
import { autoCleanHomework } from "@/lib/stored-questions-clean";
var _hwColsReady = null;
async function ensureHomeworkFeatureColumns() {
  if (!_hwColsReady) {
    _hwColsReady = (async function() {
      try {
        await db.$executeRawUnsafe("ALTER TABLE Homework ADD COLUMN scheduledAt DATETIME");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Homework ADD COLUMN targetStudentIds TEXT DEFAULT ''");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Homework ADD COLUMN targetGroupIds TEXT DEFAULT ''");
      } catch (e) {
      }
    })();
  }
  await _hwColsReady;
}
export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const homework = await db.homework.findUnique({ where: { id } });
    if (!homework) {
      return NextResponse.json({ error: "\u0627\u0644\u0648\u0627\u062C\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    var hwCleanN5 = autoCleanHomework(String(id), homework);
    return NextResponse.json({ homework: hwCleanN5 });
  } catch (error) {
    console.error("\u0641\u0634\u0644 \u062C\u0644\u0628 \u0627\u0644\u0648\u0627\u062C\u0628:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    if (!await isAdmin(body && body.adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D" }, { status: 401 });
    }
    await ensureHomeworkFeatureColumns();
    const existing = await db.homework.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "\u0627\u0644\u0648\u0627\u062C\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    if (body.scheduledAt === void 0 && body.targetStudentIds === void 0 && body.targetGroupIds === void 0 && body.grade === void 0 && body.title === void 0) {
      return NextResponse.json({ error: "\u0644\u0627 \u062A\u0648\u062C\u062F \u062D\u0642\u0648\u0644 \u0644\u0644\u062A\u0639\u062F\u064A\u0644" }, { status: 400 });
    }
    var data = {};
    if (body.grade !== void 0) {
      var grN = String(body.grade == null ? "" : body.grade).trim();
      if (!grN) return NextResponse.json({ error: "\u0627\u0644\u0635\u0641 \u0645\u0637\u0644\u0648\u0628 \u2014 \u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0635\u0641 \u0627\u0644\u062C\u062F\u064A\u062F" }, { status: 400 });
      if (grN.length > 120) grN = grN.slice(0, 120);
      data.grade = grN;
    }
    if (body.title !== void 0) {
      var tiN = String(body.title == null ? "" : body.title).trim();
      if (!tiN) return NextResponse.json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0645\u0637\u0644\u0648\u0628 \u2014 \u0627\u0643\u062A\u0628 \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062C\u062F\u064A\u062F" }, { status: 400 });
      if (tiN.length > 200) tiN = tiN.slice(0, 200);
      data.title = tiN;
    }
    if (body.targetStudentIds !== void 0) {
      var tArr = [];
      if (Array.isArray(body.targetStudentIds)) tArr = body.targetStudentIds;
      else {
        try {
          var tp = JSON.parse(String(body.targetStudentIds));
          if (Array.isArray(tp)) tArr = tp;
        } catch (e) {
        }
      }
      var tClean = tArr.map(function(x) {
        return String(x == null ? "" : x).trim();
      }).filter(Boolean);
      tClean = tClean.filter(function(x, i) {
        return tClean.indexOf(x) === i;
      });
      data.targetStudentIds = JSON.stringify(tClean);
    }
    if (body.targetGroupIds !== void 0) {
      var gArr = [];
      if (Array.isArray(body.targetGroupIds)) gArr = body.targetGroupIds;
      else {
        try {
          var gp = JSON.parse(String(body.targetGroupIds));
          if (Array.isArray(gp)) gArr = gp;
        } catch (e) {
        }
      }
      var gClean = gArr.map(function(x) {
        return String(x == null ? "" : x).trim();
      }).filter(Boolean);
      gClean = gClean.filter(function(x, i) {
        return gClean.indexOf(x) === i;
      });
      data.targetGroupIds = JSON.stringify(gClean);
    }
    if (body.scheduledAt !== void 0) {
      if (body.scheduledAt === null || body.scheduledAt === "") {
        data.scheduledAt = null;
      } else {
        try {
          var sd = new Date(String(body.scheduledAt));
          if (isNaN(sd.getTime())) throw new Error("bad date");
          data.scheduledAt = sd;
        } catch (e) {
          return NextResponse.json({ error: "\u0635\u064A\u063A\u0629 \u0627\u0644\u0645\u0648\u0639\u062F \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629" }, { status: 400 });
        }
      }
    }
    const homework = await safeWrite(function() {
      return db.homework.update({ where: { id }, data });
    });
    return NextResponse.json({ message: "\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0648\u0627\u062C\u0628", homework });
  } catch (error) {
    console.error("PATCH homework error:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { title, content, grade, questions } = body;
    if (!await isAdmin(body && body.adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D" }, { status: 401 });
    }
    const existing = await db.homework.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "\u0627\u0644\u0648\u0627\u062C\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    const homework = await db.homework.update({
      where: { id },
      data: {
        ...title && { title },
        ...content && { content },
        ...grade && { grade },
        ...questions !== void 0 && { questions: typeof questions === "string" ? questions : JSON.stringify(questions) }
      }
    });
    return NextResponse.json({ message: "\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0648\u0627\u062C\u0628 \u0628\u0646\u062C\u0627\u062D", homework });
  } catch (error) {
    console.error("\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0648\u0627\u062C\u0628\u0641\u0634\u0644:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
export async function DELETE(_request, { params }) {
  try {
    const { id } = await params;
    const adminOk22 = await isAdmin(new URL(_request.url).searchParams.get("adminId"));
    if (!adminOk22) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D" }, { status: 403 });
    }
    const existing = await db.homework.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "\u0627\u0644\u0648\u0627\u062C\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    try {
      await safeWrite(async function() {
        /* (و144) حذف بالتتابع — $transaction الدفعي كان بيرجّع نجاح بدون حذف فعلي مع libsql */
        await db.$executeRawUnsafe("DELETE FROM HomeworkResult WHERE homeworkId = ?", id);
        await db.$executeRawUnsafe("DELETE FROM Homework WHERE id = ?", id);
      });
    } catch (txErr) {
      console.error("\u062D\u0630\u0641 \u0627\u0644\u0648\u0627\u062C\u0628 \u0627\u0644\u0645\u062A\u0633\u0644\u0633\u0644 \u0641\u0634\u0644 \u2014 \u0631\u062C\u0648\u0639 \u0644\u0644\u062D\u0630\u0641 \u0627\u0644\u0645\u062A\u062A\u0627\u0628\u0639:", txErr);
      try {
        await db.$executeRawUnsafe("DELETE FROM HomeworkResult WHERE homeworkId = ?", id);
      } catch (e) {
        console.error("\u062D\u0630\u0641 \u062A\u0633\u0644\u064A\u0645\u0627\u062A \u0627\u0644\u0648\u0627\u062C\u0628 \u0641\u0634\u0644:", e);
        try {
          await db.homeworkResult.deleteMany({ where: { homeworkId: id } });
        } catch (e2) {
        }
      }
      await db.homework.delete({ where: { id } });
    }
    return NextResponse.json({ message: "\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0648\u0627\u062C\u0628 \u0628\u0646\u062C\u0627\u062D" });
  } catch (error) {
    console.error("\u062D\u0630\u0641 \u0627\u0644\u0648\u0627\u062C\u0628\u0641\u0634\u0644:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
