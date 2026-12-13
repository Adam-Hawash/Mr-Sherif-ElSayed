import { isDriveUrl, isDriveFolderUrl, resolveDownloadCandidates } from "@/lib/drive";
export async function fetchRemoteFile(url) {
  var u = String(url || "").trim();
  if (!u) return { ok: false, error: "no url" };
  var target = u;
  if (isDriveUrl(u)) {
    var resolved = resolveDownloadCandidates(u);
    if (!resolved.url) {
      if (isDriveFolderUrl(u)) {
        return { ok: false, error: "\u062F\u0647 \u0644\u064A\u0646\u0643 \u0645\u062C\u0644\u062F \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u2014 \u0644\u0627\u0632\u0645 \u0644\u064A\u0646\u0643 \u0645\u0644\u0641 \u0648\u0627\u062D\u062F (\u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0644\u0641 \u2192 \u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637)" };
      }
      return { ok: false, error: "\u0644\u064A\u0646\u0643 \u062F\u0631\u0627\u064A\u0641 \u0645\u0634 \u0645\u0641\u0647\u0648\u0645 \u2014 \u0627\u0646\u0633\u062E \u0644\u064A\u0646\u0643 \u0627\u0644\u0645\u0644\u0641 \u0645\u0646 \xAB\u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637\xBB" };
    }
    target = resolved.url;
  }
  var res = await fetch(target, {
    headers: { "User-Agent": "Mozilla/5.0 (platform-file-fetch)", "Accept": "*/*" },
    redirect: "follow",
    cache: "no-store"
  });
  if (!res.ok) {
    if (isDriveUrl(u) && (res.status === 403 || res.status === 401)) {
      return { ok: false, error: "\u0645\u0644\u0641 \u062F\u0631\u0627\u064A\u0641 \u0645\u0634 \u0645\u062A\u0627\u062D \u0644\u0644\u062A\u062D\u0645\u064A\u0644 \u2014 \u0627\u0641\u062A\u062D\u0647 \u0641\u064A \u062F\u0631\u0627\u064A\u0641 \u2192 \u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \xAB\u0623\u064A \u0634\u062E\u0635 \u0644\u062F\u064A\u0647 \u0627\u0644\u0631\u0627\u0628\u0637\xBB \u2192 \u0639\u0627\u0631\u0636", status: res.status };
    }
    return { ok: false, error: "\u0645\u0642\u062F\u0631\u062A\u0634 \u0623\u062C\u064A\u0628 \u0627\u0644\u0645\u0644\u0641 \u0645\u0646 \u0627\u0644\u0631\u0627\u0628\u0637 (" + res.status + ")", status: res.status };
  }
  var ct = String(res.headers.get("content-type") || "");
  var ab = await res.arrayBuffer();
  var buf = Buffer.from(new Uint8Array(ab));
  if (isDriveUrl(u) && ct.indexOf("text/html") !== -1) {
    try {
      var html = buf.toString("utf8");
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
          headers: { "User-Agent": "Mozilla/5.0 (platform-file-fetch)", "Accept": "*/*" },
          redirect: "follow",
          cache: "no-store"
        });
        if (res2.ok && String(res2.headers.get("content-type") || "").indexOf("text/html") === -1) {
          var ab2 = await res2.arrayBuffer();
          return { ok: true, buffer: Buffer.from(new Uint8Array(ab2)), mime: String(res2.headers.get("content-type") || "application/pdf") };
        }
      }
    } catch (eC) {
    }
    return { ok: false, error: "\u0645\u0644\u0641 \u062F\u0631\u0627\u064A\u0641 \u062F\u0647 \u0645\u062D\u062A\u0627\u062C \u0625\u0630\u0646 \u062A\u062D\u0645\u064A\u0644 \u2014 \u0627\u0641\u062A\u062D\u0647 \u2192 \u0645\u0634\u0627\u0631\u0643\u0629 \u2192 \xAB\u0623\u064A \u0634\u062E\u0635 \u0644\u062F\u064A\u0647 \u0627\u0644\u0631\u0627\u0628\u0637\xBB \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A" };
  }
  if (!ct || ct.indexOf("text/html") !== -1) {
    var head = buf.subarray(0, 5).toString("latin1");
    if (head === "%PDF-") ct = "application/pdf";
  }
  return { ok: true, buffer: buf, mime: ct || "application/pdf" };
}
