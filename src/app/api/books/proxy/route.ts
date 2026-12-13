// @ts-nocheck
import { NextResponse } from "next/server";
import { resolveDownloadCandidates, isDriveUrl, isDriveFolderUrl, extractDriveFileId } from "@/lib/drive";
var MAX_BYTES = 250 * 1024 * 1024;
function isBlockedHost(hostname) {
  var h = String(hostname || "").toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  var m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    var a = parseInt(m[1], 10);
    var b = parseInt(m[2], 10);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
  }
  return false;
}
async function fetchDriveFile(driveUrl) {
  var resolved = resolveDownloadCandidates(driveUrl);
  if (!resolved.url) {
    if (isDriveFolderUrl(driveUrl)) {
      return { error: "\u062F\u0647 \u0644\u064A\u0646\u0643 \u0645\u062C\u0644\u062F \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u2014 \u0627\u0644\u0645\u0646\u0635\u0629 \u0645\u062D\u062A\u0627\u062C\u0629 \u0644\u064A\u0646\u0643 \u0645\u0644\u0641 \u0648\u0627\u062D\u062F. \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u062C\u0644\u062F\u060C \u0627\u062F\u062E\u0644 \u0639\u0644\u0649 \u0627\u0644\u0645\u0644\u0641\u060C \u0648\u0627\u0646\u0633\u062E \u0644\u064A\u0646\u0643\u0647 (\u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637)" };
    }
    return { error: "\u0644\u064A\u0646\u0643 \u062F\u0631\u0627\u064A\u0641 \u0645\u0634 \u0645\u0641\u0647\u0648\u0645 \u2014 \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0644\u0641 \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u0648\u0627\u0646\u0633\u062E \u0644\u064A\u0646\u0643\u0647 \u0645\u0646 \u0632\u0631\u0627\u0631 \xAB\u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637\xBB" };
  }
  var res = await fetch(resolved.url, {
    headers: { "User-Agent": "Mozilla/5.0 (books-proxy)", "Accept": "*/*" },
    redirect: "follow",
    cache: "no-store"
  });
  if (!res.ok) {
    if (res.status === 403 || res.status === 401) {
      return { error: "\u0645\u0644\u0641 \u062F\u0631\u0627\u064A\u0641 \u0645\u0634 \u0645\u062A\u0627\u062D \u0644\u0644\u062A\u062D\u0645\u064A\u0644 \u2014 \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0644\u0641 \u0641\u064A \u062C\u0648\u062C\u0644 \u062F\u0631\u0627\u064A\u0641 \u2192 \u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \xAB\u0623\u064A \u0634\u062E\u0635 \u0644\u062F\u064A\u0647 \u0627\u0644\u0631\u0627\u0628\u0637\xBB \u2192 \u0639\u0627\u0631\u0636 (\u0623\u0648 \u0623\u0639\u0644\u0649)" };
    }
    return { error: "\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u062C\u064A\u0628 \u0627\u0644\u0645\u0644\u0641 \u0645\u0646 \u062F\u0631\u0627\u064A\u0641 (" + res.status + ") \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646 \u0627\u0644\u0644\u064A\u0646\u0643 \u0634\u063A\u0627\u0644" };
  }
  var ct = String(res.headers.get("content-type") || "");
  if (ct.indexOf("text/html") !== -1) {
    try {
      var html = await res.text();
      var action = html.match(/action="([^"]+)"/);
      if (action && action[1]) {
        var finalUrl = action[1].replace(/&amp;/g, "&");
        if (finalUrl.charAt(0) === "/") finalUrl = "https://drive.usercontent.google.com" + finalUrl;
        var extra = [];
        var inputs = html.match(/<input[^>]*>/g) || [];
        for (var i = 0; i < inputs.length; i++) {
          var nm = inputs[i].match(/name="([^"]+)"/);
          var vl = inputs[i].match(/value="([^"]*)"/);
          if (nm && nm[1] && vl && typeof vl[1] === "string") {
            extra.push(encodeURIComponent(nm[1]) + "=" + encodeURIComponent(vl[1].replace(/&amp;/g, "&")));
          }
        }
        var sep = finalUrl.indexOf("?") !== -1 ? "&" : "?";
        if (extra.length > 0) finalUrl = finalUrl + sep + extra.join("&");
        var res2 = await fetch(finalUrl, {
          headers: { "User-Agent": "Mozilla/5.0 (books-proxy)", "Accept": "*/*" },
          redirect: "follow",
          cache: "no-store"
        });
        if (res2.ok && String(res2.headers.get("content-type") || "").indexOf("text/html") === -1) return { res: res2 };
      }
    } catch (eConfirm) {
    }
    if (extractDriveFileId(driveUrl)) {
      return { error: "\u0645\u0644\u0641 \u062F\u0631\u0627\u064A\u0641 \u062F\u0647 \u0645\u062D\u062A\u0627\u062C \u0625\u0630\u0646 \u062A\u062D\u0645\u064A\u0644 \u2014 \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0644\u0641 \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u2192 \u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \xAB\u0623\u064A \u0634\u062E\u0635 \u0644\u062F\u064A\u0647 \u0627\u0644\u0631\u0627\u0628\u0637\xBB \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A" };
    }
    return { error: "\u0627\u0644\u0631\u0627\u0628\u0637 \u0631\u062C\u0651\u0639 \u0635\u0641\u062D\u0629 \u0648\u064A\u0628 \u0645\u0634 \u0645\u0644\u0641 \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646 \u0627\u0644\u0644\u064A\u0646\u0643 \u0628\u064A\u0648\u0635\u0644 \u0644\u0644\u0645\u0644\u0641 \u0645\u0628\u0627\u0634\u0631\u0629" };
  }
  return { res };
}
export async function GET(request) {
  try {
    var url = new URL(request.url).searchParams.get("url") || "";
    if (!/^https?:\/\//i.test(url)) {
      return NextResponse.json({ error: "\u0644\u064A\u0646\u0643 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D" }, { status: 400 });
    }
    var parsed = new URL(url);
    if (isBlockedHost(parsed.hostname)) {
      return NextResponse.json({ error: "\u0627\u0644\u0644\u064A\u0646\u0643 \u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D" }, { status: 400 });
    }
    if (isDriveUrl(url)) {
      if (isDriveFolderUrl(url)) {
        return NextResponse.json({ error: "\u062F\u0647 \u0644\u064A\u0646\u0643 \u0645\u062C\u0644\u062F \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u2014 \u0645\u062D\u062A\u0627\u062C\u064A\u0646 \u0644\u064A\u0646\u0643 \u0645\u0644\u0641 \u0648\u0627\u062D\u062F (\u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0644\u0641 \u2192 \u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637)" }, { status: 400 });
      }
      var got = await fetchDriveFile(url);
      if (got.error) {
        return NextResponse.json({ error: got.error }, { status: got.error.indexOf("\u0645\u0634 \u0645\u062A\u0627\u062D") !== -1 || got.error.indexOf("\u0625\u0630\u0646") !== -1 ? 403 : 502 });
      }
      var r2 = got.res;
      var len2 = parseInt(String(r2.headers.get("content-length") || ""), 10);
      if (!isNaN(len2) && len2 > MAX_BYTES) {
        return NextResponse.json({ error: "\u0627\u0644\u0645\u0644\u0641 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D (250MB)" }, { status: 413 });
      }
      var hh2 = new Headers();
      hh2.set("Content-Type", r2.headers.get("content-type") || "application/pdf");
      if (!isNaN(len2)) hh2.set("Content-Length", String(len2));
      hh2.set("Cache-Control", "no-store");
      return new NextResponse(r2.body, { status: 200, headers: hh2 });
    }
    var upstream = await fetch(parsed.toString(), {
      headers: { "User-Agent": "Mozilla/5.0 (books-proxy)" },
      redirect: "follow",
      cache: "no-store"
    });
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json({ error: "\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u062C\u064A\u0628 \u0627\u0644\u0645\u0644\u0641 \u0645\u0646 \u0627\u0644\u0644\u064A\u0646\u0643 (" + upstream.status + ")" }, { status: 502 });
    }
    var len = parseInt(String(upstream.headers.get("content-length") || ""), 10);
    if (!isNaN(len) && len > MAX_BYTES) {
      return NextResponse.json({ error: "\u0627\u0644\u0645\u0644\u0641 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D (250MB)" }, { status: 413 });
    }
    var headers = new Headers();
    headers.set("Content-Type", upstream.headers.get("content-type") || "application/pdf");
    if (!isNaN(len)) headers.set("Content-Length", String(len));
    headers.set("Cache-Control", "no-store");
    return new NextResponse(upstream.body, { status: 200, headers });
  } catch (e) {
    console.error("[books-proxy] error:", e);
    return NextResponse.json({ error: "\u0641\u0634\u0644 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u0644\u0641 \u0645\u0646 \u0627\u0644\u0644\u064A\u0646\u0643" }, { status: 500 });
  }
}
