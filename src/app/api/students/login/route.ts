// @ts-nocheck
import { NextResponse } from "next/server";
import { GET as studentsGET } from "../route";

/* التحصين v3 (كلمة السر مش في الرابط): تسجيل دخول الطالب بقى POST
   بالبيانات في الـ body بدل GET بـ query — عشان كلمة السر ما تظهرش
   في أي لوجات/سجلات على الطريق. نفس منطق التحقق بالحرف (نفس الدالة):
   الرقم + كلمة السر + الجهاز، ونفس الردود بالظبط عشان الواجهة
   ما بتتأثرش. الـ GET القديم لسه شغال مؤقتًا لأي عميل متخزن قديم. */

export async function POST(request) {
  try {
    var body = {};
    try {
      body = await request.json();
    } catch (e) {
      return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
    }
    var url = new URL(request.url);
    var qs = new URLSearchParams(url.search);
    var keys = ["phone", "password", "deviceId", "deviceIds", "deviceTraits", "deviceType"];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var v = body[k];
      if (v === undefined || v === null) continue;
      qs.set(k, typeof v === "string" ? v : JSON.stringify(v));
    }
    /* الحد الأقصي الطول للحقول النصية عمان ضد الحشو العشوائي */
    for (var j = 0; j < keys.length; j++) {
      var kk = keys[j];
      if (qs.get(kk) && qs.get(kk).length > 8000) {
        return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
      }
    }
    var sameUrl = new URL(url.origin + url.pathname + "?" + qs.toString());
    var forwarded = new Request(sameUrl, {
      method: "GET",
      headers: request.headers,
    });
    return await studentsGET(forwarded);
  } catch (error) {
    console.error("students login POST error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
