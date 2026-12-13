// @ts-nocheck
import { NextResponse } from "next/server";
import { gradeImageAnswer } from "@/lib/ai-image-grader";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request) {
  try {
    var body = await request.json();
    var result = await gradeImageAnswer({
      mediaId: body.mediaId,
      question: body.question || "",
      modelAnswer: body.modelAnswer || "",
      acceptedAnswers: Array.isArray(body.acceptedAnswers) ? body.acceptedAnswers : [],
      maxPoints: typeof body.maxPoints === "number" ? body.maxPoints : 5
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("[AI Grade Image] Error:", error);
    return NextResponse.json({
      extractedAnswer: "",
      isCorrect: false,
      feedback: "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062A\u0635\u062D\u064A\u062D",
      awardedPoints: 0,
      maxPoints: 5,
      error: error.message || "Server error"
    }, { status: 200 });
  }
}
