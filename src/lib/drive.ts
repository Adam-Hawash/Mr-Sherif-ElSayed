export function isDriveUrl(url) {
  var u = String(url || "");
  return /^https?:\/\/(drive|docs)\.google\.com\//i.test(u) || /^https?:\/\/drive\.usercontent\.google\.com\//i.test(u);
}
export function isDriveFolderUrl(url) {
  var u = String(url || "");
  return /drive\.google\.com\/drive\/(?:folders|u)\//i.test(u) || /drive\.google\.com\/folderview/i.test(u) || /\/folders\//i.test(u);
}
export function extractDriveFileId(url) {
  var u = String(url || "").trim();
  if (!u) return "";
  if (!isDriveUrl(u)) return "";
  if (/drive\.google\.com\/drive\/(?:folders|u)\//i.test(u) || /drive\.google\.com\/folderview/i.test(u) || /\/folders\//i.test(u)) return "";
  var m = u.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/i);
  if (m) return m[1];
  m = u.match(/\/(?:document|presentation|spreadsheets|forms)\/d\/([a-zA-Z0-9_-]{10,})/i);
  if (m) return m[1];
  m = u.match(/[?&]id=([a-zA-Z0-9_-]{10,})/i);
  if (m) return m[1];
  m = u.match(/\/d\/([a-zA-Z0-9_-]{10,})/i);
  if (m) return m[1];
  return "";
}
export function driveDownloadUrl(fileId) {
  return "https://drive.usercontent.google.com/download?id=" + encodeURIComponent(fileId) + "&export=download&confirm=t";
}
export function drivePreviewUrl(fileId) {
  return "https://drive.google.com/file/d/" + encodeURIComponent(fileId) + "/preview";
}
export function driveViewUrl(fileId) {
  return "https://drive.google.com/file/d/" + encodeURIComponent(fileId) + "/view";
}
export function resolveDownloadCandidates(url) {
  var u = String(url || "").trim();
  var id = extractDriveFileId(u);
  if (id) {
    return {
      isDrive: true,
      url: driveDownloadUrl(id)
    };
  }
  if (isDriveUrl(u)) {
    return { isDrive: true, url: "" };
  }
  return { isDrive: false, url: u };
}
