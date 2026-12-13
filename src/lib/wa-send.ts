import { db } from "@/lib/db";
var KEY = "msg_channel";
export async function readMsgChannel() {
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
      text: { preview_url: true, body: message }
    }),
    signal: AbortSignal.timeout ? AbortSignal.timeout(12e3) : void 0
  });
}
export async function sendViaChannel(phoneE164, message) {
  try {
    var cfg = await readMsgChannel();
    if (!cfg || cfg.channel === "manual" || !cfg.apiUrl) {
      return { sent: false, mode: "manual" };
    }
    var isTwilio = String(cfg.provider || "").toLowerCase() === "twilio" || String(cfg.apiUrl).indexOf("twilio.com") !== -1;
    var res = null;
    if (cfg.channel === "sms") {
      if (isTwilio) {
        res = await twilioStylePost(cfg.apiUrl, cfg.username || cfg.apiKey || "", cfg.password || cfg.apiKey || "", {
          To: "+" + phoneE164,
          From: cfg.sender || "",
          Body: message
        });
      } else {
        res = await genericSmsPost(cfg.apiUrl, cfg, phoneE164, message);
      }
    } else if (cfg.channel === "waapi") {
      if (isTwilio) {
        res = await twilioStylePost(cfg.apiUrl, cfg.username || cfg.apiKey || "", cfg.password || cfg.apiKey || "", {
          To: "whatsapp:+" + phoneE164,
          From: "whatsapp:" + (cfg.sender || ""),
          Body: message
        });
      } else {
        res = await metaWhatsAppPost(cfg.apiUrl, cfg, phoneE164, message);
      }
    }
    if (!res) return { sent: false, mode: "unknown", error: "\u0642\u0646\u0627\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629" };
    if (res.ok) return { sent: true, mode: cfg.channel || "" };
    var t = "";
    try {
      t = await res.text();
    } catch (e) {
      t = "HTTP " + res.status;
    }
    console.error("[wa-send] provider error:", cfg.channel, cfg.provider, res.status, String(t).slice(0, 160).replace(/[A-Za-z0-9_\-=]{16,}/g, "[hidden]"));
    return { sent: false, mode: cfg.channel || "", error: "HTTP " + res.status };
  } catch (e) {
    console.error("[wa-send] failed (ignored):", String(e && e.message || e));
    return { sent: false, mode: "error", error: String(e && e.message || e).slice(0, 120) };
  }
}
