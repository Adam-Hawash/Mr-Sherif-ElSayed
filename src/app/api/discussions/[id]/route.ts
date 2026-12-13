import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const discussion = await db.discussion.findUnique({ where: { id } });
    if (!discussion) {
      return NextResponse.json({ error: "\u0627\u0644\u0645\u0646\u0627\u0642\u0634\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629" }, { status: 404 });
    }
    return NextResponse.json({ discussion });
  } catch (error) {
    console.error("\u0641\u0634\u0644 \u062C\u0644\u0628 \u0627\u0644\u0645\u0646\u0627\u0642\u0634\u0629:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { studentName, grade, content } = body;
    const existing = await db.discussion.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "\u0627\u0644\u0645\u0646\u0627\u0642\u0634\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629" }, { status: 404 });
    }
    const discussion = await db.discussion.update({
      where: { id },
      data: {
        ...studentName && { studentName },
        ...grade && { grade },
        ...content && { content }
      }
    });
    return NextResponse.json({ message: "\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0645\u0646\u0627\u0642\u0634\u0629 \u0628\u0646\u062C\u0627\u062D", discussion });
  } catch (error) {
    console.error("\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0645\u0646\u0627\u0642\u0634\u0629\u0641\u0634\u0644:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
export async function DELETE(_request, { params }) {
  try {
    const { id } = await params;
    const existing = await db.discussion.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "\u0627\u0644\u0645\u0646\u0627\u0642\u0634\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629" }, { status: 404 });
    }
    await db.discussion.delete({ where: { id } });
    return NextResponse.json({ message: "\u062A\u0645 \u062D\u0630\u0641 \u0627\u0644\u0645\u0646\u0627\u0642\u0634\u0629 \u0628\u0646\u062C\u0627\u062D" });
  } catch (error) {
    console.error("\u062D\u0630\u0641 \u0627\u0644\u0645\u0646\u0627\u0642\u0634\u0629\u0641\u0634\u0644:", error);
    return NextResponse.json({ error: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631" }, { status: 500 });
  }
}
