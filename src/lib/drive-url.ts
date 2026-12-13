export function extractDriveFileId(raw) {
  var url = String(raw || "").trim();
  if (!url) return null;
  var m = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/) || url.match(/drive\.google\.com\/open\?id=([\w-]+)/) || url.match(/drive\.google\.com\/uc\?(?:[^#]*&)?id=([\w-]+)/) || url.match(/drive\.usercontent\.google\.com\/download\?(?:[^#]*&)?id=([\w-]+)/) || url.match(/docs\.google\.com\/(?:document|presentation|spreadsheets|drawings)\/d\/([\w-]+)/);
  return m && m[1] ? m[1] : null;
}
export function directDownloadCandidates(raw) {
  var url = String(raw || "").trim();
  if (!/^https?:\/\//i.test(url)) return [];
  var md = url.match(/docs\.google\.com\/document\/d\/([\w-]+)/);
  if (md && md[1]) return ["https://docs.google.com/document/d/" + md[1] + "/export?format=pdf"];
  var mp = url.match(/docs\.google\.com\/presentation\/d\/([\w-]+)/);
  if (mp && mp[1]) return ["https://docs.google.com/presentation/d/" + mp[1] + "/export/pdf"];
  var ms = url.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/);
  if (ms && ms[1]) return ["https://docs.google.com/spreadsheets/d/" + ms[1] + "/export?format=pdf"];
  var id = extractDriveFileId(url);
  if (!id) return [url];
  return [
    "https://drive.usercontent.google.com/download?id=" + id + "&export=download&confirm=t",
    "https://drive.google.com/uc?export=download&confirm=t&id=" + id,
    url
  ];
}
export function isHtmlContentType(ct) {
  var s = String(ct || "").toLowerCase();
  return s.indexOf("text/html") !== -1 || s.indexOf("application/xhtml") !== -1;
}
export function buildConfirmedDriveUrl(html, fileId) {
  var h = String(html || "");
  if (!h) return null;
  var mUuid = h.match(/name="uuid"\s+value="([^"]+)"/i) || h.match(/name='uuid'\s+value='([^']+)'/i) || h.match(/name="uuid"\s+value='([^']+)'/i) || h.match(/name='uuid'\s+value="([^"]+)"/i);
  if (!mUuid || !mUuid[1]) return null;
  var uuid = String(mUuid[1]).replace(/&amp;/g, "&").replace(/&#38;/g, "&").trim();
  if (!uuid) return null;
  return "https://drive.usercontent.google.com/download?id=" + encodeURIComponent(String(fileId || "")) + "&export=download&confirm=t&uuid=" + encodeURIComponent(uuid);
}
