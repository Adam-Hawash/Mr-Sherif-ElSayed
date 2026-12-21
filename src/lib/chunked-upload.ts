import { getMyPhone } from "@/lib/my-identity";

const CHUNK_SIZE = 3 * 1024 * 1024;
const UPLOAD_TIMEOUT = 3e5;
const PARALLEL_UPLOADS = 3;
/* (و149 التحصين) هوية الطالب المسجل بتمشي مع كل نداء رفع — السيرفر
   بيرفض رفع حل الواجبات من غير رقم طالب مسجل في الداتا */
function myUploadHeaders() {
  try {
    var ph = getMyPhone();
    return ph ? { "X-My-Phone": String(ph) } : {};
  } catch (e) {
    return {};
  }
}
function uploadWithTimeout(url, options) {
  return Promise.race([
    fetch(url, options),
    new Promise(
      (_, reject) => setTimeout(() => reject(new Error("\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u0631\u0641\u0639 - \u062D\u0627\u0648\u0644 \u0645\u0644\u0641 \u0623\u0635\u063A\u0631")), UPLOAD_TIMEOUT)
    )
  ]);
}
async function uploadChunkWithRetry(url, options) {
  var attempts = [
    { wait: 0 },
    { wait: 900 },
    { wait: 2200 }
  ];
  var lastErr = null;
  for (var i = 0; i < attempts.length; i++) {
    if (attempts[i].wait) {
      await new Promise((r) => setTimeout(r, attempts[i].wait));
    }
    try {
      return await uploadWithTimeout(url, options);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("\u0641\u0634\u0644 \u0627\u0644\u0631\u0641\u0639");
}
async function readUploadError(res) {
  var detail = "";
  try {
    var text = await res.text();
    try {
      var j = JSON.parse(text);
      detail = String(j && j.error || "");
    } catch (e) {
      if (text && text.indexOf("<") === 0) detail = "";
      else detail = text.slice(0, 120);
    }
  } catch (e2) {
  }
  if (res.status === 401 || res.status === 403) {
    return "\u0627\u0646\u062A\u0647\u062A \u062C\u0644\u0633\u0629 \u0627\u0644\u062F\u062E\u0648\u0644 \u2014 \u062D\u062F\u0651\u062B \u0627\u0644\u0635\u0641\u062D\u0629 \u0648\u0633\u062C\u0651\u0644 \u062F\u062E\u0648\u0644 \u062A\u0627\u0646\u064A";
  }
  if (res.status === 413) {
    return "\u0627\u0644\u0645\u0644\u0641 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u2014 \u0627\u0633\u062A\u062E\u062F\u0645 \u0648\u0636\u0639 \xAB\u0644\u064A\u0646\u0643 \u062E\u0627\u0631\u062C\u064A\xBB \u0644\u0644\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0643\u0628\u064A\u0631\u0629";
  }
  if (res.status === 429) {
    return "\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0631\u0641\u0639 \u0643\u062A\u064A\u0631 \u0641\u064A \u0648\u0642\u062A \u0642\u0635\u064A\u0631 \u2014 \u0627\u0633\u062A\u0646\u0649 \u062F\u0642\u064A\u0642\u0629 \u0648\u062C\u0631\u0628 \u062A\u0627\u0646\u064A";
  }
  if (res.status >= 500) {
    return "\u0645\u0634\u0643\u0644\u0629 \u0645\u0624\u0642\u062A\u0629 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A" + (detail ? " (" + detail + ")" : "");
  }
  return detail || "\u0641\u0634\u0644 \u0627\u0644\u0631\u0641\u0639 (\u0643\u0648\u062F " + res.status + ") \u2014 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A";
}
function verifySize(data, expected) {
  if (data && typeof data.size === "number" && data.size !== expected) {
    throw new Error("SIZE_MISMATCH:" + data.size + "/" + expected);
  }
}
async function uploadOneChunk(file, uploadId, index, totalChunks, category) {
  const start = index * CHUNK_SIZE;
  const end = Math.min(start + CHUNK_SIZE, file.size);
  const chunk = file.slice(start, end);
  const fd = new FormData();
  fd.append("file", chunk, file.name);
  fd.append("uploadId", uploadId);
  fd.append("chunkIndex", String(index));
  fd.append("totalChunks", String(totalChunks));
  fd.append("fileName", file.name);
  fd.append("category", category);
  const res = await uploadChunkWithRetry("/api/upload/chunk", { method: "POST", body: fd, headers: myUploadHeaders() });
  if (!res.ok) throw new Error(await readUploadError(res));
  const data = await res.json();
  return Number(data.received ?? end - start);
}
async function finalizeUpload(file, uploadId, totalChunks, category) {
  const fd = new FormData();
  fd.append("uploadId", uploadId);
  fd.append("totalChunks", String(totalChunks));
  fd.append("fileName", file.name);
  fd.append("fileType", file.type || "application/octet-stream");
  fd.append("category", category);
  fd.append("finalize", "1");
  const res = await uploadChunkWithRetry("/api/upload/chunk", { method: "POST", body: fd, headers: myUploadHeaders() });
  if (!res.ok) throw new Error(await readUploadError(res));
  const data = await res.json();
  return data;
}
async function uploadOnce(file, category, onProgress, statusMsg) {
  const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
  const uploadId = crypto.randomUUID();
  if (totalChunks <= 1) {
    if (statusMsg) statusMsg("\u062C\u0627\u0631\u064A \u0627\u0644\u0631\u0641\u0639...");
    const fd = new FormData();
    fd.append("file", file, file.name);
    fd.append("uploadId", uploadId);
    fd.append("chunkIndex", "0");
    fd.append("totalChunks", "1");
    fd.append("fileName", file.name);
    fd.append("category", category);
    const res = await uploadChunkWithRetry("/api/upload/chunk", { method: "POST", body: fd, headers: myUploadHeaders() });
    if (!res.ok) throw new Error(await readUploadError(res));
    const data = await res.json();
    verifySize(data, file.size);
    if (onProgress) onProgress(100);
    if (statusMsg) statusMsg("\u062A\u0645 \u0627\u0644\u0631\u0641\u0639 \u0628\u0646\u062C\u0627\u062D!");
    return data;
  }
  let nextIndex = 0;
  let doneCount = 0;
  let firstError = null;
  async function worker() {
    while (true) {
      if (firstError) return;
      const i = nextIndex;
      if (i >= totalChunks) return;
      nextIndex++;
      try {
        await uploadOneChunk(file, uploadId, i, totalChunks, category);
        doneCount++;
        if (onProgress) onProgress(Math.round(doneCount / totalChunks * 95));
        if (statusMsg) statusMsg(`\u062C\u0627\u0631\u064A \u0627\u0644\u0631\u0641\u0639... ${doneCount} \u0645\u0646 ${totalChunks}`);
      } catch (e) {
        if (!firstError) firstError = e;
        return;
      }
    }
  }
  const workers = [];
  for (let w = 0; w < Math.min(PARALLEL_UPLOADS, totalChunks); w++) {
    workers.push(worker());
  }
  await Promise.all(workers);
  if (firstError) throw firstError;
  if (statusMsg) statusMsg("\u0628\u0646\u0633\u062C\u0644 \u0627\u0644\u0645\u0644\u0641...");
  if (onProgress) onProgress(97);
  const result = await finalizeUpload(file, uploadId, totalChunks, category);
  verifySize(result, file.size);
  if (onProgress) onProgress(100);
  if (statusMsg) statusMsg("\u062A\u0645 \u0627\u0644\u0631\u0641\u0639 \u0628\u0646\u062C\u0627\u062D!");
  return result;
}
export async function chunkedUpload(file, category, onProgress, statusMsg) {
  try {
    return await uploadOnce(file, category, onProgress, statusMsg);
  } catch (err) {
    const msg = String(err && err.message ? err.message : "");
    if (msg.indexOf("SIZE_MISMATCH") === 0) {
      if (statusMsg) statusMsg("\u0628\u0646\u0631\u062C\u0651\u0639 \u0627\u0644\u0631\u0641\u0639 \u0645\u0646 \u0627\u0644\u0623\u0648\u0644 \u0639\u0634\u0627\u0646 \u0627\u0644\u0648\u0631\u0642\u0629 \u062A\u0648\u0635\u0644 \u0643\u0627\u0645\u0644\u0629...");
      const retry = await uploadOnce(file, category, onProgress, statusMsg);
      verifySize(retry, file.size);
      return retry;
    }
    throw err;
  }
}
