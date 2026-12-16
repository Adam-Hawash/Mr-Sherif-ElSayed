import { NextResponse } from "next/server";
import { db, safeWrite } from "@/lib/db";
import { isAdmin } from "@/lib/video-guard-server";
import { autoCleanExam } from "@/lib/stored-questions-clean";
var _examColsReady = null;
async function ensureExamFeatureColumns() {
  if (!_examColsReady) {
    _examColsReady = (async function() {
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN showResult INTEGER DEFAULT 0");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN timeLimitMin INTEGER DEFAULT 0");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN scheduledAt DATETIME");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN targetStudentIds TEXT DEFAULT ''");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN targetGroupIds TEXT DEFAULT ''");
      } catch (e) {
      }
      try {
        await db.$executeRawUnsafe("ALTER TABLE Exam ADD COLUMN endsAt DATETIME");
      } catch (e) {
      }
    })();
  }
  await _examColsReady;
}
export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const exam = await db.exam.findUnique({ where: { id } });
    if (!exam) {
      return NextResponse.json({ error: "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    try {
      var endsMs115 = exam.endsAt ? new Date(exam.endsAt).getTime() : 0;
      if (endsMs115 && Date.now() >= endsMs115) {
        var adminOk115 = false;
        try {
          var adminId115 = new URL(_request.url).searchParams.get("adminId") || "";
          if (adminId115) adminOk115 = await isAdmin(adminId115);
        } catch (e) {
        }
        if (!adminOk115) {
          return NextResponse.json({ error: "\u0645\u062F\u0629 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u062E\u0644\u0635\u062A", ended: true }, { status: 410 });
        }
      }
    } catch (e115) {
    }
    var exCleanN5 = autoCleanExam(String(id), exam);
    return NextResponse.json({ exam: exCleanN5 });
  } catch (error) {
    console.error("\u0641\u0634\u0644 \u062C\u0644\u0628 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646:", error);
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
    await ensureExamFeatureColumns();
    const existing = await db.exam.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    const data = {};
    if (body.title !== void 0) {
      var tiN = String(body.title == null ? "" : body.title).trim();
      if (!tiN) return NextResponse.json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0645\u0637\u0644\u0648\u0628 \u2014 \u0627\u0643\u062A\u0628 \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062C\u062F\u064A\u062F" }, { status: 400 });
      if (tiN.length > 200) tiN = tiN.slice(0, 200);
      data.title = tiN;
    }
    if (body.showResult !== void 0) {
      data.showResult = body.showResult === true || body.showResult === "true" || body.showResult === 1;
    }
    if (body.timeLimitMin !== void 0) {
      var tl = parseInt(String(body.timeLimitMin === null || body.timeLimitMin === "" ? "0" : body.timeLimitMin), 10);
      if (isNaN(tl) || tl < 0) tl = 0;
      data.timeLimitMin = tl;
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
    if (body.endsAt !== void 0) {
      if (body.endsAt === null || body.endsAt === "") {
        data.endsAt = null;
      } else {
        try {
          var ed115 = new Date(String(body.endsAt));
          if (isNaN(ed115.getTime())) throw new Error("bad date");
          data.endsAt = ed115;
        } catch (e) {
          return NextResponse.json({ error: "\u0635\u064A\u063A\u0629 \u0648\u0642\u062A \u0627\u0644\u0646\u0647\u0627\u064A\u0629 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629" }, { status: 400 });
        }
      }
    }
    if (body.targetStudentIds !== void 0) {
      var arr = [];
      if (Array.isArray(body.targetStudentIds)) arr = body.targetStudentIds;
      else {
        try {
          var pp = JSON.parse(String(body.targetStudentIds));
          if (Array.isArray(pp)) arr = pp;
        } catch (e) {
        }
      }
      var cleanIds = arr.map(function(x) {
        return String(x == null ? "" : x).trim();
      }).filter(Boolean);
      cleanIds = cleanIds.filter(function(x, i) {
        return cleanIds.indexOf(x) === i;
      });
      data.targetStudentIds = JSON.stringify(cleanIds);
    }
    if (body.targetGroupIds !== void 0) {
      var garr = [];
      if (Array.isArray(body.targetGroupIds)) garr = body.targetGroupIds;
      else {
        try {
          var gp = JSON.parse(String(body.targetGroupIds));
          if (Array.isArray(gp)) garr = gp;
        } catch (e) {
        }
      }
      var cleanGids = garr.map(function(x) {
        return String(x == null ? "" : x).trim();
      }).filter(Boolean);
      cleanGids = cleanGids.filter(function(x, i) {
        return cleanGids.indexOf(x) === i;
      });
      data.targetGroupIds = JSON.stringify(cleanGids);
    }
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "\u0644\u0627 \u062A\u0648\u062C\u062F \u062D\u0642\u0648\u0644 \u0644\u0644\u062A\u0639\u062F\u064A\u0644" }, { status: 400 });
    }
    const exam = await safeWrite(function() {
      return db.exam.update({ where: { id }, data });
    });
    return NextResponse.json({ message: "\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646", exam });
  } catch (error) {
    console.error("PATCH exam error:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { title, content, grade, questions, models, modelMode, fixedModel } = body;
    if (!await isAdmin(body && body.adminId)) {
      return NextResponse.json({ error: "\u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D" }, { status: 401 });
    }
    const existing = await db.exam.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    const exam = await db.exam.update({
      where: { id },
      data: {
        ...title && { title },
        ...content && { content },
        ...grade && { grade },
        ...questions !== void 0 && { questions: typeof questions === "string" ? questions : JSON.stringify(questions) },
        // نماذج الامتحان العشوائية (اختياري)
        ...models !== void 0 && { models: typeof models === "string" ? models : JSON.stringify(models) },
        // طريقة التوزيع (2026-و): عشوائي أو نموذج واحد ثابت للكل
        ...modelMode !== void 0 && { modelMode: modelMode === "fixed" ? "fixed" : "random" },
        ...fixedModel !== void 0 && { fixedModel: modelMode === "fixed" ? String(fixedModel || "") : "" }
      }
    });
    return NextResponse.json({ message: "\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0628\u0646\u062C\u0627\u062D", exam });
  } catch (error) {
    console.error("\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0641\u0634\u0644:", error);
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
    const existing = await db.exam.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "\u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" }, { status: 404 });
    }
    try {
      await safeWrite(async function() {
        /* (و144) حذف بالتتابع — $transaction الدفعي كان بيرجّع نجاح بدون حذف فعلي مع libsql */
        await db.$executeRawUnsafe("DELETE FROM ExamResult WHERE examId = ?", id);
        await db.$executeRawUnsafe("DELETE FROM Exam WHERE id = ?", id);
      });
    } catch (txErr) {
      console.error("\u062D\u0630\u0641 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0627\u0644\u0645\u062A\u0633\u0644\u0633\u0644 \u0641\u0634\u0644 \u2014 \u0631\u062C\u0648\u0639 \u0644\u0644\u062D\u0630\u0641 \u0627\u0644\u0645\u062A\u062A\u0627\u0628\u0639:", txErr);
      try {
        await db.$executeRawUnsafe("DELETE FROM ExamResult WHERE examId = ?", id);
      } catch (e) {
        console.error("\u062D\u0630\u0641 \u0646\u062A\u0627\u064A\u062C \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0641\u0634\u0644:", e);
        try {
          await db.examResult.deleteMany({ where: { examId: id } });
        } catch (e2) {
        }
      }
      await db.exam.delete({ where: { id } });
    }
    return NextResponse.json({ message: "\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646 \u0628\u0646\u062C\u0627\u062D" });
  } catch (error) {
    console.error("\u062D\u0630\u0641 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646\u0641\u0634\u0644:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
