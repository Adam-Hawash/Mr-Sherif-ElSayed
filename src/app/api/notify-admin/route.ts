import { NextResponse } from "next/server";
import { Resend } from "resend";
import { rateLimitRequest, clientIp } from "@/lib/rate-limit";
export async function POST(request) {
  /* (و149 التحصين) حد معدل ضد السبام — 5 طلب/دقيقة لكل IP */
  var _spamBlocked = rateLimitRequest(request, { key: "spam:" + clientIp(request), limit: 5, message: "طلبات كتيرة — استنى دقيقة وجرّب تاني" });
  if (_spamBlocked) return _spamBlocked;

  try {
    const body = await request.json();
    const { studentName, studentPhone, studentGrade, parentName, parentPhone } = body;
    const resendApiKey = process.env.RESEND_API_KEY;
    const adminEmail = process.env.ADMIN_EMAIL || "";
    if (!resendApiKey || !adminEmail) {
      console.log("RESEND_API_KEY or ADMIN_EMAIL not set \u2014 skipping admin notification email");
      return NextResponse.json({ message: "Skipped (no API key or admin email)" });
    }
    const resend = new Resend(resendApiKey);
    const parentInfo = parentName ? `
              <p style="margin: 8px 0;"><strong>\u0627\u0633\u0645 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631:</strong> ${parentName}</p>
              <p style="margin: 8px 0;"><strong>\u0647\u0627\u062A\u0641 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631:</strong> ${parentPhone || "\u2014"}</p>` : "";
    await resend.emails.send({
      from: "\u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F <onboarding@resend.dev>",
      to: [adminEmail],
      subject: `\u0637\u0627\u0644\u0628 \u062C\u062F\u064A\u062F \u0645\u0633\u062C\u0651\u0644: ${studentName} \u2014 \u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F`,
      html: `
        <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px;">
          <div style="background: #09090B; border-radius: 12px; padding: 24px; color: #F5F0E3;">
            <h1 style="margin: 0 0 8px 0; color: #F97316;">\u0645\u0646\u0635\u0629 \u0645\u0633\u062A\u0631 \u0634\u0631\u064A\u0641 \u0627\u0644\u0633\u064A\u062F</h1>
            <p style="color: #8C8577; margin: 0 0 20px 0;">\u0625\u0634\u0639\u0627\u0631 \u062A\u0633\u062C\u064A\u0644 \u0637\u0627\u0644\u0628 \u062C\u062F\u064A\u062F</p>
            <div style="background: #1A1A1F; border-radius: 8px; padding: 16px; margin-bottom: 16px;">
              <p style="margin: 8px 0;"><strong>\u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628:</strong> ${studentName}</p>
              <p style="margin: 8px 0;"><strong>\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641:</strong> ${studentPhone}</p>
              <p style="margin: 8px 0;"><strong>\u0627\u0644\u0635\u0641:</strong> ${studentGrade}</p>
              ${parentInfo}
            </div>
            <p style="color: #8C8577; font-size: 13px;">\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0644\u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645 \u0644\u0642\u0628\u0648\u0644 \u0623\u0648 \u0631\u0641\u0636 \u0647\u0630\u0627 \u0627\u0644\u0637\u0644\u0628.</p>
          </div>
        </div>
      `
    });
    return NextResponse.json({ message: "Admin notified" });
  } catch (error) {
    console.error("Notify admin error:", error);
    return NextResponse.json({ error: "Failed to notify admin" }, { status: 500 });
  }
}
