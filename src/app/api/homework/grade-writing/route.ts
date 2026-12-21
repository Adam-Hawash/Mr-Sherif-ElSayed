// @ts-nocheck
import { NextResponse } from "next/server";
import { gradeWritingSmart } from "@/lib/smart-grader";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export const runtime = "nodejs";
export const maxDuration = 180;
export async function POST(request) {
  /* (و149 التحصين) حد معدل — مسارات الـAI مكلفة (كوتا Gemini) ومن غير حد أي حد يقدر يستنزفها */
  var _rlBlocked = rateLimitRequest(request, { key: "ai:" + clientIp(request), limit: 20, message: "طلبات الـAI كتيرة — استنى دقيقة وجرّب تاني" });
  if (_rlBlocked) return _rlBlocked;

  try {
    var body = await request.json();
    var writingAnswers = body.writingAnswers || [];
    if (!writingAnswers || writingAnswers.length === 0) {
      return NextResponse.json({ success: true, graded: [], totalAwarded: 0, totalMax: 0 });
    }
    var totalMax = 0;
    writingAnswers.forEach(function(wa) {
      totalMax += wa.points || 0;
    });
    var outcome = await gradeWritingSmart(writingAnswers);
    var graded = outcome.graded;
    var totalAwarded = 0;
    for (var i = 0; i < graded.length; i++) {
      totalAwarded += graded[i].awardedPoints || 0;
    }
    return NextResponse.json({
      success: true,
      graded,
      totalAwarded,
      totalMax,
      aiUsed: outcome.aiUsed
    });
  } catch (error) {
    console.error("Grade writing error:", error);
    return NextResponse.json({ error: "Error: " + (error.message || "Unknown") }, { status: 500 });
  }
}
