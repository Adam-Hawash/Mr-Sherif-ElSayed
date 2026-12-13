export function youTubeId(u) {
  if (!u) return null;
  var s = String(u);
  var m = s.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{6,})/);
  return m ? m[1] : null;
}
export function driveFileId(u) {
  if (!u) return null;
  var s = String(u);
  var m = s.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (m) return m[1];
  m = s.match(/[?&]id=([\w-]+)/);
  if (m && s.indexOf("drive.google.com") !== -1) return m[1];
  m = s.match(/docs\.google\.com\/(?:document|presentation|spreadsheets)\/d\/([\w-]+)/);
  return m ? m[1] : null;
}
export function vimeoId(u) {
  if (!u) return null;
  var m = String(u).match(/vimeo\.com\/(?:video\/)?(\d{6,})/);
  return m ? m[1] : null;
}
export function streamableId(u) {
  if (!u) return null;
  var m = String(u).match(/streamable\.com\/(?:[eo]\/)?([a-z0-9]+)(?:[?&#/]|$)/i);
  return m ? m[1] : null;
}
export function archiveId(u) {
  if (!u) return null;
  var m = String(u).match(/archive\.org\/(?:details|embed|download)\/([\w.\-]+)/i);
  return m ? m[1] : null;
}
function isDirectVideoFile(u) {
  return /\.(mp4|webm|mov|m4v|ogg|ogv)(\?.*)?$/i.test(String(u || ""));
}
export function isVideoFileUrl(u) {
  if (!u) return false;
  var s = String(u);
  if (s.indexOf("/api/files/") === 0) return true;
  return /\.(mp4|webm|mov|m4v|ogg|ogv)(\?.*)?$/i.test(s);
}
export function introVideoKind(url) {
  var u = String(url || "").trim();
  if (!u) return "none";
  if (youTubeId(u)) return "youtube";
  if (driveFileId(u)) return "drive";
  if (vimeoId(u)) return "vimeo";
  if (isVideoFileUrl(u)) return "file";
  return "link";
}
export function introEmbedSrc(url) {
  var u = String(url || "").trim();
  if (!u) return null;
  var yt = youTubeId(u);
  if (yt) return "https://www.youtube-nocookie.com/embed/" + yt + "?rel=0";
  var dv = driveFileId(u);
  if (dv) return "https://drive.google.com/file/d/" + dv + "/preview";
  var vm = vimeoId(u);
  if (vm) return "https://player.vimeo.com/video/" + vm;
  var st = streamableId(u);
  if (st) return "https://streamable.com/e/" + st;
  var ar = archiveId(u);
  if (ar && !isDirectVideoFile(u)) return "https://archive.org/embed/" + ar;
  return null;
}
export function normalizeIntroVideoUrl(raw) {
  var u = String(raw || "").trim();
  if (!u) return "";
  u = u.replace(/^[<@>\s]+/, "").replace(/[>\s]+$/, "");
  if (/^https?:\/\//i.test(u)) {
    var yt = youTubeId(u);
    if (yt) return "https://www.youtube-nocookie.com/embed/" + yt + "?rel=0";
    var dv = driveFileId(u);
    if (dv) return "https://drive.google.com/file/d/" + dv + "/preview";
    var vm = vimeoId(u);
    if (vm) return "https://player.vimeo.com/video/" + vm;
    var ar = archiveId(u);
    if (ar && !isDirectVideoFile(u)) return "https://archive.org/embed/" + ar;
  }
  return u;
}
export function introMediaId(url) {
  var u = String(url || "").trim();
  if (!u) return null;
  var m = u.match(/\/api\/files\/([\w-]+)/);
  return m ? m[1] : null;
}
export function formatIntroSize(bytes) {
  var b = Number(bytes || 0);
  if (b >= 1024 * 1024) return (b / 1024 / 1024).toFixed(1) + " MB";
  if (b >= 1024) return (b / 1024).toFixed(0) + " KB";
  return String(b) + " B";
}
