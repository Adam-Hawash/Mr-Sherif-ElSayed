// @ts-nocheck
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeWaPhone } from "@/lib/parent-message";
import { verifyAdminRequest } from "@/lib/admin-session";
export const dynamic = "force-dynamic";
var KEY = "msg_channel";
var ADMIN_PHONE_EGYPT = "201111111111";
async function readChannel() {
  try {
    var row = await db.siteConfig.findUnique({ where: { key: KEY } });
    if (!row || !row.value) return null;
    var c = JSON.parse(row.value);
    return c && typeof c === "object" ? c : null;
  } catch (e) {
    return null;
  }
}
function twilioStylePost(apiUrl, username, password, fields) {
  var body = new URLSearchParams(fields).toString();
  return fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Basic " + Buffer.from(username + ":" + password).toString("base64")
    },
    body,
    signal: AbortSignal.timeout ? AbortSignal.timeout(12e3) : void 0
  });
}
function genericSmsPost(apiUrl, cfg, phone, message) {
  var body = new URLSearchParams({
    username: cfg.username || "",
    password: cfg.password || "",
    apikey: cfg.apiKey || "",
    api_key: cfg.apiKey || "",
    sender: cfg.sender || "",
    sendername: cfg.sender || "",
    source: cfg.sender || "",
    mobile: phone,
    to: phone,
    msisdn: phone,
    message,
    text: message,
    msg: message
  }).toString();
  return fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Bearer " + (cfg.apiKey || ""),
      "X-API-Key": cfg.apiKey || ""
    },
    body,
    signal: AbortSignal.timeout ? AbortSignal.timeout(12e3) : void 0
  });
}
function metaWhatsAppPost(apiUrl, cfg, phone, message) {
  return fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (cfg.apiKey || "")
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: phone,
      type: "text",
      text: { preview_url: false, body: message }
    }),
    signal: AbortSignal.timeout ? AbortSignal.timeout(12e3) : void 0
  });
}
async function readError(res) {
  try {
    var t = await res.text();
    return (t || "HTTP " + res.status).slice(0, 300);
  } catch (e) {
    return "HTTP " + res.status;
  }
}
export async function POST(request) {
  /* (و149 التحصين) بوابة الأدمن — العملية دي إدارية: من غير جلسة أدمن حقيقية (كوكي موقّع) مرفوضة فورًا. كانت مفتوحة لحد ما المستر بلّغ إن صاحبه فتح لوحة الأدمن من الكونسول */
  try {
    var _aidAdmin = await verifyAdminRequest();
    if (!_aidAdmin) return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  } catch (_eGate) {
    return NextResponse.json({ error: "غير مصرح — تسجيل دخول الأدمن مطلوب" }, { status: 401 });
  }

  try {
    var body = await request.json();
    var message = String(body && body.message || "").trim();
    var kind = String(body && body.kind || "parent");
    if (!message) return NextResponse.json({ ok: false, error: "\u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0641\u0627\u0636\u064A\u0629" }, { status: 400 });
    var phone = kind === "test" ? ADMIN_PHONE_EGYPT : normalizeWaPhone(String(body && body.phone || ""));
    if (!phone) return NextResponse.json({ ok: false, error: "\u0645\u0641\u064A\u0634 \u0631\u0642\u0645 \u0645\u0648\u0628\u0627\u064A\u0644 \u0635\u0627\u0644\u062D" }, { status: 400 });
    var cfg = await readChannel();
    var waLink = "https://wa.me/" + phone + "?text=" + encodeURIComponent(message);
    if (!cfg || cfg.channel === "manual" || !cfg.apiUrl) {
      return NextResponse.json({ ok: true, mode: "manual", waLink, message });
    }
    var isTwilio = String(cfg.provider || "").toLowerCase() === "twilio" || String(cfg.apiUrl).indexOf("twilio.com") !== -1;
    var res = null;
    if (cfg.channel === "sms") {
      if (isTwilio) {
        res = await twilioStylePost(cfg.apiUrl, cfg.username || cfg.apiKey || "", cfg.password || cfg.apiKey || "", {
          To: "+" + phone,
          From: cfg.sender || "",
          Body: message
        });
      } else {
        res = await genericSmsPost(cfg.apiUrl, cfg, phone, message);
      }
    } else if (cfg.channel === "waapi") {
      if (isTwilio) {
        res = await twilioStylePost(cfg.apiUrl, cfg.username || cfg.apiKey || "", cfg.password || cfg.apiKey || "", {
          To: "whatsapp:+" + phone,
          From: "whatsapp:" + (cfg.sender || ""),
          Body: message
        });
      } else {
        res = await metaWhatsAppPost(cfg.apiUrl, cfg, phone, message);
      }
    }
    if (!res) return NextResponse.json({ ok: false, error: "\u0642\u0646\u0627\u0629 \u0627\u0644\u0625\u0631\u0633\u0627\u0644 \u0645\u0634 \u0645\u0639\u0631\u0648\u0641\u0629" }, { status: 400 });
    if (res.ok) {
      var detail = await readError(res);
      return NextResponse.json({ ok: true, mode: cfg.channel, provider: cfg.provider || "custom", detail: detail.slice(0, 160) });
    }
    var err = await readError(res);
    console.error("messages/send provider error:", cfg.channel, cfg.provider, res.status, err.replace(/[A-Za-z0-9_\-=]{16,}/g, "[hidden]"));
    return NextResponse.json({ ok: false, mode: cfg.channel, error: "\u0627\u0644\u0645\u0632\u0648\u062F \u0631\u062C\u0651\u0639 \u062E\u0637\u0623 (HTTP " + res.status + ") \u2014 \u0631\u0627\u062C\u0639 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A", waLink }, { status: 502 });
  } catch (error) {
    console.error("messages/send error:", error && error.message || error);
    return NextResponse.json({ ok: false, error: "\u0641\u0634\u0644 \u0627\u0644\u0625\u0631\u0633\u0627\u0644 \u2014 " + (error && error.message ? String(error.message).slice(0, 120) : "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631") }, { status: 500 });
  }
}
